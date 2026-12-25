/* Motor comum: cuida de tela, controles, pausa, som, recorde e telas de início e fim.
   Cada jogo só escreve as próprias regras. Uso:

   Motor.criar({
     id, nome, resumo, fundo,          identificação e cor das bordas
     controles: { teclado:[[tecla, o que faz]], toque:[[...]] },
     acoes: [{ id, nome, teclas:[] }], botões de ação (viram botões na tela do celular)
     mira: true,                       liga mouse e segundo manche para mirar
     comecar(m),                       zera a partida
     passo(dt, m),                     avança a partida (60 vezes por segundo)
     desenho(ctx, m)                   desenha num campo de 1600 x 900
   });

   O que "m" oferece: m.eixo {x,y}; m.acao(id) (acabou de apertar); m.mira {x,y,ativa,toque,fogo};
   m.placar(texto); m.som(nome); m.fim({ titulo, texto, pontos }). */
window.Motor = (() => {
  const L = 1600, A = 900;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const ler = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento, segue o jogo */ } };

  /* frequência inicial, final, duração, tipo de onda */
  const SONS = { chute: [220, 90, .12, "square"], passe: [330, 220, .08, "square"], gol: [440, 1100, .5, "triangle"], apito: [1500, 1450, .35, "square"],
    tiro: [760, 240, .08, "square"], acerto: [260, 120, .07, "sawtooth"], explode: [180, 40, .25, "sawtooth"], dano: [300, 70, .3, "square"], premio: [520, 1040, .2, "triangle"] };

  function criar(jogo) {
    const arena = el("div", "arena"), tela = el("canvas"), ctx = tela.getContext("2d");
    const placar = el("div", "placar"), cantos = el("div", "cantos");
    const btSom = el("button", "bt claro"), btPausa = el("button", "bt claro", "Pausa");
    cantos.append(btSom, btPausa); arena.append(tela, placar, cantos, el("p", "deitar", "Deite o celular para jogar melhor")); arena.style.background = jogo.fundo; document.body.append(arena);

    const teclas = new Set(), apertou = new Set(), acoes = jogo.acoes || [];
    const m = { L, A, eixo: { x: 0, y: 0 }, mira: { x: 0, y: 0, ativa: false, toque: false, fogo: false }, estado: "inicio" };
    let escala = 1, dx = 0, dy = 0, cortina = null, mudo = ler("jogos.mudo") === "1", audio = null;

    /* som */
    const rotuloSom = () => { btSom.textContent = mudo ? "Ligar som" : "Tirar som"; };
    rotuloSom();
    btSom.onclick = () => { mudo = !mudo; gravar("jogos.mudo", mudo ? "1" : "0"); rotuloSom(); btSom.blur(); };
    m.som = nome => {
      const s = SONS[nome]; if (mudo || !s || !audio) return;
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = s[3]; o.frequency.setValueAtTime(s[0], t); o.frequency.exponentialRampToValueAtTime(s[1], t + s[2]);
      g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.001, t + s[2]);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + s[2]);
    };

    /* tamanho da tela */
    const medir = () => {
      const r = Math.min(devicePixelRatio || 1, 2), w = arena.clientWidth, h = arena.clientHeight;
      tela.width = w * r; tela.height = h * r;
      escala = Math.min(w / L, h / A); dx = (w - L * escala) / 2; dy = (h - A * escala) / 2;
    };
    addEventListener("resize", medir); medir();

    /* teclado */
    addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "Escape" || e.code === "KeyP") { if (!e.repeat) { if (m.estado === "jogando") pausar(); else if (m.estado === "pausa") seguir(); } return; }
      if (m.estado !== "jogando") return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (!e.repeat) for (const a of acoes) if (a.teclas.includes(e.code)) apertou.add(a.id);
      teclas.add(e.code);
    });
    addEventListener("keyup", e => teclas.delete(e.code));

    /* manches do celular */
    const manche = (lado, nome) => {
      const base = el("div", "manche so-toque " + lado), pino = el("i"), v = { x: 0, y: 0, ativo: false };
      base.append(pino, el("b", "", nome)); arena.append(base);
      let dedo = null;
      const mover = e => {
        const r = base.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 52, y = (e.clientY - r.top - r.height / 2) / 52;
        const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
        v.x = x; v.y = y; pino.style.transform = `translate(${x * 44}px,${y * 44}px)`;
      };
      const soltar = e => { if (e && e.pointerId !== dedo) return; dedo = null; v.x = v.y = 0; v.ativo = false; pino.style.transform = ""; };
      base.addEventListener("pointerdown", e => { if (dedo !== null) return; dedo = e.pointerId; v.ativo = true; base.setPointerCapture(dedo); mover(e); });
      base.addEventListener("pointermove", e => { if (e.pointerId === dedo) mover(e); });
      for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) base.addEventListener(n, soltar);
      return Object.assign(v, { soltar: () => soltar() });
    };
    const andar = manche("esq", "Andar"), apontar = jogo.mira ? manche("dir", "Mirar e atirar") : null;
    if (acoes.length) {
      const caixa = el("div", "acoes so-toque");
      for (const a of acoes) { const b = el("button", "bt", a.nome); b.addEventListener("pointerdown", () => { if (m.estado === "jogando") apertou.add(a.id); }); caixa.append(b); }
      arena.append(caixa);
    }
    const usarToque = sim => arena.classList.toggle("toque", sim);
    usarToque(matchMedia("(pointer:coarse)").matches);
    addEventListener("pointerdown", e => usarToque(e.pointerType === "touch"), true);

    /* mouse */
    const rato = { x: L / 2, y: A / 2, visto: false, fogo: false };
    const ratoEm = e => { rato.x = (e.clientX - dx) / escala; rato.y = (e.clientY - dy) / escala; rato.visto = true; };
    tela.addEventListener("pointermove", e => { if (e.pointerType !== "touch") ratoEm(e); });
    tela.addEventListener("pointerdown", e => { if (e.pointerType !== "touch" && e.button === 0) { ratoEm(e); rato.fogo = true; } });
    addEventListener("pointerup", e => { if (e.pointerType !== "touch") rato.fogo = false; });
    arena.addEventListener("contextmenu", e => e.preventDefault());

    const soltarTudo = () => { teclas.clear(); apertou.clear(); rato.fogo = false; andar.soltar(); if (apontar) apontar.soltar(); };
    const lerControles = () => {
      const t = (...c) => c.some(k => teclas.has(k)) ? 1 : 0;
      let x = t("KeyD", "ArrowRight") - t("KeyA", "ArrowLeft"), y = t("KeyS", "ArrowDown") - t("KeyW", "ArrowUp");
      const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
      if (andar.ativo) { x = andar.x; y = andar.y; }
      m.eixo.x = x; m.eixo.y = y;
      if (!apontar) return;
      const mi = m.mira; mi.toque = apontar.ativo;
      if (apontar.ativo) { mi.x = apontar.x; mi.y = apontar.y; mi.ativa = mi.fogo = Math.hypot(mi.x, mi.y) > .25; }
      else { mi.x = rato.x; mi.y = rato.y; mi.ativa = rato.visto; mi.fogo = rato.fogo; }
    };
    m.acao = id => apertou.has(id);
    m.segurando = codigo => teclas.has(codigo);
    m.placar = texto => { if (placar.textContent !== texto) placar.textContent = texto; };

    /* telas */
    const fechar = () => { if (cortina) cortina.remove(); cortina = null; };
    const abrir = (titulo, textos, botoes, extra) => {
      fechar(); soltarTudo(); cortina = el("div", "cortina");
      const c = el("section", "cartao"); c.setAttribute("role", "dialog"); c.setAttribute("aria-label", titulo);
      c.append(el("h1", "", titulo), ...textos.filter(Boolean).map(t => el("p", "", t))); if (extra) c.append(extra);
      const fila = el("div", "fila");
      botoes.forEach(([n, f], i) => { const b = el("button", i ? "bt claro" : "bt", n); b.onclick = f; fila.append(b); });
      const volta = el("a", "bt claro", "Outros jogos"); volta.href = "../index.html"; fila.append(volta);
      c.append(fila); cortina.append(c); arena.append(cortina); fila.firstChild.focus({ preventScroll: true });
    };
    const ajuda = () => {
      const dl = el("dl"), lista = arena.classList.contains("toque") ? jogo.controles.toque : jogo.controles.teclado;
      for (const [k, v] of lista) dl.append(el("dt", "", k), el("dd", "", v)); return dl;
    };
    const jogar = () => {
      try { audio = audio || new AudioContext(); audio.resume().catch(() => {}); } catch (e) { audio = null; }
      fechar(); soltarTudo(); jogo.comecar(m); m.estado = "jogando"; btPausa.hidden = false;
    };
    const seguir = () => { fechar(); soltarTudo(); m.estado = "jogando"; };
    const pausar = () => { if (m.estado !== "jogando") return; m.estado = "pausa"; abrir("Pausa", [], [["Continuar", seguir], ["Recomeçar", jogar]], ajuda()); };
    btPausa.onclick = pausar;
    m.fim = ({ titulo, texto, pontos }) => {
      if (m.estado !== "jogando") return;
      m.estado = "fim"; btPausa.hidden = true;
      const chave = "jogos." + jogo.id + ".recorde", antes = Number(ler(chave)) || 0, novo = pontos > antes;
      if (novo) gravar(chave, String(pontos));
      abrir(titulo, [texto, novo ? "Novo recorde!" : antes ? "Seu recorde: " + antes : ""], [["Jogar de novo", jogar]]);
    };
    addEventListener("blur", pausar);
    document.addEventListener("visibilitychange", () => { if (document.hidden) pausar(); });

    /* ciclo */
    const P = 1 / 60; let ultimo = 0, sobra = 0;
    m.avancar = () => { lerControles(); jogo.passo(P, m); apertou.clear(); };
    const quadro = agora => {
      sobra = Math.min(sobra + (agora - ultimo) / 1000, .1); ultimo = agora;
      while (sobra >= P) { sobra -= P; if (m.estado === "jogando") m.avancar(); }
      const r = tela.width / (arena.clientWidth || 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, tela.width, tela.height);
      ctx.setTransform(r * escala, 0, 0, r * escala, r * dx, r * dy);
      jogo.desenho(ctx, m); requestAnimationFrame(quadro);
    };
    jogo.comecar(m); btPausa.hidden = true;
    abrir(jogo.nome, [jogo.resumo], [["Jogar", jogar]], ajuda());
    requestAnimationFrame(t => { ultimo = t; quadro(t); });
    return m;
  }

  /* utilidades para os jogos */
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const sorteio = (a, b) => a + Math.random() * (b - a);
  const bola = (c, x, y, r, cor, linha = 5) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = cor; c.fill(); if (linha) { c.lineWidth = linha; c.strokeStyle = "#14204A"; c.stroke(); } };
  const caixa = (c, x, y, w, h, r, cor, linha = 5) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = cor; c.fill(); if (linha) { c.lineWidth = linha; c.strokeStyle = "#14204A"; c.stroke(); } };
  const sombra = (c, x, y, r) => { c.beginPath(); c.ellipse(x + 6, y + 10, r, r * .85, 0, 0, 7); c.fillStyle = "#14204a40"; c.fill(); };
  const fundoPronto = pintar => { const t = document.createElement("canvas"); t.width = L; t.height = A; pintar(t.getContext("2d")); return t; };
  return { criar, dist, limitar, sorteio, bola, caixa, sombra, fundoPronto };
})();
