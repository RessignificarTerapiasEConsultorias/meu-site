/* Som dos jogos: músicas e efeitos do Kart Online (comum/audio), mais tiros, recargas, vozes de dor e chutes feitos na hora, sem gravação de ninguém.
   O navegador só deixa tocar depois do primeiro toque na tela; por isso o som "acorda" em qualquer toque. */
window.Som = (() => {
  const PASTA = new URL("audio/", document.currentScript.src).href, INICIO = .1;
  const MUSICAS = { menu: ["m_menu", 60.631587], tiro: ["m_febre", 52.363628, .6], futebol: ["m_ceu", 58.181814], vitoria: ["m_vitoria", 46.08], derrota: ["m_derrota", 41.290317] };
  /* pedaços de efeitos.mp3: início, duração, volume */
  const E = { largada: [.6487, .9841, .575], premio: [3.2646, .5231, .552], explode: [16.1176, 1.1667, .8], dano: [11.0322, .2448, .9], gol: [41.3079, 2.1723, 1.4], acerto: [29.0509, .2428, 1], onda: [21.9928, .7928, .7],
    toque: [32.7257, .07, .5], confirma: [32.8237, .117, .45], volta: [32.9687, .112, .4], troca: [33.2467, .06, .55], moeda: [1.6608, .2849, .5], compra: [34.0344, .6526, .5], recorde: [36.1492, .9869, .45] };
  const guardado = (() => { try { return JSON.parse(localStorage.getItem("jogos.som")) || {}; } catch (e) { return {}; } })(), nivel = v => Number.isInteger(v) && v >= 0 && v <= 10 ? v : null;
  const volumes = { musica: nivel(guardado.musica) ?? 5, efeitos: nivel(guardado.efeitos) ?? 8 };
  let mudo = false, sessao = "playback", conversa = false, ctx = null, geral, gM, gE, ruido, quer = "", tocando = null, pedido = 0; const arquivos = new Map();
  try { mudo = localStorage.getItem("jogos.mudo") === "1"; } catch (e) { /* sem armazenamento */ }

  const regular = () => { if (!ctx) return; const t = ctx.currentTime; geral.gain.setTargetAtTime(mudo ? 0 : 1, t, .03); gM.gain.setTargetAtTime((volumes.musica / 10) ** 1.6 * 1.5 * (conversa ? .4 : 1), t, .05); gE.gain.setTargetAtTime((volumes.efeitos / 10) ** 1.4 * .85, t, .03); };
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
    if (!criar()) return; try { if (navigator.audioSession) navigator.audioSession.type = sessao; } catch (e) { /* toca no iPhone mesmo com a chave no silencioso, quando dá */ }
    if (ctx.state !== "running") { ctx.resume().catch(() => {}); try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { /* tenta no próximo toque */ } }
    if (quer && !tocando) musica(quer);
  }
  for (const n of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(n, () => { if (!ctx || ctx.state !== "running") acordar(); }, true);
  document.addEventListener("visibilitychange", () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });

  function musica(nome) {
    quer = nome; if (!ctx || (tocando && tocando.nome === nome)) return; const vez = ++pedido, m = MUSICAS[nome];
    if (tocando) { const v = tocando, t = ctx.currentTime; v.g.gain.setTargetAtTime(0, t, .15); v.s.stop(t + 1); tocando = null; }
    if (!m) return;
    carregar(m[0]).then(a => { if (vez !== pedido) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = a.buffer; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + m[1]; g.gain.value = m[2] || 1; s.connect(g); g.connect(gM); s.start(0, .15); tocando = { nome, s, g }; }).catch(() => {});
  }
  /* sons que vêm de um lado passam por aqui (ondeSai); eco: a volta do som nas paredes, para os tiros */
  let ondeSai = null, eco = null; const saida = () => ondeSai || gE, comEco = () => { if (eco) return eco; const n = ctx.sampleRate * 1.3 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate); for (const c of [0, 1]) { const d = b.getChannelData(c); let v = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate, k = Math.min(.9, .25 + t * 1.2); v = v * k + (Math.random() * 2 - 1) * (1 - k); d[i] = v * Math.exp(-t * 4.6) * (t < .02 ? 0 : 1) * 2.2; } for (const [t, f] of [[.045, .7], [.09, .5], [.15, .36]]) d[(t + c * .007) * ctx.sampleRate | 0] += f; } eco = ctx.createConvolver(); eco.normalize = true; eco.buffer = b; const g = ctx.createGain(); g.gain.value = .9; eco.connect(g); g.connect(gE); return eco; };
  /* ruído filtrado com começo e fim escolhidos. tipo: lowpass, bandpass ou highpass */
  const chiado = (t, dur, tipo, f0, f1, vol, { q = .8, sobe = .001, pro = null } = {}) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; s.loop = dur > .3; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + sobe); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(saida()); if (pro) g.connect(pro); s.start(t, Math.random() * .2); s.stop(t + dur + .02); };
  /* tiro de verdade: estalo seco, corpo grave, sopro do gás e eco. grave: Hz do corpo; peso: força do grave; brilho: quanto estala; cauda: segundos */
  const disparo = (t, v, { grave = 150, peso = 1, brilho = 1, cauda = .3, ecoa = .5, cano = 1 }) => {
    const mix = ctx.createGain(), forma = ctx.createWaveShaper(), curva = new Float32Array(257); for (let i = 0; i < 257; i++) curva[i] = Math.tanh((i / 128 - 1) * 2.6); forma.curve = curva; mix.gain.value = 1; mix.connect(forma); const g = ctx.createGain(); g.gain.value = v * 1.5; forma.connect(g); g.connect(saida()); const e = ctx.createGain(); e.gain.value = ecoa; g.connect(e); e.connect(comEco());
    const antes = ondeSai; ondeSai = mix; const a = .94 + Math.random() * .12; chiado(t, .018, "highpass", 3200 * a, 2200, 1.5 * brilho); chiado(t, .075 * cano, "bandpass", 1700 * a, 520, 1.5, { q: .6 }); chiado(t + .002, cauda, "lowpass", 5200 * a * brilho, 190, 1.05 * peso); const o = ctx.createOscillator(), h = ctx.createGain(); o.type = "sine"; o.frequency.setValueAtTime(grave * 2.2 * a, t); o.frequency.exponentialRampToValueAtTime(grave * .34, t + .13 * cano + .03); h.gain.setValueAtTime(1.5 * peso, t); h.gain.exponentialRampToValueAtTime(.001, t + .15 * cano + .06); o.connect(h); h.connect(mix); o.start(t); o.stop(t + .4 * cano + .1); ondeSai = antes;
  };
  /* batida de metal: várias notas que não combinam, morrendo rápido */
  const metal = (t, notas, dur, vol, risco = .3) => { for (const [i, f] of notas.entries()) tom(t, dur * (1 - i * .12), f * (1 + Math.random() * .01), f * .995, vol / (1 + i * .5), "sine"); if (risco) chiado(t, .02, "highpass", 5000, 3500, vol * risco * 2); };
  const clique = (t, vol, f = 2600) => { vol *= 2.6; chiado(t, .018, "bandpass", f, f * .7, vol, { q: 2.5 }); chiado(t + .012, .03, "bandpass", f * .45, f * .3, vol * .7, { q: 3 }); };
  /* voz de dor: um som de garganta passando por três filtros, como a boca faz. alto: tom da voz; vogais: [tempo, f1, f2] */
  const gemido = (t, dur, alto, vol, vogais, rouco = .5) => {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), n = ctx.createBufferSource(), ng = ctx.createGain(), g = ctx.createGain(), k = .93 + Math.random() * .16; o.type = "sawtooth"; o2.type = "sawtooth"; for (const [x, d] of [[o, 1], [o2, 1.012]]) { x.frequency.setValueAtTime(alto * .92 * k * d, t); x.frequency.linearRampToValueAtTime(alto * 1.24 * k * d, t + dur * .16); x.frequency.exponentialRampToValueAtTime(alto * .66 * k * d, t + dur); } n.buffer = ruido; n.loop = true; ng.gain.value = rouco;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .025); g.gain.setValueAtTime(vol, t + dur * .35); g.gain.exponentialRampToValueAtTime(.001, t + dur); const treme = ctx.createOscillator(), tg = ctx.createGain(); treme.frequency.value = 27 + Math.random() * 9; tg.gain.value = vol * .3; treme.connect(tg); tg.connect(g.gain); treme.start(t); treme.stop(t + dur * .9);
    for (const [i, q, a] of [[1, 6, 1], [2, 8, .75], [0, 9, .22]]) { const f = ctx.createBiquadFilter(), fg = ctx.createGain(); f.type = "bandpass"; f.Q.value = q; vogais.forEach((x, j) => { const fr = i ? x[i] : 2600; j ? f.frequency.linearRampToValueAtTime(fr * k, t + x[0] * dur) : f.frequency.setValueAtTime(fr * k, t); }); fg.gain.value = a * 2.4; o.connect(f); o2.connect(f); ng.connect(f); f.connect(fg); fg.connect(g); } n.connect(ng); g.connect(saida()); for (const x of [o, o2, n]) { x.start(t); x.stop(t + dur + .03); }
  };
  const DOR = [[.3, [[0, 620, 1150], [1, 480, 900]]], [.38, [[0, 780, 1250], [.5, 640, 1080], [1, 420, 820]]], [.24, [[0, 520, 1000], [1, 560, 950]]]], dor = (t, v, alto) => { const [d, m] = DOR[Math.random() * 3 | 0]; gemido(t + .03, d, alto, .34 * v, m); chiado(t + .05, .2, "bandpass", 1500, 700, .09 * v, { q: .8, sobe: .03 }); }, morte = (t, v, alto) => { gemido(t + .03, .3, alto * 1.18, .4 * v, [[0, 800, 1300], [1, 640, 1050]]); gemido(t + .34, .85, alto * .84, .32 * v, [[0, 620, 1020], [.5, 480, 860], [1, 340, 700]], .9); chiado(t + .7, .6, "bandpass", 900, 380, .1 * v, { q: .7, sobe: .12 }); };
  const sopro = (t, dur, f0, f1, vol) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; f.type = "lowpass"; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(saida()); s.start(t, Math.random() * .2); s.stop(t + dur); };
  const tom = (t, dur, f0, f1, vol, tipo = "sine") => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(saida()); o.start(t); o.stop(t + dur); };
  const FEITOS = {
    tiro0: (t, v) => disparo(t, v, { grave: 170, peso: 1.15, cauda: .34, ecoa: .6, cano: 1.2 }),                      // revólver: grave e longo
    tiro1: (t, v) => { disparo(t, v * .9, { grave: 210, peso: .85, cauda: .22, ecoa: .45, brilho: 1.1 }); clique(t + .05, .12 * v, 3400); },
    tiro2: (t, v) => { disparo(t, v * .95, { grave: 185, peso: 1, cauda: .25, ecoa: .5, brilho: 1.1 }); clique(t + .05, .12 * v, 3100); },
    tiro3: (t, v) => { disparo(t, v * 1, { grave: 235, peso: .7, cauda: .13, ecoa: .26, cano: .7 }); clique(t + .035, .1 * v, 3800); },
    tiro4: (t, v) => { disparo(t, v * 1.1, { grave: 110, peso: 1.6, cauda: .5, ecoa: .75, cano: 1.7, brilho: .8 }); clique(t + .36, .3 * v, 1500); clique(t + .5, .34 * v, 1900); },
    tiro5: (t, v) => { disparo(t, v * 1.05, { grave: 180, peso: .95, cauda: .19, ecoa: .4, brilho: 1.25 }); clique(t + .045, .1 * v, 3600); },
    tiro6: (t, v) => { disparo(t, v * 1.05, { grave: 120, peso: 1.45, cauda: .6, ecoa: 1, cano: 1.6, brilho: 1.3 }); clique(t + .55, .28 * v, 2100); clique(t + .8, .3 * v, 1700); },
    tiro7: (t, v) => { chiado(t, .7, "lowpass", 2600, 240, .9 * v, { sobe: .01 }); chiado(t + .03, .5, "bandpass", 900, 2600, .5 * v, { q: 1.4, sobe: .08 }); tom(t, .25, 130, 40, v); },
    explosao: (t, v) => { disparo(t, v * .95, { grave: 75, peso: 2.2, cauda: 1.1, ecoa: 1, cano: 3, brilho: .6 }); chiado(t + .05, 1.2, "lowpass", 900, 60, .8 * v, { sobe: .02 }); },
    seco: (t, v) => clique(t, 1.1 * v, 2900), saca: (t, v) => { chiado(t, .1, "bandpass", 700, 1500, .2 * v, { q: 1, sobe: .03 }); clique(t + .12, .4 * v, 1800); },
    /* recargas: d = quanto demora */
    recargaTambor: (t, v, d = 2.4) => { clique(t + .1, .5 * v, 1700); for (let i = 0; i < 6; i++) metal(t + .3 + i * .035 + Math.random() * .02, [4200 + i * 170, 6300], .12, .05 * v, .2); for (let i = 0; i < 6; i++) clique(t + d * (.4 + i * .07), .26 * v, 2300 + i * 60); for (let i = 0; i < 7; i++) clique(t + d * .84 + i * .022, .12 * v, 3200); clique(t + d * .95, .7 * v, 1500); },
    recargaPente: (t, v, d = 1.7) => { clique(t + d * .12, .45 * v, 1900); chiado(t + d * .14, .12, "bandpass", 1300, 600, .16 * v, { q: 1.5, sobe: .02 }); chiado(t + d * .62, .1, "bandpass", 600, 1400, .18 * v, { q: 1.5, sobe: .03 }); clique(t + d * .71, .75 * v, 1300); clique(t + d * .88, .55 * v, 2100); clique(t + d * .93, .7 * v, 2700); },
    recargaCartucho: (t, v, d = 2.9) => { for (let i = 0; i < 5; i++) { clique(t + d * (.14 + i * .135), .4 * v, 1500); clique(t + d * (.14 + i * .135) + .06, .3 * v, 2300); } clique(t + d * .87, .6 * v, 1300); clique(t + d * .94, .7 * v, 1800); },
    /* quem leva o tiro */
    carne: (t, v) => { chiado(t, .07, "lowpass", 1500, 260, .8 * v); tom(t, .09, 150, 55, .8 * v); chiado(t + .02, .11, "bandpass", 850, 420, .4 * v, { q: 1.6, sobe: .01 }); },
    colete: (t, v) => { chiado(t, .06, "lowpass", 900, 200, .9 * v); tom(t, .13, 120, 48, 1.1 * v, "triangle"); clique(t + .01, .3 * v, 1100); },
    capacete: (t, v) => { metal(t, [1240, 1930, 2870, 4110, 5480], .5, .26 * v, 1); chiado(t, .04, "bandpass", 2400, 1200, .7 * v, { q: 1.2 }); chiado(t + .05, .3, "bandpass", 3800, 1500, .1 * v, { q: 6, sobe: .02 }); },
    dorM: (t, v) => dor(t, v, 148), dorF: (t, v) => dor(t, v, 246), morteM: (t, v) => morte(t, v, 138), morteF: (t, v) => morte(t, v, 232),
    queda: (t, v) => { for (const [d, k] of [[0, 1], [.13, .6], [.24, .3]]) { tom(t + d, .13, 95, 38, k * v); chiado(t + d, .12, "lowpass", 620, 130, .6 * k * v); } metal(t + .1, [900, 1510, 2350], .16, .07 * v, .5); },
    zunido: (t, v) => { chiado(t, .16, "bandpass", 4300, 1300, .6 * v, { q: 5, sobe: .03 }); chiado(t + .03, .02, "highpass", 5200, 4000, .5 * v); }, marca: (t, v) => { tom(t, .045, 1750, 1500, .16 * v, "triangle"); if (v > .8) tom(t + .06, .09, 1250, 1050, .18 * v, "triangle"); },
    chute: (t, v) => { sopro(t, .07, 2600, 400, .45 * v); tom(t, .14, 210, 60, .95 * v); }, passe: (t, v) => { sopro(t, .05, 2000, 400, .25 * v); tom(t, .1, 240, 90, .6 * v); },
    apito: (t, v) => { for (const d of [0, .19]) { tom(t + d, .17, 2300, 2250, .14 * v, "square"); tom(t + d, .17, 2420, 2380, .1 * v, "square"); } }
  };
  /* lado: -1 (esquerda) a 1 (direita). extra: o que o som precisar, como a duração da recarga */
  function tocar(nome, vol = 1, lado = 0, extra) {
    if (mudo || !ctx || ctx.state !== "running" || vol < .02) return; if (FEITOS[nome]) { ondeSai = null; if (Math.abs(lado) > .05 && ctx.createStereoPanner) { ondeSai = ctx.createStereoPanner(); ondeSai.pan.value = Math.max(-1, Math.min(1, lado)); ondeSai.connect(gE); } try { FEITOS[nome](ctx.currentTime, vol, extra); } finally { ondeSai = null; } return; }
    const e = E[nome], a = arquivos.get("efeitos"); if (!e || !a || !a.pronto) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = a.pronto.buffer; g.gain.value = e[2] * vol; s.connect(g); g.connect(gE); s.start(0, Math.max(0, e[0] + a.pronto.desloc - .002), e[1]);
  }
  /* sons dos botões */
  addEventListener("click", e => { const b = e.target.closest && e.target.closest("button,a"); if (b && !b.closest(".acoes")) tocar(b.classList.contains("op") ? "troca" : b.classList.contains("claro") ? "volta" : "confirma"); }, true);

  /* o que a conversa por voz usa: mede quem fala e avisa o iPhone que o microfone está em uso. Com a voz ligada, a música fica baixinha */
  const paraVoz = { get ctx() { return ctx; }, retoma() { if (ctx && ctx.state !== "running") ctx.resume().catch(() => {}); }, captura(v) { sessao = v ? "play-and-record" : "playback"; try { if (navigator.audioSession) navigator.audioSession.type = sessao; } catch (e) { /* só existe no Safari novo */ } }, conversa(v) { conversa = v; regular(); } };

  return {
    paraVoz, tocar, musica, acordar, volumes, get mudo() { return mudo; }, get estado() { return { contexto: ctx ? ctx.state : "", musica: tocando && tocando.nome, efeitos: !!(arquivos.get("efeitos") || {}).pronto }; },
    calar(v) { mudo = v; try { localStorage.setItem("jogos.mudo", v ? "1" : "0"); } catch (e) { /* segue */ } regular(); },
    volume(qual, v) { volumes[qual] = v; try { localStorage.setItem("jogos.som", JSON.stringify(volumes)); } catch (e) { /* segue */ } regular(); }
  };
})();
