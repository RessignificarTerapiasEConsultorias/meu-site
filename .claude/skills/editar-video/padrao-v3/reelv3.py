#!/usr/bin/env python3
"""
PADRÃO v3 DE REELS (aprovado pelo Mauricio em 15/12/2026, reel "Líder exausto").

Uso:  python3 reelv3.py config.json            -> gera a prévia final (pasta do config / saida)
      python3 reelv3.py config.json --teste 0 3.5 20   -> só quadros de teste (tst_*.jpg), sem render completo
      python3 reelv3.py config.json --dados    -> só recalcula legendas/tempos (rápido) e imprime

O que o padrão faz (ver SKILL.md, seção "Padrão v3"):
- 1080x1920, fala em 1.1x sem mudar o tom (rubberband), voz limpa de eco (DeepFilterNet, voz.py) com brilho
  (presença 4,5 kHz, agudos), -16 LUFS; parede limpa (delogo nos pontinhos); crop na base quando pedir.
- Cortes: trechos removidos à mão (tomadas ruins) + silêncios > 0,22 s apertados (0,14 s; 0,21 s no fim de frase),
  medidos na voz limpa (o eco da sala não engana o detector). +0,4 s de respiro no fim com fade.
- Câmera alterna 2 enquadramentos a cada <= 2,4 s; apoios (B-roll) no assunto certo.
- Transições com desfoque de movimento entre câmera e apoio e no card (whip, zoom, slide), sob o texto,
  com whoosh cravado na troca.
- SFX discretos: impacto, caixa (ka-ching), pop (itens 1-2-3), notificação. Trilha da série ~23 dB abaixo
  da voz, ducking, 2 pausas secas (music drop).
- Texto cinético: gancho com linhas de lados diferentes; legendas que deslizam (2 linhas = esquerda/direita);
  etiquetas que caem; Card Clímax com 4 blocos (cima/baixo/esquerda/direita) no ritmo da fala, segurando até a
  última palavra; uma só cor dourada (#d4af37) por tela.
"""
import json, os, re, subprocess, sys, wave
import numpy as np, cv2

AQUI = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import whoosh  # noqa: E402

S = 1.1; FPS = 30; SR = 48000; W, HH = 1080, 1920
cfg = json.load(open(sys.argv[1])); os.chdir(os.path.dirname(os.path.abspath(sys.argv[1])))
ARGS = sys.argv[2:]
SRC = cfg['bruto']; NOME = cfg['saida']
run = lambda *a: subprocess.run(a, check=True)

# ---------------------------------------------------------------- voz limpa e palavras
if not os.path.exists('limpa.wav'):
    run('python3', os.path.join(SKILL, 'voz.py'), SRC, 'limpa.wav')
pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'limpa.wav', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
A = np.frombuffer(pcm, np.float32)
db = np.array([20 * np.log10(np.sqrt((A[i:i + 480] ** 2).mean()) + 1e-9) for i in range(0, len(A) - 480, 480)])
voz_ok = db > -40

def fala(t0, t1):
    """primeiro instante com voz entre t0 e t1 (tempos do bruto)"""
    i = int(t0 * 100)
    while i < int(t1 * 100) and i < len(voz_ok) and not voz_ok[i]: i += 1
    return i / 100

W0 = json.load(open(cfg.get('palavras', 'jan/b.json')))
fix = {int(k): v for k, v in cfg.get('corrige', {}).items()}
P = []
for i, w in enumerate(W0):
    t = fix.get(i, w['w'])
    if t is None: continue
    P.append({'w': t, 'a': w['a'], 'b': w['b']})
for w, a, b in cfg.get('insere', []): P.append({'w': w, 'a': a, 'b': b})
P.sort(key=lambda w: w['a'])

# ---------------------------------------------------------------- cortes
dur_src = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', SRC], capture_output=True, text=True).stdout)
ini, fim = cfg.get('inicio', 0.0), cfg.get('fim', dur_src)
manter = [[ini, fim]]
for a, b in sorted(cfg.get('remover', [])):
    novo = []
    for x, y in manter:
        if b <= x or a >= y: novo.append([x, y]); continue
        if a > x: novo.append([x, a])
        if b < y: novo.append([b, y])
    manter = novo
