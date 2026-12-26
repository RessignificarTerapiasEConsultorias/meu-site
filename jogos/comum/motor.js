/* Motor comum: tela cheia com câmera, controles, som, recorde, telas e salas. Cada jogo escreve só as próprias regras.

   Motor.criar({
     id, nome, resumo, fundo, max,              max = pessoas por sala
     controles: { teclado:[[tecla, efeito]], toque:[[...]] },
     acoes: [{ id, nome, teclas:[] }],
     ajustes: [{ id, nome, padrao, itens }], ajustar(valores),   opcional: tela de ajustes da pessoa
     tres: true, preparar(arena),               jogo em 3D: desenha a própria cena e recebe girar() e controle()
     cena3d: true, preparar(arena),             só o desenho é 3D; os controles continuam os de sempre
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
  if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };   // iPhone com sistema antigo: cantos retos
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const botao = (texto, f, claro) => { const b = el("button", claro ? "bt claro" : "bt", texto); b.type = "button"; b.onclick = f; return b; };
  const ler = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento, segue o jogo */ } };
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const EU = "eu", P = 1 / 60, VOZ = new URL("voz.js", document.currentScript.src).href;
  /* frequência inicial, final, duração, tipo de onda */
  /* linha de escolhas: [[valor, texto]] */
  const escolha = (titulo, itens, atual, mudar, pode = true) => {
    const f = el("fieldset", "escolha"); f.append(el("legend", "", titulo));
    for (const [v, t] of itens) { const b = el("button", v === atual ? "op sim" : "op", t); b.type = "button"; b.setAttribute("aria-pressed", v === atual); b.disabled = !pode; b.onclick = () => mudar(v); f.append(b); }
    return f;
  };

  function criar(jogo) {
    const arena = el("div", "arena"), tela = el("canvas"), ctx = tela.getContext("2d");
    const placar = el("div", "placar"), cantos = el("div", "cantos"), espera = el("p", "espera"), btAj = el("button", "bt claro", "Ajustes"), btPausa = el("button", "bt claro", "Pausa"), tres = !!jogo.tres, plano = tres || !!jogo.cena3d;
    cantos.append(btAj, btPausa); btAj.hidden = true; espera.hidden = true;
    arena.append(tela, placar, cantos, espera, el("p", "deitar", "Deite o celular para jogar melhor")); arena.style.background = jogo.fundo; document.body.append(arena); if (jogo.preparar) jogo.preparar(arena);

    const teclas = new Set(), acoes = jogo.acoes || [], toques = Object.fromEntries(acoes.map(a => [a.id, 0]));
    let estado = "menu", sala = null, meuId = EU, p = null, elenco = [], config = { ...jogo.config }, escala = 1, cam = { x: 0, y: 0 }, visao = { x: 0, y: 0, w: 1600, h: 900 };
    let cortina = null, aviso = null, eventos = [], nEvento = 0, visto = 0, numero = 0, fimDados = null, fimEnvios = 0, ultimaFoto = 0, nFoto = 0, fotoVista = 0, recado = "", pausouEm = 0;
    const remotos = {}, contados = {};
    try { Object.assign(config, JSON.parse(ler("jogos." + jogo.id + ".config") || "{}")); } catch (e) { /* usa o padrão */ }

    /* som */
    const som = Som.tocar, acordarSom = Som.acordar; Som.musica("menu");
    const mostrarEvento = ([, s, a]) => { som(s); if (a) aviso = { texto: a, t: 1.5 }; };

    /* tela cheia: o campo sempre cobre a tela inteira e a câmera acompanha */
    const medir = () => {
      const r = Math.min(devicePixelRatio || 1, 2), w = arena.clientWidth || 1, h = arena.clientHeight || 1;
      tela.width = w * r; tela.height = h * r;
      if (plano) { escala = 1; Object.assign(visao, { x: 0, y: 0, w, h }); return; }
      const m = p ? p.mundo : { w: 1600, h: 900 };
      escala = Math.max(w > h ? h / 860 : w / 860, w / m.w, h / m.h); visao.w = w / escala; visao.h = h / escala;
    };
    const mirarCamera = dt => {
      if (plano) return;
      const a = p.camera(meuId), k = dt ? 1 - Math.exp(-7 * dt) : 1; cam.x += (a.x - cam.x) * k; cam.y += (a.y - cam.y) * k;
      visao.x = limitar(cam.x - visao.w / 2, 0, p.mundo.w - visao.w); visao.y = limitar(cam.y - visao.h / 2, 0, p.mundo.h - visao.h);
    };
    addEventListener("resize", medir);

    /* teclado */
    addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === "INPUT") return;
      if (e.code === "Escape" || e.code === "KeyP") { if (!e.repeat) { if (estado !== "pausa") pausar(); else if (performance.now() - pausouEm > 350) seguir(); } return; }
      if (estado !== "jogando") return; if (e.code === "KeyV" && !e.repeat && podeVoz()) return micro.onclick();
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (tres && e.code === "KeyR" && !e.repeat) rato.recarrega++;
      if (!e.repeat) for (const a of acoes) if (a.teclas.includes(e.code)) toques[a.id]++;
      teclas.add(e.code);
    });
    addEventListener("keyup", e => teclas.delete(e.code));

    const rato = { fogo: false, zoom: false, recarrega: 0, x: -1, y: -1 }, dedos = new Map(); let girou = 0;

    /* manches do celular */
    const manche = (lado, nome) => {
      const base = el("div", "manche so-toque " + lado), pino = el("i"), v = { x: 0, y: 0, ativo: false }; base.append(pino, el("b", "", nome)); arena.append(base);
      /* a base nasce onde o dedo toca e vai junto se ele passar da borda: voltar para o outro lado responde na hora */
      let cx = 0, cy = 0; const casa = () => { base.style.left = base.style.top = base.style.bottom = pino.style.transform = ""; };
      v.pegar = (x, y) => { cx = limitar(x, 68, Math.max(68, arena.clientWidth - 68)); cy = limitar(y, 68, Math.max(68, arena.clientHeight - 68)); v.ativo = true; v.mover(x, y); };
      v.mover = (x, y) => {
        let dx = x - cx, dy = y - cy; const d = Math.hypot(dx, dy); if (d > 56) { cx += dx * (1 - 56 / d); cy += dy * (1 - 56 / d); dx = x - cx; dy = y - cy; }
        const n = Math.hypot(dx, dy), k = n < 7 ? 0 : Math.min(1, (n - 7) / 37) / n; v.x = dx * k; v.y = dy * k;
        Object.assign(base.style, { left: cx - 64 + "px", top: cy - 64 + "px", bottom: "auto" }); pino.style.transform = `translate(${dx * .8}px,${dy * .8}px)`;
      };
      v.soltar = () => { v.x = v.y = 0; v.ativo = false; casa(); }; return v;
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

    /* Dedos: a lista de toques do próprio aparelho manda. Se um dedo sumir sem avisar (acontece no iPhone), ele é solto no próximo toque,
       e um dedo novo do lado esquerdo sempre assume o andar. Nada fica preso. */
    const conferir = e => { const vivos = new Set([...e.touches].map(t => t.identifier)); for (const [id, d] of dedos) if (!vivos.has(id)) { dedos.delete(id); if (d.papel === "andar") andar.soltar(); if (d.papel === "fogo") rato.fogo = false; } };
    arena.addEventListener("touchstart", e => {
      conferir(e); if (estado !== "jogando") return;
      for (const t of e.changedTouches) {
        const a = t.target; if (a.closest(".cantos,.cortina,.micro")) continue; if (e.cancelable) e.preventDefault(); if (a.closest(".acoes") && !a.closest(".fogo")) continue;
        const papel = a.closest(".fogo") ? "fogo" : t.clientX < arena.clientWidth * .45 ? "andar" : "olhar";
        if (papel === "andar") { for (const [id, d] of dedos) if (d.papel === "andar") dedos.delete(id); andar.pegar(t.clientX, t.clientY); } if (papel === "fogo") rato.fogo = true;
        dedos.set(t.identifier, { papel, x: t.clientX, y: t.clientY });
      }
    }, { passive: false });
    arena.addEventListener("touchmove", e => {
      conferir(e); if (estado === "jogando" && e.cancelable && !e.target.closest(".cortina,.micro")) e.preventDefault();
      for (const t of e.changedTouches) { const d = dedos.get(t.identifier); if (!d) continue; if (d.papel === "andar") andar.mover(t.clientX, t.clientY); else if (tres && estado === "jogando") { p.girar(t.clientX - d.x, t.clientY - d.y, true); girou = performance.now(); } d.x = t.clientX; d.y = t.clientY; }
    }, { passive: false });
    for (const n of ["touchend", "touchcancel"]) addEventListener(n, conferir, true);

    /* 3D: mouse preso na tela ou dedo arrastando para virar */
    const prender = () => { if (tres && !arena.classList.contains("toque") && tela.requestPointerLock) { try { const r = tela.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* segue sem prender */ } } };
    if (tres) {
      const preso = () => document.pointerLockElement === tela, girar = (x, y, t) => { if (estado === "jogando") { p.girar(x, y, t); girou = performance.now(); } };
      tela.addEventListener("pointerdown", e => {
        if (e.pointerType === "touch") return;
        if (estado !== "jogando") return; if (!preso()) prender(); if (e.button === 0) rato.fogo = true; if (e.button === 2) rato.zoom = true;
      });
      addEventListener("mousedown", e => { if (preso()) { if (e.button === 0) rato.fogo = true; if (e.button === 2) rato.zoom = true; } });
      addEventListener("mouseup", e => { if (e.button === 0) rato.fogo = false; if (e.button === 2) rato.zoom = false; });
      addEventListener("mousemove", e => { if (arena.classList.contains("toque")) return; rato.x = preso() ? -1 : e.clientX; rato.y = e.clientY; if (preso() || e.target === tela) girar(limitar(e.movementX, -200, 200), limitar(e.movementY, -200, 200), false); });
      document.addEventListener("pointerlockchange", () => { if (!preso()) { rato.fogo = rato.zoom = false; if (estado === "jogando") pausar(); } });
      const caixa = el("div", "acoes so-toque"), zoom = el("button", "bt claro", "Mirar"), fogo = el("button", "bt fogo", "Atirar"), carga = el("button", "bt claro carga", "Recarregar"); caixa.append(carga, zoom, fogo); arena.append(caixa); zoom.onpointerdown = () => { rato.zoom = !rato.zoom; zoom.classList.toggle("sol", rato.zoom); }; carga.onpointerdown = () => { if (estado === "jogando") rato.recarrega++; };
    }
    arena.addEventListener("contextmenu", e => { if (e.target.tagName !== "INPUT") e.preventDefault(); });
    const soltarTudo = () => { teclas.clear(); rato.fogo = false; andar.soltar(); dedos.clear(); };
    addEventListener("orientationchange", soltarTudo);

    /* controles: [x, y, ângulo, mirando, fogo, contagem de cada ação]; em 3D: [x, y, ângulo, 1, fogo, inclinação, arma, ...o que o jogo quiser mandar junto] */
    const meuControle = () => {
      if (tres) {
        const t = (...c) => c.some(k => teclas.has(k)) ? 1 : 0, joga = estado === "jogando", toque = arena.classList.contains("toque"); let x = t("KeyD") - t("KeyA"), y = t("KeyS") - t("KeyW"); if (x && y) { x *= .707; y *= .707; } if (andar.ativo) { x = andar.x; y = andar.y; } if (!joga) x = y = 0;
        let gx = t("ArrowRight") - t("ArrowLeft"), gy = t("ArrowDown") - t("ArrowUp"); if (joga && rato.x >= 0 && !toque) { const w = arena.clientWidth; if (rato.x > w * .9) gx += .8; if (rato.x < w * .1) gx -= .8; } if (joga && (gx || gy)) p.girar(gx * 16, gy * 9, false);
        return p.controle({ x, y, fogo: joga && (rato.fogo || !!t("Space")), zoom: joga && rato.zoom, recarrega: rato.recarrega, toque, girando: performance.now() - girou < 120 }, meuId, P);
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
      const r = { x, y, ang: n(c[2]), mirando: !!c[3], fogo: n(c[4]), inc: tres ? n(c[5]) : 0, arma: tres ? n(c[6]) : 0, extra: tres && Array.isArray(c) ? c.slice(7) : null }, antes = contados[id];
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
    const outros = () => { const a = el("a", "bt claro", "Outros jogos"); a.href = "../../"; return a; };
    /* conversa por voz com quem está na sala. O motor (comum/voz.js) só é baixado quando a pessoa liga */
    const podeVoz = () => !!sala && typeof RTCPeerConnection === "function" && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), micro = el("button", "bt claro micro", "Voz"), falando = el("p", "falando"); micro.hidden = falando.hidden = true; arena.append(micro, falando);
    let motorVoz = null, salaVoz = null, vezVoz = 0, ligandoVoz = false, vozDita = ""; const vozAgora = () => motorVoz ? motorVoz.estado : { on: false, mic: "fechado", gente: {}, euFalo: false };
    const nomeDe = id => sala && sala.gente[id] ? String(sala.gente[id].nome).slice(0, 14) : "", naVoz = () => sala ? Object.keys(sala.naVoz).filter(id => id !== meuId && sala.gente[id]) : [];
    const vozMostra = () => {      // o botão na partida e quem está falando
      const v = vozAgora(), anda = estado === "jogando"; micro.hidden = !anda || !podeVoz(); micro.textContent = ligandoVoz ? "Ligando" : !v.on ? "Voz" : v.mic === "aberto" ? "Mic aberto" : v.mic === "sem" ? "Só ouvindo" : "Mic fechado"; micro.classList.toggle("aberto", v.on && v.mic === "aberto"); micro.classList.toggle("fala", v.euFalo); micro.setAttribute("aria-label", !v.on ? "Ligar a voz" : v.mic === "aberto" ? "Fechar o microfone" : "Abrir o microfone");
      const f = Object.keys(v.gente).filter(id => v.gente[id].fala && !v.gente[id].mudo).map(nomeDe).filter(Boolean); falando.hidden = !anda || !f.length; falando.textContent = f.length ? "Falando: " + f.join(", ") : "";
      for (const li of document.querySelectorAll(".gente li[data-id]")) li.classList.toggle("fala", li.dataset.id === meuId ? v.euFalo : !!(v.gente[li.dataset.id] || {}).fala);
    };
    const vozMudou = () => { const v = vozAgora(), t = JSON.stringify([v.on, v.mic, ligandoVoz, Object.entries(v.gente).map(([id, g]) => [id, g.mic, g.st, g.mudo])]); Som.paraVoz.conversa(v.on); vozMostra(); if (t !== vozDita) { vozDita = t; for (const c of document.querySelectorAll(".vozes")) c.replaceWith(painelVoz()); if (estado === "sala" && cortina && cortina.dataset.t === "Sala") verSala(); } };
    const recadoVoz = t => { espera.textContent = t; espera.hidden = false; const e = t; setTimeout(() => { if (espera.textContent === e) espera.hidden = true; }, 4000); };
    async function ligarVoz() {
      if (!podeVoz() || ligandoVoz || vozAgora().on) return; const s = sala, esta = ++vezVoz; ligandoVoz = true; acordarSom(); vozMudou();
      try {
        const M = await import(VOZ); if (esta !== vezVoz || sala !== s) return;
        if (salaVoz !== s) { salaVoz = s; motorVoz = M.criaVoz({ bus: { get id() { return s.eu; }, voz: s.voz }, ice: s.ice, som: Som.paraVoz, conhece: id => !!s.gente[id], aoMudar: vozMudou, aoFalar: vozMostra, aoAviso: a => { const n = nomeDe(a.id); if (n) recadoVoz(a.t === "falhou" ? `A voz com ${n} não ligou. A internet de um dos dois não deixou.` : `${n} entrou na conversa por voz`); } }); }
        const r = await motorVoz.liga(); if (r.on && !r.mic) recadoVoz("Sem microfone: você ouve, mas não fala. Libere o microfone nas configurações do navegador.");
      } catch (e) { console.warn(e); recadoVoz("A voz não ligou. Confira a internet e tente de novo."); } finally { if (esta === vezVoz) { ligandoVoz = false; vozMudou(); } }
    }
    const largarVoz = () => { vezVoz++; ligandoVoz = false; const m = motorVoz; motorVoz = salaVoz = null; if (m) m.desliga(); vozMudou(); };
    micro.onclick = () => { micro.blur(); if (vozAgora().on) motorVoz.microfone(); else ligarVoz(); };
    /* o quadro da voz, na sala, na pausa e no resultado */
    function painelVoz() {
      const q = el("div", "vozes"); if (!podeVoz()) { q.hidden = true; return q; } const v = vozAgora(), la = naVoz().map(nomeDe).filter(Boolean), f = el("div", "fila");
      q.append(el("p", "", ligandoVoz ? "Ligando a voz. Se o navegador perguntar, permita o microfone." : v.on ? (v.mic === "aberto" ? "Voz ligada, microfone aberto." : v.mic === "sem" ? "Voz ligada, mas sem microfone: você só ouve." : "Voz ligada, microfone fechado.") + (la.length ? " Na conversa: " + la.join(", ") + "." : " Ninguém mais ligou a voz ainda.") : la.length ? `${la.join(", ")} ${la.length > 1 ? "ligaram" : "ligou"} a voz. Ligue também para conversar.` : "Converse por voz com quem está na sala. Só fale com quem você conhece."));
      if (v.on) f.append(botao(v.mic === "aberto" ? "Fechar o microfone" : "Abrir o microfone", () => motorVoz.microfone(), true), botao("Desligar a voz", largarVoz, true)); else { const b = botao("Ligar a voz", ligarVoz, !la.length); b.disabled = ligandoVoz; f.append(b); }
      if (v.on || la.length) q.classList.add("tem"); q.append(f); return q;
    }
    const ajuda = () => { const dl = el("dl"); for (const [k, v] of arena.classList.contains("toque") ? jogo.controles.toque : jogo.controles.teclado) dl.append(el("dt", "", k), el("dd", "", v)); return dl; };
    const alerta = () => { if (!recado) return null; const e = el("p", "erro", recado); e.setAttribute("role", "alert"); recado = ""; return e; };
    /* ajustes da pessoa, guardados no aparelho. Em jogo.ajustes: nível de 1 a 10 (sem itens) ou lista de itens */
    const ajustes = {}, SONORO = [{ id: "musica", nome: "Música", som: true }, { id: "efeitos", nome: "Efeitos", som: true }], doJogo = jogo.ajustes || []; if (jogo.ajustes) {
      let g = null; try { g = JSON.parse(ler("jogos." + jogo.id + ".ajustes")); } catch (e) { /* guardado com defeito: usa o padrão */ }
      for (const a of jogo.ajustes) { const v = g && g[a.id]; ajustes[a.id] = (a.itens ? a.itens.some(i => i[0] === v) : Number.isInteger(v) && v >= 1 && v <= 10) ? v : a.padrao; } jogo.ajustar(ajustes);
    }
    const telaAjustes = voltar => {
      const mudou = () => { jogo.ajustar(ajustes); gravar("jogos." + jogo.id + ".ajustes", JSON.stringify(ajustes)); };
      const linhas = [...doJogo, ...SONORO].map(a => {
        if (a.som) { const l = el("label", "nivel"), i = el("input"), o = el("output"), v = () => { o.textContent = Som.volumes[a.id] ? Som.volumes[a.id] * 10 + "%" : "Desligado"; }; Object.assign(i, { type: "range", min: 0, max: 10, step: 1, value: Som.volumes[a.id] }); i.oninput = () => { Som.volume(a.id, Number(i.value)); v(); if (a.id === "efeitos") som(tres ? "tiro0" : "chute"); }; v(); l.append(el("b", "", a.nome), i, o); return l; }
        if (!a.itens) { const l = el("label", "nivel"), i = el("input"), o = el("output"), v = () => { o.textContent = ajustes[a.id] + " " + (ajustes[a.id] <= 3 ? "Leve" : ajustes[a.id] <= 7 ? "Média" : "Forte"); }; Object.assign(i, { type: "range", min: 1, max: 10, step: 1, value: ajustes[a.id] }); i.oninput = () => { ajustes[a.id] = Number(i.value); v(); mudou(); }; v(); l.append(el("b", "", a.nome), i, o); return l; }
        const f = el("fieldset", "escolha"), bs = a.itens.map(([v, n]) => { const b = el("button", "op", n); b.type = "button"; b.onclick = () => { ajustes[a.id] = v; mudou(); marca(); }; return b; }), marca = () => bs.forEach((b, i) => { const s = a.itens[i][0] === ajustes[a.id]; b.classList.toggle("sim", s); b.setAttribute("aria-pressed", s); }); f.append(el("legend", "", a.nome), ...bs); marca(); return f;
      });
      const caixa = el("div", "ajustes"); caixa.append(...linhas); abrir("Ajustes", [caixa, fila(botao("Pronto", voltar), botao(Som.mudo ? "Ligar som" : "Tirar som", () => { Som.calar(!Som.mudo); telaAjustes(voltar); }, true), botao("Voltar ao padrão", () => { for (const a of doJogo) ajustes[a.id] = a.padrao; if (jogo.ajustes) mudou(); Som.volume("musica", 5); Som.volume("efeitos", 8); telaAjustes(voltar); }, true))], true);
    };
    const btAjustes = voltar => botao("Ajustes", () => telaAjustes(voltar), true);
    /* loja, nos jogos que têm uma */
    const telaLoja = voltar => abrir("Loja", [...jogo.loja({ el, botao }, () => telaLoja(voltar)), fila(botao("Voltar", voltar))], true);
    const btLoja = voltar => jogo.loja ? botao("Loja", () => telaLoja(voltar), true) : null;
    const guardarConfig = () => gravar("jogos." + jogo.id + ".config", JSON.stringify(config));

    function menu() {
      estado = "menu"; Som.musica("menu"); btAj.hidden = btPausa.hidden = true; espera.hidden = true;
      abrir(jogo.nome, [alerta(), jogo.resumo, fila(botao("Jogar agora", preparar), botao("Jogar com amigos", () => comAmigos()), btLoja(menu), btAjustes(menu), outros()), ajuda()]);
    }
    function preparar() {
      const mudar = (k, v) => { config[k] = v; guardarConfig(); preparar(); };
      abrir("Monte a partida", [jogo.opcoes(config, mudar, { souDono: true, lado: 0, sozinho: true }), fila(botao("Começar", () => { acordarSom(); iniciar(config, [{ id: EU, nome: "Você", lado: 0 }]); }), botao("Voltar", menu, true))], true);
    }
    /* última sala criada neste aparelho: se a página recarregar, dá para reabrir com o mesmo código */
    const CS = "jogos." + jogo.id + ".sala", salaAntiga = () => { try { const s = JSON.parse(ler(CS)); return s && /^[A-Z0-9]{6}$/.test(s.cod) && Date.now() - s.t < 9e5 ? s.cod : ""; } catch (e) { return ""; } };
    /* convite: a pessoa abriu o link que recebeu, então só falta o apelido */
    function comAmigos(codigo = "", convite = false) {
      let ocupado = false, esperando = false, vez = 0; const antiga = codigo ? "" : salaAntiga();
      const campo = (id, rotulo, valor, max) => { const l = el("label", "campo", rotulo), i = el("input"); i.id = id; i.value = valor; i.maxLength = max; i.autocomplete = "off"; l.append(i); return [l, i]; };
      const [l1, nome] = campo("apelido", "Seu apelido", ler("jogos.apelido") || "", 14), [l2, cod] = campo("codigo", "Código que aparece na tela do seu amigo", codigo, 6); cod.autocapitalize = "characters"; cod.placeholder = "Ex.: KRTBXZ";
      const er = el("p", "erro", recado); er.setAttribute("role", "alert"); recado = ""; new MutationObserver(() => { if (er.textContent) er.scrollIntoView({ block: "center", behavior: "smooth" }); }).observe(er, { childList: true });
      const ir = async f => {
        const n = nome.value.trim(); if (ocupado && !esperando) return; if (!n) { er.textContent = "Escolha um apelido primeiro."; nome.focus(); return; }
        const minha = ++vez; ocupado = true; esperando = false; er.classList.remove("esperando"); er.textContent = "Conectando..."; gravar("jogos.apelido", n); acordarSom();
        const espera = c => { const segue = minha === vez && estado === "menu" && er.isConnected; if (segue && !esperando) { esperando = true; er.classList.add("esperando"); er.textContent = `Procurando a sala ${c}... Confira se o código é esse. Se for, deixe esta tela aberta: você entra sozinho quando seu amigo voltar para o jogo.`; } return segue; };
        try { const s = await f(n, espera); if (estado !== "menu" || !er.isConnected) return s.sair(); receber(s); } catch (e) {
          if (e.parou) return;
          if (e.jogo) { const u = new URL("../" + e.jogo + "/index.html" + location.search, location.href); u.searchParams.set("sala", cod.value.trim().toUpperCase()); location.href = u.href; return; }      // código do outro jogo: leva para lá
          if (!e.paraPessoa) console.error(e); er.classList.remove("esperando"); er.textContent = e.paraPessoa ? e.message : "Algo falhou. Tente de novo.";
        }
        ocupado = esperando = false;
      };
      const criarB = botao("Criar sala", () => ir(n => Rede.criar(jogo.id, n, limpa(config))), !!codigo || !!antiga), reabrir = antiga && botao("Reabrir a sala " + antiga, () => ir(n => Rede.criar(jogo.id, n, limpa(config), antiga))), entrarB = botao("Entrar na sala", () => ir((n, espera) => Rede.entrar(jogo.id, cod.value, n, jogo.max, espera)), !codigo);
      cod.autocorrect = "off"; cod.spellcheck = false; cod.onkeydown = e => { if (e.key === "Enter") entrarB.click(); };
      if (convite) return abrir("Convite para jogar", [`Você foi chamado para a sala ${codigo}. Escreva seu apelido e entre.`, l1, er, fila(entrarB, botao("Voltar", menu, true))]);
      const parte = (titulo, ...x) => { const d = el("section", "parte"); d.append(el("h2", "", titulo), ...x); return d; };
      abrir("Jogar com amigos", [`Até ${jogo.max} pessoas, cada uma no seu aparelho. Robôs completam as vagas.`, l1, er,
        parte("Vou chamar meus amigos", el("p", "", "Crie a sala e toque em Convidar para mandar o link. Só chame quem você conhece."), fila(reabrir || null, criarB)),
        parte("Meu amigo já criou a sala", el("p", "", "O jeito mais fácil é abrir o link que ele mandar. Ou digite o código de 6 letras e números. Não é o nome dele."), l2, fila(entrarB)), fila(botao("Voltar", menu, true))], true);
    }

    /* sala. O que chega pela internet só entra no formato certo: número onde é número, texto curto onde é texto */
    const limpa = c => Object.fromEntries(Object.entries(jogo.config).map(([k, v]) => { const x = c && c[k]; return [k, typeof v === "number" ? (Number.isFinite(x) ? limitar(Math.round(x), 1, 600) : v) : typeof x === "string" ? x.slice(0, 24) : v]; }));
    let chegou = ""; const guardarSala = () => { if (sala && sala.souDono) gravar(CS, JSON.stringify({ cod: sala.cod, t: Date.now() })); };
    /* o recado do alto da sala: quem chegou e o que falta acontecer */
    const situacao = gente => {
      const q = el("div", "situacao"), dono = ((sala.gente[sala.dono] || {}).nome || "quem criou a sala"), outros = gente.length - 1, t = []; q.setAttribute("role", "status");
      if (sala.souDono) t.push(outros ? `${chegou && /entrou/.test(chegou) ? chegou + "! " : ""}${gente.length} pessoas conectadas. Quando todos chegarem, aperte Começar.` : (chegou ? chegou + ". " : "Ninguém entrou ainda. ") + "Quando alguém entrar, o nome aparece aqui e toca um som.", outros ? "" : "Mandou o convite? Volte para esta tela: a sala só funciona com o jogo aberto na sua frente.");
      else t.push(sala.temDono ? `Você está conectado. Espere: a partida começa quando ${dono} apertar Começar.` : "Quem criou a sala saiu da tela do jogo por um instante. Espere aqui, você continua na sala.", sala.temDono && sala.inicio ? "Se já houver uma partida acontecendo, você entra na próxima." : "");
      if (outros || !sala.souDono) q.classList.add("tem"); for (const x of t) if (x) q.append(el("p", "", x)); return q;
    };
    function receber(s) {
      sala = s; meuId = s.eu; numero = s.inicio ? s.inicio.n : 0; estado = "sala";
      try { history.replaceState(null, "", location.pathname + location.search.replace(/[?&]sala=[^&]*/, "").replace(/^&/, "?")); } catch (e) { /* endereço fica como está */ }
      if (s.souDono) guardarSala(); const nomes = {}; for (const id in s.gente) nomes[id] = s.gente[id].nome; chegou = "";
      s.aoMudar = () => {
        let novo = ""; for (const id in s.gente) if (!nomes[id]) { nomes[id] = String(s.gente[id].nome).slice(0, 14); if (id !== meuId) novo = nomes[id] + " entrou na sala"; } let foi = ""; for (const id in nomes) if (!s.gente[id]) { if (id !== meuId && id !== s.dono) foi = nomes[id] + " saiu da sala"; delete nomes[id]; }
        if (novo || foi) { chegou = novo || foi; if (novo) som("recorde"); if (s.souDono && estado === "jogando") { espera.textContent = chegou + (novo ? " e joga na próxima partida" : ""); espera.hidden = false; setTimeout(() => { espera.hidden = true; }, 4500); } }
        if (s.inicio && s.inicio.n > numero) { numero = s.inicio.n; iniciar(limpa(s.inicio.config), (Array.isArray(s.inicio.elenco) ? s.inicio.elenco : []).slice(0, jogo.max).map(j => ({ id: String(j.id), nome: String(j.nome).slice(0, 14), lado: j.lado === 1 ? 1 : 0 }))); } else if (estado === "sala") verSala(); if (motorVoz) motorVoz.confere(); vozMostra(); };
      s.aoFechar = m => { largarVoz(); sala = null; meuId = EU; recado = m; menu(); };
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
      estado = "sala"; btAj.hidden = btPausa.hidden = true; espera.hidden = true;
      const c = limpa(sala.config), eu = sala.gente[meuId] || { lado: 0 }, gente = Object.entries(sala.gente).sort((a, b) => a[1].t - b[1].t || (a[0] < b[0] ? -1 : 1)), lados = jogo.lados(c);
      const vz = vozAgora(), pessoas = l => { const u = el("ul", "gente"); for (const [id, g] of l) {
        const li = el("li", id === meuId ? "voce" : "", g.nome + (id === meuId ? " (você)" : "") + (id === sala.dono ? ", criou a sala" : "")), o = vz.gente[id]; li.dataset.id = id;
        if (sala.naVoz[id]) li.append(el("span", "selo", o && o.mudo ? "silenciado" : o && o.st === "falhou" ? "voz não ligou" : (id === meuId ? vz.mic === "aberto" : sala.naVoz[id].m) ? "na voz" : "mic fechado")); if (o) { const b = botao(o.mudo ? "Ouvir" : "Silenciar", () => motorVoz.mudo(id), true); b.classList.add("mini"); b.setAttribute("aria-label", (o.mudo ? "Voltar a ouvir " : "Silenciar ") + g.nome); li.append(b); } u.append(li);
      } return u; };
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
      abrir("Sala", [topo, situacao(gente), cheio && el("p", "erro", cheio), quadro, painelVoz(), jogo.opcoes(c, (k, v) => { if (sala.souDono) { config[k] = v; guardarConfig(); } sala.mudarConfig(k, v); }, { souDono: sala.souDono, lado: eu.lado, sozinho: false }),
        fila(comecar || null, btLoja(verSala), botao("Sair da sala", () => { largarVoz(); sala.sair(); gravar(CS, ""); sala = null; meuId = EU; menu(); }, true))], true);
    }

    /* partida */
    const api = { get numero() { return numero; }, evento(s, a) { const e = [++nEvento, s, a || 0]; eventos.push(e); if (eventos.length > 8) eventos.shift(); mostrarEvento(e); }, fim(d) { if (!fimDados) { fimDados = d; fimEnvios = 12; } } };
    function iniciar(c, lista) {
      elenco = lista; eventos = []; nEvento = visto = fotoVista = nFoto = 0; fimDados = null; fimEnvios = 0; aviso = null; ultimaFoto = performance.now();
      for (const o of [remotos, contados]) for (const k in o) delete o[k];
      if (sala && !lista.some(j => j.id === meuId)) { recado = ""; return verSala(); }     // chegou com a partida andando
      p = jogo.partida({ ...jogo.config, ...c }, lista, api); medir(); Object.assign(cam, p.camera(meuId)); mirarCamera(0);
      fechar(); soltarTudo(); estado = "jogando"; btAj.hidden = btPausa.hidden = false; btPausa.textContent = sala ? "Sair" : "Pausa"; som(tres ? "largada" : "apito"); Som.musica(jogo.id); prender(); vozMostra();
    }
    const seguir = () => { fechar(); soltarTudo(); estado = "jogando"; prender(); vozMostra(); };
    const soltarMouse = () => { if (document.pointerLockElement) document.exitPointerLock(); };
    function pausar() {
      if (estado !== "jogando") return; estado = "pausa"; pausouEm = performance.now(); soltarMouse(); telaPausa(); vozMostra();
    }
    function telaPausa() {
      if (sala) abrir("Sair da partida?", ["A partida continua para os outros enquanto você decide." + (sala.souDono ? " Se você sair, a sala fecha para todos." : ""), painelVoz(), fila(botao("Continuar jogando", seguir), btLoja(telaPausa), btAjustes(telaPausa), botao("Sair da sala", () => { largarVoz(); sala.sair(); sala = null; meuId = EU; menu(); }, true)), ajuda()]);
      else abrir("Pausa", [fila(botao("Continuar", seguir), btLoja(telaPausa), btAjustes(telaPausa), botao("Recomeçar", () => iniciar(config, elenco), true), botao("Mudar a partida", preparar, true), outros()), ajuda()]);
    }
    btAj.onclick = () => { btAj.blur(); if (estado !== "jogando") return; pausar(); telaAjustes(seguir); };
    btPausa.onclick = () => { btPausa.blur(); pausar(); };
    function terminar(d) {
      if (estado === "fim") return; estado = "fim"; soltarMouse(); btAj.hidden = btPausa.hidden = true; espera.hidden = true; vozMostra();
      const r = jogo.resultado(d, meuId, elenco), chave = "jogos." + jogo.id + ".recorde", antes = Number(ler(chave)) || 0, novo = r.pontos > antes; if (novo) { gravar(chave, String(r.pontos)); som("recorde"); } Som.musica(novo || /^Vit/.test(r.titulo) ? "vitoria" : /^Derrota/.test(r.titulo) ? "derrota" : "menu");
      const tela = () => abrir(r.titulo, [r.texto, novo ? "Novo recorde: " + r.pontos + "!" : antes ? "Seu recorde: " + antes : "", sala ? painelVoz() : null, sala ? fila(botao("Voltar para a sala", verSala), btLoja(tela)) : fila(botao("Jogar de novo", () => iniciar(config, elenco)), btLoja(tela), botao("Mudar a partida", preparar, true), outros())]); tela();
    }
    const perdeuFoco = () => { soltarTudo(); if (!sala) pausar(); };
    addEventListener("blur", perdeuFoco); document.addEventListener("visibilitychange", () => { if (document.hidden) perdeuFoco(); });
    addEventListener("pagehide", () => { guardarSala(); if (sala) sala.sair(); });
    addEventListener("pageshow", e => { if (e.persisted && sala) location.reload(); });   // voltou pelo botão do navegador: a sala já fechou, começa de novo

    /* ciclo */
    let ultimo = 0, sobra = 0, tique = 0;
    const m = { avancar() {
      if (sala && !sala.souDono) { ++tique; const c = tres || tique % 3 === 0 ? meuControle() : null; if (tique % 3 === 0) sala.mandarControle(c); p.suavizar(P, tres ? { x: c[0], y: c[1], ang: c[2], inc: c[5] } : null, meuId); return; }
      const ctl = {}; for (const j of elenco) { if (j.id === meuId) ctl[j.id] = abrirControle(j.id, meuControle()); else if (sala && sala.gente[j.id]) ctl[j.id] = abrirControle(j.id, remotos[j.id] || [0, 0, 0, 0, 0]); }
      if (!fimDados) p.passo(P, ctl);
      if (sala && ++tique % 3 === 0) sala.mandarFoto({ n: numero, k: ++nFoto, j: p.foto(), ev: eventos, ...(fimDados ? { fim: fimDados } : {}) });
      if (fimDados && (!sala || --fimEnvios <= 0)) terminar(fimDados);
    }, get estado() { return estado; }, get sala() { return sala; }, get partida() { return p; }, get visao() { return visao; }, get meuId() { return meuId; }, voz: () => motorVoz };
    const quadro = agora => {
      const dt = Math.min((agora - ultimo) / 1000, .1); sobra = Math.min(sobra + dt, .1); ultimo = agora;
      const anda = estado === "jogando" || (sala && estado === "pausa");
      while (sobra >= P) { sobra -= P; if (anda && (estado === "jogando" || estado === "pausa")) m.avancar(); }
      if (aviso && (aviso.t -= dt) <= 0) aviso = null;
      if (sala && !sala.souDono && anda) { espera.hidden = agora - ultimaFoto < 2500; if (!espera.hidden) espera.textContent = "Esperando a internet de quem criou a sala..."; }
      const r = tela.width / (arena.clientWidth || 1); mirarCamera(dt);
      const t = p.placar(meuId); if (placar.textContent !== t) placar.textContent = t; placar.hidden = estado !== "jogando" && estado !== "pausa";
      if (plano) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, tela.width, tela.height); visao.estado = estado; }
      ctx.setTransform(r * escala, 0, 0, r * escala, -visao.x * r * escala, -visao.y * r * escala); p.desenho(ctx, meuId, visao, dt);
      if (aviso) {
        ctx.setTransform(r, 0, 0, r, 0, 0); const w = arena.clientWidth, h = arena.clientHeight, s = Math.min(w / 9, h / 5, 100);
        ctx.font = `italic 900 ${s}px Kanit,system-ui,sans-serif`; ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.lineWidth = s * .2; ctx.strokeStyle = "#14204A"; ctx.strokeText(aviso.texto, w / 2, h * .36); ctx.fillStyle = "#FFC21A"; ctx.fillText(aviso.texto, w / 2, h * .36);
      }
      requestAnimationFrame(quadro);
    };
    p = jogo.partida({ ...config }, [{ id: EU, nome: "Você", lado: 0 }], { evento() {}, fim() {} }); medir(); Object.assign(cam, p.camera(EU));
    const convite = new URLSearchParams(location.search).get("sala"); if (convite) comAmigos(convite.slice(0, 6).toUpperCase(), true); else menu();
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
