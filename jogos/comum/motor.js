/* Motor comum: tela cheia com câmera, controles, som, recorde, telas e salas. Cada jogo escreve só as próprias regras.

   Motor.criar({
     id, nome, resumo, fundo, max,              max = pessoas por sala
     controles: { teclado:[[tecla, efeito]], toque:[[...]] },
     acoes: [{ id, nome, teclas:[] }],
     tres: true, preparar(arena),               jogo em 3D: desenha a própria cena e recebe girar() e controle()
     config: { ... },                           opções iniciais (só números e textos)
     opcoes(config, mudar, { souDono, lado, sozinho }) -> elemento com as escolhas
     lados(config) -> null (todos juntos) ou [{ nome, marca, vagas }, { ... }]
     partida(config, elenco, api) -> {          elenco: [{ id, nome, lado }]
       mundo: { w, h }, passo(dt, controles), foto(), aplicar(foto), suavizar(dt),
       camera(id) -> { x, y }, placar(id), desenho(ctx, id, visao) }
     resultado(fim, id) -> { titulo, texto, pontos }
   });
   controles[id] = { x, y, ang, mirando, fogo, <acao>: true só no instante do toque }
   api.evento(som, aviso) toca som e mostra letreiro para todos; api.fim(dados) encerra. */
window.Motor = (() => {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const botao = (texto, f, claro) => { const b = el("button", claro ? "bt claro" : "bt", texto); b.type = "button"; b.onclick = f; return b; };
  const ler = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento, segue o jogo */ } };
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const EU = "eu", P = 1 / 60;
  /* frequência inicial, final, duração, tipo de onda */
  const SONS = { chute: [220, 90, .12, "square"], passe: [330, 220, .08, "square"], gol: [440, 1100, .5, "triangle"], apito: [1500, 1450, .35, "square"],
    tiro: [760, 240, .08, "square"], acerto: [260, 120, .07, "sawtooth"], explode: [180, 40, .25, "sawtooth"], dano: [300, 70, .3, "square"], premio: [520, 1040, .2, "triangle"] };

  /* linha de escolhas: [[valor, texto]] */
  const escolha = (titulo, itens, atual, mudar, pode = true) => {
    const f = el("fieldset", "escolha"); f.append(el("legend", "", titulo));
    for (const [v, t] of itens) { const b = el("button", v === atual ? "op sim" : "op", t); b.type = "button"; b.setAttribute("aria-pressed", v === atual); b.disabled = !pode; b.onclick = () => mudar(v); f.append(b); }
    return f;
  };

  function criar(jogo) {
    const arena = el("div", "arena"), tela = el("canvas"), ctx = tela.getContext("2d");
    const placar = el("div", "placar"), cantos = el("div", "cantos"), espera = el("p", "espera"), btSom = el("button", "bt claro"), btPausa = el("button", "bt claro", "Pausa"), tres = !!jogo.tres;
    cantos.append(btSom, btPausa); espera.hidden = true;
    arena.append(tela, placar, cantos, espera, el("p", "deitar", "Deite o celular para jogar melhor")); arena.style.background = jogo.fundo; document.body.append(arena); if (jogo.preparar) jogo.preparar(arena);

    const teclas = new Set(), acoes = jogo.acoes || [], toques = Object.fromEntries(acoes.map(a => [a.id, 0]));
    let estado = "menu", sala = null, meuId = EU, p = null, elenco = [], config = { ...jogo.config }, escala = 1, cam = { x: 0, y: 0 }, visao = { x: 0, y: 0, w: 1600, h: 900 };
    let cortina = null, mudo = ler("jogos.mudo") === "1", audio = null, aviso = null, eventos = [], nEvento = 0, visto = 0, numero = 0, fimDados = null, fimEnvios = 0, ultimaFoto = 0, nFoto = 0, fotoVista = 0, recado = "", pausouEm = 0;
    const remotos = {}, contados = {};
    try { Object.assign(config, JSON.parse(ler("jogos." + jogo.id + ".config") || "{}")); } catch (e) { /* usa o padrão */ }

    /* som */
    const acordarSom = () => { try { audio = audio || new AudioContext(); audio.resume().catch(() => {}); } catch (e) { audio = null; } };
    const rotuloSom = () => { btSom.textContent = mudo ? "Ligar som" : "Tirar som"; }; rotuloSom();
    btSom.onclick = () => { mudo = !mudo; gravar("jogos.mudo", mudo ? "1" : "0"); rotuloSom(); btSom.blur(); };
    const som = nome => {
      const s = SONS[nome]; if (mudo || !s || !audio) return;
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = s[3]; o.frequency.setValueAtTime(s[0], t); o.frequency.exponentialRampToValueAtTime(s[1], t + s[2]);
      g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + s[2]); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + s[2]);
    };
    const mostrarEvento = ([, s, a]) => { som(s); if (a) aviso = { texto: a, t: 1.5 }; };

    /* tela cheia: o campo sempre cobre a tela inteira e a câmera acompanha */
    const medir = () => {
      const r = Math.min(devicePixelRatio || 1, 2), w = arena.clientWidth || 1, h = arena.clientHeight || 1;
      tela.width = w * r; tela.height = h * r;
      if (tres) { escala = 1; Object.assign(visao, { x: 0, y: 0, w, h }); return; }
      const m = p ? p.mundo : { w: 1600, h: 900 };
      escala = Math.max(w > h ? h / 860 : w / 860, w / m.w, h / m.h); visao.w = w / escala; visao.h = h / escala;
    };
    const mirarCamera = dt => {
      if (tres) return;
      const a = p.camera(meuId), k = dt ? 1 - Math.exp(-7 * dt) : 1; cam.x += (a.x - cam.x) * k; cam.y += (a.y - cam.y) * k;
      visao.x = limitar(cam.x - visao.w / 2, 0, p.mundo.w - visao.w); visao.y = limitar(cam.y - visao.h / 2, 0, p.mundo.h - visao.h);
    };
    addEventListener("resize", medir);

    /* teclado */
    addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === "INPUT") return;
      if (e.code === "Escape" || e.code === "KeyP") { if (!e.repeat) { if (estado !== "pausa") pausar(); else if (performance.now() - pausouEm > 350) seguir(); } return; }
      if (estado !== "jogando") return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (!e.repeat) for (const a of acoes) if (a.teclas.includes(e.code)) toques[a.id]++;
      teclas.add(e.code);
    });
    addEventListener("keyup", e => teclas.delete(e.code));

    /* manches do celular */
    const manche = (lado, nome) => {
      const base = el("div", "manche so-toque " + lado), pino = el("i"), v = { x: 0, y: 0, ativo: false }; base.append(pino, el("b", "", nome)); arena.append(base);
      let dedo = null;
      const mover = e => {
        const r = base.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 52, y = (e.clientY - r.top - r.height / 2) / 52;
        const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } v.x = x; v.y = y; pino.style.transform = `translate(${x * 44}px,${y * 44}px)`;
      };
      const soltar = e => { if (e && e.pointerId !== dedo) return; dedo = null; v.x = v.y = 0; v.ativo = false; pino.style.transform = ""; };
      base.addEventListener("pointerdown", e => { if (dedo !== null) return; dedo = e.pointerId; v.ativo = true; base.setPointerCapture(dedo); mover(e); });
      base.addEventListener("pointermove", e => { if (e.pointerId === dedo) mover(e); });
      for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) base.addEventListener(n, soltar);
      v.soltar = () => soltar(); return v;
    };
    const andar = manche("esq", "Andar");
    if (acoes.length) {
      const caixa = el("div", "acoes so-toque");
      for (const a of acoes) { const b = el("button", "bt", a.nome); b.addEventListener("pointerdown", () => { if (estado === "jogando") toques[a.id]++; }); caixa.append(b); }
      arena.append(caixa);
    }
    const usarToque = sim => arena.classList.toggle("toque", sim);
    usarToque(matchMedia("(pointer:coarse)").matches);
    addEventListener("pointerdown", e => usarToque(e.pointerType === "touch"), true);

    /* 3D: mouse preso na tela ou dedo arrastando para virar */
    const rato = { fogo: false, zoom: false, x: -1, y: -1 }, dedos = new Map(); let girou = 0;
    const prender = () => { if (tres && !arena.classList.contains("toque") && tela.requestPointerLock) { try { const r = tela.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* segue sem prender */ } } };
    if (tres) {
      const preso = () => document.pointerLockElement === tela, girar = (x, y, t) => { if (estado === "jogando") { p.girar(x, y, t); girou = performance.now(); } };
      tela.addEventListener("pointerdown", e => {
        if (e.pointerType === "touch") { dedos.set(e.pointerId, [e.clientX, e.clientY]); tela.setPointerCapture(e.pointerId); return; }
        if (estado !== "jogando") return; if (!preso()) prender(); if (e.button === 0) rato.fogo = true; if (e.button === 2) rato.zoom = true;
      });
      addEventListener("mousedown", e => { if (preso()) { if (e.button === 0) rato.fogo = true; if (e.button === 2) rato.zoom = true; } });
      addEventListener("mouseup", e => { if (e.button === 0) rato.fogo = false; if (e.button === 2) rato.zoom = false; });
      addEventListener("mousemove", e => { if (arena.classList.contains("toque")) return; rato.x = preso() ? -1 : e.clientX; rato.y = e.clientY; if (preso() || e.target === tela) girar(limitar(e.movementX, -200, 200), limitar(e.movementY, -200, 200), false); });
      document.addEventListener("pointerlockchange", () => { if (!preso()) { rato.fogo = rato.zoom = false; if (estado === "jogando") pausar(); } });
      const arrastar = e => { const d = dedos.get(e.pointerId); if (!d) return; girar(e.clientX - d[0], e.clientY - d[1], true); d[0] = e.clientX; d[1] = e.clientY; }, largar = e => dedos.delete(e.pointerId);
      tela.addEventListener("pointermove", arrastar); for (const n of ["pointerup", "pointercancel"]) tela.addEventListener(n, largar);
      const caixa = el("div", "acoes so-toque"), zoom = el("button", "bt claro", "Zoom"), fogo = el("button", "bt fogo", "Atirar"); caixa.append(zoom, fogo); arena.append(caixa); zoom.onclick = () => { rato.zoom = !rato.zoom; zoom.classList.toggle("sol", rato.zoom); };
      fogo.addEventListener("pointerdown", e => { dedos.set(e.pointerId, [e.clientX, e.clientY]); fogo.setPointerCapture(e.pointerId); rato.fogo = true; }); fogo.addEventListener("pointermove", arrastar); for (const n of ["pointerup", "pointercancel"]) fogo.addEventListener(n, e => { largar(e); rato.fogo = false; });
    }
    arena.addEventListener("contextmenu", e => { if (e.target.tagName !== "INPUT") e.preventDefault(); });
    const soltarTudo = () => { teclas.clear(); rato.fogo = false; andar.soltar(); dedos.clear(); };

    /* controles: [x, y, ângulo, mirando, fogo, contagem de cada ação]; em 3D: [x, y, ângulo, 1, fogo, inclinação] */
    const meuControle = () => {
      if (tres) {
        const t = (...c) => c.some(k => teclas.has(k)) ? 1 : 0, joga = estado === "jogando", toque = arena.classList.contains("toque"); let x = t("KeyD") - t("KeyA"), y = t("KeyS") - t("KeyW"); if (x && y) { x *= .707; y *= .707; } if (andar.ativo) { x = andar.x; y = andar.y; } if (!joga) x = y = 0;
        let gx = t("ArrowRight") - t("ArrowLeft"), gy = t("ArrowDown") - t("ArrowUp"); if (joga && rato.x >= 0 && !toque) { const w = arena.clientWidth; if (rato.x > w * .9) gx += .8; if (rato.x < w * .1) gx -= .8; } if (joga && (gx || gy)) p.girar(gx * 16, gy * 9, false);
        return p.controle({ x, y, fogo: joga && (rato.fogo || !!t("Space")), zoom: joga && rato.zoom, toque, girando: performance.now() - girou < 120 }, meuId, P);
      }
      if (estado !== "jogando") return [0, 0, 0, 0, 0, ...acoes.map(a => toques[a.id])];
      const t = (...c) => c.some(k => teclas.has(k)) ? 1 : 0;
      let x = t("KeyD", "ArrowRight") - t("KeyA", "ArrowLeft"), y = t("KeyS", "ArrowDown") - t("KeyW", "ArrowUp"); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
      if (andar.ativo) { x = andar.x; y = andar.y; }
      return [+x.toFixed(2), +y.toFixed(2), 0, 0, 0, ...acoes.map(a => toques[a.id])];
    };
    const abrirControle = (id, c) => {
      const n = v => Number.isFinite(v) ? v : 0;
      let x = limitar(n(c[0]), -1, 1), y = limitar(n(c[1]), -1, 1); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
      const r = { x, y, ang: n(c[2]), mirando: !!c[3], fogo: n(c[4]), inc: tres ? n(c[5]) : 0 }, antes = contados[id];
      acoes.forEach((a, i) => { r[a.id] = !!antes && c[5 + i] > antes[i]; }); contados[id] = acoes.map((a, i) => n(c[5 + i])); return r;
    };

    /* telas */
    const fechar = () => { if (cortina) cortina.remove(); cortina = null; };
    const abrir = (titulo, partes, larga) => {
      const rolagem = cortina && cortina.dataset.t === titulo ? cortina.scrollTop : 0, novo = !cortina || cortina.dataset.t !== titulo; fechar(); soltarTudo();
      cortina = el("div", "cortina"); cortina.dataset.t = titulo;
      const c = el("section", larga ? "cartao largo" : "cartao"); c.setAttribute("role", "dialog"); c.setAttribute("aria-label", titulo);
      c.append(el("h1", "", titulo), ...partes.filter(Boolean).map(t => typeof t === "string" ? el("p", "", t) : t)); cortina.append(c); arena.append(cortina); cortina.scrollTop = rolagem;
      if (novo) { const f = c.querySelector(".bt"); if (f && !arena.classList.contains("toque")) f.focus({ preventScroll: true }); }
    };
    const fila = (...b) => { const f = el("div", "fila"); f.append(...b.filter(Boolean)); return f; };
    const outros = () => { const a = el("a", "bt claro", "Outros jogos"); a.href = "../index.html"; return a; };
    const ajuda = () => { const dl = el("dl"); for (const [k, v] of arena.classList.contains("toque") ? jogo.controles.toque : jogo.controles.teclado) dl.append(el("dt", "", k), el("dd", "", v)); return dl; };
    const alerta = () => { if (!recado) return null; const e = el("p", "erro", recado); e.setAttribute("role", "alert"); recado = ""; return e; };
    const guardarConfig = () => gravar("jogos." + jogo.id + ".config", JSON.stringify(config));

    function menu() {
      estado = "menu"; btPausa.hidden = true; espera.hidden = true;
      abrir(jogo.nome, [alerta(), jogo.resumo, fila(botao("Jogar agora", preparar), botao("Jogar com amigos", () => comAmigos()), outros()), ajuda()]);
    }
    function preparar() {
      const mudar = (k, v) => { config[k] = v; guardarConfig(); preparar(); };
      abrir("Monte a partida", [jogo.opcoes(config, mudar, { souDono: true, lado: 0, sozinho: true }), fila(botao("Começar", () => { acordarSom(); iniciar(config, [{ id: EU, nome: "Você", lado: 0 }]); }), botao("Voltar", menu, true))], true);
    }
    function comAmigos(codigo = "") {
      let ocupado = false;
      const campo = (id, rotulo, valor, max) => { const l = el("label", "campo", rotulo), i = el("input"); i.id = id; i.value = valor; i.maxLength = max; i.autocomplete = "off"; l.append(i); return [l, i]; };
      const [l1, nome] = campo("apelido", "Seu apelido", ler("jogos.apelido") || "", 14), [l2, cod] = campo("codigo", "Código da sala", codigo, 6); cod.autocapitalize = "characters"; cod.placeholder = "Ex.: KRTBXZ";
      const er = el("p", "erro", recado); er.setAttribute("role", "alert"); recado = "";
      const ir = async f => {
        const n = nome.value.trim(); if (ocupado) return; if (!n) { er.textContent = "Escolha um apelido primeiro."; nome.focus(); return; }
        ocupado = true; er.textContent = "Conectando..."; gravar("jogos.apelido", n); acordarSom();
        try { const s = await f(n); if (estado !== "menu" || !er.isConnected) return s.sair(); receber(s); } catch (e) { if (!e.paraPessoa) console.error(e); er.textContent = e.paraPessoa ? e.message : "Algo falhou. Tente de novo."; }
        ocupado = false;
      };
      const criarB = botao("Criar sala", () => ir(n => Rede.criar(jogo.id, n, config)), !!codigo), entrarB = botao("Entrar na sala", () => ir(n => Rede.entrar(jogo.id, cod.value, n, jogo.max)), !codigo);
      cod.onkeydown = e => { if (e.key === "Enter") entrarB.click(); };
      abrir("Jogar com amigos", [`Até ${jogo.max} pessoas, cada uma no seu aparelho. Robôs completam as vagas.`, l1, er, fila(criarB), l2, fila(entrarB, botao("Voltar", menu, true))]);
    }

    /* sala */
    function receber(s) {
      sala = s; meuId = s.eu; numero = s.inicio ? s.inicio.n : 0; estado = "sala";
      try { history.replaceState(null, "", location.pathname + location.search.replace(/[?&]sala=[^&]*/, "").replace(/^&/, "?")); } catch (e) { /* endereço fica como está */ }
      s.aoMudar = () => { if (s.inicio && s.inicio.n > numero) { numero = s.inicio.n; iniciar(s.inicio.config, s.inicio.elenco); } else if (estado === "sala") verSala(); };
      s.aoFechar = m => { sala = null; meuId = EU; recado = m; menu(); };
      s.aoControle = (id, c) => { if (Array.isArray(c)) remotos[id] = c; };
      s.aoFoto = f => { if (!p || s.souDono || f.n !== numero || (f.k <= fotoVista && !f.fim)) return; fotoVista = Math.max(fotoVista, f.k); ultimaFoto = performance.now(); if (estado !== "fim") { p.aplicar(f.j); for (const e of f.ev) if (e[0] > visto) { visto = e[0]; mostrarEvento(e); } if (f.fim) terminar(f.fim); } };
      verSala();
    }
    const link = () => { const u = new URL(location.href); u.searchParams.set("sala", sala.cod); u.hash = ""; return u.href; };
    async function convidar(b) {
      const url = link(), text = `Vem jogar ${jogo.nome} comigo! Código da sala: ${sala.cod}`;
      if (navigator.share && arena.classList.contains("toque")) { try { await navigator.share({ title: jogo.nome, text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(text + "\n" + url); b.textContent = "Convite copiado"; } catch (e) { b.textContent = "Mande o código: " + sala.cod; }
    }
    function verSala() {
      estado = "sala"; btPausa.hidden = true; espera.hidden = true;
      const c = { ...jogo.config, ...sala.config }, eu = sala.gente[meuId] || { lado: 0 }, gente = Object.entries(sala.gente).sort((a, b) => a[1].t - b[1].t || (a[0] < b[0] ? -1 : 1)), lados = jogo.lados(c);
      const pessoas = l => { const u = el("ul", "gente"); for (const [id, g] of l) u.append(el("li", id === meuId ? "voce" : "", g.nome + (id === meuId ? " (você)" : "") + (id === sala.dono ? ", criou a sala" : ""))); return u; };
      const quadro = el("div", "lados"); let cheio = "";
      if (!lados) { const q = el("div", "lado"); q.append(el("h2", "", `Na sala: ${gente.length} de ${jogo.max}`), pessoas(gente)); quadro.append(q); }
      else lados.forEach((l, i) => {
        const daqui = gente.filter(([, g]) => g.lado === i), q = el("div", "lado"), h = el("h2"); if (l.marca) h.append(l.marca); h.append(l.nome); q.append(h, pessoas(daqui));
        const robos = l.vagas - daqui.length; if (robos > 0) q.append(el("p", "robos", robos === 1 ? "Mais 1 robô" : `Mais ${robos} robôs`));
        if (robos < 0) cheio = `Tem gente demais em ${l.nome}. Alguém precisa mudar de lado, ou aumentem o tamanho dos times.`;
        if (eu.lado !== i && robos > 0) q.append(botao("Vir para este lado", () => { sala.lado(i); }, true)); quadro.append(q);
      });
      const cod = el("p", "codigo", sala.cod), conv = botao("Convidar", () => convidar(conv), true);
      const comecar = sala.souDono && botao("Começar", () => sala.comecar({ config: c, elenco: gente.map(([id, g]) => ({ id, nome: g.nome, lado: lados ? g.lado : 0 })) })); if (comecar) comecar.disabled = !!cheio;
      const topo = el("div", "topo-sala"); topo.append("Código", cod, conv);
      abrir("Sala", [topo, cheio && el("p", "erro", cheio), quadro, jogo.opcoes(c, (k, v) => { if (sala.souDono) { config[k] = v; guardarConfig(); } sala.mudarConfig(k, v); }, { souDono: sala.souDono, lado: eu.lado, sozinho: false }),
        sala.souDono ? null : "Quem criou a sala começa a partida.", fila(comecar || null, botao("Sair da sala", () => { sala.sair(); sala = null; meuId = EU; menu(); }, true))], true);
    }

    /* partida */
    const api = { evento(s, a) { const e = [++nEvento, s, a || 0]; eventos.push(e); if (eventos.length > 8) eventos.shift(); mostrarEvento(e); }, fim(d) { if (!fimDados) { fimDados = d; fimEnvios = 12; } } };
    function iniciar(c, lista) {
      elenco = lista; eventos = []; nEvento = visto = fotoVista = nFoto = 0; fimDados = null; fimEnvios = 0; aviso = null; ultimaFoto = performance.now();
      for (const o of [remotos, contados]) for (const k in o) delete o[k];
      if (sala && !lista.some(j => j.id === meuId)) { recado = ""; return verSala(); }     // chegou com a partida andando
      p = jogo.partida({ ...jogo.config, ...c }, lista, api); medir(); Object.assign(cam, p.camera(meuId)); mirarCamera(0);
      fechar(); soltarTudo(); estado = "jogando"; btPausa.hidden = false; btPausa.textContent = sala ? "Sair" : "Pausa"; som("apito"); prender();
    }
    const seguir = () => { fechar(); soltarTudo(); estado = "jogando"; prender(); };
    const soltarMouse = () => { if (document.pointerLockElement) document.exitPointerLock(); };
    function pausar() {
      if (estado !== "jogando") return; estado = "pausa"; pausouEm = performance.now(); soltarMouse();
      if (sala) abrir("Sair da partida?", ["A partida continua para os outros enquanto você decide." + (sala.souDono ? " Se você sair, a sala fecha para todos." : ""), fila(botao("Continuar jogando", seguir), botao("Sair da sala", () => { sala.sair(); sala = null; meuId = EU; menu(); }, true)), ajuda()]);
      else abrir("Pausa", [fila(botao("Continuar", seguir), botao("Recomeçar", () => iniciar(config, elenco), true), botao("Mudar a partida", preparar, true), outros()), ajuda()]);
    }
    btPausa.onclick = () => { btPausa.blur(); pausar(); };
    function terminar(d) {
      if (estado === "fim") return; estado = "fim"; soltarMouse(); btPausa.hidden = true; espera.hidden = true;
      const r = jogo.resultado(d, meuId, elenco), chave = "jogos." + jogo.id + ".recorde", antes = Number(ler(chave)) || 0, novo = r.pontos > antes; if (novo) gravar(chave, String(r.pontos));
      abrir(r.titulo, [r.texto, novo ? "Novo recorde: " + r.pontos + "!" : antes ? "Seu recorde: " + antes : "", sala ? fila(botao("Voltar para a sala", verSala)) : fila(botao("Jogar de novo", () => iniciar(config, elenco)), botao("Mudar a partida", preparar, true), outros())]);
    }
    const perdeuFoco = () => { soltarTudo(); if (!sala) pausar(); };
    addEventListener("blur", perdeuFoco); document.addEventListener("visibilitychange", () => { if (document.hidden) perdeuFoco(); });
    addEventListener("pagehide", () => { if (sala) sala.sair(); });

    /* ciclo */
    let ultimo = 0, sobra = 0, tique = 0;
    const m = { avancar() {
      if (sala && !sala.souDono) { ++tique; const c = tres || tique % 3 === 0 ? meuControle() : null; if (tique % 3 === 0) sala.mandarControle(c); p.suavizar(P, tres ? { x: c[0], y: c[1], ang: c[2], inc: c[5] } : null, meuId); return; }
      const ctl = {}; for (const j of elenco) { if (j.id === meuId) ctl[j.id] = abrirControle(j.id, meuControle()); else if (sala && sala.gente[j.id]) ctl[j.id] = abrirControle(j.id, remotos[j.id] || [0, 0, 0, 0, 0]); }
      if (!fimDados) p.passo(P, ctl);
      if (sala && ++tique % 3 === 0) sala.mandarFoto({ n: numero, k: ++nFoto, j: p.foto(), ev: eventos, ...(fimDados ? { fim: fimDados } : {}) });
      if (fimDados && (!sala || --fimEnvios <= 0)) terminar(fimDados);
    }, get estado() { return estado; }, get sala() { return sala; }, get partida() { return p; }, get visao() { return visao; }, get meuId() { return meuId; } };
    const quadro = agora => {
      const dt = Math.min((agora - ultimo) / 1000, .1); sobra = Math.min(sobra + dt, .1); ultimo = agora;
      const anda = estado === "jogando" || (sala && estado === "pausa");
      while (sobra >= P) { sobra -= P; if (anda && (estado === "jogando" || estado === "pausa")) m.avancar(); }
      if (aviso && (aviso.t -= dt) <= 0) aviso = null;
      if (sala && !sala.souDono && anda) { espera.hidden = agora - ultimaFoto < 2500; if (!espera.hidden) espera.textContent = "Esperando a internet de quem criou a sala..."; }
      const r = tela.width / (arena.clientWidth || 1); mirarCamera(dt);
      const t = p.placar(meuId); if (placar.textContent !== t) placar.textContent = t; placar.hidden = estado !== "jogando" && estado !== "pausa";
      if (tres) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, tela.width, tela.height); visao.estado = estado; }
      ctx.setTransform(r * escala, 0, 0, r * escala, -visao.x * r * escala, -visao.y * r * escala); p.desenho(ctx, meuId, visao, dt);
      if (aviso) {
        ctx.setTransform(r, 0, 0, r, 0, 0); const w = arena.clientWidth, h = arena.clientHeight, s = Math.min(w / 9, h / 5, 100);
        ctx.font = `italic 900 ${s}px Kanit,system-ui,sans-serif`; ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.lineWidth = s * .2; ctx.strokeStyle = "#14204A"; ctx.strokeText(aviso.texto, w / 2, h * .36); ctx.fillStyle = "#FFC21A"; ctx.fillText(aviso.texto, w / 2, h * .36);
      }
      requestAnimationFrame(quadro);
    };
    p = jogo.partida({ ...config }, [{ id: EU, nome: "Você", lado: 0 }], { evento() {}, fim() {} }); medir(); Object.assign(cam, p.camera(EU));
    const convite = new URLSearchParams(location.search).get("sala"); if (convite) comAmigos(convite.slice(0, 6).toUpperCase()); else menu();
    requestAnimationFrame(t => { ultimo = t; quadro(t); });
    return m;
  }

  /* utilidades para os jogos */
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), sorteio = (a, b) => a + Math.random() * (b - a);
  const bola = (c, x, y, r, cor, linha = 5) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = cor; c.fill(); if (linha) { c.lineWidth = linha; c.strokeStyle = "#14204A"; c.stroke(); } };
  const caixa = (c, x, y, w, h, r, cor, linha = 5) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = cor; c.fill(); if (linha) { c.lineWidth = linha; c.strokeStyle = "#14204A"; c.stroke(); } };
  const sombra = (c, x, y, r) => { c.beginPath(); c.ellipse(x + 6, y + 10, r, r * .85, 0, 0, 7); c.fillStyle = "#14204a40"; c.fill(); };
  const nome = (c, x, y, t, cor = "#fff") => { c.font = "800 24px Nunito,system-ui,sans-serif"; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 7; c.strokeStyle = "#14204A"; c.strokeText(t, x, y); c.fillStyle = cor; c.fillText(t, x, y); };
  const fundoPronto = (w, h, pintar) => { const t = document.createElement("canvas"); t.width = w; t.height = h; pintar(t.getContext("2d")); return t; };
  /* aproxima o que se vê do que chegou pela internet */
  const seguirAlvo = (o, dt, forca = 16) => { if (o.tx == null) return; const k = 1 - Math.exp(-forca * dt), dx = o.tx - o.x, dy = o.ty - o.y; if (Math.hypot(dx, dy) > 320) { o.x = o.tx; o.y = o.ty; } else { o.x += dx * k; o.y += dy * k; } };
  return { criar, el, escolha, dist, limitar, sorteio, bola, caixa, sombra, nome, fundoPronto, seguirAlvo };
})();