fala_ok = db > -45
cortes = []
for a, b in manter:
    i0, i1 = int(a * 100), int(b * 100); m = fala_ok[i0:i1]
    segs = []; s0 = None
    for k, v in enumerate(m):
        if v and s0 is None: s0 = k
        if not v and s0 is not None: segs.append([s0, k]); s0 = None
    if s0 is not None: segs.append([s0, len(m)])
    if not segs: continue
    out = [segs[0][:]]
    for x0, x1 in segs[1:]:
        if x0 - out[-1][1] > 22: out.append([x0, x1])
        else: out[-1][1] = x1
    for j, (x0, x1) in enumerate(out):
        fimf = any(w['w'][-1] in '.?!' and abs(w['b'] - (i0 + x1) / 100) < 0.45 for w in P)
        pos = 16 if (fimf or j == len(out) - 1) else 9
        cortes.append([round((i0 + max(0, x0 - 5)) / 100, 2), round((i0 + min(len(m), x1 + pos)) / 100, 2)])
cortes = sorted(cortes + [list(x) for x in cfg.get('manter', [])])
C = []
for a, b in cortes:
    if C and a - C[-1][1] < 0.02: C[-1][1] = max(C[-1][1], b)
    else: C.append([a, b])
C[-1][1] = round(min(C[-1][1] + cfg.get('respiro', 0.40), dur_src - 0.05), 2)   # respiro final
# palavras que caíram fora dos cortes saem da legenda
def dentro(w):
    k = sum(max(0, min(b, w['b']) - max(a, w['a'])) for a, b in C)
    return k >= 0.35 * max(0.05, w['b'] - w['a']) or any(a <= (w['a'] + w['b']) / 2 <= b for a, b in C)
P = [w for w in P if dentro(w)]
def mapa(t):
    o = 0
    for a, b in C:
        if t < a: return o
        if t <= b: return o + (t - a)
        o += b - a
    return o
T = lambda t: round(mapa(t) / S, 3)
TOT1 = sum(b - a for a, b in C); NF = int(round(TOT1 * FPS)); TOT = round(NF / FPS / S, 3)
print(f'cortes {len(C)} · {TOT1:.2f} s a 1x -> {TOT} s a 1.1x')

# ---------------------------------------------------------------- legendas, etiquetas, card, efeitos
QUEBRA = set(cfg.get('quebra_depois', [])); INTEIRAS = [g.split() for g in cfg.get('inteiras', [])]
def tam(n): return {1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [3, 2, 2], 8: [3, 3, 2]}.get(n) or ([3] + tam(n - 3))
GR = []; fr_ = 0
for k, w in enumerate(P):
    fr_ += 1
    if w['w'] in QUEBRA or w['w'][-1] in '.?!:,' or k + 1 == len(P) or P[k + 1]['a'] - w['b'] > 0.6:
        GR += tam(fr_); fr_ = 0
KEY = {k.lower() for k in cfg.get('destaques', [])}
g = []; i = 0
for n in GR:
    ws = P[i:i + n]; i += n
    h = ' '.join(f'<i data-t="{mapa(w["a"]) / S:.3f}"' + (' class="k"' if w['w'].lower().strip('.,?!:;') in KEY else '') + f'>{w["w"]}</i>' for w in ws)
    a0 = round(mapa(ws[0]['a']) / S - 0.04, 3)
    if [w['w'] for w in ws] in INTEIRAS:
        a0 = round(mapa(ws[0]['a']) / S - 0.06, 3); h = re.sub(r'data-t="[\d.]+"', f'data-t="{a0:.3f}"', h)
    g.append([a0, round(mapa(ws[-1]['b']) / S, 3), h])
for k in range(len(g)):
    nx = g[k + 1][0] if k + 1 < len(g) else g[k][1] + 0.6
    g[k][1] = round(nx - 0.02 if nx - g[k][1] < 0.6 else g[k][1] + 0.3, 3)
