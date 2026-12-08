#!/usr/bin/env python3
"""
Agente de edição de vídeos · Ressignificar
Pega a gravação crua do Mauricio e devolve um vídeo pronto para Reels/Stories/WhatsApp:

  1. transcreve (português, palavra por palavra)
  2. corta silêncios, "éé/ãh/hum" e trechos marcados para sair
  3. enquadra em 9:16 (1080x1920); vídeo deitado ganha fundo desfocado
  4. limpa e nivela o áudio (-14 LUFS, padrão do Instagram)
  5. legenda animada (palavra que está sendo dita em dourado)
  6. gancho escrito nos 3 primeiros segundos
  7. cartão final com logo + chamada (CTA)

Uso (veja também SKILL.md e roteiros.md):
  python3 editar.py ENTRADA.mp4 --saida FINAL.mp4 \
      --gancho "Você atende o dia todo e o WhatsApp não para?" \
      --cta "Comenta GESTÃO que a Lia te explica" \
      [--remover "frase que deve sair"] [--sem-legenda] [--formato 9:16|1:1|16:9]
      [--pausa 0.45] [--modelo small] [--so-transcrever]

Gera também: FINAL.srt, FINAL.txt (transcrição) e FINAL.cortes.json (o que foi cortado).
"""
import argparse, json, os, re, subprocess, sys, tempfile, unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
NAVY, GOLD, PAPER = "0B1F3A", "C9A24A", "FFFDF8"
VICIOS = {"é", "éé", "ééé", "ãh", "ã", "ãã", "ah", "ahn", "hum", "hmm", "uhm", "eh", "ehh", "hã", "aham"}


def sh(cmd, quiet=True):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if r.returncode != 0:
        sys.stderr.write(r.stderr[-3000:])
        raise SystemExit(f"falhou: {' '.join(cmd[:6])} …")
    return r.stdout


def probe(path):
    j = json.loads(sh(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", path]))
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    w, h = int(v["width"]), int(v["height"])
    rot = 0
    for sd in v.get("side_data_list", []) or []:
        if "rotation" in sd:
            rot = abs(int(float(sd["rotation"])))
    rot = rot or abs(int(v.get("tags", {}).get("rotate", 0) or 0))
    if rot in (90, 270):
        w, h = h, w
    return w, h, float(j["format"]["duration"])


def norm(s):
    s = unicodedata.normalize("NFKD", s.lower())
    return re.sub(r"[^a-z0-9 ]", "", "".join(c for c in s if not unicodedata.combining(c))).strip()


# ---------------------------------------------------------------- transcrição
def transcrever(path, modelo):
    from faster_whisper import WhisperModel
    import numpy as np
    # extrai o áudio com o ffmpeg (16 kHz mono), sem depender do decodificador do faster-whisper
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         stdout=subprocess.PIPE, check=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
    m = WhisperModel(modelo, device="cpu", compute_type="int8")
    segs, _ = m.transcribe(audio, language="pt", word_timestamps=True, vad_filter=True,
                           initial_prompt="Ressignificar, Mauricio, terapeuta, consultório, Lia, CRM, Mapas, DRE, Turma Fundadora, mentoria.")
    palavras = []
    for s in segs:
        for w in s.words or []:
            t = w.word.strip()
            if t:
                palavras.append({"w": t, "a": round(w.start, 3), "b": round(w.end, 3)})
    return palavras


# ---------------------------------------------------------------- cortes
def marcar_remocoes(palavras, frases):
    """Marca palavras de vícios e de frases que o usuário pediu para tirar."""
    for p in palavras:
        p["sai"] = norm(p["w"]) in VICIOS
    toks = [norm(p["w"]) for p in palavras]
    for frase in frases or []:
        alvo = norm(frase).split()
        n = len(alvo)
        for i in range(len(toks) - n + 1):
            if toks[i:i + n] == alvo:
                for k in range(i, i + n):
                    palavras[k]["sai"] = True
    return palavras


def trechos_mantidos(palavras, dur, pausa, folga=0.12):
    """Intervalos (a,b) do original que ficam. Pausas maiores que `pausa` são encurtadas."""
    fica = [p for p in palavras if not p.get("sai")]
    if not fica:
        return [(0.0, dur)]
    trechos = []
    a, b = max(0.0, fica[0]["a"] - folga), fica[0]["b"]
    for p in fica[1:]:
        if p["a"] - b > pausa:
            trechos.append((a, min(dur, b + folga)))
            a = max(0.0, p["a"] - folga)
        b = p["b"]
    trechos.append((a, min(dur, b + folga + 0.15)))
    # junta trechos que se sobrepõem por causa da folga
    out = [trechos[0]]
    for t in trechos[1:]:
        if t[0] <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], t[1]))
        else:
            out.append(t)
    return out


def silencios(path, minimo, limiar=-35):
    """Silêncios reais do áudio (início, fim), medidos pela energia, não pela transcrição."""
    r = subprocess.run(["ffmpeg", "-i", path, "-vn", "-af", f"silencedetect=n={limiar}dB:d={minimo}", "-f", "null", "-"],
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True).stderr
    ini = [float(x) for x in re.findall(r"silence_start: ([0-9.]+)", r)]
    fim = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", r)]
    return list(zip(ini, fim))


