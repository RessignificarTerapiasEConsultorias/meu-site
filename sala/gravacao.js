/* Gravação da sala, com autorização.
   Quem atende toca em Gravar, escolhe vídeo ou só áudio e liga o Drive. O pedido aparece na tela de cada pessoa da sala.
   A gravação só começa quando todas autorizam, fica anunciada na tela de todos e qualquer pessoa pode parar.
   Entrou alguém novo, ou alguém caiu e voltou: a gravação pausa e pede a autorização de novo.
   O arquivo vai para o Drive de quem atende durante a sessão, protegido contra download, com a autorização anotada nele.
   A transcrição é outro pedido, com outro sim: a fala vai em trechos para a tela da sessão, no mesmo navegador (ouvido.js).
   Com o automático ligado, os dois pedidos saem sozinhos quando a pessoa entra. */
window.SalaGravacao = function (sala) {
  "use strict";
  /* identificador público do site no Google (não é segredo) */
  const GOOGLE_CLIENT_ID = window.GOOGLE_CLIENT_ID_SESSAO || "291456655235-brr2quadkhdh6rgco978td5kv4kt2r8j.apps.googleusercontent.com";
  const GRAVADOR_JS = "/areademembros/js/sessao-gravador.js?v=20261229j", DRIVE_JS = "/areademembros/js/sessao-drive.js?v=20261229h", OUVIDO_JS = "/sala/ouvido.js?v=20261227r";
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.500" fill="currentColor"/></svg>';
  const z = function (n) { return String(n).padStart(2, "0"); };
  const relogio = function (s) { s = Math.floor(s); const h = Math.floor(s / 3600); return (h ? h + ":" : "") + z(Math.floor(s % 3600 / 60)) + ":" + z(s % 60); };

  /* no celular: só o áudio. A conversa vira texto depois, no computador, a partir dele */
  const cel = function () { return !!sala.movel(); }, aparelho = function () { return cel() ? "celular" : "computador"; };
  /* na reunião avulsa os textos falam em reunião, não em sessão nem em ficha */
  const avulsa = function () { const f = sala.sessao(); return !!(f && f.avulsa); };
  const naCasa = function () { return !!(conta && conta.casa); };
  const doDrive = function (t) { return naCasa() ? String(t).replace(/o seu (Google )?Drive/g, "o Drive da Ressignificar") : t; };
  const dizer = function (t, sim) { return sim ? String(t).replace(/sessão/g, "reunião").replace(/na ficha/g, "na lista de reuniões").replace(/de quem atende você/g, "de quem convidou você").replace(/de quem atende/g, "de quem convidou") : t; };

  /* ---------- quem está na sala ---------- */
  const pessoas = function () { const c = sala.call(); return c ? c.participants() : {}; };
  const outros = function () { const ps = pessoas(); return Object.keys(ps).filter(function (k) { return k !== "local"; }).map(function (k) { return ps[k]; }); };
  const nomeDe = function (p) { return (p && p.user_name) || "Convidado"; };
  function mandar(m, para) { const c = sala.call(); if (c) try { c.sendAppMessage(Object.assign({ de: "gravacao" }, m), para || "*"); } catch (e) {} }

  /* ---------- lado de quem atende ---------- */
  /* parada → pedindo → gravando ⇄ pausada → enviando → pronta | falhou */
  let estado = "parada", tipo = "video", pedido = 0, conta = null, grav = null, envio = null, pedacos = [], resumo = null, arquivo = null, erroEnvio = "", nota = "", tique = 0, iniciando = false, semFicha = false, psicologo = null;
  const sim = new Map(), pedidos = new Map(), previas = new Map(), autorizacoes = [];
  /* quem já autorizou as próximas gravações desta ficha. Só vale com o mesmo nome; áudio não vale para vídeo */
  const chave = function (n) { return String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLowerCase(); };
  const previa = function (p) { const a = p.user_name && previas.get(chave(p.user_name)); return a && (a.tipo === "video" || tipo === "audio") ? a : null; };
  const anotar = function (a) { const i = autorizacoes.findIndex(function (x) { return x.nome === a.nome; }); if (i < 0) autorizacoes.push(a); };
  const ativa = function () { return estado === "gravando" || estado === "pausada"; };
  /* o que ainda se perde se a página fechar agora: quem abriu a sala dentro da ficha espera ficar vazio */
  const ocupada = function () { return ativa() || estado === "enviando" || estado === "falhou" ? estado : semFicha ? "sem-ficha" : ""; };
  const faltam = function () { return outros().filter(function (p) { return !sim.has(p.session_id); }); };

  /* ---------- transcrição e automático ---------- */
  /* auto: o que está ligado nesta sessão. A tela da sessão mostra e muda; quem manda é esta parte */
  const auto = { gravar: false, tipo: "video", transcrever: false }, simT = new Map(), previasT = new Map(), autorizT = [];
  let curto = false, texto = false, ouvido = null, notaT = "", faltaDrive = false, preparando = false, tentouEm = 0, anunciado = "";
  const previaT = function (p) { return (p.user_name && previasT.get(chave(p.user_name))) || null; };
  const anotarT = function (a) { const i = autorizT.findIndex(function (x) { return x.nome === a.nome; }); if (i < 0) autorizT.push(a); };
  const faltamT = function () { return texto ? outros().filter(function (p) { return !simT.has(p.session_id); }) : []; };
  const ouvindo = function () { return texto && outros().length > 0 && !faltamT().length; };
  const parada = function () { return estado === "parada" || estado === "pronta" || estado === "baixada"; };
  const situacao = function () { return { gravar: auto.gravar, transcrever: auto.transcrever, texto: ouvindo() ? (cel() ? "depois" : "ligada") : texto ? "esperando" : "", nota: notaT, drive: faltaDrive && auto.gravar && parada() }; };
  /* a tela da sessão ligou ou desligou alguma coisa */
  function ligarAuto(m) {
    if (typeof m.tipo === "string") auto.tipo = m.tipo === "audio" || cel() ? "audio" : "video";
    if (typeof m.gravar === "boolean" && m.gravar !== auto.gravar) {
      auto.gravar = m.gravar; nota = ""; faltaDrive = false;
      if (!m.gravar && ativa()) parar("eu"); else if (!m.gravar && estado === "pedindo") { estado = "parada"; mandar({ acao: "desistiu" }); }
      else if (m.gravar && m.acao === "auto" && sala.call()) ligarDrive();   /* só quando a pessoa liga a chave Gravar. Entrar na sala nunca abre o Google */
    }
    if (typeof m.transcrever === "boolean" && m.transcrever !== auto.transcrever) { auto.transcrever = m.transcrever; notaT = ""; if (!m.transcrever) pararTexto(); }
    tentouEm = 0; if (auto.gravar || auto.transcrever) aquecer(); gente();
  }
  /* deixa tudo carregado antes de entrar: a janela do Google só abre no toque */
  function aquecer() {
    if (!sala.pode()) return;
    if (auto.gravar) carregar().catch(function () {});
    if (psicologo === null) sala.rpc("atuacao_ler").then(function (r) { if (psicologo === null && r && r.ok && r.psicologo !== null) psicologo = r.psicologo; }).catch(function () {});
  }
  function ligarDrive() {
    if (cel() || !auto.gravar || !sala.pode() || psicologo !== false || !conta || conta.ligada() || !(window.google && google.accounts)) return;
    conta._pedir(true).then(function () { faltaDrive = false; tentouEm = 0; gente(); }, function () { faltaDrive = true; pintar(); });
  }
  const querGravar = function () { return auto.gravar && parada() && !iniciando && !grav; };
  const querTexto = function () { return auto.transcrever && !texto && (!cel() || querGravar() || ativa() || estado === "pedindo"); };
  async function automatico() {
    if (preparando || !sala.dentro || !sala.sessao() || !sala.pode() || !outros().length || !(querGravar() || querTexto()) || Date.now() - tentouEm < 8000) return;
    preparando = true; tentouEm = Date.now();
    try {
      if (psicologo === null || psicologo === undefined) { const r = await sala.rpc("atuacao_ler"); psicologo = r && r.ok ? r.psicologo : undefined; }
      if (psicologo === null) { if ($("gvVeu").hidden) perguntarAtuacao(); $("gvCaixa").dataset.auto = "1"; }
      else if (psicologo) { auto.gravar = auto.transcrever = false; notaT = "Gravação e transcrição ficam desligadas para psicólogos."; }
      else if (psicologo === false) {
        await lerPrevias();
        if (querGravar()) {
          await carregar().catch(function () { faltaDrive = true; });
          if (window.SessaoGravador && !SessaoGravador.suporte().grava) { auto.gravar = false; nota = "Este navegador não grava. Use o Chrome ou o Edge."; }
        }
        /* os dois pedidos saem juntos: a pessoa responde uma vez só */
        const ps = !!sala.call(), g = ps && querGravar(), t = ps && querTexto() && !(cel() && g && !(conta && conta.ligada()));   /* no celular, sem gravação não há de onde tirar o texto */
        if (t) { texto = true; autorizT.length = 0; simT.clear(); if (estado !== "pedindo" && estado !== "pausada") pedido = Date.now(); pedidos.clear(); }
        if (g) { if (conta && conta.ligada()) { faltaDrive = false; tipo = cel() ? "audio" : auto.tipo; novoPedido(); } else faltaDrive = true; }
      }
    } catch (e) { /* tenta de novo na próxima mudança da sala */ }
    preparando = false; gente();
  }
  function novoPedido() { pedido = Date.now(); sim.clear(); pedidos.clear(); autorizacoes.length = 0; nota = ""; arquivo = null; resumo = null; erroEnvio = ""; estado = "pedindo"; }
  function pararTexto() {
    if (ouvido) { ouvido.parar(); ouvido = null; }
    if (texto) { texto = false; simT.clear(); if (estado !== "pedindo") mandar({ acao: "desistiu" }); }
  }
  let abrindoOuvido = false;
  async function ouvir() {
    if (cel()) return;   /* o celular não transcreve */
    if (!ouvindo()) { if (ouvido) ouvido.atualizar([]); return; }   /* entrou alguém que não autorizou: para de ouvir todos */
    if (!ouvido) {
      if (abrindoOuvido) return; abrindoOuvido = true;
      try { if (!window.SalaOuvido) await sala.script(OUVIDO_JS); if (ouvindo() && !ouvido) ouvido = new SalaOuvido(function (t) { t.autorizacoes = autorizT.slice(); sala.trecho(t); }, curto); }
      catch (e) { notaT = "Não consegui ligar a transcrição."; auto.transcrever = false; texto = false; }
      abrindoOuvido = false; if (!ouvido) return pintar(); if (!ouvindo()) return;
    }
    const ps = pessoas();
    ouvido.atualizar((ps.local ? [{ id: "local", rotulo: "terapeuta", nome: ps.local.user_name || "Quem atende", som: sala.faixa(ps.local, "audio") }] : []).concat(outros().map(function (p) { return { id: p.session_id, rotulo: "cliente", nome: nomeDe(p), som: sala.faixa(p, "audio") }; })))
      .catch(function () { notaT = "Não consegui ouvir a sala para transcrever."; auto.transcrever = false; pararTexto(); pintar(); });
  }

  function abrir(html, foco, av) { $("gvCaixa").innerHTML = dizer(html, av || avulsa()); $("gvVeu").hidden = false; const f = $("gvCaixa").querySelector(foco || "button"); if (f) try { f.focus(); } catch (e) {} }
  function fechar() { $("gvVeu").hidden = true; const c = $("gvCaixa"); c.innerHTML = ""; delete c.dataset.auto; delete c.dataset.pedido; delete c.dataset.itens; }
  const avisoCaixa = function (t) { const a = $("gvAviso"); if (a) { a.textContent = t || ""; a.hidden = !t; } };

  async function carregar() {
    if (!window.SessaoGravador) await sala.script(GRAVADOR_JS);
    if (!window.SessaoDrive) await sala.script(DRIVE_JS);
    if (!conta) conta = new SessaoDrive.Conta(GOOGLE_CLIENT_ID, sala.drive);
    await conta._carregar();   /* o login do Google já fica carregado: assim a janela abre no toque e o navegador não bloqueia */
  }
  /* quem atende como psicólogo(a) não grava por aqui: pergunta uma vez e guarda na conta */
  async function conferirAtuacao() {
    abrir('<h2 id="gvTitulo">Gravar a sessão</h2><p class="sl-apoio" role="status">Abrindo…</p>', "h2");
    try { const r = await sala.rpc("atuacao_ler"); psicologo = r && r.ok ? r.psicologo : undefined; } catch (e) { psicologo = undefined; }
    if ($("gvVeu").hidden || !sala.call()) return;
    if (psicologo === false) { await lerPrevias(); if ($("gvVeu").hidden || !sala.call()) return; return janelaGravar(); }
    if (psicologo === undefined) return abrir('<h2 id="gvTitulo">Gravar a sessão</h2><p class="sl-aviso" role="alert">Não consegui conferir a sua conta agora. Tente de novo em instantes.</p><button class="sl-btn largo" type="button" data-gv="fechar">Fechar</button>');
    if (psicologo) return abrir('<h2 id="gvTitulo">Gravação desligada</h2><p class="sl-apoio">Você informou que atende como psicólogo(a), com registro no CRP. Por isso, a gravação fica desligada na sua conta. A chamada continua normalmente.</p><button class="sl-btn largo" type="button" data-gv="fechar">Entendi</button><button class="sl-btn sec largo" type="button" data-gv="perguntar">Corrigir a minha resposta</button>');
    perguntarAtuacao();
  }
  async function lerPrevias() {
    previas.clear(); previasT.clear(); const f = sala.sessao(); if (!f) return;
    if (auto.transcrever) try { const l = await sala.rpc("transcricao_autorizados", { p_sessao: f.id }); (Array.isArray(l) ? l : []).forEach(function (a) { if (a && a.nome) previasT.set(chave(a.nome), a); }); } catch (e) {}
    try { const l = await sala.rpc("gravacao_autorizados", { p_sessao: f.id }); (Array.isArray(l) ? l : []).forEach(function (a) { if (a && a.nome) previas.set(chave(a.nome), a); }); } catch (e) {}   /* sem resposta, pede a autorização normalmente */
  }
  function perguntarAtuacao() {
    abrir('<h2 id="gvTitulo">Antes de gravar</h2><p>Você atende como psicólogo(a), com registro no CRP?</p><p class="sl-mini">A resposta fica guardada na sua conta. Para psicólogos, a gravação fica desligada.</p><p class="sl-aviso" id="gvAviso" role="alert" hidden></p><div class="sl-linha"><button class="sl-btn" type="button" data-gv="psi-nao">Não</button><button class="sl-btn sec" type="button" data-gv="psi-sim">Sim</button></div>', "h2");
  }
  async function responderAtuacao(v, b) {
    b.disabled = true; const sozinho = $("gvCaixa").dataset.auto === "1";
    try { const r = await sala.rpc("atuacao_salvar", { p_psicologo: v }); if (!r || !r.ok) throw 0; } catch (e) { b.disabled = false; return avisoCaixa("Não consegui guardar a resposta. Tente de novo."); }
    if (sozinho) { psicologo = v; fechar(); tentouEm = 0; aquecer(); return void automatico(); }
    if (!$("gvVeu").hidden) conferirAtuacao();
  }
  function rotulo() { const ja = outros().every(previa), on = conta && conta.ligada(); return ja ? (on ? "Começar a gravar" : "Ligar o Drive e gravar") : on ? "Pedir autorização" : "Ligar o Drive e pedir autorização"; }
  function janelaGravar() {
    const gente = outros();
    if (!gente.length) return abrir('<h2 id="gvTitulo">Gravar a sessão</h2><p class="sl-apoio">Espere a pessoa entrar. Ela precisa autorizar antes de a gravação começar.</p><button class="sl-btn largo" type="button" data-gv="fechar">Entendi</button>');
    abrir('<h2 id="gvTitulo">Gravar a sessão</h2>' +
      '<p class="sl-apoio" id="gvQuem"></p>' +
      (cel() ? '<p>Só o áudio, cerca de 40 MB em 50 minutos.<input type="radio" name="gvTipo" value="audio" checked hidden></p><p class="sl-mini">Deixe esta tela aberta até o fim: trocar de aplicativo ou atender uma ligação pode interromper a gravação.</p>' : '<fieldset class="gv-op"><legend>O que gravar</legend>' +
      '<label><input type="radio" name="gvTipo" value="video"' + (tipo === "video" ? " checked" : "") + "><span>Vídeo e áudio<small>Cerca de 450 MB em 50 minutos</small></span></label>" +
      '<label><input type="radio" name="gvTipo" value="audio"' + (tipo === "audio" ? " checked" : "") + "><span>Só áudio<small>Cerca de 40 MB em 50 minutos</small></span></label></fieldset>") +
      '<p class="sl-mini">' + (naCasa() ? "Vai para o Drive da Ressignificar durante a sessão. Você assiste pelo site, e a Ressignificar também tem acesso." : "Vai para o seu Google Drive durante a sessão. Só você vê, até decidir liberar.") + "</p>" +
      '<p class="sl-aviso" id="gvAviso" role="alert" hidden></p>' +
      '<button class="sl-btn largo" type="button" data-gv="pedir" disabled>Preparando…</button><button class="sl-btn sec largo" type="button" data-gv="fechar">Agora não</button>', "input:checked");
    const pronto = function () { const b = $("gvCaixa").querySelector('[data-gv="pedir"]'); if (b) { b.disabled = false; b.textContent = rotulo(); } };
    const quem = function () {
      const m = $("gvCaixa").querySelector("input:checked"), falta = outros().filter(function (p) { tipo = m && m.value === "audio" ? "audio" : "video"; return !previa(p); });
      $("gvQuem").textContent = falta.length ? "Vou pedir a autorização de " + falta.map(nomeDe).join(", ") + ". Só começa depois do sim." : "Já autorizado por " + outros().map(nomeDe).join(", ") + ". A pessoa vê o aviso de gravação e pode parar quando quiser.";
      const b = $("gvCaixa").querySelector('[data-gv="pedir"]'); if (b && !b.disabled) b.textContent = rotulo();
    };
    $("gvCaixa").querySelectorAll('input[name="gvTipo"]').forEach(function (i) { i.addEventListener("change", quem); }); quem();
    carregar().then(function () {
      if (!SessaoGravador.suporte().grava) { avisoCaixa("Este navegador não grava. Use o Chrome ou o Edge, no computador."); return; }
      pronto();
    }).catch(function () { avisoCaixa("Não consegui carregar o Google. Confira a internet, feche e tente de novo."); });
  }
  async function pedirAutorizacao(botao) {
    const m = $("gvCaixa").querySelector("input:checked"); tipo = m && m.value === "audio" ? "audio" : "video";
    botao.disabled = true; avisoCaixa("");
    if (!conta.ligada()) {
      botao.textContent = "Abrindo o Google…";
      try { await conta._pedir(true); }
      catch (e) { botao.disabled = false; botao.textContent = rotulo(); avisoCaixa((e && e.message) || "Não consegui ligar o Drive."); return; }
    }
    if (!sala.call()) return fechar();
    fechar(); auto.gravar = true; faltaDrive = false; novoPedido(); gente();
  }
  const pedeGravar = function (p) { return (estado === "pedindo" || estado === "pausada") && !sim.has(p.session_id); }, pedeTexto = function (p) { return texto && !simT.has(p.session_id); };
  /* manda o pedido a quem ainda não respondeu. Quem acabou de entrar pode ainda não ouvir: repete até responder */
  function cobrarResposta() {
    outros().forEach(function (p) {
      const g = pedeGravar(p), t = pedeTexto(p), u = pedidos.get(p.session_id) || 0; if (!g && !t || Date.now() - u <= 4000) return;
      pedidos.set(p.session_id, Date.now()); mandar({ acao: "pedir", pedido: pedido, gravar: g, texto: t, tipo: tipo, proximas: !!sala.sessao() && !avulsa(), avulsa: avulsa(), casa: naCasa(), depois: cel() }, p.session_id);
    });
  }
  function fontes() {
    const ps = pessoas(), uma = function (p, rotulo) { return { id: p.local ? "local" : p.session_id, rotulo: rotulo, nome: rotulo === "terapeuta" ? (p.user_name || "Quem atende") : nomeDe(p), som: sala.faixa(p, "audio"), imagem: tipo === "video" ? sala.faixa(p, "video") : null }; };
    return (ps.local ? [uma(ps.local, "terapeuta")] : []).concat(outros().filter(function (p) { return sim.has(p.session_id); }).map(function (p) { return uma(p, "cliente"); }));
  }
  async function comecar() {
    if (iniciando || grav) return; iniciando = true;
    try {
      const novo = new SessaoGravador.Gravador({ tipo: tipo, dinamico: true, fontes: fontes(), aoPedaco: function (b) { pedacos.push(b); if (envio) envio.acrescentar(b); } });
      pedacos = []; envio = null; await novo.iniciar();
      grav = novo; estado = "gravando"; nota = "";
      if (!sala.call()) { iniciando = false; return void parar("saiu"); }
      abrirEnvio();
    } catch (e) { grav = null; estado = "parada"; auto.gravar = false; nota = (e && e.message) || "A gravação não começou."; }
    iniciando = false; anunciar(); gente();
  }
  let abrindo = Promise.resolve(), ficha = null, quandoFoi = null;
  function abrirEnvio() {
    ficha = sala.sessao(); quandoFoi = new Date(); erroEnvio = "";
    abrindo = criarEnvio(grav.mime, grav.resumo().ext).catch(function (e) { erroEnvio = (e && e.message) || "O Drive não respondeu."; pintar(); });
  }
  function criarEnvio(mime, ext) {
    const d = quandoFoi, quem = (ficha && ficha.cliente) || autorizacoes.map(function (a) { return a.nome; }).join(" e ") || "Sessão", r = { ext: ext };
    return (async function () {
      const casa = naCasa(), onde = ficha && ficha.avulsa ? "Reuniões avulsas" : quem.slice(0, 80), op = {
        /* depois de aberto, o endereço de envio vale sozinho: com a entrada do Google vencida (1 hora), segue sem abrir janela no meio da sessão */
        token: function () { return conta.ligada() ? conta._token : ""; },
        nome: (ficha && ficha.avulsa ? "Reunião " : "Sessão ") + (ficha && ficha.numero ? ficha.numero + " " : "") + quem.slice(0, 80) + " " + d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + " " + z(d.getHours()) + "h" + z(d.getMinutes()) + "." + r.ext, mime: mime,
        descricao: "Gravação autorizada na sala. " + autorizacoes.map(function (a) { return a.nome + " autorizou " + (tipo === "video" ? "vídeo e áudio" : "só áudio") + " em " + a.quando + "."; }).join(" ")
      };
      if (casa) {
        const r = await sala.drive({ acao: "abrir_envio", nome: op.nome, mime: mime, descricao: op.descricao, pasta: onde });
        if (!r || !r.ok || !r.url) throw new Error((r && r.erro) || "O Drive da Ressignificar não respondeu.");
        op.url = r.url; op.token = ""; op.protegido = false;
      } else op.pasta = await SessaoDrive.caminho(await conta.token(), ["Sessões Ressignificar", onde]);
      const e = new SessaoDrive.Envio(op);
      await e.abrir();
      pedacos.slice().forEach(function (b) { e.acrescentar(b); }); envio = e;   /* o que já saiu enquanto o Drive abria */
    })();
  }
  /* a pessoa parou: o sim dela deixa de valer para as próximas */
  function pessoaParouTexto() {
    previasT.clear(); autorizT.forEach(function (a) { delete a.proximas; }); const f = sala.sessao();
    if (f) sala.rpc("transcricao_desautorizar", { p_sessao: f.id }).catch(function () {});
    auto.transcrever = false; notaT = "A pessoa pediu para parar a transcrição."; pararTexto(); gente();
  }
  function pessoaParou() {
    previas.clear(); autorizacoes.forEach(function (a) { delete a.proximas; }); const f = sala.sessao();
    if (f) sala.rpc("gravacao_desautorizar", { p_sessao: f.id }).catch(function () {});
    parar("pessoa");
  }
  /* quem autorizou o texto. No celular isso vai junto com o áudio, para o computador saber o que pode transcrever */
  let textoDe = [];
  const textoAutorizado = function () { return cel() && texto ? autorizT.map(function (a) { return a.nome; }) : []; };
  const comTexto = function () { const ok = cel() && autorizacoes.length > 0 && autorizacoes.every(function (a) { return textoDe.indexOf(a.nome) > -1; }); return autorizacoes.map(function (a) { const b = Object.assign({}, a); delete b.texto; if (ok) b.texto = true; return b; }); };
  async function parar(motivo) {
    if (!grav || estado === "enviando") return;
    if (motivo !== "saiu") textoDe = textoAutorizado();
    const g = grav; estado = "enviando"; if (motivo !== "saiu") auto.gravar = false;
    if (motivo !== "saiu") anunciar();
    nota = motivo === "pessoa" ? "A pessoa pediu para parar a gravação." : ""; pintar();
    try { resumo = await g.parar(); } catch (e) { resumo = g.resumo(); }
    grav = null; await abrindo;
    try { if (!envio) throw new Error(erroEnvio || "O Drive não abriu o envio."); arquivo = await envio.fechar(); await terminou(); }
    catch (e) { erroEnvio = (e && e.message) || "O envio não terminou."; estado = "falhou"; }
    pintar();
  }
  /* o arquivo está no Drive: anota na sessão da ficha */
  async function terminou() { semFicha = !!ficha; pedacos = []; estado = "pronta"; if (naCasa()) sala.drive({ acao: "acesso", arquivo: arquivo.id }).catch(function () {}); if (ficha) await guardarNaFicha(); }
  async function guardarNaFicha() {
    for (let i = 0; i < 3 && semFicha; i++) {
      if (i) await new Promise(function (r) { setTimeout(r, 1500 * i); });
      try { const r = await sala.rpc("gravacao_guardar", { p_sessao: ficha.id, p_drive: arquivo.id, p_tipo: tipo, p_segundos: Math.round(resumo.segundos), p_autorizacoes: comTexto() }); if (r && r.ok) semFicha = false; } catch (e) {}
    }
    pintar();
  }
  /* o Drive falhou: manda o arquivo inteiro outra vez */
  async function reenviar() {
    if (estado !== "falhou" || !pedacos.length || !resumo) return;
    const antes = pedacos;
    try {
      if (!conta.ligada()) await conta._pedir(true);
      estado = "enviando"; pintar(); envio = null; await criarEnvio(resumo.mime, resumo.ext); arquivo = await envio.fechar(); await terminou();
    } catch (e) { pedacos = antes; erroEnvio = (e && e.message) || "O envio não terminou."; estado = "falhou"; }
    pintar();
  }
  function anunciar(para) { anunciado = String(ouvindo()); mandar({ acao: "estado", estado: estado === "gravando" || estado === "pausada" ? estado : "parada", tipo: tipo, texto: ouvindo(), avulsa: avulsa() }, para); }

  /* chamada sempre que alguém entra, sai, liga ou desliga câmera ou microfone */
  function gente() {
    if (sala.anfitriao()) {
      const lista = outros();
      if (texto) { lista.forEach(function (p) { const a = previaT(p); if (a && !simT.has(p.session_id)) { simT.set(p.session_id, 1); anotarT(a); } }); simT.forEach(function (v, id) { if (!lista.some(function (p) { return p.session_id === id; })) simT.delete(id); }); }
      if (estado === "pedindo" || ativa()) lista.forEach(function (p) { const a = previa(p); if (a && !sim.has(p.session_id)) { sim.set(p.session_id, 1); anotar(a); } });
      const falta = faltam();
      sim.forEach(function (v, id) { if (!lista.some(function (p) { return p.session_id === id; })) sim.delete(id); });
      if (estado === "pedindo" && lista.length && !falta.length) comecar();
      else if (estado === "gravando" && (falta.length || !lista.length)) { grav.pausar(); estado = "pausada"; anunciar(); }
      else if (estado === "pausada" && lista.length && !falta.length) { grav.retomar(); estado = "gravando"; anunciar(); }
      if (estado === "pedindo" || estado === "pausada" || faltamT().length) cobrarResposta();
      if (grav && ativa()) { grav.atualizar(fontes()); if (cel()) grav.acordar(); }
      if (texto || ouvido) ouvir();
      if (String(ouvindo()) !== anunciado) anunciar();
      automatico();
    } else if (visto && !outros().some(function (p) { return p.owner; })) { visto = null; if (!$("gvVeu").hidden) fechar(); }
    pintar();
  }

  /* ---------- lado de quem é atendido ---------- */
  let visto = null, respondido = {};   /* visto: o que quem atende está fazendo agora */
  const itensDe = function (m) { return (m.gravar !== false ? "g" : "") + (m.texto ? "t" : ""); };   /* página antiga do outro lado não manda "gravar": é pedido de gravação */
  function janelaPedido(m, id, nome) {
    const g = m.gravar !== false, t = !!m.texto, os2 = g && t, que = m.tipo === "audio" ? "só o áudio" : "o vídeo e o áudio";
    abrir('<h2 id="gvTitulo">' + (os2 ? "Posso gravar e transcrever esta sessão?" : g ? "Posso gravar esta sessão?" : "Posso transcrever esta sessão?") + "</h2>" +
      "<p>" + esc(nome) + (g ? " quer gravar <b>" + que + "</b>" : " quer") + (os2 ? " e" : "") + (t ? " <b>passar a conversa para texto</b>" : "") + (g && !t ? " desta sessão" : "") + ".</p>" +
      '<ul class="gv-lista sl-apoio">' + (g ? (m.casa ? "<li>A gravação fica no Google Drive da <b>Ressignificar Terapias &amp; Consultorias</b>, responsável por este site. Além de " + esc(nome) + ", a Ressignificar também tem acesso a ela.</li>" : "<li>A gravação fica no Google Drive de quem atende você.</li>") : "") +
      (t ? "<li>O texto é feito no computador de quem atende" + (m.depois ? ", depois da conversa, a partir deste áudio" : "") + ". Uma inteligência artificial (Claude, da Anthropic) lê esse texto e escreve " + (m.avulsa ? "um resumo da conversa para quem convidou você" : "um rascunho do resumo, das anotações e da anamnese, que quem atende revisa") + ".</li>" : "") +
      "<li>Se você disser não, a sessão continua normalmente.</li>" + (m.proximas ? "<li>O sim vale para esta e para as próximas sessões. O aviso aparece sempre.</li>" : "") + "<li>Você pode parar quando quiser" + (m.proximas ? ". Se parar, na próxima vez eu pergunto de novo" : "") + ".</li></ul>" +
      (os2 ? '<button class="sl-btn largo" type="button" data-gv="sim">Autorizo os dois</button><button class="sl-btn sec largo" type="button" data-gv="so-gravar">Só a gravação</button>' + (m.depois ? "" : '<button class="sl-btn sec largo" type="button" data-gv="so-texto">Só a transcrição</button>')
        : '<button class="sl-btn largo" type="button" data-gv="sim">' + (g ? "Autorizo gravar" : "Autorizo transcrever") + "</button>") + '<button class="sl-btn sec largo" type="button" data-gv="nao">Não autorizo</button>', "h2", !!m.avulsa);
    $("gvCaixa").dataset.de = id; $("gvCaixa").dataset.pedido = m.pedido; $("gvCaixa").dataset.itens = itensDe(m);
  }
  function responder(g, t) {
    const c = $("gvCaixa"), id = c.dataset.de, n = Number(c.dataset.pedido), i = c.dataset.itens || "g"; if (respondido.pedido !== n) respondido = { pedido: n };
    if (i.indexOf("g") > -1) respondido.gravar = g; if (i.indexOf("t") > -1) respondido.texto = t;
    mandarResposta(id); fechar();
  }
  function mandarResposta(id) { mandar({ acao: "resposta", pedido: respondido.pedido, ok: !!respondido.gravar, gravar: respondido.gravar, texto: respondido.texto }, id); }

  /* ---------- mensagens entre as telas ---------- */
  function mensagem(ev) {
    const m = ev && ev.data; if (!m || m.de !== "gravacao") return;
    const quem = outros().find(function (p) { return p.session_id === ev.fromId; });
    if (!sala.anfitriao()) {
      if (!quem || !quem.owner) return;   /* só quem é dono da sala pode pedir ou anunciar gravação */
      if (m.acao === "pedir") {
        const it = itensDe(m);
        if (respondido.pedido === m.pedido && (it.indexOf("g") < 0 || respondido.gravar !== undefined) && (it.indexOf("t") < 0 || respondido.texto !== undefined)) return mandarResposta(ev.fromId);
        if (respondido.pedido === m.pedido) { if (respondido.gravar !== undefined) m.gravar = false; if (respondido.texto !== undefined) m.texto = false; }
        if ($("gvVeu").hidden || Number($("gvCaixa").dataset.pedido) !== m.pedido || $("gvCaixa").dataset.itens !== itensDe(m)) janelaPedido(m, ev.fromId, nomeDe(quem) === "Convidado" ? (m.avulsa ? "Quem convidou você" : "Quem atende você") : nomeDe(quem));
      } else if (m.acao === "desistiu") { if (!$("gvVeu").hidden) fechar(); }
      else if (m.acao === "estado") { visto = m.estado === "parada" && !m.texto ? null : { estado: m.estado, tipo: m.tipo, texto: !!m.texto, avulsa: !!m.avulsa, id: ev.fromId }; pintar(); }
      return;
    }
    if (!quem) return;
    if (m.acao === "resposta" && m.pedido === pedido) {
      const agora = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }), antiga = m.gravar === undefined && m.texto === undefined;
      if (pedeTexto(quem) && (m.texto !== undefined || antiga && !pedeGravar(quem))) {
        if (m.texto) { simT.set(ev.fromId, 1); const a = { nome: nomeDe(quem), quando: agora, texto: true }; if (quem.user_name && !avulsa()) { a.proximas = true; previasT.set(chave(quem.user_name), a); } anotarT(a); }
        else { auto.transcrever = false; notaT = nomeDe(quem) + " não autorizou a transcrição."; if (ouvido) { ouvido.parar(); ouvido = null; } texto = false; simT.clear(); }
      }
      if (!pedeGravar(quem) || !(antiga || m.gravar !== undefined)) return void gente();
      if (antiga ? m.ok : m.gravar) {
        if (!sim.has(ev.fromId)) { sim.set(ev.fromId, 1); const a = { nome: nomeDe(quem), quando: new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }), tipo: tipo }; if (naCasa()) a.onde = "Drive da Ressignificar"; if (sala.sessao() && !avulsa() && quem.user_name) { a.proximas = true; previas.set(chave(quem.user_name), a); } anotar(a); }
        gente();
      } else if (estado === "pedindo") { estado = "parada"; auto.gravar = false; if (!faltamT().length) mandar({ acao: "desistiu" }); nota = nomeDe(quem) + " não autorizou a gravação."; gente(); }
      else pessoaParou();
    } else if (m.acao === "parar" && m.o === "texto") { if (texto) pessoaParouTexto(); }
    else if (m.acao === "parar" && ativa()) pessoaParou();
  }

  /* ---------- o que aparece ---------- */
  const barra = function (h, calma) { h = dizer(h, avulsa() || !!(visto && visto.avulsa)); const b = $("gvBarra"); if (b._h !== h) { b._h = h; b.innerHTML = h; } b.classList.toggle("calma", !!calma); b.hidden = !h; };
  const link = function () { return arquivo && arquivo.webViewLink && !naCasa() ? ' <a target="_blank" rel="noopener" href="' + esc(arquivo.webViewLink) + '">Abrir no Drive</a>' : ""; };
  function pintar() {
    const luz = $("gvLuz");
    if (!sala.anfitriao()) {
      const gv = visto && visto.estado !== "parada";
      luz.hidden = !gv;
      if (gv) { luz.textContent = visto.estado === "pausada" ? "Pausada" : "Gravando"; luz.classList.toggle("pausa", visto.estado === "pausada"); }
      return barra(visto ? "<span>" + (!gv ? "Esta conversa está sendo passada para texto." : (visto.estado === "pausada" ? "A gravação está pausada." : "Esta sessão está sendo gravada (" + (visto.tipo === "audio" ? "só áudio" : "vídeo e áudio") + ")" + (visto.texto ? " e passada para texto." : ".")) ) + "</span>" +
        (gv ? '<button type="button" data-gv="retirar">Parar a gravação</button>' : "") + (visto.texto ? '<button type="button" data-gv="retirar-texto">Parar a transcrição</button>' : "") : "");
    }
    const b = $("cGravar"); b.hidden = !sala.pode(); b.classList.toggle("ativo", ativa()); b.disabled = estado === "enviando" || estado === "falhou" || semFicha || iniciando;
    b.querySelector("span").textContent = ativa() ? "Parar gravação" : estado === "pedindo" ? "Cancelar" : estado === "enviando" ? "Enviando" : "Gravar"; b.setAttribute("aria-label", ativa() ? "Parar a gravação" : estado === "pedindo" ? "Cancelar o pedido de gravação" : "Gravar a sessão");
    luz.hidden = !ativa(); luz.classList.toggle("pausa", estado === "pausada"); if (grav) luz.textContent = (estado === "pausada" ? "Pausada " : "Gravando ") + relogio(grav.segundos());
    const falta = faltam().map(nomeDe).join(", "), n = nota ? esc(nota) + " " : "";
    const dita = estado === "pedindo" ? "Esperando " + (esc(falta) || "a pessoa") + " autorizar a gravação…"
      : estado === "pausada" ? (falta ? "Gravação pausada: esperando " + esc(falta) + " autorizar." : "Gravação pausada até a pessoa voltar.")
      : estado === "gravando" && erroEnvio ? "Gravando, mas o Drive não respondeu. No fim você baixa o arquivo neste " + aparelho() + "."
      : estado === "enviando" ? n + "Terminando de enviar ao Drive. Não feche esta página."
      : estado === "gravando" && sala.dentro ? cel() ? "Gravando o áudio." + (ouvindo() ? " O texto sai depois, no computador." : "") + " Deixe esta tela aberta." : (ouvindo() ? "Gravando e transcrevendo a sessão." : "Gravando a sessão.")
      : estado === "pronta" && semFicha ? (tipo === "audio" ? "O áudio" : "O vídeo") + " está no seu Drive, mas ainda não entrou na ficha." + ' <button type="button" data-gv="ficha">Tentar de novo</button><button type="button" data-gv="so-drive">Deixar só no Drive</button>'
      : estado === "pronta" ? n + "Gravação salva no seu Drive (" + relogio(resumo ? resumo.segundos : 0) + ")." + link()
      : estado === "baixada" ? "A gravação foi para os Downloads deste " + aparelho() + ". Ela não está no Drive."
      : estado === "falhou" ? "A gravação não foi para o Drive: " + esc(erroEnvio) + ' <button type="button" data-gv="reenviar">Enviar de novo</button><button type="button" data-gv="baixar">Baixar neste ' + aparelho() + '</button>'
      : faltaDrive && auto.gravar && sala.pode() ? (ouvindo() && !cel() ? "Transcrevendo a conversa, sem gravar" : "A chamada segue normal, sem gravar") + ": o seu Google Drive não está conectado." + (naCasa() ? "" : cel() ? " Conecte uma vez, em Ajustes, pelo computador." : ' <button type="button" data-gv="drive">Conectar</button>')
      : faltamT().length ? "Esperando " + esc(faltamT().map(nomeDe).join(", ")) + " autorizar a transcrição…"
      : nota || notaT ? "<span>" + esc((nota + " " + notaT).trim()) + "</span>" : ouvindo() && !cel() ? "Transcrevendo a conversa." : "";
    const frase = doDrive(dita);
    barra(frase && frase.charAt(0) !== "<" ? "<span>" + frase.replace(/ (<(?:a|button) .*)$/, "</span> $1") + (/ <(a|button) /.test(frase) ? "" : "</span>") : frase, estado !== "falhou" && estado !== "gravando");
    sala.avisar();
    const f = $("gvFim"), t = $("sala").dataset.estado === "saiu" || !sala.call() ? $("gvBarra").innerHTML : "", vale = t && (estado === "enviando" || estado === "pronta" || estado === "falhou" || estado === "baixada"); f.hidden = !vale; if (f._h !== t) { f._h = t; f.innerHTML = vale ? t.replace(/<a /g, '<a class="sl-btn sec" ').replace(/<button /g, '<button class="sl-btn" ') : ""; }
    clearInterval(tique); if (ativa() || estado === "pedindo" || faltamT().length || auto.transcrever && !texto || auto.gravar && parada() && !faltaDrive) tique = setInterval(function () { if (estado === "pedindo" || estado === "pausada" || faltamT().length) cobrarResposta(); automatico(); if (grav && ativa()) luz.textContent = (estado === "pausada" ? "Pausada " : "Gravando ") + relogio(grav.segundos()); }, 1000);
  }
  function baixar() {
    if (!pedacos.length || !resumo) return;
    const a = document.createElement("a"), u = URL.createObjectURL(new Blob(pedacos, { type: resumo.mime })); a.href = u; a.download = "sessao-gravada." + resumo.ext; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
    estado = "baixada"; pintar();
  }
  /* a chamada acabou */
  function saiu() {
    fechar(); visto = null; if (ativa()) textoDe = textoAutorizado(); if (ouvido) { ouvido.parar(); ouvido = null; } texto = false; simT.clear(); tentouEm = 0;
    if (ativa()) parar("saiu"); else if (estado === "pedindo") { estado = "parada"; }
    setTimeout(pintar, 0);
  }

  $("cGravar").querySelector("i").innerHTML = IC;
  document.addEventListener("click", function (e) {
    const b = e.target.closest("#cGravar,[data-gv]"); if (!b) return;
    if (b.id === "cGravar") { if (ativa()) return void parar("eu"); if (estado === "pedindo") { estado = "parada"; auto.gravar = false; mandar({ acao: "desistiu" }); return void gente(); } if (ocupada()) return; nota = ""; return void (psicologo === false ? janelaGravar() : conferirAtuacao()); }
    const a = b.dataset.gv;
    if (a === "fechar") fechar(); else if (a === "pedir") pedirAutorizacao(b); else if (a === "sim") responder(true, true); else if (a === "nao") responder(false, false); else if (a === "so-gravar") responder(true, false); else if (a === "so-texto") responder(false, true);
    else if (a === "drive") { b.disabled = true; carregar().then(function () { return conta._pedir(true); }).then(function () { faltaDrive = false; tentouEm = 0; gente(); }, function () { faltaDrive = true; $("gvBarra")._h = ""; pintar(); }); }
    else if (a === "retirar" && visto) mandar({ acao: "parar", o: "gravar" }, visto.id); else if (a === "retirar-texto" && visto) mandar({ acao: "parar", o: "texto" }, visto.id); else if (a === "baixar") baixar(); else if (a === "reenviar") reenviar();
    else if (a === "ficha") { b.disabled = true; guardarNaFicha(); } else if (a === "so-drive") { semFicha = false; pintar(); } else if (a === "perguntar") perguntarAtuacao(); else if (a === "psi-sim") responderAtuacao(true, b); else if (a === "psi-nao") responderAtuacao(false, b);
  });
  /* fechar a página no meio perde o que ainda não subiu: o navegador pergunta antes */
  window.addEventListener("beforeunload", function (e) { if (ocupada()) { e.preventDefault(); e.returnValue = ""; } });

  return { acordar: function () { if (grav) grav.acordar(); }, ocupada: ocupada, gente: gente, mensagem: mensagem, saiu: saiu, auto: ligarAuto, situacao: situacao, ritmo: function (c) { curto = !!c; if (ouvido) ouvido.ritmo(curto); }, descarregar: function () { if (ouvido) ouvido.descarregar(); } };
};
