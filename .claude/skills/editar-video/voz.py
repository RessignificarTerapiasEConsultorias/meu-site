#!/usr/bin/env python3
"""
"Aprimorar voz" (como o do Canva): tira eco da sala, chiado e ruído com IA (DeepFilterNet 3)
e grava um WAV 48 kHz mono só com a voz limpa. A equalização de estúdio é aplicada no editar.py.

Uso: python3 voz.py ENTRADA(.mov/.mp4/.wav) SAIDA.wav [--forca 100]
Modelo: DeepFilterNet3 (clonar github.com/Rikorose/deepfilternet, models/DeepFilterNet3.zip, extrair).
"""
import argparse, glob, os, subprocess, sys
import numpy as np

MODELOS = os.environ.get("DFN_MODELO", "/tmp/claude-0/s/844098556191/scratchpad/modelos/df3/DeepFilterNet3")


def preparar_modelo():
    if os.path.exists(os.path.join(MODELOS, "config.ini")):
        return MODELOS
    base = os.path.dirname(os.path.dirname(MODELOS))
    repo = os.path.join(base, "dfn")
    if not os.path.exists(repo):
        subprocess.run(["git", "clone", "-q", "--depth", "1", "https://github.com/Rikorose/deepfilternet", repo],
                       check=True, env={**os.environ, "GIT_LFS_SKIP_SMUDGE": "1"})
    os.makedirs(os.path.dirname(MODELOS), exist_ok=True)
    subprocess.run([sys.executable, "-m", "zipfile", "-e", os.path.join(repo, "models", "DeepFilterNet3.zip"),
                    os.path.dirname(MODELOS)], check=True)
    return MODELOS


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("entrada"); ap.add_argument("saida")
    ap.add_argument("--forca", type=float, default=100, help="dB máximos de redução de ruído/eco (menor = mais natural)")
    a = ap.parse_args()
    import torch
    from df.enhance import init_df, enhance
    modelo, estado, _ = init_df(model_base_dir=preparar_modelo(), log_level="ERROR")
    sr = estado.sr()
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", a.entrada, "-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         stdout=subprocess.PIPE, check=True).stdout
    audio = torch.from_numpy(np.frombuffer(pcm, np.float32).copy())[None]
    limpo = enhance(modelo, estado, audio, atten_lim_db=a.forca if a.forca < 100 else None)
    x = limpo[0].numpy()
    x = (np.clip(x, -1, 1) * 32767).astype("<i2")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", "-", a.saida],
                   input=x.tobytes(), check=True)
    print(f"✓ voz aprimorada: {a.saida}")


if __name__ == "__main__":
    main()
