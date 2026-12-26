/* Transcrição no próprio computador (Whisper, gratuito). Corta o áudio em trechos de até 29 s, sempre no ponto mais
   silencioso, e pula o que é só silêncio (é ali que esta IA costuma inventar frase). Usado na página de teste. */
window.Transcrever = (function () {
  "use strict";
  const HZ = 16000, JANELA = HZ / 10; /* mede o volume a cada 0,1 s */
  const VERSOES = {
    leve: { modelo: "onnx-community/whisper-small", revisao: "36050c46d777d46dc4b5f43f6d90574fc38f8732",
      gpu: { dtype: { encoder_model: "q4", decoder_model_merged: "q4" }, mb: 299 }, gpu16: null,
      cpu: { dtype: { encoder_model: "q8", decoder_model_merged: "q8" }, mb: 249 } },
    melhor: { modelo: "onnx-community/whisper-large-v3-turbo", revisao: "360ebcde2559d60bb474678be3c1de9ef347d01a",
      gpu: { dtype: { encoder_model: "q4", decoder_model_merged: "q4" }, mb: 759 },
      gpu16: { dtype: { encoder_model: "q4f16", decoder_model_merged: "q4f16" }, mb: 564 }, cpu: null }
  };
  async function aparelho() {
    try {
      const a = navigator.gpu && await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
      if (!a) return { gpu: false };
      const i = a.info || {}; if (i.isFallbackAdapter || a.isFallbackAdapter) return { gpu: false };
      return { gpu: true, f16: a.features.has("shader-f16"), nome: [i.vendor, i.architecture].filter(Boolean).join(" ") };
    } catch (e) { return { gpu: false }; }
  }
  function plano(versao, ap) {
    const v = VERSOES[versao], p = ap.gpu ? ((ap.f16 && v.gpu16) || v.gpu) : v.cpu;
    return p ? { modelo: v.modelo, revisao: v.revisao, motor: ap.gpu ? "gpu" : "cpu", dtype: p.dtype, mb: p.mb } : null;
  }
  /* qualquer áudio ou vídeo que o navegador abra vira som de um canal em 16 mil Hz */
  async function lerAudio(blob) {
    const b = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await blob.arrayBuffer());
    if (b.numberOfChannels === 1) return b.getChannelData(0);
    const s = new Float32Array(b.length);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < s.length; i++) s[i] += d[i] / b.numberOfChannels; }
    return s;
  }
  function trechos(som) {
    const n = Math.ceil(som.length / JANELA), vol = new Float32Array(n);
    for (let k = 0; k < n; k++) { let s = 0, i = k * JANELA; const f = Math.min(som.length, i + JANELA), q = f - i; for (; i < f; i++) s += som[i] * som[i]; vol[k] = Math.sqrt(s / q); }
    const ordem = Float32Array.from(vol).sort(), alto = ordem[Math.floor(n * 0.95)] || 0;
    const piso = Math.max(0.0015, alto * 0.04), lista = [];
    let ini = 0;
    while (ini < n) {
      while (ini < n && vol[ini] < piso) ini++;      /* pula o silêncio do começo */
      if (ini >= n) break;
      ini = Math.max(0, ini - 2);
      let fim = Math.min(n, ini + 290);
      let calado = 0;
      for (let k = ini + 3; k < fim; k++) { calado = vol[k] < piso ? calado + 1 : 0; if (calado >= 20) { fim = k + 1; break; } } /* 2 s sem fala encerram o trecho */
      if (calado < 20 && fim < n) { let m = fim - 1; for (let k = fim - 1; k > ini + 180; k--) if (vol[k] < vol[m]) m = k; fim = m + 1; }
      let fala = 0; for (let k = ini; k < fim; k++) if (vol[k] >= piso) fala++;
      if (fala >= 3) lista.push({ de: ini / 10, ate: Math.min(fim / 10, som.length / HZ), a: ini * JANELA, b: Math.min(som.length, fim * JANELA) });
      ini = fim;
    }
    return lista;
  }
  /* um motor por vez; parar() encerra na hora */
  function Motor(p, aoBaixar) {
    const w = new Worker("js/transcrever-worker.js?v=20261227b", { type: "module" }), arqs = {}; let espera = null, morto = false;
    const pedir = function (msg, leva) { return new Promise(function (ok, no) { if (morto) return no(new Error("parado")); espera = { ok: ok, no: no }; w.postMessage(msg, leva || []); }); };
    w.onmessage = function (ev) {
      const m = ev.data;
      if (m.tipo === "baixando") { arqs[m.arquivo] = m.feito; let t = 0; for (const k in arqs) t += arqs[k]; if (aoBaixar) aoBaixar(Math.min(1, t / (p.mb * 1e6))); return; }
      const e = espera; espera = null; if (!e) return;
      if (m.tipo === "erro") e.no(new Error(m.texto)); else e.ok(m.texto);
    };
    w.onerror = function (ev) { const e = espera; espera = null; if (e) e.no(new Error(ev.message || "a IA não abriu neste navegador")); };
    this.preparar = function () { return pedir({ acao: "preparar", modelo: p.modelo, revisao: p.revisao, motor: p.motor, dtype: p.dtype }); };
    this.trecho = function (som, t) { const c = som.slice(t.a, t.b); return pedir({ acao: "trecho", audio: c }, [c.buffer]); };
    /* trecho já cortado (sessão ao vivo): devolve { texto, frases: [{ de, texto }] }, com o segundo de cada frase */
    this.frases = function (som) { return pedir({ acao: "trecho", audio: som, frases: true }, [som.buffer]); };
    this.parar = function () { morto = true; w.terminate(); const e = espera; espera = null; if (e) e.no(new Error("parado")); };
  }
  return { HZ: HZ, aparelho: aparelho, plano: plano, lerAudio: lerAudio, trechos: trechos, Motor: Motor };
})();