ETQ = cfg['etiquetas']
ET = [[T(t), T(ETQ[k + 1][0]) if k + 1 < len(ETQ) else TOT, txt] for k, (t, txt) in enumerate(ETQ)]
cd = cfg['card']  # {"de":t, "ate":t, "blocos":[[texto, direção, t0, t1], ...]}
CARD = [T(cd['de']), T(cd['ate'])]
D = {'g': g, 'et': ET, 'gancho': [0, round(T(cfg['gancho_ate']) + 0.08, 3), cfg['gancho']],
     'card': [CARD[0], CARD[1], [[b[0], b[1], T(fala(b[2], b[3]))] for b in cd['blocos']]],
     'esc': [[T(a), T(b)] for a, b in cfg.get('sem_etiqueta', [])]}
open('D.js', 'w').write('window.D=' + json.dumps(D, ensure_ascii=False) + ';')
SFX = [[s[0], T(fala(s[1], s[2]))] for s in cfg.get('sfx', [])]
MUDO = [[T(fala(m[0], m[1])) - 0.04, T(fala(m[2], m[3]))] if len(m) == 4 else [T(m[0]), T(m[1])] for m in cfg.get('pausas', [])]
if '--dados' in ARGS or '--teste' in ARGS:
    for x in g: print(x[0], x[1], re.sub('<[^>]+>', '', x[2]))
    print('ET', ET); print('card', D['card']); print('sfx', SFX); print('pausas', MUDO)
if '--dados' in ARGS: sys.exit()

# ---------------------------------------------------------------- áudio 1x (voz limpa + brilho)
EQ = ('highpass=f=75,equalizer=f=140:t=q:w=1:g=2.5,equalizer=f=380:t=q:w=1.2:g=-2.5,equalizer=f=3200:t=q:w=1:g=3,'
      'equalizer=f=4500:t=q:w=1.2:g=2.5,highshelf=f=8500:g=2.5,deesser=i=0.45:m=0.6,acompressor=threshold=-22dB:ratio=3.5:attack=4:release=90:makeup=2')
fl = [f'[0:a]aformat=channel_layouts=mono,atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={b - a - 0.015:.3f}:d=0.015[a{k}]' for k, (a, b) in enumerate(C)]
fl = ';'.join(fl) + ';' + ''.join(f'[a{k}]' for k in range(len(C))) + f'concat=n={len(C)}:v=0:a=1,{EQ}[o]'
run('ffmpeg', '-v', 'error', '-y', '-i', 'limpa.wav', '-filter_complex', fl, '-map', '[o]', '-ar', str(SR), '-ac', '1', 'voz1x.wav')

# ---------------------------------------------------------------- plano de imagem
fr = lambda t: int(round(mapa(t) * FPS))
inicios = sorted({fr(w['a']) for w in P})
ev = []  # (f0, f1, modo, parâmetro)
for b in cfg.get('apoios', []):   # [t0, t1, arquivo_ou_nome, cx, inicio_no_clipe]
    ev.append((fr(b[0]), fr(b[1]), 'br', b[2:]))
ev.append((fr(cd['de']), fr(cd['ate']), 'card', None))
ev.sort()
pecas = []; cur = 0; var = 0
CAM_MAX = int(cfg.get('camera_max', 2.4) * S * FPS)
def cams(a, b):
    global var
    n = max(1, int(np.ceil((b - a) / CAM_MAX))); cortes_c = [a]
    for k in range(1, n):
        alvo = a + (b - a) * k / n
        perto = [x for x in inicios if a + 20 < x < b - 20]
        cortes_c.append(min(perto, key=lambda x: abs(x - alvo)) if perto else int(alvo))
    cortes_c.append(b); cortes_c = sorted(set(cortes_c))
    for x, y in zip(cortes_c, cortes_c[1:]):
        if y > x: pecas.append((x, y, 'cam', var % 2)); var += 1
