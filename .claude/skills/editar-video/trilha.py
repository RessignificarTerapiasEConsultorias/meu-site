#!/usr/bin/env python3
"""
Trilha original gerada por código (sem direitos autorais de terceiros).
Clima: acolhedor e esperançoso, cresce em confiança no fim (convite).
Piano suave + cordas/pad + pulso leve que entra na segunda metade.

Uso: python3 trilha.py SAIDA.wav --duracao 63 [--bpm 84] [--tom D] [--clima acolhedor|energico]
"""
import argparse, wave
import numpy as np

SR = 48000
NOTAS = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


def freq(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def env(n, a, d, s, r):
    e = np.full(n, s, np.float32)
    ka, kd, kr = int(a * SR), int(d * SR), int(r * SR)
    ka = min(ka, n); e[:ka] = np.linspace(0, 1, ka)
    kd = min(kd, n - ka); e[ka:ka + kd] = np.linspace(1, s, kd)
    if kr: e[-kr:] *= np.linspace(1, 0, kr)
    return e


def piano(f, dur, vel=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * k * t + k) * np.exp(-t * (2.2 + 1.6 * k)) for k, a in ((1, 1), (2, .45), (3, .22), (4, .1)))
    x *= env(n, 0.004, 0.2, 0.6, min(0.4, dur * 0.4))
    return (x * vel).astype(np.float32)


def pad(f, dur, vel=0.18):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n, np.float32)
    for det in (-0.12, 0, 0.11):  # coro levemente desafinado = cordas suaves
        ff = f * 2 ** (det / 12)
        x += np.sin(2 * np.pi * ff * t) + 0.3 * np.sin(2 * np.pi * 2 * ff * t) + 0.12 * np.sin(2 * np.pi * 3 * ff * t)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5 * t)
    return (x * vib * env(n, dur * 0.35, 0.1, 1, dur * 0.35) * vel / 3).astype(np.float32)


def pulso(n_amostras, inicio, bpm, vel=0.25):
    out = np.zeros(n_amostras, np.float32); bt = 60 / bpm
    t = np.arange(int(0.35 * SR)) / SR
    kick = np.sin(2 * np.pi * (48 + 60 * np.exp(-t * 30)) * t) * np.exp(-t * 9)
    tick = np.random.default_rng(1).standard_normal(int(0.05 * SR)) * np.exp(-np.arange(int(0.05 * SR)) / SR * 90) * 0.15
    k = inicio
    while k < n_amostras / SR:
        i = int(k * SR)
        seg = kick[: n_amostras - i]; out[i:i + len(seg)] += seg * vel
        j = int((k + bt / 2) * SR)
        if j < n_amostras:
            sg = tick[: n_amostras - j]; out[j:j + len(sg)] += sg * vel
        k += bt
    return out


def reverb(x, tempo=2.2, mix=0.28):
    n = int(tempo * SR)
    ir = np.random.default_rng(5).standard_normal(n).astype(np.float32) * np.exp(-np.arange(n) / SR * 3.2)
    ir /= np.sqrt((ir ** 2).sum())
    L = len(x) + n
    nfft = 1 << (L - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(ir, nfft), nfft)[:len(x)]
    return x * (1 - mix) + y.astype(np.float32) * mix * 2.5


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("saida"); ap.add_argument("--duracao", type=float, default=60)
    ap.add_argument("--bpm", type=float, default=84); ap.add_argument("--tom", default="D")
    a = ap.parse_args()
    raiz = 50 + NOTAS[a.tom]  # D3
    # I – V – vi – IV (D – A – Bm – G), cada acorde 2 compassos
    graus = [(0, [0, 4, 7]), (7, [0, 4, 7]), (9, [0, 3, 7]), (5, [0, 4, 7])]
    bt = 60 / a.bpm; comp = 4 * bt
    N = int((a.duracao + 3) * SR)
    L = np.zeros(N, np.float32); R = np.zeros(N, np.float32)
    rng = np.random.default_rng(11)
    t = 0.0; c = 0
    while t < a.duracao:
        g, tri = graus[c % 4]
        base = raiz + g
        fase = t / a.duracao  # 0 → 1: a música cresce
        # pad (cordas) segura o acorde 2 compassos
        for iv in tri:
            p = pad(freq(base + 12 + iv), 2 * comp + 0.6, 0.10 + 0.10 * fase)
            i = int(t * SR); p = p[: N - i]
            L[i:i + len(p)] += p * 0.9; R[i:i + len(p)] += p
        # baixo
        b = piano(freq(base - 12), 2 * comp, 0.32)
        i = int(t * SR); b = b[: N - i]; L[i:i + len(b)] += b; R[i:i + len(b)] += b
        # piano em arpejo de colcheias, mais notas conforme cresce
        notas = [base + 12 + tri[0], base + 12 + tri[1], base + 12 + tri[2], base + 24 + tri[0],
                 base + 12 + tri[2], base + 12 + tri[1], base + 24 + tri[1], base + 12 + tri[2]]
        for k in range(16):
            if fase < 0.3 and k % 2:  # começo mais respirado
                continue
            nt = notas[k % 8] + (12 if fase > 0.7 and k % 8 == 3 else 0)
            v = 0.16 + 0.05 * rng.random() + 0.06 * fase
            x = piano(freq(nt), bt * 1.6, v)
            i = int((t + k * bt / 2 + rng.normal(0, 0.006)) * SR); i = max(0, i); x = x[: N - i]
            pan = 0.5 + 0.35 * np.sin(k)
            L[i:i + len(x)] += x * (1.1 - pan); R[i:i + len(x)] += x * (0.1 + pan)
        t += 2 * comp; c += 1
    # pulso suave entra na metade e cresce
    pl = pulso(N, a.duracao * 0.45, a.bpm, 0.22)
    rampa = np.clip((np.arange(N) / SR - a.duracao * 0.45) / 8, 0, 1).astype(np.float32)
    L += pl * rampa; R += pl * rampa
    L, R = reverb(L), reverb(R)
    fade = np.ones(N, np.float32)
    fi, fo = int(1.5 * SR), int(3.5 * SR)
    fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
    st = np.stack([L * fade, R * fade], -1)
    st = st / np.abs(st).max() * 0.85
    with wave.open(a.saida, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype("<i2").tobytes())
    print(f"✓ trilha: {a.saida} ({a.duracao + 3:.0f}s, {a.bpm:.0f} bpm, tom {a.tom})")


if __name__ == "__main__":
    main()