def tirar_silencios(trechos, sil, folga=0.12):
    """Remove dos trechos os silêncios longos, deixando uma folga natural de cada lado."""
    for s0, s1 in sil:
        a0, b0 = s0 + folga, s1 - folga
        if b0 - a0 < 0.2:
            continue
        novo = []
        for a, b in trechos:
            if b0 <= a or a0 >= b:
                novo.append((a, b)); continue
            if a0 - a > 0.15: novo.append((a, a0))
            if b - b0 > 0.15: novo.append((b0, b))
        trechos = novo
    return trechos


def remapear(palavras, trechos):
    """Leva o tempo de cada palavra mantida para a linha do tempo já cortada."""
    bases, acc = [], 0.0
    for a, b in trechos:
        bases.append(acc); acc += b - a
    def mapa(t):
        for (a, b), base in zip(trechos, bases):
            if t < a: return base
            if t <= b: return base + t - a
        return acc
    novo = []
    for p in palavras:
        if p.get("sai"): continue
        na, nb = mapa(p["a"]), mapa(p["b"])
        if nb - na < 0.08: nb = na + 0.12  # palavra curtinha ou presa num silêncio cortado: mantém na legenda
        novo.append({"w": p["w"], "a": na, "b": nb})
    return novo, acc


# ---------------------------------------------------------------- legenda
def ts_ass(t):
    t = max(0, t)
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


def ts_srt(t):
    ms = int(round(max(0, t) * 1000))
    return f"{ms // 3600000:02d}:{ms % 3600000 // 60000:02d}:{ms % 60000 // 1000:02d},{ms % 1000:03d}"


def blocos(palavras, max_pal=3, max_car=18):
    out, cur = [], []
    for p in palavras:
        txt = " ".join(x["w"] for x in cur + [p])
        quebra = cur and (len(cur) >= max_pal or len(txt) > max_car or p["a"] - cur[-1]["b"] > 0.6)
        if quebra:
            out.append(cur)
            cur = []
        cur.append(p)
        if re.search(r"[.!?]$", p["w"]):
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def esc(s):
    return s.replace("\\", "").replace("{", "(").replace("}", ")")


TRANSICOES = ["deslizar", "zoom", "flash", "subir", "girar", "cortina"]
SOM_DA_TRANSICAO = {"deslizar": "whoosh", "zoom": "impacto", "flash": "pop", "subir": "whoosh", "girar": "pop", "cortina": "impacto"}


