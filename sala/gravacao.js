/* Gravação da sala, com autorização.
   Quem atende toca em Gravar, escolhe vídeo ou só áudio e liga o Drive. O pedido aparece na tela de cada pessoa da sala.
   A gravação só começa quando todas autorizam, fica anunciada na tela de todos e qualquer pessoa pode parar.
   Entrou alguém novo, ou alguém caiu e voltou: a gravação pausa e pede a autorização de novo.
   O arquivo vai para o Drive de quem atende durante a sessão, protegido contra download, com a autorização anotada nele. */
window.SalaGravacao = function (sala) {
  "use strict";
  /* identificador público do site no Google (não é segredo) */
  const GOOGLE_CLIENT_ID = window.GOOGLE_CLIENT_ID_SESSAO || "291456655235-brr2quadkhdh6rgco978td5kv4kt2r8j.apps.googleusercontent.com";
  const GRAVADOR_JS = "/areademembros/js/sessao-gravador.js?v=20261226g", DRIVE_JS = "/areademembros/js/sessao-drive.js?v=20261226g";
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.500" fill="currentColor"/></svg>';
  const z = function (n) { return String(n).padStart(2, "0"); };
  const relogio = function (s) { s = Math.floor(s); const h = Math.floor(s / 3600); return (h ? h + ":" : "") + z(Math.floor(s % 3600 / 60)) + ":" + z(s % 60); };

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

  function abrir(html, foco) { $("gvCaixa").innerHTML = html; $("gvVeu").hidden = false; const f = $("gvCaixa").querySelector(foco || "button"); if (f) try { f.focus(); } catch (e) {} }
  function fechar() { $("gvVeu").hidden = true; $("gvCaixa").innerHTML = ""; }
  const avisoCaixa = function (t) { const a = $("gvAviso"); if (a) { a.textContent = t || ""; a.hidden = !t; } };

  async function carregar() {
    if (!window.SessaoGravador) await sala.script(GRAVADOR_JS);
    if (!window.SessaoDrive) await sala.script(DRIVE_JS);
    if (!conta) conta = new SessaoDrive.Conta(GOOGLE_CLIENT_ID);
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
    previas.clear(); const f = sala.sessao(); if (!f) return;
    try { const l = await sala.rpc("gravacao_autorizados", { p_sessao: f.id }); (Array.isArray(l) ? l : []).forEach(function (a) { if (a && a.nome) previas.set(chave(a.nome), a); }); } catch (e) {}   /* sem resposta, pede a autorização normalmente */
  }
  function perguntarAtuacao() {
    abrir('<h2 id="gvTitulo">Antes de gravar</h2><p>Você atende como psicólogo(a), com registro no CRP?</p><p class="sl-mini">A resposta fica guardada na sua conta. Para psicólogos, a gravação fica desligada.</p><p class="sl-aviso" id="gvAviso" role="alert" hidden></p><div class="sl-linha"><button class="sl-btn" type="button" data-gv="psi-nao">Não</button><button class="sl-btn sec" type="button" data-gv="psi-sim">Sim</button></div>', "h2");
  }
  async function responderAtuacao(v, b) {
    b.disabled = true;
    try { const r = await sala.rpc("atuacao_salvar", { p_psicologo: v }); if (!r || !r.ok) throw 0; } catch (e) { b.disabled = false; return avisoCaixa("Não consegui guardar a resposta. Tente de novo."); }
    if (!$("gvVeu").hidden) conferirAtuacao();
  }
  function rotulo() { const ja = outros().every(previa), on = conta && conta.ligada(); return ja ? (on ? "Começar a gravar" : "Ligar o Drive e gravar") : on ? "Pedir autorização" : "Ligar o Drive e pedir autorização"; }
  function janelaGravar() {
    const gente = outros();
    if (!gente.length) return abrir('<h2 id="gvTitulo">Gravar a sessão</h2><p class="sl-apoio">Espere a pessoa entrar. Ela precisa autorizar antes de a gravação começar.</p><button class="sl-btn largo" type="button" data-gv="fechar">Entendi</button>');
    abrir('<h2 id="gvTitulo">Gravar a sessão</h2>' +
      '<p class="sl-apoio" id="gvQuem"></p>' +
      '<fieldset class="gv-op"><legend>O que gravar</legend>' +
      '<label><input type="radio" name="gvTipo" value="video"' + (tipo === "video" ? " checked" : "") + "><span>Vídeo e áudio<small>Cerca de 450 MB em 50 minutos</small></span></label>" +
      '<label><input type="radio" name="gvTipo" value="audio"' + (tipo === "audio" ? " checked" : "") + "><span>Só áudio<small>Cerca de 40 MB em 50 minutos</small></span></label></fieldset>" +
      '<p class="sl-mini">Vai para o seu Google Drive durante a sessão. Só você vê, até decidir liberar.</p>' +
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
    fechar();
    pedido = Date.now(); sim.clear(); pedidos.clear(); autorizacoes.length = 0; nota = ""; arquivo = null; resumo = null; erroEnvio = ""; estado = "pedindo";
    gente();
  }
  /* manda o pedido a quem ainda não respondeu. Quem acabou de entrar pode ainda não ouvir: repete até responder */
  function cobrarResposta() {
    faltam().forEach(function (p) { const u = pedidos.get(p.session_id) || 0; if (Date.now() - u > 4000) { pedidos.set(p.session_id, Date.now()); mandar({ acao: "pedir", pedido: pedido, tipo: tipo, proximas: !!sala.sessao() }, p.session_id); } });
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
    } catch (e) { grav = null; estado = "parada"; nota = (e && e.message) || "A gravação não começou."; }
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
      const tk = await conta.token(), pasta = await SessaoDrive.caminho(tk, ["Sessões Ressignificar", quem.slice(0, 80)]);
      const e = new SessaoDrive.Envio({
        /* depois de aberto, o endereço de envio vale sozinho: com a entrada do Google vencida (1 hora), segue sem abrir janela no meio da sessão */
        token: function () { return conta.ligada() ? conta._token : ""; },
        nome: "Sessão " + (ficha && ficha.numero ? ficha.numero + " " : "") + quem.slice(0, 80) + " " + d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + " " + z(d.getHours()) + "h" + z(d.getMinutes()) + "." + r.ext, mime: mime, pasta: pasta,
        descricao: "Gravação autorizada na sala. " + autorizacoes.map(function (a) { return a.nome + " autorizou " + (tipo === "video" ? "vídeo e áudio" : "só áudio") + " em " + a.quando + "."; }).join(" ")
      });
      await e.abrir();
      pedacos.slice().forEach(function (b) { e.acrescentar(b); }); envio = e;   /* o que já saiu enquanto o Drive abria */
    })();
  }
  /* a pessoa parou: o sim dela deixa de valer para as próximas */
  function pessoaParou() {
    previas.clear(); autorizacoes.forEach(function (a) { delete a.proximas; }); const f = sala.sessao();
    if (f) sala.rpc("gravacao_desautorizar", { p_sessao: f.id }).catch(function () {});
    parar("pessoa");
  }
  async function parar(motivo) {
    if (!grav || estado === "enviando") return;
    const g = grav; estado = "enviando";
    if (motivo !== "saiu") anunciar();
    nota = motivo === "pessoa" ? "A pessoa pediu para parar a gravação." : ""; pintar();
    try { resumo = await g.parar(); } catch (e) { resumo = g.resumo(); }
    grav = null; await abrindo;
    try { if (!envio) throw new Error(erroEnvio || "O Drive não abriu o envio."); arquivo = await envio.fechar(); await terminou(); }
    catch (e) { erroEnvio = (e && e.message) || "O envio não terminou."; estado = "falhou"; }
    pintar();
  }
  /* o arquivo está no Drive: anota na sessão da ficha */
  async function terminou() { semFicha = !!ficha; pedacos = []; estado = "pronta"; if (ficha) await guardarNaFicha(); }
  async function guardarNaFicha() {
    for (let i = 0; i < 3 && semFicha; i++) {
      if (i) await new Promise(function (r) { setTimeout(r, 1500 * i); });
      try { const r = await sala.rpc("gravacao_guardar", { p_sessao: ficha.id, p_drive: arquivo.id, p_tipo: tipo, p_segundos: Math.round(resumo.segundos), p_autorizacoes: autorizacoes }); if (r && r.ok) semFicha = false; } catch (e) {}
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
  function anunciar(para) { mandar({ acao: "estado", estado: estado === "gravando" || estado === "pausada" ? estado : "parada", tipo: tipo }, para); }

  /* chamada sempre que alguém entra, sai, liga ou desliga câmera ou microfone */
  function gente() {
    if (sala.anfitriao()) {
      const lista = outros();
      if (estado === "pedindo" || ativa()) lista.forEach(function (p) { const a = previa(p); if (a && !sim.has(p.session_id)) { sim.set(p.session_id, 1); anotar(a); } });
      const falta = faltam();
      sim.forEach(function (v, id) { if (!lista.some(function (p) { return p.session_id === id; })) sim.delete(id); });
      if (estado === "pedindo" && lista.length && !falta.length) comecar();
      else if (estado === "gravando" && (falta.length || !lista.length)) { grav.pausar(); estado = "pausada"; anunciar(); }
      else if (estado === "pausada" && lista.length && !falta.length) { grav.retomar(); estado = "gravando"; anunciar(); }
      if (estado === "pedindo" || estado === "pausada") cobrarResposta();
      if (grav && ativa()) grav.atualizar(fontes());
    } else if (visto && !outros().some(function (p) { return p.owner; })) { visto = null; if (!$("gvVeu").hidden) fechar(); }
    pintar();
  }

  /* ---------- lado de quem é atendido ---------- */
  let visto = null, respondido = {};   /* visto: o que quem atende está fazendo agora */
  function janelaPedido(m, id, nome) {
    abrir('<h2 id="gvTitulo">Posso gravar esta sessão?</h2>' +
      "<p>" + esc(nome) + " quer gravar " + (m.tipo === "audio" ? "<b>só o áudio</b>" : "<b>o vídeo e o áudio</b>") + " desta sessão.</p>" +
      '<ul class="gv-lista sl-apoio"><li>A gravação fica no Google Drive de quem atende você.</li><li>Se você disser não, a sessão continua normalmente, sem gravar.</li>' + (m.proximas ? "<li>O sim vale para esta e para as próximas sessões. O aviso de gravação aparece sempre.</li>" : "") + '<li>Você pode parar a gravação quando quiser' + (m.proximas ? ". Se parar, na próxima vez eu pergunto de novo" : "") + '.</li></ul>' +
      '<button class="sl-btn largo" type="button" data-gv="sim">Autorizo gravar</button><button class="sl-btn sec largo" type="button" data-gv="nao">Não autorizo</button>', "h2");
    $("gvCaixa").dataset.de = id; $("gvCaixa").dataset.pedido = m.pedido;
  }
  function responder(ok) {
    const c = $("gvCaixa"), id = c.dataset.de, n = Number(c.dataset.pedido); respondido = { pedido: n, ok: ok };
    mandar({ acao: "resposta", pedido: n, ok: ok }, id); fechar();
  }

  /* ---------- mensagens entre as telas ---------- */
  function mensagem(ev) {
    const m = ev && ev.data; if (!m || m.de !== "gravacao") return;
    const quem = outros().find(function (p) { return p.session_id === ev.fromId; });
    if (!sala.anfitriao()) {
      if (!quem || !quem.owner) return;   /* só quem é dono da sala pode pedir ou anunciar gravação */
      if (m.acao === "pedir") {
        if (respondido.pedido === m.pedido) return mandar({ acao: "resposta", pedido: m.pedido, ok: respondido.ok }, ev.fromId);
        if ($("gvVeu").hidden || Number($("gvCaixa").dataset.pedido) !== m.pedido) janelaPedido(m, ev.fromId, nomeDe(quem) === "Convidado" ? "Quem atende você" : nomeDe(quem));
      } else if (m.acao === "desistiu") { if (!$("gvVeu").hidden) fechar(); }
      else if (m.acao === "estado") { visto = m.estado === "parada" ? null : { estado: m.estado, tipo: m.tipo, id: ev.fromId }; pintar(); }
      return;
    }
    if (!quem) return;
    if (m.acao === "resposta" && m.pedido === pedido && (estado === "pedindo" || estado === "pausada")) {
      if (m.ok) {
        if (!sim.has(ev.fromId)) { sim.set(ev.fromId, 1); const a = { nome: nomeDe(quem), quando: new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }), tipo: tipo }; if (sala.sessao() && quem.user_name) { a.proximas = true; previas.set(chave(quem.user_name), a); } anotar(a); }
        gente();
      } else if (estado === "pedindo") { estado = "parada"; mandar({ acao: "desistiu" }); nota = nomeDe(quem) + " não autorizou a gravação."; pintar(); }
      else pessoaParou();
    } else if (m.acao === "parar" && ativa()) pessoaParou();
  }

  /* ---------- o que aparece ---------- */
  const barra = function (h, calma) { const b = $("gvBarra"); if (b._h !== h) { b._h = h; b.innerHTML = h; } b.classList.toggle("calma", !!calma); b.hidden = !h; };
  const link = function () { return arquivo && arquivo.webViewLink ? ' <a target="_blank" rel="noopener" href="' + esc(arquivo.webViewLink) + '">Abrir no Drive</a>' : ""; };
  function pintar() {
    const luz = $("gvLuz");
    if (!sala.anfitriao()) {
      luz.hidden = !visto;
      if (visto) { luz.textContent = visto.estado === "pausada" ? "Pausada" : "Gravando"; luz.classList.toggle("pausa", visto.estado === "pausada"); }
      return barra(visto ? "<span>" + (visto.estado === "pausada" ? "A gravação está pausada." : "Esta sessão está sendo gravada (" + (visto.tipo === "audio" ? "só áudio" : "vídeo e áudio") + ").") + '</span><button type="button" data-gv="retirar">Parar a gravação</button>' : "");
    }
    const b = $("cGravar"); b.hidden = !sala.pode(); b.classList.toggle("ativo", ativa()); b.disabled = estado === "enviando" || estado === "falhou" || semFicha || iniciando;
    b.querySelector("span").textContent = ativa() ? "Parar gravação" : estado === "pedindo" ? "Cancelar" : estado === "enviando" ? "Enviando" : "Gravar"; b.setAttribute("aria-label", ativa() ? "Parar a gravação" : estado === "pedindo" ? "Cancelar o pedido de gravação" : "Gravar a sessão");
    luz.hidden = !ativa(); luz.classList.toggle("pausa", estado === "pausada"); if (grav) luz.textContent = (estado === "pausada" ? "Pausada " : "Gravando ") + relogio(grav.segundos());
    const falta = faltam().map(nomeDe).join(", "), n = nota ? esc(nota) + " " : "";
    const texto = estado === "pedindo" ? "Esperando " + (esc(falta) || "a pessoa") + " autorizar a gravação…"
      : estado === "pausada" ? (falta ? "Gravação pausada: esperando " + esc(falta) + " autorizar." : "Gravação pausada até a pessoa voltar.")
      : estado === "gravando" && erroEnvio ? "Gravando, mas o Drive não respondeu. No fim você baixa o arquivo neste computador."
      : estado === "enviando" ? n + "Terminando de enviar ao Drive. Não feche esta página."
      : estado === "gravando" && sala.dentro ? "Gravando a sessão."
      : estado === "pronta" && semFicha ? "O vídeo está no seu Drive, mas ainda não entrou na ficha." + ' <button type="button" data-gv="ficha">Tentar de novo</button><button type="button" data-gv="so-drive">Deixar só no Drive</button>'
      : estado === "pronta" ? n + "Gravação salva no seu Drive (" + relogio(resumo ? resumo.segundos : 0) + ")." + link()
      : estado === "baixada" ? "A gravação foi para os Downloads deste computador. Ela não está no Drive."
      : estado === "falhou" ? "A gravação não foi para o Drive: " + esc(erroEnvio) + ' <button type="button" data-gv="reenviar">Enviar de novo</button><button type="button" data-gv="baixar">Baixar neste computador</button>'
      : nota ? "<span>" + esc(nota) + "</span>" : "";
    barra(texto && texto.charAt(0) !== "<" ? "<span>" + texto.replace(/ (<(?:a|button) .*)$/, "</span> $1") + (/ <(a|button) /.test(texto) ? "" : "</span>") : texto, estado !== "falhou" && estado !== "gravando");
    sala.avisar();
    const f = $("gvFim"), t = $("sala").dataset.estado === "saiu" || !sala.call() ? $("gvBarra").innerHTML : "", vale = t && (estado === "enviando" || estado === "pronta" || estado === "falhou" || estado === "baixada"); f.hidden = !vale; if (f._h !== t) { f._h = t; f.innerHTML = vale ? t.replace(/<a /g, '<a class="sl-btn sec" ').replace(/<button /g, '<button class="sl-btn" ') : ""; }
    clearInterval(tique); if (ativa() || estado === "pedindo") tique = setInterval(function () { if (estado === "pedindo" || estado === "pausada") cobrarResposta(); if (grav && ativa()) luz.textContent = (estado === "pausada" ? "Pausada " : "Gravando ") + relogio(grav.segundos()); }, 1000);
  }
  function baixar() {
    if (!pedacos.length || !resumo) return;
    const a = document.createElement("a"), u = URL.createObjectURL(new Blob(pedacos, { type: resumo.mime })); a.href = u; a.download = "sessao-gravada." + resumo.ext; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
    estado = "baixada"; pintar();
  }
  /* a chamada acabou */
  function saiu() {
    fechar(); visto = null;
    if (ativa()) parar("saiu"); else if (estado === "pedindo") { estado = "parada"; }
    setTimeout(pintar, 0);
  }

  $("cGravar").querySelector("i").innerHTML = IC;
  document.addEventListener("click", function (e) {
    const b = e.target.closest("#cGravar,[data-gv]"); if (!b) return;
    if (b.id === "cGravar") { if (ativa()) return void parar("eu"); if (estado === "pedindo") { estado = "parada"; mandar({ acao: "desistiu" }); return void pintar(); } if (ocupada()) return; nota = ""; return void (psicologo === false ? janelaGravar() : conferirAtuacao()); }
    const a = b.dataset.gv;
    if (a === "fechar") fechar(); else if (a === "pedir") pedirAutorizacao(b); else if (a === "sim") responder(true); else if (a === "nao") responder(false);
    else if (a === "retirar" && visto) mandar({ acao: "parar" }, visto.id); else if (a === "baixar") baixar(); else if (a === "reenviar") reenviar();
    else if (a === "ficha") { b.disabled = true; guardarNaFicha(); } else if (a === "so-drive") { semFicha = false; pintar(); } else if (a === "perguntar") perguntarAtuacao(); else if (a === "psi-sim") responderAtuacao(true, b); else if (a === "psi-nao") responderAtuacao(false, b);
  });
  /* fechar a página no meio perde o que ainda não subiu: o navegador pergunta antes */
  window.addEventListener("beforeunload", function (e) { if (ocupada()) { e.preventDefault(); e.returnValue = ""; } });

  return { ocupada: ocupada, gente: gente, mensagem: mensagem, saiu: saiu };
};
