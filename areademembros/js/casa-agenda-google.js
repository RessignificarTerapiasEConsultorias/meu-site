/* Minha Clínica · Agenda Google. O terapeuta conecta uma vez; daí em diante a sessão marcada, remarcada ou cancelada aqui
   muda sozinha no Google, e os outros compromissos dele aparecem na agenda como horário ocupado.
   A conversa com o Google é da função "clinica-agenda". Se ela não estiver no ar, nada disto aparece. */
(function (C) {
  "use strict";
  if (!C || !window.Fuso) return;
  const esc = C.esc, CLIENTE = "291456655235-brr2quadkhdh6rgco978td5kv4kt2r8j.apps.googleusercontent.com", ESCOPO = "https://www.googleapis.com/auth/calendar.events.owned";
  const G = C.agendaG = { pronta: false, configurada: false, conectada: false, email: "", convidar: false, motivo: "", ocupados: [], mudancas: [], falhou: false, meus: [] };
  let marca = "", andando = null, denovo = false, ultima = 0;

  async function funcao(corpo) {
    try {
      const ss = (await supa().auth.getSession()).data.session;
      const r = await fetch(SUPABASE_URL + "/functions/v1/clinica-agenda", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + (ss ? ss.access_token : "") }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(function () { return null; });
      return j && typeof j === "object" ? j : { ok: false, erro: "A Agenda Google não respondeu agora." };
    } catch (e) { return { ok: false, erro: "Sem conexão com a Agenda Google." }; }
  }
  const futuras = function () { return C.d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data >= C.somaDias(C.hoje, -1); }); };
  const marcaDe = function () { return JSON.stringify([futuras().map(function (s) { return [s.id, s.inicio, s.duracao_min, s.link_chamada, C.nome(s.perfil_id)]; }), C.d.ajustes.link_chamada, C.d.ajustes.duracao_min]); };
  function receber(r) {
    if (r.ok) { G.conectada = true; G.motivo = ""; G.falhou = !!r.falhas; G.email = r.email || G.email; G.convidar = !!r.convidar; G.ocupados = r.ocupados || []; G.mudancas = r.mudancas || []; }
    else { G.falhou = true; if (r.motivo === "reconectar" || r.motivo === "desconectada") { G.conectada = false; G.motivo = r.motivo; G.ocupados = []; G.mudancas = []; } }
  }
  /* redesenha só as telas que mostram a agenda, e nunca por cima de uma janela aberta */
  function redesenhar() { if (/^#\/(inicio|agenda|ajustes\/agenda)(\/|$)/.test(location.hash) && !document.querySelector("#janelas .t-janela")) { C.mesmaTela = true; C.render(); } }
  async function sincronizar(corpo) {
    if (andando) { if (!corpo) { denovo = true; return andando; } while (andando) await andando.catch(function () {}); }   /* um pedido com ação espera a vez: não pode se perder */
    andando = (async function () {
      let r;
      do { denovo = false; const m = marcaDe(); r = await funcao(Object.assign({ acao: "sincronizar" }, corpo || {})); corpo = null; receber(r); marca = r.ok && !r.falhas ? m : ""; ultima = Date.now(); } while (denovo);
      return r;
    })();
    try { return await andando; } finally { andando = null; document.querySelectorAll("[data-ag-estado]").forEach(function (e) { e.innerHTML = G.estado(); }); redesenhar(); }
  }
  G.sincronizar = sincronizar;
  G.estado = function () { return andando ? "Pondo na sua Agenda Google…" : G.conectada && !G.falhou ? "✓ Já está na sua Agenda Google" : "Ainda não entrou na Agenda Google. Tento de novo sozinho em instantes."; };

  /* toda mudança na Clínica termina em C.carregar: é aqui que ela segue para o Google */
  const carregar0 = C.carregar;
  /* os compromissos da agenda do site também contam como ocupado; os que vieram do Google só entram quando ele não está ligado, para não repetir */
  async function meusCompromissos() {
    try {
      const u = (await supa().auth.getSession()).data.session, r = await supa().from("agenda_compromissos").select("titulo,inicio,fim,dia,ate,google_id").eq("removido", false).eq("dono_id", u.user.id);
      G.meus = r.error ? [] : (r.data || []).map(function (c) { return c.inicio ? { ini: c.inicio, fim: c.fim, titulo: c.titulo, g: c.google_id } : { dia: c.dia, ate: C.somaDias(c.ate, 1), titulo: c.titulo, g: c.google_id }; });
    } catch (e) { G.meus = []; }
  }
  C.carregar = async function () { const x = (await Promise.all([carregar0.apply(this, arguments), meusCompromissos()]))[0]; if (G.pronta && G.conectada && marcaDe() !== marca) sincronizar(); return x; };
  const iniciar0 = C.iniciar;
  C.iniciar = async function () {
    const x = await iniciar0.apply(this, arguments);
    if (!C.d || !C.temFuso) return x;
    const r = await funcao({ acao: "estado" }); if (!r.ok) return x;
    Object.assign(G, { pronta: true, configurada: !!r.configurada, conectada: !!r.conectada, email: r.email || "", convidar: !!r.convidar, motivo: r.motivo || "" });
    if (G.conectada) sincronizar(); else redesenhar();
    const volta = function () { if (G.conectada && document.visibilityState === "visible" && Date.now() - ultima > 240000) sincronizar(); };
    setInterval(volta, 60000); document.addEventListener("visibilitychange", volta);
    return x;
  };

  /* ---------- horário ocupado ---------- */
  /* os compromissos de um dia, em minutos do relógio da agenda */
  C.ocupadoGoogle = function (dia) {
    const fa = C.fusoAgenda(), l = [];
    G.ocupados.concat(G.meus.filter(function (c) { return !c.g || !G.conectada; })).forEach(function (o) {
      if (o.dia) { if (o.dia <= dia && dia < o.ate) l.push({ ini: 0, fim: 1440, titulo: o.titulo, inteiro: true }); return; }
      const a = Fuso.relogio(new Date(o.ini), fa), b = Fuso.relogio(new Date(o.fim), fa); if (!a || !b || a.data > dia || b.data < dia) return;
      const ini = a.data < dia ? 0 : C.minutos(a.hora), fim = b.data > dia ? 1440 : C.minutos(b.hora); if (fim > ini) l.push({ ini: ini, fim: fim, titulo: o.titulo });
    });
    return l.sort(function (x, y) { return x.ini - y.ini; });
  };
  function choque(j) {
    const c = j.querySelector("#aFuso"); if (!c || (!G.conectada && !G.meus.length)) return;
    let p = j.querySelector("#aGoogle"); if (!p) { p = document.createElement("div"); p.id = "aGoogle"; p.setAttribute("role", "status"); c.after(p); }
    const v = function (q) { return j.querySelector(q).value; }, d = v("#aData"), h = v("#aHora"), rep = v("#aRep"), ini = C.minutos(h), dur = Number(v("#aDur")) || 50, vezes = rep === "q4" ? 4 : Number(rep), l = [];
    if (d && ini != null) for (let i = 0; i < vezes; i++) { const dia = C.somaDias(d, i * (rep === "q4" ? 14 : 7)); C.ocupadoGoogle(dia).forEach(function (o) { if (o.ini < ini + dur && o.fim > ini) l.push((vezes > 1 ? C.dataCurta(dia) + ", " : "") + "“" + o.titulo + "”"); }); }
    p.innerHTML = l.length ? '<div class="t-aviso atencao" style="margin:0 0 14px">Neste horário você já tem na agenda: ' + esc(l.slice(0, 3).join("; ")) + (l.length > 3 ? " e mais " + (l.length - 3) : "") + ". Dá para agendar assim mesmo.</div>" : "";
  }
  ["input", "change"].forEach(function (n) { document.addEventListener(n, function (e) { if (/^(aData|aHora|aDur|aRep|jCli)$/.test(e.target.id)) { const j = e.target.closest(".t-janela"); if (j) choque(j); } }); });
  const agendar0 = C.agendarSessao;
  C.agendarSessao = function () { const x = agendar0.apply(this, arguments), l = document.querySelectorAll("#janelas .t-janela"); if (l.length) choque(l[l.length - 1]); return x; };

  /* ---------- mudou direto no Google: pergunta antes de mexer na sessão ---------- */
  const daMudanca = function (m) { return C.d.sessoes.find(function (s) { return s.id === m.sessao_id && s.situacao === "agendada"; }); };
  const relogioDe = function (m, s) { return m.ini ? Fuso.relogio(new Date(m.ini), Fuso.valido(s.fuso) ? s.fuso : C.fusoAgenda()) : null; };
  const quandoFoi = function (m, s) { const r = relogioDe(m, s); return r ? C.quando({ data: r.data, hora: r.hora }) : "o dia inteiro"; };
  C.alertasGoogle = function () {
    return G.mudancas.map(function (m) { const s = daMudanca(m); return s ? { b: esc(C.primeiro(C.nome(s.perfil_id))) + (m.tipo === "apagada" ? " · apagada no Google" : " · mudou no Google"), small: C.quando(s) + (m.tipo === "apagada" ? "" : " → " + quandoFoi(m, s)), attr: 'data-ag-mudanca="' + esc(s.id) + '"' } : null; }).filter(Boolean);
  };
  async function repor(j, id) { const r = await sincronizar({ acao: "repor", sessao_id: id }); if (!r.ok) return C.toast(r.erro, true); j.fechar(); C.toast("A Agenda Google voltou ao horário da Clínica."); redesenhar(); }
  function janelaMudanca(id) {
    const m = G.mudancas.find(function (x) { return x.sessao_id === id; }), s = m && daMudanca(m); if (!s) return;
    const pri = esc(C.primeiro(C.nome(s.perfil_id))), apagada = m.tipo === "apagada", r = relogioDe(m, s), salvar = async function (j, reg, ok) {
      const x = await supa().from("terapia_sessoes").update(reg).eq("id", s.id); if (x.error) return C.toast("Não consegui salvar. Tente de novo.", true);
      G.mudancas = G.mudancas.filter(function (y) { return y !== m; }); j.fechar(); C.toast(ok); await C.atualizar();
    };
    const sim = apagada ? { txt: "Cancelar a sessão", cls: "perigo", acao: function (j) { return salvar(j, { situacao: "cancelada" }, "Sessão cancelada."); } }
      : r ? { txt: "Mudar na Clínica", acao: function (j) { return salvar(j, { data: r.data, hora: r.hora, duracao_min: Math.max(10, Math.min(300, Math.round((new Date(m.fim) - new Date(m.ini)) / 6e4))) }, "Sessão remarcada."); } } : null;
    C.janela({ titulo: apagada ? "Apagada no Google" : "Horário mudou no Google", selo: C.primeiro(C.nome(s.perfil_id)), semFoco: true,
      corpo: '<p style="margin:0 0 10px">Na Clínica: <b>' + esc(C.quando(s)) + "</b><br>No Google: <b>" + (apagada ? "não está mais lá" : esc(quandoFoi(m, s))) + '</b></p><p class="k-mini" style="margin:0">Nada muda para ' + pri + " enquanto você não escolher. " + (apagada ? "Cancelar tira a sessão da área do cliente." : "Se mudar aqui, o novo horário aparece na área do cliente. Avise a pessoa.") + "</p>",
      botoes: (sim ? [sim] : []).concat([{ txt: "Manter o da Clínica", cls: "sec", acao: function (j) { return repor(j, s.id); } }]) });
  }

  /* ---------- conectar ---------- */
  let gis = null;
  function preparar() { return gis || (gis = window.google && google.accounts && google.accounts.oauth2 ? Promise.resolve() : new Promise(function (ok, no) { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = ok; s.onerror = function () { gis = null; no(); }; document.head.appendChild(s); })); }
  function conectar(b) {
    if (!(window.google && google.accounts && google.accounts.oauth2)) { preparar().then(function () { C.toast("Pronto. Toque de novo em Conectar."); }, function () { C.toast("Não consegui abrir o Google. Confira a internet.", true); }); return; }
    const fim = function () { b.classList.remove("carregando"); };
    b.classList.add("carregando");
    google.accounts.oauth2.initCodeClient({ client_id: CLIENTE, scope: ESCOPO, ux_mode: "popup",
      callback: async function (x) {
        if (!x || !x.code) { fim(); return C.toast("A agenda não foi conectada.", true); }
        const r = await funcao({ acao: "conectar", code: x.code }); fim();
        if (!r.ok) return C.toast(r.erro, true);
        G.conectada = true; G.email = r.email; G.motivo = ""; C.toast("Agenda Google conectada."); marca = ""; await sincronizar(); redesenhar();
      },
      error_callback: function (e) { fim(); C.toast(e && e.type === "popup_failed_to_open" ? "O navegador bloqueou a janela do Google. Permita pop-ups deste site e toque de novo." : "A janela do Google foi fechada antes de terminar.", true); } }).requestCode();
  }
  const btn = function (cls) { return '<button class="t-btn ' + (cls || "") + '" type="button" data-ag-conectar>' + (G.motivo === "reconectar" ? "Conectar de novo" : "Conectar minha Agenda Google") + "</button>"; };
  C.ajustesAgenda = function (raiz) {
    if (!G.pronta) { raiz.innerHTML = '<section class="t-cartao" style="max-width:640px"><p style="margin:0">Abrindo…</p></section>'; return; }
    if (!G.configurada) { raiz.innerHTML = '<section class="t-cartao" style="max-width:640px"><h3>Agenda Google</h3><p style="margin:0">Falta guardar a chave do Google no servidor.</p></section>'; return; }
    if (!G.conectada) {
      preparar().catch(function () {});
      raiz.innerHTML = '<section class="t-cartao" style="max-width:640px"><h3>Agenda Google</h3>' + (G.motivo === "reconectar" ? '<div class="t-aviso atencao" style="margin-bottom:12px">O Google encerrou a ligação. Conecte de novo: nada se perdeu na Clínica.</div>' : "") +
        '<p>Conecte uma vez. Depois disso:</p><ul style="margin:0 0 14px;padding-left:20px;display:grid;gap:6px"><li>A sessão marcada, remarcada ou cancelada aqui muda sozinha no seu Google.</li><li>Os seus outros compromissos aparecem aqui como horário ocupado.</li></ul>' + btn() +
        '<p class="k-mini" style="margin:14px 0 0">🔒 O evento leva só o primeiro nome do cliente e o endereço da chamada. Tema, anotações e valores nunca vão para o Google. Você desconecta quando quiser.</p></section>'; return;
    }
    raiz.innerHTML = '<section class="t-cartao" style="max-width:640px"><h3>Agenda Google <span class="t-selo ok">Conectada</span></h3><p>' + (G.email ? "Conta: <b>" + esc(G.email) + "</b>. " : "") + "As sessões entram e mudam lá sozinhas.</p>" +
      (G.falhou ? '<div class="t-aviso atencao" style="margin-bottom:12px">Alguma sessão ainda não entrou no Google. <button class="t-btn sec mini" type="button" data-ag-agora>Tentar agora</button></div>' : "") +
      '<div class="t-campo"><label class="k-check">' + C.chave("agConvidar", G.convidar, "Convidar o cliente") + '<span><b>Convidar o cliente por e-mail</b></span></label><div class="ajuda">O Google manda o convite, e avisa quando a sessão mudar ou for cancelada. Vale para as sessões futuras de quem tem e-mail no cadastro.</div></div>' +
      '<button class="t-btn sec" type="button" data-ag-sair>Desconectar</button></section>';
    raiz.querySelector('[data-chave="agConvidar"]').addEventListener("change", async function () {
      const b = this, on = b.classList.contains("on"), n = futuras().filter(function (s) { return s.hora && (C.d.porId[s.perfil_id] || {}).email; }).length;
      if (on && n && !(await C.confirmar("Mandar os convites?", "O Google vai enviar agora " + n + (n === 1 ? " convite" : " convites") + " por e-mail, um para cada sessão futura já marcada.", "Mandar"))) return redesenhar();
      const r = await sincronizar({ acao: "convidar", valor: on }); C.toast(r.ok ? "Salvo." : r.erro, !r.ok); redesenhar();
    });
  };
  document.addEventListener("click", async function (e) {
    let b = e.target.closest("[data-ag-conectar]"); if (b) return void conectar(b);
    b = e.target.closest("[data-ag-mudanca]"); if (b) return void janelaMudanca(b.dataset.agMudanca);
    b = e.target.closest("[data-ag-agora]"); if (b) { b.classList.add("carregando"); const r = await sincronizar(); if (!r.ok) C.toast(r.erro, true); return; }
    b = e.target.closest("[data-ag-sair]"); if (!b) return;
    if (!(await C.confirmar("Desconectar a Agenda Google?", "As sessões que já estão no Google continuam lá, mas deixam de mudar sozinhas. Se você grava sessões, o Google pode pedir a permissão do Drive de novo.", "Desconectar", true))) return;
    const r = await funcao({ acao: "desconectar" }); if (!r.ok) return C.toast(r.erro, true);
    Object.assign(G, { conectada: false, email: "", convidar: false, ocupados: [], mudancas: [], motivo: "" }); C.toast("Agenda Google desconectada."); redesenhar();
  });

  /* na tela Agenda: o convite para conectar, ou os avisos do que mudou */
  const render0 = C.render;
  C.render = function () {
    const x = render0.apply(this, arguments);
    if (!G.pronta || !G.configurada || !/^#\/agenda/.test(location.hash)) return x;
    const cab = document.querySelector("#corpo .k-cab"); if (!cab) return x;
    let h = "";
    if (!G.conectada) { preparar().catch(function () {}); h = '<div class="k-ag-conv"><span><b>' + (G.motivo === "reconectar" ? "A sua Agenda Google se desligou" : "Ligue a sua Agenda Google") + "</b><small>As sessões entram lá sozinhas e os seus compromissos aparecem aqui.</small></span>" + btn("mini") + "</div>"; }
    else h = C.alertasGoogle().map(function (a) { return '<button type="button" class="k-al at" ' + a.attr + ">" + C.ic("agenda") + "<span><b>" + a.b + "</b><small>" + a.small + "</small></span><em>Resolver →</em></button>"; }).join("");
    if (h) cab.insertAdjacentHTML("afterend", h);
    return x;
  };
})(window.Casa);
