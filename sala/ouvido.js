/* Ouve a sala para a transcrição. Separa a fala de cada pessoa, tira o silêncio e entrega trechos de até 28 segundos (até 14, quando o computador é rápido).
   Não grava arquivo e não envia nada pela internet: quem recebe os trechos é a tela da sessão, neste mesmo navegador. */
window.SalaOuvido = function (aoTrecho, curto) {
  "use strict";
  const HZ = 16000, Q = HZ / 10, PAUSA = HZ / 2;
  let MAX, ESPERA; /* sem fechar um trecho, entrega depois de ESPERA segundos */
  function ritmo(c) { MAX = (c ? 14 : 28) * HZ; ESPERA = c ? 10 : 35; }
  ritmo(curto);
  const CODIGO = "registerProcessor('ouvido',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(" + Q + ");this.n=0}process(e){const c=e[0]&&e[0][0];if(c)for(let i=0;i<c.length;i++){this.b[this.n++]=c[i];if(this.n===this.b.length){this.port.postMessage(this.b);this.b=new Float32Array(" + Q + ");this.n=0}}return true}})";
  const gente = new Map(); let ctx = null, pronto = null, fechado = false;
  function abrir() {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: HZ });
    const u = URL.createObjectURL(new Blob([CODIGO], { type: "text/javascript" }));
    pronto = ctx.audioWorklet.addModule(u).then(function () { URL.revokeObjectURL(u); return ctx.resume(); });
  }
  function nova(f) { return { id: f.id, rotulo: f.rotulo, nome: f.nome, piso: 0.002, calado: 99, antes: [], partes: [], pecas: [], n: 0, desde: 0 }; }
  function entregar(p) {
    const partes = p.partes, pecas = p.pecas, n = p.n; p.partes = []; p.pecas = []; p.n = 0; p.desde = 0;
    if (n < HZ * 0.4) return;
    const som = new Int16Array(n); let i = 0;
    partes.forEach(function (b) { for (let k = 0; k < b.length; k++) som[i++] = Math.max(-1, Math.min(1, b[k])) * 32767; });
    aoTrecho({ quem: p.rotulo === "terapeuta" ? "T" : "C", nome: p.nome, som: som, pecas: pecas });
  }
  function por(p, b, em, nova) {
    if (nova || !p.n) { em = em || Date.now() / 1000 - 0.1; if (p.n) { p.partes.push(new Float32Array(PAUSA)); p.n += PAUSA; } p.pecas.push({ de: p.n, em: em }); if (!p.desde) p.desde = em; }
    p.partes.push(b); p.n += b.length;
  }
  function quadro(p, b) {
    let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i]; const v = Math.sqrt(s / b.length), agora = Date.now() / 1000;
    p.piso = v < p.piso ? Math.max(0.0004, v) : p.piso + (v - p.piso) * 0.002;   /* aprende o chiado de cada microfone */
    if (v > Math.max(0.004, p.piso * 3)) {
      if (p.calado > 6) { p.antes.forEach(function (a, i) { por(p, a, agora - (p.antes.length - i + 1) * 0.1, i === 0); }); por(p, b, agora - 0.1, !p.antes.length); p.antes = []; }
      else por(p, b, 0, false);
      p.calado = 0;
    } else { p.calado++; if (p.calado <= 6 && p.n) por(p, b, 0, false); else { p.antes.push(b); if (p.antes.length > 3) p.antes.shift(); } }
    if (p.n >= MAX || (p.n > MAX * 0.75 && p.calado > 3) || (p.n && p.calado > 6 && agora - p.desde > ESPERA)) entregar(p);
  }
  function soltar(p) { try { if (p.origem) p.origem.disconnect(); if (p.no) { p.no.port.onmessage = null; p.no.disconnect(); } } catch (e) {} p.origem = p.no = null; }
  async function atualizar(fontes) {
    if (fechado) return; if (!ctx) abrir();
    await pronto; if (fechado) return;
    const vivos = {};
    (fontes || []).forEach(function (f) {
      vivos[f.id] = 1; let p = gente.get(f.id); if (!p) { p = nova(f); gente.set(f.id, p); }
      if ((p.som || null) === (f.som || null)) return;
      soltar(p); p.som = f.som || null; p.calado = 99; if (!p.som) return;
      const no = new AudioWorkletNode(ctx, "ouvido", { numberOfOutputs: 1, channelCount: 1, channelCountMode: "explicit" });
      no.port.onmessage = function (e) { quadro(p, e.data); };
      p.origem = ctx.createMediaStreamSource(new MediaStream([p.som])); p.origem.connect(no); no.connect(ctx.destination); p.no = no;   /* a saída é muda: só mantém o som correndo */
    });
    gente.forEach(function (p, id) { if (!vivos[id]) { soltar(p); entregar(p); gente.delete(id); } });
  }
  function descarregar() { gente.forEach(function (p) { entregar(p); p.calado = 99; }); }
  function parar() { descarregar(); fechado = true; gente.forEach(soltar); gente.clear(); if (ctx) try { ctx.close(); } catch (e) {} }
  return { atualizar: atualizar, descarregar: descarregar, parar: parar, ritmo: ritmo };
};
