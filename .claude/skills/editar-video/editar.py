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


def remapear(palavras, trechos):
    """Leva o tempo de cada palavra mantida para a linha do tempo já cortada."""
    novo, base = [], 0.0
    for a, b in trechos:
        for p in palavras:
            if not p.get("sai") and p["a"] >= a - 1e-3 and p["b"] <= b + 1e-3:
                novo.append({"w": p["w"], "a": base + p["a"] - a, "b": base + p["b"] - a})
        base += b - a
    return novo, base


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
    for c in cartoes:  # tela cheia: escuro (fundo marinho, letra branca/dourada) ou claro (fundo branco, letra azul)
        claro = c.get("estilo") == "claro"
        fundo = "&H00F8FDFF&" if claro else f"&H00{NAVY[4:]}{NAVY[2:4]}{NAVY[:2]}&"
        letra = f"&H00{NAVY[4:]}{NAVY[2:4]}{NAVY[:2]}&" if claro else "&H00FFFFFF&"
        a0, b0 = c["a"], c["a"] + c.get("dur", 2.5)
        linhas.append(f"Dialogue: 3,{ts_ass(a0)},{ts_ass(b0)},Leg,,0,0,0,,{{\\an7\\pos(0,0)\\bord0\\shad0\\1c{fundo}\\fad(120,180)\\p1}}m 0 0 l {W} 0 {W} {H} 0 {H}{{\\p0}}")
        txt = esc(c["texto"]).replace("/", "\\N")
        linhas.append(f"Dialogue: 4,{ts_ass(a0)},{ts_ass(b0)},Leg,,0,0,0,,{{\\an5\\pos({W // 2},{H // 2})\\bord0\\shad0\\fs{int(W * 0.095)}\\1c{letra}\\fad(120,180)\\fscx90\\fscy90\\t(0,220,\\fscx100\\fscy100)}}{txt.upper()}")
    if legenda:
        for bl in blocos(palavras):
            fim_bloco = bl[-1]["b"] + 0.05
            for i, p in enumerate(bl):
                ini = p["a"] if i else bl[0]["a"]
                fim = bl[i + 1]["a"] if i + 1 < len(bl) else fim_bloco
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


def mixar(video, eventos, musica, vol_musica, saida, tmp, dur):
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
        fc.append(f"[{m}:a]atrim=0:{dur:.2f},afade=t=in:d=1.5,afade=t=out:st={max(0, dur - 2.5):.2f}:d=2.5,volume={vol_musica},"
                  f"aresample=48000,aformat=channel_layouts=stereo[mu0];"
                  f"[mu0][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[mu]")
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
    # 1) corta e junta (trim + concat é preciso no quadro e no áudio)
    partes, fc = [], []
    for i, (a, b) in enumerate(trechos):
        fc.append(f"[0:v]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS[v{i}];[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[a{i}]")
        partes.append(f"[v{i}][a{i}]")
    fc.append(f"{''.join(partes)}concat=n={len(trechos)}:v=1:a=1[vc0][ac0]")
    fc.append(f"[vc0]setpts=PTS/{vel}[vc];[ac0]atempo={vel}[ac]")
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


