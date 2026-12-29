/* Gravação da sessão pelo próprio site.
   Junta as vozes num arquivo só (terapeuta no canal esquerdo, cliente no direito, para a transcrição saber quem falou)
   e, no modo vídeo, desenha as imagens num quadro só. Entrega a gravação em pedaços, para o envio ao Drive acontecer
   durante a sessão. Este arquivo não envia nada para lugar nenhum: quem recebe os pedaços decide o que fazer com eles. */
window.SessaoGravador = (function () {
  "use strict";
  /* formatos na ordem de preferência:
     1º MP4 com H.264 e AAC: abre em qualquer aparelho (iPhone, WhatsApp, editor de vídeo) e é o formato que o Drive lista;
     2º WebM: para o navegador que não grava MP4 com AAC (o iPhone não abre WebM fora do navegador);
     3º MP4 do jeito que o navegador souber: último recurso. */
  const FORMATOS = {
    video: ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm", "video/mp4"],
    audio: ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
  };
  const aceita = function (m) { try { return !!window.MediaRecorder && MediaRecorder.isTypeSupported(m); } catch (e) { return false; } };
  /* preferencia: "" (escolhe sozinho), "mp4" ou "webm" (para comparar os dois no teste) */
  function formato(tipo, preferencia) {
    return (FORMATOS[tipo] || []).filter(function (m) { return !preferencia || m.indexOf("/" + preferencia) > 0; }).find(aceita) || "";
  }
  /* abre em qualquer aparelho? só o MP4 com AAC */
  function universal(mime) { return /mp4/.test(mime || "") && /mp4a/.test(mime || ""); }
  function extensao(mime, tipo) {
    const m = String(mime || "");
    return /mp4/.test(m) ? (/^audio/.test(m) || tipo === "audio" ? "m4a" : "mp4") : /webm/.test(m) ? "webm" : /ogg/.test(m) ? "ogg" : "bin";
  }
  function suporte() {
    const v = formato("video"), a = formato("audio");
    return { grava: !!window.MediaRecorder, video: v, audio: a, mp4: universal(v), mp4Audio: universal(a) };
  }

  /* marca o tempo fora da aba: assim o desenho do vídeo não para quando a aba fica em segundo plano */
  function relogioFora(ms, fn) {
    try {
      const codigo = "let t=0;onmessage=function(e){clearInterval(t);if(e.data>0)t=setInterval(function(){postMessage(0)},e.data)}";
      const url = URL.createObjectURL(new Blob([codigo], { type: "text/javascript" })), w = new Worker(url);
      w.onmessage = fn; w.postMessage(ms);
      return { parar: function () { try { w.postMessage(0); w.terminate(); URL.revokeObjectURL(url); } catch (e) {} } };
    } catch (e) {
      const t = setInterval(fn, ms);
      return { parar: function () { clearInterval(t); } };
    }
  }

  /* desenha um vídeo cobrindo a área toda, sem distorcer */
  function cobrir(g, v, x, y, w, h) {
    const vw = v.videoWidth, vh = v.videoHeight; if (!vw || !vh) return false;
    const escala = Math.max(w / vw, h / vh), sw = w / escala, sh = h / escala;
    g.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, x, y, w, h);
    return true;
  }

  function Gravador(opcoes) {
    this.op = Object.assign({
      tipo: "audio",            // "audio" ou "video"
      fontes: [],               // [{ rotulo: "terapeuta" | "cliente", stream }]; a primeira com rótulo "cliente" vira a imagem grande
      pedacoSeg: 5,             // de quantos em quantos segundos sai um pedaço
      kbpsAudio: 48, kbpsVideo: 1100,
      kbpsAudioAac: 96,         // o AAC (som do MP4) precisa de mais do que o Opus para a fala ficar limpa
      largura: 1280, altura: 720, quadros: 20,
      separarCanais: true,      // terapeuta à esquerda, cliente à direita
      dinamico: false,          // true = as pessoas mudam durante a gravação (sala): use atualizar(fontes)
      mime: "",                 // vazio = escolhe sozinho
      aoPedaco: null,           // function (blob, numero)
      aoParar: null             // function (resumo)
    }, opcoes || {});
    this.estado = "parado"; this.bytes = 0; this.pedacos = 0; this.mime = ""; this.pedido = "";
    this._inicio = 0; this._pausadoEm = 0; this._tempoPausado = 0;
  }
  const G = Gravador.prototype;

  G.segundos = function () {
    if (!this._inicio) return 0;
    const ate = this.estado === "pausado" ? this._pausadoEm : (this._fim || performance.now());
    return Math.max(0, (ate - this._inicio - this._tempoPausado) / 1000);
  };

  G.iniciar = async function () {
    const eu = this, op = this.op;
    if (this.estado !== "parado") throw new Error("A gravação já está em andamento.");
    const mime = op.mime || formato(op.tipo);
    if (!mime) throw new Error("Este navegador não consegue gravar " + (op.tipo === "video" ? "vídeo" : "áudio") + ". Use o Chrome ou o Edge no computador.");
    const comSom = op.fontes.filter(function (f) { return f && f.stream && f.stream.getAudioTracks().length; });
    if (!comSom.length && !op.dinamico) throw new Error("Nenhum microfone disponível para gravar.");

    /* som: cada pessoa vira um canal */
    const Contexto = window.AudioContext || window.webkitAudioContext, ctx = this._ctx = new Contexto();
    if (ctx.state === "suspended") await ctx.resume();
    const destino = ctx.createMediaStreamDestination();
    const juntar = op.separarCanais && (op.dinamico || comSom.length > 1) ? ctx.createChannelMerger(2) : null;
    this._saida = juntar || destino; this._gente = new Map();
    (op.dinamico ? [] : comSom).forEach(function (f, i) {
      const origem = ctx.createMediaStreamSource(new MediaStream([f.stream.getAudioTracks()[0]]));
      const mono = ctx.createGain(); mono.channelCount = 1; mono.channelCountMode = "explicit"; mono.channelInterpretation = "speakers";
      origem.connect(mono);
      if (juntar) mono.connect(juntar, 0, f.rotulo === "cliente" ? 1 : (i === 0 ? 0 : 1)); else mono.connect(destino);
    });
    if (juntar) juntar.connect(destino);
    const pistaSom = destino.stream.getAudioTracks()[0];

    /* imagem: um quadro só, com a cliente grande e a terapeuta no canto */
    let pistaImagem = null;
    if (op.tipo === "video" && op.dinamico) {
      const tela = this._tela = document.createElement("canvas"); tela.width = op.largura; tela.height = op.altura;
      const g = tela.getContext("2d");
      this._desenhar = function () { eu._quadro(g, tela.width, tela.height); };
      this._desenhar();
      this._relogio = relogioFora(1000 / op.quadros, this._desenhar);
      pistaImagem = tela.captureStream(op.quadros).getVideoTracks()[0];
    } else if (op.tipo === "video") {
      const comImagem = op.fontes.filter(function (f) { return f && f.stream && f.stream.getVideoTracks().length; });
      if (!comImagem.length) throw new Error("Nenhuma câmera disponível para gravar vídeo.");
      const tela = this._tela = document.createElement("canvas"); tela.width = op.largura; tela.height = op.altura;
      const g = tela.getContext("2d");
      const videos = this._videos = comImagem.map(function (f) {
        const v = document.createElement("video"); v.muted = true; v.playsInline = true;
        v.srcObject = new MediaStream([f.stream.getVideoTracks()[0]]); const toca = v.play(); if (toca && toca.catch) toca.catch(function () {});
        return { v: v, rotulo: f.rotulo };
      });
      const grande = videos.find(function (x) { return x.rotulo === "cliente"; }) || videos[0];
      const pequenos = videos.filter(function (x) { return x !== grande; });
      const desenhar = function () {
        const W = tela.width, H = tela.height;
        g.fillStyle = "#060E1C"; g.fillRect(0, 0, W, H);
        cobrir(g, grande.v, 0, 0, W, H);
        pequenos.slice(0, 2).forEach(function (p, i) {
          const w = Math.round(W * 0.22), h = Math.round(w * 9 / 16), x = W - w - 20, y = H - (h + 14) * (i + 1) - 6;
          g.fillStyle = "#0B1F3A"; g.fillRect(x - 3, y - 3, w + 6, h + 6);
          cobrir(g, p.v, x, y, w, h);
        });
      };
      desenhar();
      this._relogio = relogioFora(1000 / op.quadros, desenhar);
      pistaImagem = tela.captureStream(op.quadros).getVideoTracks()[0];
    }

    if (op.dinamico) this.atualizar(op.fontes);

    const fluxo = new MediaStream(pistaImagem ? [pistaImagem, pistaSom] : [pistaSom]);
    /* tenta o formato escolhido; se o navegador disser que grava e falhar na hora de começar, passa para o seguinte da lista */
    const fila = [mime].concat(op.mime ? [] : (FORMATOS[op.tipo] || []).filter(function (m) { return m !== mime && aceita(m); }));
    let rec = null, usado = "";
    for (let i = 0; i < fila.length && !rec; i++) {
      const m = fila[i], aac = /mp4/.test(m) && !/opus/.test(m);
      const ajustes = { mimeType: m, audioBitsPerSecond: (aac ? Math.max(op.kbpsAudio, op.kbpsAudioAac) : op.kbpsAudio) * 1000 };
      if (pistaImagem) ajustes.videoBitsPerSecond = op.kbpsVideo * 1000;
      try { rec = new MediaRecorder(fluxo, ajustes); usado = m; } catch (e) { rec = null; }
    }
    if (!rec) { this._limpar(); throw new Error("Este navegador não conseguiu começar a gravação. Tente pelo Chrome ou pelo Edge, no computador."); }
    this._rec = rec;
    this.mime = rec.mimeType || usado; this.pedido = usado;
    this._parou = new Promise(function (resolver, rejeitar) {
      rec.onstop = function () { eu._fim = performance.now(); eu.estado = "parado"; eu._limpar(); const r = eu.resumo(); if (op.aoParar) op.aoParar(r); resolver(r); };
      rec.onerror = function (e) { eu._limpar(); eu.estado = "parado"; rejeitar(e.error || new Error("A gravação falhou.")); };
    });
    rec.ondataavailable = function (e) {
      if (!e.data || !e.data.size) return;
      eu.bytes += e.data.size; eu.pedacos++;
      if (op.aoPedaco) op.aoPedaco(e.data, eu.pedacos);
    };
    this.bytes = 0; this.pedacos = 0; this._tempoPausado = 0; this._fim = 0;
    rec.start(op.pedacoSeg * 1000);
    this._inicio = performance.now(); this.estado = "gravando";
    return { mime: this.mime, tipo: op.tipo };
  };

  /* modo dinâmico: diz quem está na sala agora. fontes: [{ id, rotulo, nome, som: track, imagem: track }].
     Alguém desligou a câmera, trocou o microfone, caiu ou voltou: a gravação segue no mesmo arquivo. */
  G.atualizar = function (fontes) {
    if (!this.op.dinamico || !this._gente || !this._ctx) return;
    const eu = this, vivos = {};
    (fontes || []).forEach(function (f) {
      vivos[f.id] = 1;
      let p = eu._gente.get(f.id); if (!p) { p = {}; eu._gente.set(f.id, p); }
      p.rotulo = f.rotulo; p.nome = f.nome || "";
      if ((p.som || null) !== (f.som || null)) {
        eu._soltarSom(p); p.som = f.som || null;
        if (p.som) {
          p.origem = eu._ctx.createMediaStreamSource(new MediaStream([p.som]));
          p.mono = eu._ctx.createGain(); p.mono.channelCount = 1; p.mono.channelCountMode = "explicit"; p.mono.channelInterpretation = "speakers";
          p.origem.connect(p.mono);
          if (eu.op.separarCanais) p.mono.connect(eu._saida, 0, f.rotulo === "terapeuta" ? 0 : 1); else p.mono.connect(eu._saida);
        }
      }
      if (eu.op.tipo === "video" && (p.imagem || null) !== (f.imagem || null)) {
        eu._soltarImagem(p); p.imagem = f.imagem || null;
        if (p.imagem) {
          const v = p.v = document.createElement("video"); v.muted = true; v.playsInline = true;
          v.srcObject = new MediaStream([p.imagem]); const toca = v.play(); if (toca && toca.catch) toca.catch(function () {});
        }
      }
    });
    this._gente.forEach(function (p, id) { if (!vivos[id]) { eu._soltarSom(p); eu._soltarImagem(p); eu._gente.delete(id); } });
  };
  G._soltarSom = function (p) { try { if (p.origem) p.origem.disconnect(); if (p.mono) p.mono.disconnect(); } catch (e) {} p.origem = p.mono = null; };
  G._soltarImagem = function (p) { if (p.v) { try { p.v.pause(); p.v.srcObject = null; } catch (e) {} } p.v = null; };
  /* o quadro do modo dinâmico: clientes grandes, lado a lado; quem atende no canto; sem câmera, aparece o nome */
  G._quadro = function (g, W, H) {
    const todos = Array.from(this._gente.values()), canto = todos.filter(function (p) { return p.rotulo === "terapeuta"; })[0];
    let grandes = todos.filter(function (p) { return p !== canto; }).slice(0, 3);
    const so = !grandes.length && canto; if (so) grandes = [canto];
    const pessoa = function (p, x, y, w, h) {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.fillStyle = "#0B1F3A"; g.fillRect(x, y, w, h);
      if (!(p.v && cobrir(g, p.v, x, y, w, h))) {
        g.fillStyle = "#EDE7D8"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "600 " + Math.round(h * 0.09) + "px system-ui, sans-serif";
        g.fillText(p.nome || "Câmera desligada", x + w / 2, y + h / 2, w * 0.9);
      }
      g.restore();
    };
    g.fillStyle = "#060E1C"; g.fillRect(0, 0, W, H);
    grandes.forEach(function (p, i) { const w = W / grandes.length; pessoa(p, Math.round(i * w), 0, Math.ceil(w), H); });
    if (canto && !so) {
      const w = Math.round(W * 0.22), h = Math.round(w * 9 / 16), x = W - w - 20, y = H - h - 20;
      g.fillStyle = "#0B1F3A"; g.fillRect(x - 3, y - 3, w + 6, h + 6); pessoa(canto, x, y, w, h);
    }
  };

  /* o celular suspende o som quando outro aplicativo ou uma ligação toma a frente */
  G.acordar = function () { try { if (this._ctx && this._ctx.state !== "running" && this._ctx.state !== "closed") this._ctx.resume().catch(function () {}); } catch (e) {} };
  G.pausar = function () { if (this.estado !== "gravando") return; this._rec.pause(); this._pausadoEm = performance.now(); this.estado = "pausado"; };
  G.retomar = function () { if (this.estado !== "pausado") return; this._rec.resume(); this._tempoPausado += performance.now() - this._pausadoEm; this.estado = "gravando"; };
  G.parar = function () {
    if (this.estado === "parado") return Promise.resolve(this.resumo());
    if (this.estado === "pausado") this.retomar();
    try { this._rec.stop(); } catch (e) {}
    return this._parou;
  };
  G.resumo = function () {
    const s = this.segundos();
    return { tipo: this.op.tipo, mime: this.mime, ext: extensao(this.mime, this.op.tipo), universal: universal(this.pedido) || universal(this.mime),
      bytes: this.bytes, pedacos: this.pedacos, segundos: s, kbps: s > 0 ? this.bytes * 8 / s / 1000 : 0 };
  };
  G._limpar = function () {
    if (this._relogio) { this._relogio.parar(); this._relogio = null; }
    (this._videos || []).forEach(function (x) { try { x.v.pause(); x.v.srcObject = null; } catch (e) {} });
    const eu = this; if (this._gente) this._gente.forEach(function (p) { eu._soltarSom(p); eu._soltarImagem(p); });
    this._gente = null; this._saida = null; this._desenhar = null;
    this._videos = null; this._tela = null;
    if (this._ctx) { try { this._ctx.close(); } catch (e) {} this._ctx = null; }
  };

  return { Gravador: Gravador, formato: formato, suporte: suporte, extensao: extensao, universal: universal };
})();
