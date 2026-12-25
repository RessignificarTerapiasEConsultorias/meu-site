/* Som dos jogos: músicas e efeitos do Kart Online (comum/audio), mais tiros e chutes feitos na hora.
   O navegador só deixa tocar depois do primeiro toque na tela; por isso o som "acorda" em qualquer toque. */
window.Som = (() => {
  const PASTA = new URL("audio/", document.currentScript.src).href, INICIO = .1;
  const MUSICAS = { menu: ["m_menu", 60.631587], tiro: ["m_febre", 52.363628], futebol: ["m_ceu", 58.181814], vitoria: ["m_vitoria", 46.08], derrota: ["m_derrota", 41.290317] };
  /* pedaços de efeitos.mp3: início, duração, volume */
  const E = { largada: [.6487, .9841, .575], premio: [3.2646, .5231, .552], explode: [16.1176, 1.1667, .8], dano: [11.0322, .2448, .9], gol: [41.3079, 2.1723, 1.4], acerto: [29.0509, .2428, 1], onda: [21.9928, .7928, .7],
    toque: [32.7257, .07, .5], confirma: [32.8237, .117, .45], volta: [32.9687, .112, .4], troca: [33.2467, .06, .55], moeda: [1.6608, .2849, .5], compra: [34.0344, .6526, .5], recorde: [36.1492, .9869, .45] };
  const guardado = (() => { try { return JSON.parse(localStorage.getItem("jogos.som")) || {}; } catch (e) { return {}; } })(), nivel = v => Number.isInteger(v) && v >= 0 && v <= 10 ? v : null;
  const volumes = { musica: nivel(guardado.musica) ?? 5, efeitos: nivel(guardado.efeitos) ?? 8 };
  let mudo = false, ctx = null, geral, gM, gE, ruido, quer = "", tocando = null, pedido = 0; const arquivos = new Map();
  try { mudo = localStorage.getItem("jogos.mudo") === "1"; } catch (e) { /* sem armazenamento */ }

  const regular = () => { if (!ctx) return; const t = ctx.currentTime; geral.gain.setTargetAtTime(mudo ? 0 : 1, t, .03); gM.gain.setTargetAtTime((volumes.musica / 10) ** 1.6 * 1.5, t, .05); gE.gain.setTargetAtTime((volumes.efeitos / 10) ** 1.4 * .85, t, .03); };
  function criar() {
    const A = window.AudioContext || window.webkitAudioContext; if (ctx || !A) return !!ctx;
    try { ctx = new A({ latencyHint: "interactive" }); } catch (e) { return false; }
    geral = ctx.createGain(); gM = ctx.createGain(); gE = ctx.createGain(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; gM.connect(geral); gE.connect(geral); geral.connect(c); c.connect(ctx.destination);
    ruido = ctx.createBuffer(1, ctx.sampleRate * .5 | 0, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    geral.gain.value = 0; regular(); carregar("efeitos").catch(() => {}); return true;
  }
  const carregar = n => { if (!arquivos.has(n)) arquivos.set(n, fetch(PASTA + n + ".mp3").then(r => { if (!r.ok) throw new Error("som " + n); return r.arrayBuffer(); }).then(b => new Promise((ok, erro) => { const p = ctx.decodeAudioData(b, ok, erro); if (p && p.catch) p.catch(() => {}); })).then(buffer => {
    let desloc = 0; if (n === "efeitos") { const s = buffer.getChannelData(0), fim = buffer.sampleRate * .18 | 0; let m = 0, k = 0; for (let i = 0; i < fim; i++) if (Math.abs(s[i]) > m) { m = Math.abs(s[i]); k = i; } if (m > .15) desloc = k / buffer.sampleRate - INICIO; }
    const r = { buffer, desloc }; arquivos.get(n).pronto = r; return r; }).catch(e => { arquivos.delete(n); throw e; })); return arquivos.get(n); };

  function acordar() {
    if (!criar()) return; try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* toca no iPhone mesmo com a chave no silencioso, quando dá */ }
    if (ctx.state !== "running") { ctx.resume().catch(() => {}); try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { /* tenta no próximo toque */ } }
    if (quer && !tocando) musica(quer);
  }
  for (const n of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(n, () => { if (!ctx || ctx.state !== "running") acordar(); }, true);
  document.addEventListener("visibilitychange", () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });

  function musica(nome) {
    quer = nome; if (!ctx || (tocando && tocando.nome === nome)) return; const vez = ++pedido, m = MUSICAS[nome];
    if (tocando) { const v = tocando, t = ctx.currentTime; v.g.gain.setTargetAtTime(0, t, .15); v.s.stop(t + 1); tocando = null; }
    if (!m) return;
    carregar(m[0]).then(a => { if (vez !== pedido) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = a.buffer; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + m[1]; g.gain.value = 1; s.connect(g); g.connect(gM); s.start(0, .15); tocando = { nome, s, g }; }).catch(() => {});
  }
  const sopro = (t, dur, f0, f1, vol) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; f.type = "lowpass"; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(gE); s.start(t, Math.random() * .2); s.stop(t + dur); };
  const tom = (t, dur, f0, f1, vol, tipo = "sine") => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(gE); o.start(t); o.stop(t + dur); };
  const FEITOS = {
    tiro0: (t, v) => { sopro(t, .16, 7000, 500, .75 * v); tom(t, .13, 260, 55, .8 * v, "triangle"); tom(t, .05, 1500, 500, .16 * v, "square"); },
    tiro1: (t, v) => { sopro(t, .09, 8500, 900, .6 * v); tom(t, .08, 330, 80, .6 * v, "triangle"); },
    tiro2: (t, v) => { sopro(t, .32, 4800, 220, 1 * v); tom(t, .24, 190, 38, 1.1 * v, "triangle"); },
    tiro3: (t, v) => { sopro(t, .13, 7600, 600, .75 * v); tom(t, .11, 240, 60, .8 * v, "triangle"); },
    tiro4: (t, v) => { sopro(t, .5, 9000, 180, 1.1 * v); tom(t, .3, 170, 32, 1.2 * v, "triangle"); tom(t, .06, 2100, 400, .2 * v, "square"); },
    tiro5: (t, v) => { sopro(t, .45, 1500, 300, .9 * v); tom(t, .3, 120, 45, 1 * v, "sawtooth"); },
    chute: (t, v) => { sopro(t, .07, 2600, 400, .45 * v); tom(t, .14, 210, 60, .95 * v); }, passe: (t, v) => { sopro(t, .05, 2000, 400, .25 * v); tom(t, .1, 240, 90, .6 * v); },
    apito: (t, v) => { for (const d of [0, .19]) { tom(t + d, .17, 2300, 2250, .14 * v, "square"); tom(t + d, .17, 2420, 2380, .1 * v, "square"); } }
  };
  function tocar(nome, vol = 1) {
    if (mudo || !ctx || ctx.state !== "running" || vol < .02) return; if (FEITOS[nome]) return FEITOS[nome](ctx.currentTime, vol);
    const e = E[nome], a = arquivos.get("efeitos"); if (!e || !a || !a.pronto) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = a.pronto.buffer; g.gain.value = e[2] * vol; s.connect(g); g.connect(gE); s.start(0, Math.max(0, e[0] + a.pronto.desloc - .002), e[1]);
  }
  /* sons dos botões */
  addEventListener("click", e => { const b = e.target.closest && e.target.closest("button,a"); if (b && !b.closest(".acoes")) tocar(b.classList.contains("op") ? "troca" : b.classList.contains("claro") ? "volta" : "confirma"); }, true);

  return {
    tocar, musica, acordar, volumes, get mudo() { return mudo; }, get estado() { return { contexto: ctx ? ctx.state : "", musica: tocando && tocando.nome, efeitos: !!(arquivos.get("efeitos") || {}).pronto }; },
    calar(v) { mudo = v; try { localStorage.setItem("jogos.mudo", v ? "1" : "0"); } catch (e) { /* segue */ } regular(); },
    volume(qual, v) { volumes[qual] = v; try { localStorage.setItem("jogos.som", JSON.stringify(volumes)); } catch (e) { /* segue */ } regular(); }
  };
})();