def cartao_final(W, H, cta, saida, tmp, dur=3.0):
    logo = os.path.join(AQUI, "logo.png")
    ass = os.path.join(tmp, "cta.ass")
    fs = int(W * 0.058)
    open(ass, "w", encoding="utf-8").write("\n".join([
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0", "", "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: C,Inter Black,{fs},&H00FFFDFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,90,90,0,1",
        f"Style: M,Inter,{int(fs * 0.55)},&H00{GOLD[4:]}{GOLD[2:4]}{GOLD[:2]},&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,2,0,1,0,0,5,90,90,0,1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        f"Dialogue: 0,0:00:00.15,{ts_ass(dur)},C,,0,0,0,,{{\\pos({W // 2},{int(H * 0.56)})\\fad(250,0)}}{esc(cta)}",
        f"Dialogue: 0,0:00:00.40,{ts_ass(dur)},M,,0,0,0,,{{\\pos({W // 2},{int(H * 0.70)})\\fad(250,0)}}RESSIGNIFICAR · TERAPIAS & CONSULTORIAS",
    ]) + "\n")
    lw = int(W * 0.22)
    sh(["ffmpeg", "-y", "-f", "lavfi", "-i", f"color=c=0x{NAVY}:s={W}x{H}:r=30:d={dur}",
        "-f", "lavfi", "-i", f"anullsrc=r=48000:cl=stereo", "-loop", "1", "-i", logo,
        "-filter_complex", f"[2:v]scale={lw}:{lw}:flags=lanczos,format=rgba,fade=in:st=0:d=0.3:alpha=1[lg];"
                           f"[0:v][lg]overlay=(W-w)/2:{int(H * 0.36)}-h/2:shortest=1,subtitles={ass}[v]",
        "-map", "[v]", "-map", "1:a", "-t", f"{dur}", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", saida])


def main():
    ap = argparse.ArgumentParser(description="Agente de edição de vídeos · Ressignificar")
    ap.add_argument("entrada")
    ap.add_argument("--saida")
    ap.add_argument("--gancho", default="")
    ap.add_argument("--cta", default="")
    ap.add_argument("--remover", action="append", default=[], help="frase falada que deve sair (pode repetir)")
    ap.add_argument("--formato", default="9:16", choices=["9:16", "1:1", "16:9", "4:5"])
    ap.add_argument("--pausa", type=float, default=0.45, help="pausas maiores que isto (s) são cortadas")
    ap.add_argument("--sem-cortes", action="store_true")
    ap.add_argument("--sem-legenda", action="store_true")
    ap.add_argument("--modelo", default="small", help="tiny|base|small|medium (mais preciso = mais lento)")
    ap.add_argument("--so-transcrever", action="store_true")
    ap.add_argument("--velocidade", type=float, default=1.0, help="ex.: 1.1 ou 1.2")
    ap.add_argument("--cartao", action="append", default=[],
                    help='tela cheia quando a frase for falada: "frase falada|TEXTO/2ª linha|escuro|2.5" (estilo escuro ou claro)')
    ap.add_argument("--som", action="append", default=[], help='"frase falada|caixa" (caixa, notificacao, whoosh, pop, impacto)')
    ap.add_argument("--sem-sons-automaticos", action="store_true", help="não pôr caixa em 'dinheiro'/notificação em 'WhatsApp'")
    ap.add_argument("--musica", help="trilha de fundo (mp3/wav com direito de uso)")
    ap.add_argument("--volume-musica", type=float, default=0.18)
    a = ap.parse_args()

    saida = a.saida or os.path.splitext(a.entrada)[0] + "-editado.mp4"
    raiz = os.path.splitext(saida)[0]
    w0, h0, dur = probe(a.entrada)
    W, H = dims(a.formato)
    print(f"• entrada {w0}x{h0}, {dur:.1f}s → {W}x{H}")

    print("• transcrevendo…")
    palavras = transcrever(a.entrada, a.modelo)
    open(raiz + ".txt", "w", encoding="utf-8").write(" ".join(p["w"] for p in palavras) + "\n")
    if a.so_transcrever:
        gerar_srt(palavras, raiz + ".srt")
        print(f"✓ transcrição em {raiz}.txt e {raiz}.srt")
        return

    marcar_remocoes(palavras, a.remover)
    trechos = [(0.0, dur)] if a.sem_cortes else trechos_mantidos(palavras, dur, a.pausa)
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
        cartoes.append({"a": t[1] + 0.05, "texto": f[1] or f[0], "estilo": f[2] or "escuro", "dur": float(f[3] or 2.5)})
        eventos.append((t[1] - 0.15, "whoosh"))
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
        cortar_e_enquadrar(a.entrada, trechos, W, H, w0, h0, base, tmp, a.velocidade)
        ass = os.path.join(tmp, "leg.ass")
        gerar_ass(novas, W, H, a.gancho, nova_dur, ass, legenda=not a.sem_legenda, cartoes=cartoes)
        gerar_srt(novas, raiz + ".srt")
        corpo = os.path.join(tmp, "corpo.mp4")
        print("• legenda e gancho…")
        sh(["ffmpeg", "-y", "-i", base, "-vf", f"subtitles={ass}", "-c:v", "libx264", "-preset", "medium", "-crf", "19",
            "-pix_fmt", "yuv420p", "-c:a", "copy", corpo])
        if eventos or a.musica:
            print(f"• {len(eventos)} efeitos sonoros" + (" + música de fundo" if a.musica else "") + "…")
            mixado = os.path.join(tmp, "mix.mp4")
            mixar(corpo, sorted(eventos), a.musica, a.volume_musica, mixado, tmp, nova_dur)
            corpo = mixado
        if a.cta:
            print("• cartão final…")
            fim = os.path.join(tmp, "fim.mp4")
            cartao_final(W, H, a.cta, fim, tmp)
            sh(["ffmpeg", "-y", "-i", corpo, "-i", fim, "-filter_complex",
                "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]", "-map", "[v]", "-map", "[a]",
                "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", saida])
        else:
            sh(["ffmpeg", "-y", "-i", corpo, "-c", "copy", "-movflags", "+faststart", saida])
    print(f"✓ pronto: {saida}\n  legenda: {raiz}.srt · transcrição: {raiz}.txt · cortes: {raiz}.cortes.json")


if __name__ == "__main__":
    main()
