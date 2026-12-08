#!/usr/bin/env python3
"""
Retoque de imagem para vídeos falados (câmera parada):
  - recorta a pessoa com IA (Robust Video Matting) e troca a parede por uma versão limpa
    da própria parede (sem furos, manchas e sujeira, com a mesma luz);
  - suaviza o contorno do recorte: fios soltos do cabelo somem;
  - camisa branca: alisa dobras e apaga estampa, mantendo a sombra natural.

Uso: python3 retoque.py ENTRADA.mp4 SAIDA.mp4 [--modelo rvm.torchscript] [--sem-camisa] [--fios 7]
O áudio é copiado sem mudança.
"""
import argparse, json, os, subprocess, sys
import numpy as np
import cv2
import torch

AQUI = os.path.dirname(os.path.abspath(__file__))
MODELO_PADRAO = os.environ.get("RVM_MODELO", "/tmp/claude-0/s/844098556191/scratchpad/modelos/rvm_mobilenetv3.torchscript")
URL_MODELO = "https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.torchscript"


def info(path):
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", path],
                                  stdout=subprocess.PIPE, check=True).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    num, den = v["r_frame_rate"].split("/")
    return int(v["width"]), int(v["height"]), float(num) / float(den)


def parede_limpa(frame, alpha):
    """Parede sem a pessoa e sem imperfeições: preenche onde está a pessoa e alisa pontos e furos."""
    h, w = frame.shape[:2]
    pequeno = cv2.resize(frame, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    m = cv2.resize((alpha > 0.03).astype(np.uint8) * 255, (w // 4, h // 4))
    m = cv2.dilate(m, np.ones((25, 25), np.uint8))
    m[: int(h / 4 * 0.02)] = 0
    preenchido = cv2.inpaint(pequeno, m, 12, cv2.INPAINT_TELEA)
    # furos/manchas da parede: mediana grande tira pontos; gaussiano deixa o degradê de luz
    liso = cv2.medianBlur(preenchido, 31)
    liso = cv2.GaussianBlur(liso, (0, 0), 18)
    plate = cv2.resize(liso, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    return plate


def mascara_camisa(frame, alpha):
    """Branco pouco saturado, dentro da pessoa, da altura do peito para baixo."""
    h, w = frame.shape[:2]
    hsv = cv2.cvtColor(frame, cv2.COLOR_RGB2HSV)
    s, v = hsv[..., 1].astype(np.float32), hsv[..., 2].astype(np.float32)
    m = ((v > 150) & (s < 45) & (alpha > 0.9)).astype(np.uint8)
    m[: int(h * 0.50)] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((31, 31), np.uint8))
    # só o maior bloco (a camisa), para não pegar reflexos soltos
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        k = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        m = (lab == k).astype(np.uint8)
    m = cv2.erode(m, np.ones((7, 7), np.uint8))
    return cv2.GaussianBlur(m.astype(np.float32), (0, 0), 6)


def alisar_camisa(frame, m):
    if m.max() < 0.5:
        return frame
    f = frame.astype(np.float32)
    peso = cv2.GaussianBlur(m, (0, 0), 28) + 1e-4
    suave = np.stack([cv2.GaussianBlur(f[..., c] * m, (0, 0), 28) for c in range(3)], -1) / peso[..., None]
    # mantém um pouco da textura fina do tecido para não parecer pintado
    textura = f - cv2.GaussianBlur(f, (0, 0), 1.2)
    novo = suave + textura * 0.35
    return f * (1 - m[..., None]) + novo * m[..., None]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("entrada"); ap.add_argument("saida")
    ap.add_argument("--modelo", default=MODELO_PADRAO)
    ap.add_argument("--sem-camisa", action="store_true")
    ap.add_argument("--fios", type=int, default=9, help="tamanho (px) dos fios soltos a apagar no contorno")
    ap.add_argument("--fundo", help="imagem para pôr atrás da pessoa (ex.: escritório) em vez da parede limpa")
    ap.add_argument("--desfoque-fundo", type=float, default=4.0, help="desfoque da imagem de fundo (profundidade de campo)")
    ap.add_argument("--quadro-parede", type=float, default=0.0, help="segundo usado para montar a parede limpa")
    a = ap.parse_args()

    if not os.path.exists(a.modelo):
        os.makedirs(os.path.dirname(a.modelo), exist_ok=True)
        subprocess.run(["curl", "-sSL", "-o", a.modelo, URL_MODELO], check=True)
    torch.set_num_threads(max(1, os.cpu_count() or 2))
    modelo = torch.jit.load(a.modelo).eval()

    W, H, fps = info(a.entrada)
    leitor = subprocess.Popen(["ffmpeg", "-v", "error", "-i", a.entrada, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                              stdout=subprocess.PIPE)
    tmp_v = a.saida + ".video.mp4"
    escritor = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                                 "-r", f"{fps}", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17",
                                 "-pix_fmt", "yuv420p", tmp_v], stdin=subprocess.PIPE)
    rec = [None] * 4
    plate = None
    ruido = np.random.default_rng(3)
    kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (a.fios, a.fios))
    n = 0
    with torch.no_grad():
        while True:
            buf = leitor.stdout.read(W * H * 3)
            if len(buf) < W * H * 3:
                break
            frame = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
            src = torch.from_numpy(frame).permute(2, 0, 1)[None].float() / 255
            fgr, pha, *rec = modelo(src, *rec, 0.25)
            alpha = pha[0, 0].numpy()
            # contorno: abre a máscara (some com fios finos) e suaviza a borda
            limpa = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, kern)
            limpa = cv2.GaussianBlur(limpa, (0, 0), 1.6)
            limpa = np.clip((limpa - 0.08) / 0.84, 0, 1)
            if plate is None and a.fundo:
                im = cv2.cvtColor(cv2.imread(a.fundo), cv2.COLOR_BGR2RGB)
                ih, iw = im.shape[:2]; esc_ = max(W / iw, H / ih)
                im = cv2.resize(im, (int(iw * esc_ + 0.5), int(ih * esc_ + 0.5)), interpolation=cv2.INTER_LANCZOS4)
                y0, x0 = (im.shape[0] - H) // 2, (im.shape[1] - W) // 2
                im = im[y0:y0 + H, x0:x0 + W]
                if a.desfoque_fundo > 0:
                    im = cv2.GaussianBlur(im, (0, 0), a.desfoque_fundo)
                plate = im.astype(np.float32)
            if plate is None and n >= int(a.quadro_parede * fps):
                plate = parede_limpa(frame, alpha)
            img = frame.astype(np.float32)
            if not a.sem_camisa:
                img = alisar_camisa(frame, mascara_camisa(frame, alpha))
            if plate is not None:
                fundo = plate + ruido.normal(0, 1.4, plate.shape).astype(np.float32)  # grão da câmera
                img = img * limpa[..., None] + fundo * (1 - limpa[..., None])
                saida = img
            else:
                saida = img
            escritor.stdin.write(np.clip(saida, 0, 255).astype(np.uint8).tobytes())
            n += 1
            if n % 150 == 0:
                print(f"  retoque: {n} quadros", flush=True)
    escritor.stdin.close(); escritor.wait(); leitor.wait()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp_v, "-i", a.entrada, "-map", "0:v", "-map", "1:a?",
                    "-c", "copy", a.saida], check=True)
    os.remove(tmp_v)
    print(f"✓ retoque: {n} quadros → {a.saida}")


if __name__ == "__main__":
    main()
