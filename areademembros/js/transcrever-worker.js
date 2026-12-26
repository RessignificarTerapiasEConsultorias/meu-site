/* Transcrição no próprio computador: roda fora da tela, para a página não travar. O áudio não sai daqui.
   Biblioteca e modelo com versão fixa: mudar só depois de testar. */
import { pipeline } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
let ouvir = null;
self.onmessage = async function (ev) {
  const m = ev.data;
  try {
    if (m.acao === "preparar") {
      ouvir = await pipeline("automatic-speech-recognition", m.modelo, {
        revision: m.revisao, device: m.motor === "gpu" ? "webgpu" : "wasm", dtype: m.dtype,
        progress_callback: function (p) { if (p.status === "progress" && p.total) self.postMessage({ tipo: "baixando", arquivo: p.file, feito: p.loaded, total: p.total }); }
      });
      /* a primeira conta é a mais lenta (a placa de vídeo se prepara): faz agora, com meio segundo de silêncio */
      await ouvir(new Float32Array(8000), { language: "portuguese", task: "transcribe", max_new_tokens: 4 });
      self.postMessage({ tipo: "pronto" });
    } else if (m.acao === "trecho") {
      const r = await ouvir(m.audio, { language: "portuguese", task: "transcribe" });
      self.postMessage({ tipo: "texto", texto: String((r && r.text) || "").trim() });
    }
  } catch (e) { self.postMessage({ tipo: "erro", texto: String((e && e.message) || e) }); }
};