def gerar_ass(palavras, W, H, gancho, dur, caminho, legenda=True, cartoes=()):
    fs = int(W * 0.075)
    y_leg = int(H * 0.70)
    linhas = [
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: Leg,Inter Black,{fs},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,{max(4, fs // 11)},2,5,60,60,0,1",
        f"Style: Gancho,Inter Black,{int(W * 0.068)},&H00{NAVY[4:]}{NAVY[2:4]}{NAVY[:2]},&H00FFFFFF,&H00{GOLD[4:]}{GOLD[2:4]}{GOLD[:2]},&H00{GOLD[4:]}{GOLD[2:4]}{GOLD[:2]},1,0,0,0,100,100,0,0,3,22,0,8,80,80,{int(H * 0.11)},1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    ouro = f"&H00{GOLD[4:]}{GOLD[2:4]}{GOLD[:2]}&"
    if gancho:
        linhas.append(f"Dialogue: 2,{ts_ass(0)},{ts_ass(min(3.2, dur))},Gancho,,0,0,0,,{{\\fad(150,250)}}{esc(gancho)}")
    # Cartões de tela cheia, sincronizados com a voz. Cada um entra com uma transição diferente.
    for n, c in enumerate(cartoes):
        claro = c.get("estilo") == "claro"
        fundo = "&H00F8FDFF&" if claro else f"&H00{NAVY[4:]}{NAVY[2:4]}{NAVY[:2]}&"
        letra = f"&H00{NAVY[4:]}{NAVY[2:4]}{NAVY[:2]}&" if claro else "&H00FFFFFF&"
        a0, b0 = c["a"], c["b"]
        txt = esc(c["texto"]).replace("/", "\\N").upper()
        rect = f"m 0 0 l {W} 0 {W} {H} 0 {H}"
        cx, cy, fs = W // 2, H // 2, int(W * 0.095)
        base_t = f"\\an5\\bord0\\shad0\\fs{fs}\\1c{letra}"
        tr = c["transicao"]
        if tr == "deslizar":      # entra da direita
            r = f"\\move({W},0,0,0,0,220)"; t = f"\\move({cx + W},{cy},{cx},{cy},0,260)"
        elif tr == "zoom":        # soco de zoom
            r = "\\pos(0,0)\\fad(60,0)"; t = f"\\pos({cx},{cy})\\fscx170\\fscy170\\t(0,200,\\fscx100\\fscy100)"
        elif tr == "flash":       # clarão branco e revela
            r = "\\pos(0,0)"; t = f"\\pos({cx},{cy})\\fad(150,0)"
            linhas.append(f"Dialogue: 5,{ts_ass(a0)},{ts_ass(a0 + 0.35)},Leg,,0,0,0,,{{\\an7\\pos(0,0)\\bord0\\shad0\\1c&H00FFFFFF&\\fad(0,300)\\p1}}{rect}{{\\p0}}")
        elif tr == "subir":       # sobe de baixo
            r = f"\\move(0,{H},0,0,0,230)"; t = f"\\move({cx},{cy + H},{cx},{cy},0,270)"
        elif tr == "girar":       # gira e encaixa
            r = "\\pos(0,0)\\fad(120,0)"; t = f"\\pos({cx},{cy})\\frz-12\\fscx60\\fscy60\\t(0,260,\\frz0\\fscx100\\fscy100)"
        else:                     # cortina: desce de cima
            r = f"\\move(0,{-H},0,0,0,230)"; t = f"\\move({cx},{cy - H},{cx},{cy},0,270)"
        saida = "\\fad(0,160)"
        linhas.append(f"Dialogue: 3,{ts_ass(a0)},{ts_ass(b0)},Leg,,0,0,0,,{{\\an7\\bord0\\shad0\\1c{fundo}{r}{saida}\\p1}}{rect}{{\\p0}}")
        linhas.append(f"Dialogue: 4,{ts_ass(a0)},{ts_ass(b0)},Leg,,0,0,0,,{{{base_t}{t}{saida}}}{txt}")
    def coberto(t0, t1):  # a legenda some enquanto o cartão está na tela
        return any(t0 < c["b"] and t1 > c["a"] for c in cartoes)
    if legenda:
        for bl in blocos(palavras):
            fim_bloco = bl[-1]["b"] + 0.05
            for i, p in enumerate(bl):
                ini = p["a"] if i else bl[0]["a"]
                fim = bl[i + 1]["a"] if i + 1 < len(bl) else fim_bloco
                for c in cartoes:  # o que cai sob o cartão some; o resto da palavra aparece logo depois
                    if ini < c["b"] and fim > c["a"]:
                        if ini >= c["a"] and fim > c["b"] + 0.05:
                            ini = c["b"]
                        else:
                            fim = ini
                if fim <= ini:
                    continue
                partes = []
                for j, q in enumerate(bl):
                    t = esc(q["w"]).upper()
                    partes.append(f"{{\\c{ouro}}}{t}{{\\c&H00FFFFFF&}}" if j == i else t)
                pop = "{\\fscx108\\fscy108\\t(0,90,\\fscx100\\fscy100)}" if i == 0 else ""
                linhas.append(f"Dialogue: 1,{ts_ass(ini)},{ts_ass(fim)},Leg,,0,0,0,,{{\\pos({W // 2},{y_leg})}}{pop}{' '.join(partes)}")
    open(caminho, "w", encoding="utf-8").write("\n".join(linhas) + "\n")


def gerar_srt(palavras, caminho):
    out = []
    for n, bl in enumerate(blocos(palavras, 7, 42), 1):
        out += [str(n), f"{ts_srt(bl[0]['a'])} --> {ts_srt(bl[-1]['b'])}", " ".join(p["w"] for p in bl), ""]
    open(caminho, "w", encoding="utf-8").write("\n".join(out))



# ---------------------------------------------------------------- cartões e sons
def achar_frase(palavras, frase):
    """Tempo (início, fim) da primeira vez que a frase é falada no vídeo já cortado."""
    alvo = norm(frase).split()
    toks = [norm(p["w"]) for p in palavras]
    for i in range(len(toks) - len(alvo) + 1):
        if toks[i:i + len(alvo)] == alvo:
            return palavras[i]["a"], palavras[i + len(alvo) - 1]["b"]
    return None


def gerar_sons(tmp, sr=48000):
    """Efeitos sintetizados (sem direitos autorais): whoosh, caixa registradora, notificação, pop, impacto."""
    import numpy as np, wave
    rng = np.random.default_rng(7)
    def env(n, a, r):
        e = np.ones(n); ka, kr = int(a * sr), int(r * sr)
        e[:ka] = np.linspace(0, 1, ka); e[-kr:] *= np.linspace(1, 0, kr); return e
    def tom(f, d, dec=6.0):
        t = np.arange(int(d * sr)) / sr; return np.sin(2 * np.pi * f * t) * np.exp(-dec * t)
    sons = {}
    n = int(0.45 * sr); t = np.arange(n) / sr; ruido = rng.standard_normal(n)
    k = np.exp(-((t - 0.22) / 0.11) ** 2)                       # whoosh: ruído filtrado que sobe e desce
    sons["whoosh"] = np.convolve(ruido, np.ones(18) / 18, "same") * k * 0.7
    caixa = np.zeros(int(0.9 * sr))                             # caixa registradora: gaveta + sino duplo
    g = rng.standard_normal(int(0.12 * sr)) * np.exp(-np.arange(int(0.12 * sr)) / sr * 30) * 0.5
    caixa[:len(g)] += g
    for f, off in ((2637, 0.10), (3520, 0.10), (2637, 0.28), (3951, 0.28)):
        x = tom(f, 0.6, 5) * 0.35; i = int(off * sr); caixa[i:i + len(x)] += x[:len(caixa) - i]
    sons["caixa"] = caixa
    notif = np.zeros(int(0.5 * sr))                             # notificação: dois tons
    for f, off in ((880, 0.0), (1318, 0.12)):
        x = tom(f, 0.35, 9) * 0.5; i = int(off * sr); notif[i:i + len(x)] += x[:len(notif) - i]
    sons["notificacao"] = notif
    sons["pop"] = tom(660, 0.12, 30) * 0.6
    tt = np.arange(int(0.8 * sr)) / sr
    sons["impacto"] = (np.sin(2 * np.pi * (60 - 25 * tt) * tt) * np.exp(-5 * tt) + rng.standard_normal(len(tt)) * np.exp(-25 * tt) * 0.3) * 0.9
    out = {}
    for nome, x in sons.items():
        x = np.clip(x / max(1e-6, np.abs(x).max()) * 0.8, -1, 1)
        cam = os.path.join(tmp, f"sfx-{nome}.wav")
        with wave.open(cam, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x * 32767).astype("<i2").tobytes())
        out[nome] = cam
    return out


SONS_AUTOMATICOS = {"dinheiro": "caixa", "sobrou": "caixa", "lucro": "caixa", "lucrar": "caixa", "caixa": "caixa",
                    "whatsapp": "notificacao", "mensagem": "notificacao"}


def mixar(video, eventos, musica, vol_musica, saida, tmp, dur, ganho_final=1.0, seg_final=0.0):
    """Junta voz + efeitos + música de fundo (a música abaixa sozinha quando há voz)."""
    sons = gerar_sons(tmp) if eventos else {}
    ins = ["-i", video]; fc = []; mix = ["[voz]"]
    fc.append("[0:a]asplit=2[voz][sc]")
    for k, (t, nome) in enumerate(eventos):
        ins += ["-i", sons[nome]]
        fc.append(f"[{k + 1}:a]adelay={int(max(0, t) * 1000)}:all=1,volume=0.55,aresample=48000,aformat=channel_layouts=stereo[s{k}]")
        mix.append(f"[s{k}]")
    if musica:
        m = len(eventos) + 1
        ins += ["-stream_loop", "-1", "-i", musica]
        sobe = ""
        if ganho_final != 1.0 and seg_final > 0:  # música mais alta no final (sobe em 1 s)
            t0 = max(0, dur - seg_final)
            sobe = f"volume='1+{ganho_final - 1:.3f}*clip(t-{t0:.2f},0,1)':eval=frame,"
        fc.append(f"[{m}:a]atrim=0:{dur:.2f},afade=t=in:d=1.5,{sobe}afade=t=out:st={max(0, dur - 2.0):.2f}:d=2.0,volume={vol_musica},"
                  f"aresample=48000,aformat=channel_layouts=stereo[mu0];"
                  f"[mu0][sc]sidechaincompress=threshold=0.05:ratio=4:attack=20:release=350[mu]")
        mix.append("[mu]")
    else:
        fc.append("[sc]anullsink")
    fc.append(f"{''.join(mix)}amix=inputs={len(mix)}:duration=first:normalize=0,alimiter=limit=0.95[a]")
    script = os.path.join(tmp, "mix.txt"); open(script, "w").write(";\n".join(fc))
    sh(["ffmpeg", "-y", *ins, "-filter_complex_script", script, "-map", "0:v", "-map", "[a]",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", saida])

# ---------------------------------------------------------------- render
def dims(formato):
    return {"9:16": (1080, 1920), "1:1": (1080, 1080), "16:9": (1920, 1080), "4:5": (1080, 1350)}[formato]


def cortar_e_enquadrar(entrada, trechos, W, H, w0, h0, saida, tmp, vel=1.0):
    # 1) corta e junta numa passada só (select/aselect usa pouca memória, mesmo com muitos trechos)
    expr = "+".join(f"between(t,{a:.3f},{b:.3f})" for a, b in trechos)
    fc = [f"[0:v]fps=30,select='{expr}',setpts=N/FRAME_RATE/TB[vc1];[0:a]aselect='{expr}',asetpts=N/SR/TB[ac1]",
          f"[vc1]setpts=PTS/{vel}[vc];[ac1]atempo={vel}[ac]"]
    # 2) enquadra
    alvo = W / H
    origem = w0 / h0
    if abs(origem - alvo) < 0.02:
        fc.append(f"[vc]scale={W}:{H}:flags=lanczos,setsar=1,fps=30[vo]")
    elif origem > alvo + 0.15:  # deitado em vertical: fundo desfocado + vídeo inteiro no meio
        fc.append(f"[vc]split[f][g];[f]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=30:3,eq=brightness=-0.12[bg];"
                  f"[g]scale={W}:-2:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2*0.85,setsar=1,fps=30[vo]")
    else:  # quase igual: corta o excesso pelo centro
        fc.append(f"[vc]scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},setsar=1,fps=30[vo]")
    # 3) áudio: tira ronco/chiado, comprime de leve e nivela a -14 LUFS
    fc.append("[ac]highpass=f=80,afftdn=nf=-25,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,"
              "loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000[ao]")
    script = os.path.join(tmp, "corte.txt")
    open(script, "w").write(";\n".join(fc))
    sh(["ffmpeg", "-y", "-i", entrada, "-filter_complex_script", script, "-map", "[vo]", "-map", "[ao]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", saida])


def cartao_final(W, H, cta, saida, tmp, dur=3.0, assinatura="RESSIGNIFICAR · TERAPIAS & CONSULTORIAS", logo=None):
    logo = os.path.join(AQUI, "logo.png") if logo is None else logo
    ass = os.path.join(tmp, "cta.ass")
    fs = int(W * 0.058)
    open(ass, "w", encoding="utf-8").write("\n".join([
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0", "", "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: C,Inter Black,{fs},&H00FFFDFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,90,90,0,1",
        f"Style: M,Inter,{int(fs * 0.55)},&H00{GOLD[4:]}{GOLD[2:4]}{GOLD[:2]},&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,2,0,1,0,0,5,90,90,0,1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        f"Dialogue: 0,0:00:00.15,{ts_ass(dur)},C,,0,0,0,,{{\\pos({W // 2},{int(H * 0.56)})\\fad(250,0)}}{esc(cta)}",
        f"Dialogue: 0,0:00:00.40,{ts_ass(dur)},M,,0,0,0,,{{\\pos({W // 2},{int(H * 0.70)})\\fad(250,0)}}{esc(assinatura)}",
    ]) + "\n")
    lw = int(W * 0.22)
    if not logo:  # sem logo (vídeo de cliente): só texto
        sh(["ffmpeg", "-y", "-f", "lavfi", "-i", f"color=c=0x{NAVY}:s={W}x{H}:r=30:d={dur}", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
            "-vf", f"subtitles={ass}", "-t", f"{dur}", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", saida])
        return
    sh(["ffmpeg", "-y", "-f", "lavfi", "-i", f"color=c=0x{NAVY}:s={W}x{H}:r=30:d={dur}",
        "-f", "lavfi", "-i", f"anullsrc=r=48000:cl=stereo", "-loop", "1", "-i", logo,
        "-filter_complex", f"[2:v]scale={lw}:{lw}:flags=lanczos,format=rgba,fade=in:st=0:d=0.3:alpha=1[lg];"
                           f"[0:v][lg]overlay=(W-w)/2:{int(H * 0.36)}-h/2:shortest=1,subtitles={ass}[v]",
        "-map", "[v]", "-map", "1:a", "-t", f"{dur}", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", saida])


def cartao_decisao(W, H, palavra, chamada, saida, tmp, dur=5.0):
    """Tela final só com música: chamada, PALAVRA piscando e seta subindo e descendo (aponta para a resposta)."""
    ass = os.path.join(tmp, "decisao.ass")
    fs = int(min(W * 0.17, W * 1.45 / max(1, len(palavra))))  # palavra longa: letra menor para caber
    ouro = f"&H00{GOLD[4:]}{GOLD[2:4]}{GOLD[:2]}&"
    ev = [f"Dialogue: 0,0:00:00.00,{ts_ass(dur)},T,,0,0,0,,{{\\pos({W // 2},{int(H * 0.30)})\\fad(200,0)}}{esc(chamada)}"]
    t, liga = 0.0, True
    while t < dur:  # pisca: aceso 0,45 s, apagado 0,2 s
        d = 0.45 if liga else 0.2
        if liga:
            ev.append(f"Dialogue: 1,{ts_ass(t)},{ts_ass(min(dur, t + d))},P,,0,0,0,,{{\\pos({W // 2},{int(H * 0.45)})\\1c{ouro}}}{esc(palavra)}")
        t += d; liga = not liga
    seta = "m -38 -150 l 38 -150 l 38 0 l 105 0 l 0 120 l -105 0 l -38 0"
    y1, y2, t, meio = int(H * 0.66), int(H * 0.73), 0.0, 0.35
    while t < dur:  # seta: desce e sobe sem parar
        a0, b0 = (y1, y2) if int(round(t / meio)) % 2 == 0 else (y2, y1)
        ev.append(f"Dialogue: 2,{ts_ass(t)},{ts_ass(min(dur, t + meio))},S,,0,0,0,,"
                  f"{{\\an5\\move({W // 2},{a0},{W // 2},{b0})\\1c&H00FFFDFF&\\bord0\\shad0\\p1}}{seta}{{\\p0}}")
        t += meio
    open(ass, "w", encoding="utf-8").write("\n".join([
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0", "", "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: T,Inter Black,{int(W * 0.07)},&H00FFFDFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,80,80,0,1",
        f"Style: P,Inter Black,{fs},&H00FFFDFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,4,0,1,0,0,5,40,40,0,1",
        "Style: S,Inter,20,&H00FFFDFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", *ev]) + "\n")
    sh(["ffmpeg", "-y", "-f", "lavfi", "-i", f"color=c=0x{NAVY}:s={W}x{H}:r=30:d={dur}",
        "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-vf", f"subtitles={ass}", "-t", f"{dur}",
        "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", saida])


def main():
    ap = argparse.ArgumentParser(description="Agente de edição de vídeos · Ressignificar")
    ap.add_argument("entrada")
    ap.add_argument("--saida")
    ap.add_argument("--gancho", default="")
    ap.add_argument("--cta", default="")
    ap.add_argument("--assinatura", default="RESSIGNIFICAR · TERAPIAS & CONSULTORIAS", help="linha pequena do cartão final")
    ap.add_argument("--logo", default=None, help="logo do cartão final (padrão: logo da Ressignificar; '' = sem logo, p/ vídeo de cliente)")
    ap.add_argument("--final-extra", type=float, default=0, help="segundos extras no fim, só com música: palavra piscando + seta")
    ap.add_argument("--final-palavra", default="QUERO", help="palavra que pisca na tela extra")
    ap.add_argument("--final-chamada", default="Responda agora:", help="frase acima da palavra na tela extra")
    ap.add_argument("--musica-final-ganho", type=float, default=1.0, help="multiplica o volume da música no final (ex.: 1.8)")
    ap.add_argument("--musica-final-seg", type=float, default=7.0, help="quantos segundos finais recebem esse ganho")
    ap.add_argument("--remover", action="append", default=[], help="frase falada que deve sair (pode repetir)")
    ap.add_argument("--formato", default="9:16", choices=["9:16", "1:1", "16:9", "4:5"])
    ap.add_argument("--pausa", type=float, default=0.45, help="pausas maiores que isto (s) são cortadas")
    ap.add_argument("--sem-cortes", action="store_true")
    ap.add_argument("--sem-legenda", action="store_true")
    ap.add_argument("--modelo", default="small", help="tiny|base|small|medium (mais preciso = mais lento)")
    ap.add_argument("--so-transcrever", action="store_true")
    ap.add_argument("--velocidade", type=float, default=1.0, help="ex.: 1.1 ou 1.2")
    ap.add_argument("--cartao", action="append", default=[],
                    help='tela cheia junto com a voz: "frase falada|TEXTO/2ª linha|escuro|0.6" (estilo escuro/claro; último = segundos a mais depois da frase). Cada cartão usa uma transição e um som diferentes')
    ap.add_argument("--som", action="append", default=[], help='"frase falada|caixa" (caixa, notificacao, whoosh, pop, impacto)')
    ap.add_argument("--sem-sons-automaticos", action="store_true", help="não pôr caixa em 'dinheiro'/notificação em 'WhatsApp'")
    ap.add_argument("--musica", help="trilha de fundo (mp3/wav com direito de uso)")
    ap.add_argument("--volume-musica", type=float, default=0.18)
    ap.add_argument("--manter", action="append", default=[],
                    help="trecho do original que NÃO pode ser cortado (palavra que a transcrição não pegou, ex.: 'visse'): 60.3-60.95")
    ap.add_argument("--cortar", action="append", default=[], help="trecho do original a tirar, em segundos: 0-17.0")
    ap.add_argument("--corrigir", action="append", default=[], help='corrige a legenda: "me inscrever=>me escreve"')
    ap.add_argument("--palavras", help="usa este .palavras.json (já revisado) em vez de transcrever de novo")
    ap.add_argument("--retoque", action="store_true", help="IA: parede limpa, fios soltos do cabelo e camisa branca alisada (retoque.py)")
    ap.add_argument("--fundo", help="com --retoque: imagem de fundo (ex.: escritório) no lugar da parede")
    ap.add_argument("--voz", action="store_true", help="aprimorar voz: IA tira eco/ruído (voz.py) + equalização de estúdio")
    ap.add_argument("--max-mb", type=float, default=0, help="reduz a qualidade só o necessário para caber (WhatsApp: 15)")
    a = ap.parse_args()

    saida = a.saida or os.path.splitext(a.entrada)[0] + "-editado.mp4"
    raiz = os.path.splitext(saida)[0]
    w0, h0, dur = probe(a.entrada)
    W, H = dims(a.formato)
    print(f"• entrada {w0}x{h0}, {dur:.1f}s → {W}x{H}")

    if a.palavras:
        palavras = json.load(open(a.palavras, encoding="utf-8"))
    else:
        print("• transcrevendo…")
        palavras = transcrever(a.entrada, a.modelo)
        json.dump(palavras, open(raiz + ".palavras.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    for c in a.corrigir:  # troca na legenda, mantendo o tempo das palavras
        de, para = [x.split() for x in c.split("=>")]
        toks = [norm(p["w"]) for p in palavras]
        alvo = [norm(x) for x in de]
        for i in range(len(toks) - len(alvo) + 1):
            if toks[i:i + len(alvo)] == alvo:
                grupo = palavras[i:i + len(alvo)]
                pont = re.search(r"[.,!?…]+$", grupo[-1]["w"])
                a0, b0 = grupo[0]["a"], grupo[-1]["b"]
                passo = (b0 - a0) / len(para)
                novas_p = [{"w": w, "a": round(a0 + k * passo, 3), "b": round(a0 + (k + 1) * passo, 3)} for k, w in enumerate(para)]
                if pont and not re.search(r"[.,!?…]$", novas_p[-1]["w"]): novas_p[-1]["w"] += pont.group()
                palavras[i:i + len(alvo)] = novas_p
                toks = [norm(p["w"]) for p in palavras]
    open(raiz + ".txt", "w", encoding="utf-8").write(" ".join(p["w"] for p in palavras) + "\n")
    if a.so_transcrever:
        gerar_srt(palavras, raiz + ".srt")
        print(f"✓ transcrição em {raiz}.txt e {raiz}.srt")
        return

    marcar_remocoes(palavras, a.remover)
    for c in a.cortar:
        x, y = [float(v) for v in c.split("-")]
        for p in palavras:
            if p["a"] >= x - 0.05 and p["b"] <= y + 0.05:
                p["sai"] = True
    trechos = [(0.0, dur)] if a.sem_cortes else trechos_mantidos(palavras, dur, a.pausa)
    if not a.sem_cortes:
        trechos = tirar_silencios(trechos, silencios(a.entrada, a.pausa + 0.25))
        if a.manter:  # devolve trechos que o corte automático comeu e junta com os vizinhos
            juntos = sorted(list(trechos) + [tuple(float(v) for v in m.split("-")) for m in a.manter])
            trechos = [list(juntos[0])]
            for x, y in juntos[1:]:
                if x <= trechos[-1][1] + 0.08:
                    trechos[-1][1] = max(trechos[-1][1], y)
                else:
                    trechos.append([x, y])
            trechos = [tuple(t) for t in trechos]
        for c in a.cortar:  # o corte manual vale para imagem e som, mesmo no meio de uma palavra "esticada"
            x, y = [float(v) for v in c.split("-")]
            trechos = tirar_silencios(trechos, [(x, y)], folga=0)
    novas, nova_dur = remapear(palavras, trechos) if not a.sem_cortes else ([p for p in palavras if not p.get("sai")], dur)
    json.dump({"duracao_original": round(dur, 2), "duracao_editada": round(nova_dur, 2),
               "trechos_mantidos": [[round(x, 2), round(y, 2)] for x, y in trechos],
               "palavras_removidas": [p["w"] + f" @{p['a']:.1f}s" for p in palavras if p.get("sai")]},
              open(raiz + ".cortes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if a.velocidade != 1.0:
        novas = [{"w": p["w"], "a": p["a"] / a.velocidade, "b": p["b"] / a.velocidade} for p in novas]
        nova_dur /= a.velocidade
    print(f"• {len(trechos)} trechos mantidos · {dur:.1f}s → {nova_dur:.1f}s")
    cartoes, eventos = [], []
    for c in a.cartao:
        f = (c.split("|") + ["", "", "escuro", "2.5"])[:4]
        t = achar_frase(novas, f[0])
        if not t:
            print(f"  ! cartão: não achei a frase \"{f[0]}\" na fala"); continue
        tr = TRANSICOES[len(cartoes) % len(TRANSICOES)]
        extra = float(f[3] or 0.6)  # quanto o cartão fica depois que a frase termina
        prox = next((p["a"] for p in novas if p["a"] > t[1] + 0.02), t[1] + extra)
        fim_c = max(t[1] + 0.15, min(t[1] + extra, prox - 0.05))  # nunca cobre a frase seguinte
        cartoes.append({"a": max(0, t[0] - 0.06), "b": fim_c, "texto": f[1] or f[0], "estilo": f[2] or "escuro", "transicao": tr})
        eventos.append((max(0, t[0] - 0.12), SOM_DA_TRANSICAO[tr]))
    for c in a.som:
        f, nome = c.split("|")
        t = achar_frase(novas, f)
        if t: eventos.append((t[0], nome.strip()))
        else: print(f"  ! som: não achei a frase \"{f}\"")
    if not a.sem_sons_automaticos:
        usados = set()
        for p in novas:
            k = norm(p["w"])
            if k in SONS_AUTOMATICOS and k not in usados:
                usados.add(k); eventos.append((p["a"], SONS_AUTOMATICOS[k]))

    with tempfile.TemporaryDirectory() as tmp:
        base = os.path.join(tmp, "base.mp4")
        print("• cortando, enquadrando e tratando o áudio…")
        chave = json.dumps({"e": os.path.abspath(a.entrada), "t": [[round(x, 3), round(y, 3)] for x, y in trechos],
                            "v": a.velocidade, "f": a.formato, "r": a.retoque, "fundo": a.fundo})
        cache, cache_k = raiz + ".base.mp4", raiz + ".base.json"
        if os.path.exists(cache) and os.path.exists(cache_k) and open(cache_k).read() == chave:
            print("• reaproveitando corte/retoque já feito (mesmos trechos)")
            base = cache
        else:
            cortar_e_enquadrar(a.entrada, trechos, W, H, w0, h0, base, tmp, a.velocidade)
            if a.retoque:
                print("• retoque com IA (parede, cabelo, camisa)… leva uns 15 min por minuto de vídeo")
                ret = os.path.join(tmp, "retocado.mp4")
                subprocess.run([sys.executable, os.path.join(AQUI, "retoque.py"), base, ret] + (["--fundo", a.fundo] if a.fundo else []), check=True)
                base = ret
            import shutil
            shutil.copy(base, cache); open(cache_k, "w").write(chave)
        if a.voz:
            limpa = raiz + ".voz.wav"
            if not os.path.exists(limpa):
                print("• aprimorando a voz com IA (eco e ruído)…")
                subprocess.run([sys.executable, os.path.join(AQUI, "voz.py"), a.entrada, limpa], check=True)
            expr = "+".join(f"between(t,{x:.3f},{y:.3f})" for x, y in trechos)
            eq = ("highpass=f=75,"
                  "equalizer=f=140:t=q:w=1:g=2.5,"      # corpo/calor
                  "equalizer=f=380:t=q:w=1.2:g=-2.5,"   # tira o "embolado" da sala
                  "equalizer=f=3200:t=q:w=1:g=3,"       # presença/clareza
                  "highshelf=f=9000:g=2,"               # brilho
                  "deesser=i=0.35,"                     # suaviza o "s"
                  "acompressor=threshold=-22dB:ratio=3.5:attack=4:release=90:makeup=2,"
                  "loudnorm=I=-14:TP=-1.5:LRA=7")
            com_voz = os.path.join(tmp, "base-voz.mp4")
            sh(["ffmpeg", "-y", "-i", base, "-i", limpa, "-filter_complex",
                f"[1:a]aselect='{expr}',asetpts=N/SR/TB,atempo={a.velocidade},{eq},aresample=48000,aformat=channel_layouts=stereo[a]",
                "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", com_voz])
            base = com_voz
        ass = os.path.join(tmp, "leg.ass")
        gerar_ass(novas, W, H, a.gancho, nova_dur, ass, legenda=not a.sem_legenda, cartoes=cartoes)
        gerar_srt(novas, raiz + ".srt")
        corpo = os.path.join(tmp, "corpo.mp4")
        print("• legenda e gancho…")
        sh(["ffmpeg", "-y", "-i", base, "-vf", f"subtitles={ass}", "-c:v", "libx264", "-preset", "medium", "-crf", "19",
            "-pix_fmt", "yuv420p", "-c:a", "copy", corpo])
        if a.cta:
            print("• cartão final…")
            fim = os.path.join(tmp, "fim.mp4")
            cartao_final(W, H, a.cta, fim, tmp, assinatura=a.assinatura, logo=a.logo)
            partes = [corpo, fim]
            if a.final_extra > 0:
                extra = os.path.join(tmp, "decisao.mp4")
                cartao_decisao(W, H, a.final_palavra, a.final_chamada, extra, tmp, a.final_extra)
                partes.append(extra)
            junto = os.path.join(tmp, "junto.mp4")
            ent = [x for p in partes for x in ("-i", p)]
            sh(["ffmpeg", "-y", *ent, "-filter_complex",
                "".join(f"[{k}:v][{k}:a]" for k in range(len(partes))) + f"concat=n={len(partes)}:v=1:a=1[v][a]", "-map", "[v]", "-map", "[a]",
                "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", junto])
            corpo = junto
        if eventos or a.musica:  # a música segue por baixo do cartão final
            print(f"• {len(eventos)} efeitos sonoros" + (" + música de fundo" if a.musica else "") + "…")
            total = float(json.loads(sh(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", corpo]))["format"]["duration"])
            mixado = os.path.join(tmp, "mix.mp4")
            mixar(corpo, sorted(eventos), a.musica, a.volume_musica, mixado, tmp, total, a.musica_final_ganho, a.musica_final_seg)
            corpo = mixado
        sh(["ffmpeg", "-y", "-i", corpo, "-c", "copy", "-movflags", "+faststart", saida])
    if a.max_mb and os.path.getsize(saida) > a.max_mb * 1e6:
        d = float(json.loads(sh(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", saida]))["format"]["duration"])
        kbps = int(a.max_mb * 8e3 * 0.93 / d - 128)
        print(f"• reduzindo para caber em {a.max_mb:.0f} MB ({kbps} kbps)…")
        tmpf = saida + ".tmp.mp4"
        sh(["ffmpeg", "-y", "-i", saida, "-c:v", "libx264", "-preset", "slow", "-b:v", f"{kbps}k", "-maxrate", f"{int(kbps * 1.3)}k",
            "-bufsize", f"{kbps * 2}k", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", tmpf])
        os.replace(tmpf, saida)
    print(f"✓ pronto: {saida} ({os.path.getsize(saida) / 1e6:.1f} MB)\n  legenda: {raiz}.srt · transcrição: {raiz}.txt · cortes: {raiz}.cortes.json")


if __name__ == "__main__":
    main()