for f0, f1, m, p in ev:
    if f0 > cur: cams(cur, f0)
    pecas.append((max(f0, cur), f1, m, p)); cur = f1
if cur < NF: cams(cur, NF)

H = 6
def tempo_src(j):
    j = min(max(j, 0), NF - 1); tt = j / FPS; o = 0
    for a, b in C:
        if tt < o + (b - a): return a + (tt - o)
        o += b - a
    return C[-1][1]
DEL = ','.join(f'delogo=x={x}:y={y}:w={w}:h={h}' for x, y, w, h in cfg.get('pontinhos', []))
ZB = cfg.get('zoom_base', 1.0)
def acha(n):
    if os.path.isabs(n) and os.path.exists(n): return n
    for d in cfg.get('pastas_apoio', []):
        r = subprocess.run(['bash', '-c', f'ls {d}/*{n}*.mp4 2>/dev/null | head -1'], capture_output=True, text=True).stdout.strip()
        if r: return r
    raise SystemExit(f'apoio não encontrado: {n}')
info = []
os.makedirs('c', exist_ok=True)
for k, (f0, f1, modo, p) in enumerate(pecas):
    a0, a1 = f0 - H, f1 + H; n = a1 - a0; out = f'c/{k:02d}.mkv'; info.append((f0, f1, modo, out, a0))
    if ('--teste' in ARGS or '--so-texto' in ARGS) and os.path.exists('base1x.mkv'): continue
    if '--reusar' in ARGS and os.path.exists(out): continue   # refaz só as peças apagadas
    if modo == 'cam':
        ts = [tempo_src(j) for j in range(a0, a1)]
        segs = []; s0 = ts[0]; pr = ts[0]
        for x in ts[1:]:
            if abs(x - pr - 1 / FPS) > 0.02: segs.append((s0, pr)); s0 = x
            pr = x
        segs.append((s0, pr))
        z = ZB * (1.0 if p == 0 else 1.14); cw, ch = W / z, HH / z; x0 = (W - cw) / 2
        parts = ';'.join(f'[0:v]trim={a:.4f}:{b + 1 / FPS:.4f},setpts=PTS-STARTPTS[s{i}]' for i, (a, b) in enumerate(segs))
        vf = (parts + ';' + ''.join(f'[s{i}]' for i in range(len(segs))) + f'concat=n={len(segs)}:v=1:a=0,fps={FPS},'
              + (DEL + ',' if DEL else '') + f'crop={cw:.0f}:{ch:.0f}:{x0:.0f}:0,scale={W}:{HH}:flags=lanczos,setsar=1,'
              f'tpad=stop_mode=clone:stop_duration=1,trim=end_frame={n}[v]')
        run('ffmpeg', '-v', 'error', '-y', '-i', SRC, '-filter_complex', vf, '-map', '[v]', '-frames:v', str(n), '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', out)
    elif modo == 'br':
        nm, cx, ss = p; f = acha(nm)
        w_, h_ = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.split(',')[:2])
        if w_ * 16 >= h_ * 9 * 1.01:
            cw = round(h_ * 9 / 16); x0 = min(max(cx - cw / 2, 0), w_ - cw); crop = f'crop={cw}:{h_}:{x0:.0f}:0,'
        else: crop = ''
        vf = f'fps={FPS},{crop}scale={W}:{HH}:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=2'
        run('ffmpeg', '-v', 'error', '-y', '-ss', str(max(0, ss - H / FPS)), '-i', f, '-vf', vf, '-frames:v', str(n), '-an', '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', out)
    else:
        run('ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'color=c=0x0f172a:s={W}x{HH}:r={FPS}', '-frames:v', str(n), '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', out)
TIPOS = ['whipE', 'zoomIn', 'sobe', 'whipD', 'zoomOut', 'desce']
TR = []
for k in range(1, len(info)):
    ma, mb = info[k - 1][2], info[k][2]
    if 'br' in (ma, mb) or 'card' in (ma, mb):
        TR.append((info[k][0], 'zoomIn' if 'card' in (ma, mb) else TIPOS[len(TR) % len(TIPOS)]))

# ---------------------------------------------------------------- transições (desfoque de movimento) -> base1x.mkv
FB = W * HH * 3; hT = 5
ez = lambda x: x * x * (3 - 2 * x)
def borra_linha(img, L, horiz):
    L = int(L)
    if L < 3: return img
    k = np.full((1, L) if horiz else (L, 1), 1.0 / L, np.float32)
    return cv2.filter2D(img, -1, k, borderType=cv2.BORDER_REFLECT)
def escala(img, s):
    if abs(s - 1) < 1e-3: return img
    M = cv2.getRotationMatrix2D((W / 2, HH / 2), 0, s)
    return cv2.warpAffine(img, M, (W, HH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def zoom_borrado(img, s, forca):
    acc = np.zeros_like(img, np.float32)
    for i in range(5): acc += escala(img, s * (1 + forca * i / 5)).astype(np.float32)
    return (acc / 5).astype(np.uint8)
def transicao(Aq, Bq, p, tp):
    e = ez(p); vel = np.sin(np.pi * p)
    if tp in ('whipE', 'whipD', 'sobe', 'desce'):
        horiz = tp in ('whipE', 'whipD'); sg = -1 if tp in ('whipE', 'sobe') else 1
        Dm = W if horiz else HH; off = int(e * Dm); ax = 1 if horiz else 0
        ra = np.roll(Aq, sg * off, axis=ax); rb = np.roll(Bq, sg * off - sg * Dm, axis=ax)
        mask = np.zeros(Dm, bool)
        if sg < 0: mask[:max(0, Dm - off)] = True
        else: mask[min(Dm, off):] = True
        out = np.where(mask[None, :, None] if horiz else mask[:, None, None], ra, rb)
        return borra_linha(out, 1 + vel * (150 if horiz else 220), horiz)
    q1 = ez(min(1, p / 0.5)); q2 = ez(max(0, (p - 0.5) / 0.5))
    sa, sb = (1 + 0.6 * q1, 1.15 - 0.15 * q2) if tp == 'zoomIn' else (1 + 0.15 * q1, 1.6 - 0.6 * q2)
    m = float(np.clip((p - 0.42) / 0.16, 0, 1))
    fa = zoom_borrado(Aq, sa, 0.20 * vel) if m < 1 else None
    fb = zoom_borrado(Bq, sb, -0.20 * vel) if m > 0 else None
    if fa is None: return fb
    if fb is None: return fa
    return cv2.addWeighted(fa, 1 - m, fb, m, 0)
class Leitor:
    def __init__(self, k):
        self.i = info[k][4]; self.ult = None
        self.p = subprocess.Popen(['ffmpeg', '-v', 'quiet', '-i', info[k][3], '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    def quadro(self, j):
        while self.i <= j:
            b = self.p.stdout.read(FB)
            if len(b) == FB: self.ult = np.frombuffer(b, np.uint8).reshape(HH, W, 3)
            self.i += 1
        return self.ult
    def fecha(self):
        try: self.p.stdout.close(); self.p.kill(); self.p.wait()
        except Exception: pass
if not (('--teste' in ARGS or '--so-texto' in ARGS) and os.path.exists('base1x.mkv')):
    TRd = dict(TR)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{HH}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', 'base1x.mkv'], stdin=subprocess.PIPE)
    leit = {}
    def L(k):
        if k not in leit: leit[k] = Leitor(k)
        return leit[k]
    for j in range(NF):
        k = next(i for i, x in enumerate(info) if x[0] <= j < x[1]); q = None
        for kk, F in (((k + 1, info[k][1]) if k + 1 < len(info) else (None, None)), (k, info[k][0])):
            if kk is None or F not in TRd: continue
            if F - hT <= j < F + hT:
                q = transicao(L(kk - 1).quadro(j), L(kk).quadro(j), (j - (F - hT) + 0.5) / (2 * hT), TRd[F]); break
        if q is None: q = L(k).quadro(j)
        enc.stdin.write(np.ascontiguousarray(q).tobytes())
        for kk in list(leit):
            if kk < k - 1: leit[kk].fecha(); del leit[kk]
    enc.stdin.close(); enc.wait()
    for x in leit.values(): x.fecha()
    run('ffmpeg', '-v', 'error', '-y', '-i', 'base1x.mkv', '-vf', f'setpts=PTS/{S},fps={FPS}', '-an', '-c:v', 'libx264', '-crf', '10', '-preset', 'fast', '-pix_fmt', 'yuv420p', 'base11.mp4')
print('transições', [(round(f / FPS / S, 2), t) for f, t in TR])

def overlay(saida, testes=()):
    env = dict(os.environ, FPS=str(FPS), DUR=str(TOT), DADOS=os.path.abspath('D.js'))
    subprocess.run(['node', os.path.join(AQUI, 'cap.js'), os.path.join(AQUI, 'overlay.html'), 'base11.mp4', saida, *map(str, testes)], check=True, env=env, stdout=subprocess.DEVNULL)
if '--teste' in ARGS:
    ts = ARGS[ARGS.index('--teste') + 1:]
    overlay('tst', ts); sys.exit()
SO_TEXTO = '--so-texto' in ARGS and os.path.exists('mix.wav')

# ---------------------------------------------------------------- som: voz 1.1x, efeitos, trilha com pausas
if not SO_TEXTO: run('ffmpeg', '-v', 'error', '-y', '-i', 'voz1x.wav', '-af', f'rubberband=tempo={S}:pitch=1:formant=preserved:transients=crisp:detector=compound:window=standard', '-c:a', 'pcm_s24le', 'voz11r.wav')
def norm(a, b, extra=''):
    j = subprocess.run(['ffmpeg', '-hide_banner', '-i', a, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    j = json.loads(j[j.rindex('{'):j.rindex('}') + 1])
    f = f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,aresample={SR}" + extra
    run('ffmpeg', '-v', 'error', '-y', '-i', a, '-af', f, '-c:a', 'pcm_s24le', b)
norm('voz11r.wav', 'voz11.wav')
rng = np.random.default_rng(11)
t_ = lambda d: np.arange(int(d * SR)) / SR
def bp(x, f0, f1):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < f0) | (f > f1)] = 0; return np.fft.irfft(X, len(x))
def s_impacto():
    t = t_(0.7); f = 58 - 22 * (1 - np.exp(-6 * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-6.5 * t) + bp(rng.standard_normal(len(t)), 800, 6000) * np.exp(-60 * t) * 0.5 + np.sin(2 * np.pi * 1760 * t) * np.exp(-28 * t) * 0.18
def s_caixa():
    t = t_(0.9); x = bp(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-45 * t) * 0.35
    for off, gg in ((0.06, 1.0), (0.17, 0.8)):
        i = int(off * SR); tt = t[:len(t) - i]
        x[i:] += gg * sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-d * tt) for f, a, d in ((2637, .5, 6), (3951, .35, 8), (5274, .2, 11), (6643, .1, 14)))
    return x
def s_pop():
    t = t_(0.09); f = 1100 - 500 * t / 0.09
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-55 * t) + bp(rng.standard_normal(len(t)), 2000, 8000) * np.exp(-400 * t) * 0.4
def s_notificacao():  # "plim" suave de mensagem: dois tons limpos
    t = t_(0.55); x = np.zeros(len(t))
    for f, off in ((1175, 0.0), (1568, 0.09)):
        i = int(off * SR); tt = t[:len(t) - i]; x[i:] += (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)) * np.exp(-9 * tt)
    return x
SONS = {'impacto': (s_impacto(), -24, 0.0), 'caixa': (s_caixa(), -27, 0.03), 'pop': (s_pop(), -27, 0.02), 'notificacao': (s_notificacao(), -28, 0.05)}
N = int(TOT * SR); fx = np.zeros((N + SR, 2))
def poe(x, t0, dbp):
    x = x / np.abs(x).max() * 10 ** (dbp / 20); i = int(t0 * SR)
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(fx) - i); fx[i:i + n] += x[:n, None] if x.ndim == 1 else x[:n]
for nome, t in SFX:
    x, dbp, pre = SONS[nome]; poe(x, t - pre, dbp)
WH = [[round(f / FPS / S, 3), -27] for f, _ in TR]
for e in ET:
    if all(abs(e[0] - t) > 0.6 for t, _ in WH) and all(abs(e[0] - t) > 0.6 for _, t in SFX): WH.append([e[0], -33])
for k, (t, dbp) in enumerate(WH):
    w = whoosh.gera(seed=3 + k); poe(w, t - whoosh.PRE, dbp)
def grava(nome, y):
    with wave.open(nome, 'wb') as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
grava('fx.wav', fx[:N])
TR_ = os.path.join(AQUI, 'trilha-serie.flac')
ti = subprocess.run(['ffmpeg', '-hide_banner', '-i', TR_, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
TI = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', ti)[-1]); G = -39 - TI
dtr = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', TR_], capture_output=True, text=True).stdout)
laco = f'[0:a]aresample={SR},atrim=0:{dtr - 0.5},afade=t=out:st={dtr - 2}:d=1.5[t1];[1:a]aresample={SR},afade=t=in:d=1.5[t2];[t1][t2]acrossfade=d=1.5[tt];' if TOT > dtr - 1 else f'[0:a]aresample={SR}[tt];'
run('ffmpeg', '-v', 'error', '-y', '-i', TR_, '-i', TR_, '-filter_complex', laco + f'[tt]atrim=0:{TOT},afade=t=in:d=0.05,afade=t=out:st={TOT - 1.0}:d=1.0,'
    f'equalizer=f=1000:width_type=o:w=1.5:g=-3,equalizer=f=2500:width_type=o:w=2:g=-5,volume={G}dB[o]', '-map', '[o]', '-c:a', 'pcm_s24le', 'trilha_cama.wav')
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'trilha_cama.wav', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
m = np.frombuffer(raw, '<f4').reshape(-1, 2).astype(np.float64)[:N]; gm = np.ones(len(m)); r = int(0.015 * SR)
for a, b in MUDO:
    ia, ib = int(a * SR), int(b * SR); gm[ia:ib] = 0
    gm[max(0, ia - r):ia] = np.linspace(1, 0, ia - max(0, ia - r)); gm[ib:ib + r] = np.linspace(0, 1, len(gm[ib:ib + r]))
grava('trilha_pausas.wav', m * gm[:, None])
run('ffmpeg', '-v', 'error', '-y', '-i', 'voz11.wav', '-i', 'trilha_pausas.wav', '-i', 'fx.wav', '-filter_complex',
    f'[0:a]aformat=channel_layouts=stereo,apad,atrim=0:{TOT},asplit[v][sc];[1:a]apad[m0];[m0][sc]sidechaincompress=threshold=0.06:ratio=3:attack=20:release=300:makeup=1[mm];'
    '[v][mm][2:a]amix=inputs=3:normalize=0:duration=first,alimiter=limit=0.86:level=false[o]', '-map', '[o]', '-c:a', 'pcm_s24le', 'mix0.wav')
norm('mix0.wav', 'mix.wav', f',afade=t=out:st={TOT - 0.35}:d=0.35')

# ---------------------------------------------------------------- texto e arquivo final
overlay('ov.mp4')
run('ffmpeg', '-v', 'error', '-y', '-i', 'ov.mp4', '-i', 'mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '19', '-preset', 'slow', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', str(SR), '-t', str(TOT), '-movflags', '+faststart', NOME)
o = subprocess.run(['ffmpeg', '-hide_banner', '-i', NOME, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('final', NOME, TOT, 's ·', re.findall(r'I:\s+(-?[\d.]+) LUFS', o)[-1], 'LUFS · pico', re.findall(r'Peak:\s+(-?[\d.]+)', o)[-1], 'dBFS')
