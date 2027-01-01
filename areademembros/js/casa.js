/* Casa da terapeuta (Minha Clínica · Fase A + peças da Fase B).
   Cada terapeuta só enxerga os clientes DELA: quem garante é o banco (regras de sigilo), não esta página.
   Telas: casa-telas.js (Início, Clientes, Agenda, Mapas, Financeiro, Ajustes) e casa-ficha.js (a ficha com as 9 abas). */
window.Casa = (function () {
  const C = { telas: {}, d: {}, aberto: null };
  const $ = function (id) { return document.getElementById(id); };
  C.$ = $;
  C.esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  C.brl = function (v) { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v) || 0); };
  C.hoje = hojeISO();
  C.data = function (iso) {
    if (!iso) return "";
    let s = String(iso);
    if (s.length > 10) { const d = new Date(s); if (!isNaN(d)) s = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }   // data com hora: mostra o dia no fuso de quem está usando
    const p = s.slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : "";
  };
  C.dataCurta = function (iso) { return C.data(iso).slice(0, 5); };
  C.hora = function (h) { return h ? String(h).slice(0, 5) : ""; };
  C.diaLongo = function (iso) { const t = new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }); return t.charAt(0).toUpperCase() + t.slice(1); };
  C.somaDias = function (iso, n) { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  C.iniciais = function (n) { const p = String(n || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); };
  C.primeiro = function (n) { return String(n || "").trim().split(/\s+/)[0] || ""; };
  C.lerValor = function (s) { if (s === null || s === undefined || String(s).trim() === "") return null; const v = lerValor(String(s)); return isFinite(v) ? v : null; };
  C.zap = function (tel, msg) { let d = String(tel || "").replace(/\D/g, ""); if (d.length === 10 || d.length === 11) d = "55" + d; return d.length >= 12 ? "https://wa.me/" + d + (msg ? "?text=" + encodeURIComponent(msg) : "") : ""; };
  C.foto = function (nome, url, cls) { return '<span class="t-foto' + (cls ? " " + cls : "") + '">' + (url ? '<img alt="" src="' + C.esc(url) + '">' : "<b>" + C.esc(C.iniciais(nome)) + "</b>") + "</span>"; };
  C.SITUACAO = { ativo: ["Ativo", "ok"], pausado: ["Pausado", "atencao"], encerrado: ["Encerrado", "neutro"] };
  C.SES = { agendada: ["Agendada", "ve"], realizada: ["Realizada", "ok"], faltou: ["Faltou", "erro"], cancelada: ["Cancelada", "neutro"] };
  C.TESTE = { travas: ["🔑", "Teste de Travas Mentais"], tracos: ["🌿", "Teste de Traços de Caráter"], mpcc: ["🧭", "MPCC · Perfil Comportamental"],
    disc: ["📊", "Análise Comportamental DISC"], ansiedade: ["🌊", "Teste de Ansiedade"], familia: ["🏡", "Raízes em Família"],
    vida: ["🎡", "Mapa da Vida"], procrastinacao: ["⏳", "Mapa da Procrastinação"], profissional: ["💼", "Mapa Profissional"], autoestima: ["🌱", "Mapa da Autoestima"], dinheiro: ["💰", "Mapa do Dinheiro"] };
  C.TESTES_ORDEM = ["travas", "tracos", "mpcc", "disc", "ansiedade", "familia", "vida", "procrastinacao", "profissional", "autoestima", "dinheiro"];

  /* ---------- aviso rápido ---------- */
  let tToast;
  C.toast = function (msg, erro) {
    const t = $("toast"); t.textContent = msg; t.hidden = false; t.style.background = erro ? "var(--t-erro)" : "";
    clearTimeout(tToast); tToast = setTimeout(function () { t.hidden = true; }, erro ? 5200 : 3200);
  };

  /* ---------- janela (diálogo) ----------
     C.janela({ titulo, selo, corpo, botoes: [{ txt, cls, acao(j) }], aoAbrir(j) }) → { el, q(sel), fechar() } */
  C.janela = function (o) {
    const veu = document.createElement("div");
    veu.className = "t-veu";
    veu.innerHTML = '<div class="t-janela" role="dialog" aria-modal="true" aria-label="' + C.esc(o.titulo) + '">' +
      '<div class="t-jcab"><h2>' + C.esc(o.titulo) + "</h2>" + (o.selo ? '<span class="t-selo neutro">' + C.esc(o.selo) + "</span>" : "") + '<button class="x" type="button" aria-label="Fechar"' + (o.fixa ? " hidden" : "") + '>✕</button></div>' +
      '<div class="t-jcorpo">' + (o.corpo || "") + "</div>" +
      (o.botoes && o.botoes.length ? '<div class="t-jpe">' + o.botoes.map(function (b, i) { return '<button type="button" class="t-btn ' + (b.cls || "") + '" data-b="' + i + '">' + C.esc(b.txt) + "</button>"; }).join("") + "</div>" : "") + "</div>";
    const ant = document.activeElement;
    const j = { el: veu, q: function (s) { return veu.querySelector(s); }, fechar: function () { veu.remove(); document.removeEventListener("keydown", tecla); if (ant && ant.focus) ant.focus(); } };
    function tecla(e) { if (e.key === "Escape" && !o.fixa) j.fechar(); }
    veu.addEventListener("click", function (e) {
      if (e.target === veu || e.target.closest(".x")) { if (!o.fixa) j.fechar(); return; }
      if (e.target.closest(".k-ir a[href^='#']")) { j.fechar(); return; }   /* atalho para outra tela da Clínica */
      const b = e.target.closest("[data-b]"); if (!b) return;
      const bt = o.botoes[Number(b.dataset.b)];
      if (bt && bt.acao) { const r = bt.acao(j, b); if (r && r.then) { b.classList.add("carregando"); r.finally(function () { b.classList.remove("carregando"); }); } } else j.fechar();
    });
    document.addEventListener("keydown", tecla);
    $("janelas").appendChild(veu);
    const f = veu.querySelector("input,textarea,select"); if (f && !o.semFoco) setTimeout(function () { f.focus(); }, 30);
    if (o.aoAbrir) o.aoAbrir(j);
    return j;
  };
  C.confirmar = function (titulo, texto, txtSim, perigo) {
    return new Promise(function (ok) {
      C.janela({ titulo: titulo, corpo: "<p style=\"margin:0\">" + texto + "</p>", semFoco: true,
        botoes: [{ txt: txtSim || "Confirmar", cls: perigo ? "perigo" : "", acao: function (j) { j.fechar(); ok(true); } }, { txt: "Voltar", cls: "sec", acao: function (j) { j.fechar(); ok(false); } }] });
    });
  };
  /* escala 0–10 clicável (humor e notas) */
  C.escala = function (nome, valor) {
    let h = '<div class="k-escala" data-escala="' + nome + '" role="radiogroup">';
    for (let i = 0; i <= 10; i++) h += '<button type="button" role="radio" aria-checked="' + (valor === i) + '" class="' + (valor === i ? "at" : "") + '" data-v="' + i + '">' + i + "</button>";
    return h + "</div>";
  };
  document.addEventListener("click", function (e) {
    const b = e.target.closest("[data-escala] button"); if (!b) return;
    const g = b.parentElement, at = b.classList.contains("at");
    g.querySelectorAll("button").forEach(function (x) { x.classList.remove("at"); x.setAttribute("aria-checked", "false"); });
    if (!at) { b.classList.add("at"); b.setAttribute("aria-checked", "true"); }
  });
  C.lerEscala = function (raiz, nome) { const b = raiz.querySelector('[data-escala="' + nome + '"] button.at'); return b ? Number(b.dataset.v) : null; };

  /* ---------- dados ---------- */
  /* quem comprou e ainda não salvou nenhum ajuste começa com a transcrição ligada. A gravação liga ao conectar o Drive (casa-gravacao.js) */
  C.padraoVideo = function () { if (C.podeVideo && C.semAjustes && C.d && C.d.ajustes.transcrever_auto === undefined) C.d.ajustes.transcrever_auto = true; };
  C.carregar = async function () {
    const eu = C.eu;
    const r = await Promise.all([
      supa().rpc("terapia_pacientes_lista"),
      supa().from("terapia_fichas").select("*"),
      supa().from("terapia_sessoes").select("*").order("data").order("hora"),
      supa().from("acoes").select("*").eq("contexto", "terapia"),
      supa().from("terapia_anamnese").select("perfil_id,atualizado_em,atualizado_por"),
      supa().from("terapeuta_ajustes").select("*").eq("terapeuta_id", eu.id).maybeSingle(),
      supa().from("terapia_testes").select("*").order("disponivel_em")
    ]);
    const clientes = (r[0].data || []).slice();
    const ids = {}; clientes.forEach(function (c) { ids[c.id] = c; });
    const fichas = {}; (r[1].data || []).forEach(function (f) { fichas[f.perfil_id] = f; });
    const anam = {}; (r[4].data || []).forEach(function (a) { anam[a.perfil_id] = a; });
    C.d = {
      clientes: clientes, porId: ids, fichas: fichas, anamneses: anam,
      sessoes: (r[2].data || []).filter(function (s) { return ids[s.perfil_id]; }),
      acoes: (r[3].data || []).filter(function (a) { return ids[a.perfil_id]; }),
      testes: (r[6].data || []).filter(function (t) { return ids[t.perfil_id]; }),
      ajustes: r[5].data || { valor_sessao: null, duracao_min: 50, dias: [1, 2, 3, 4, 5] }
    };
    C.semAjustes = !r[5].data && !r[5].error; C.padraoVideo();
    clientes.forEach(function (c) {
      const f = fichas[c.id] || {};
      c.situacao = f.situacao || "ativo";
      c.valor = f.valor_sessao != null ? Number(f.valor_sessao) : (C.d.ajustes.valor_sessao != null ? Number(C.d.ajustes.valor_sessao) : null);
    });
    C.contar();
  };
  C.situacao = function (id) { const c = C.d.porId[id]; return c ? c.situacao : "ativo"; };
  C.nome = function (id) { const c = C.d.porId[id]; return c ? c.nome : "—"; };
  C.aReceber = function (s) { return s.situacao === "realizada" && !s.pago && Number(s.valor) > 0; };
  C.anamneseNova = function (id) {
    const a = C.d.anamneses[id], f = C.d.fichas[id];
    return !!(a && a.atualizado_por === id && (!f || !f.anamnese_lida_em || a.atualizado_em > f.anamnese_lida_em));
  };
  C.atrasada = function (a) { return (a.status === "a_fazer" || a.status === "em_andamento") && a.prazo && a.prazo < C.hoje; };
  C.contar = function () {
    const d = C.d, k = {};
    k.hoje = d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data === C.hoje; }).length;
    k.semRegistro = d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data < C.hoje; }).length;
    k.anamneses = d.clientes.filter(function (c) { return C.anamneseNova(c.id); }).length;
    k.atrasadas = d.acoes.filter(C.atrasada).length;
    k.aReceber = d.sessoes.filter(C.aReceber).length;
    k.alertas = k.semRegistro + k.anamneses + k.atrasadas;
    /* versão nova: a receber há 7 dias ou mais, mapas terminados e não liberados (últimos 14 dias) e clientes com ação atrasada */
    const semana = C.somaDias(C.hoje, -7), quinze = C.somaDias(C.hoje, -14);
    k.aReceber7 = d.sessoes.filter(function (s) { return C.aReceber(s) && s.data <= semana; }).length;
    k.testesProntos = d.testes.filter(function (t) { return t.status === "feito" && !t.mostrar_resultado && String(t.feito_em || "").slice(0, 10) >= quinze; }).length;
    const comAtraso = {}; d.acoes.filter(C.atrasada).forEach(function (a) { comAtraso[a.perfil_id] = 1; });
    k.clientesAtraso = Object.keys(comAtraso).length;
    k.atencao = k.semRegistro + k.anamneses + k.clientesAtraso + k.testesProntos + (k.aReceber7 ? 1 : 0);
    C.k = k;
  };

  /* ---------- menu, barra do celular e “Mais” ---------- */
  const n = function (v, o) { return v ? '<span class="t-n' + (o ? " o" : "") + '">' + v + "</span>" : ""; };
  const MENU = function () {
    const k = C.k;
    return [
      ["Início", [["#/inicio", "🏠", "O meu dia", n(k.alertas, true)]]],
      ["Atender", [["#/clientes", "👥", "Clientes", n(k.anamneses + k.atrasadas)], ["#/agenda", "📅", "Agenda", n(k.hoje + k.semRegistro)]]],
      ["Mapas", [["#/testes/respostas", "🗺️", "Respostas dos mapas", ""], ["#/testes/trazer", "⬇️", "Trazer para a Clínica", ""], ["#/testes/agendar", "🗓️", "Agendar mapa", ""]]],
      ["Financeiro", [["#/financeiro/a-receber", "💳", "A receber", n(k.aReceber)], ["#/financeiro/recebido", "📈", "Recebido", ""], ["#/financeiro/dre", "📊", "DRE", ""]]],
      ["Ajustes", [["#/ajustes/valores", "⏱️", "Valores e horários", ""], ["#/ajustes/anamnese", "📝", "Modelo de anamnese", ""], ["#/ajustes/textos", "💬", "Textos para o cliente", ""]]]
    ];
  };
  function rotaBase() { const h = location.hash || "#/inicio"; return h.replace(/^(#\/[^/]+)(\/([^/]+))?.*$/, function (_, a, __, b) { return a === "#/clientes" || a === "#/agenda" || a === "#/inicio" ? a : a + "/" + (b || ""); }); }
  const temaBtn = function () { const t = TeraCores.temaSalvo("noite"); return '<span class="t-tema" role="group" aria-label="Tema"><span data-tema="dia" class="' + (t === "dia" ? "at" : "") + '">☀<i> Dia</i></span><span data-tema="noite" class="' + (t === "noite" ? "at" : "") + '">☾<i> Noite</i></span></span>'; };
  function rodape() {
    const slug = C.pagina && C.pagina.slug;
    return '<div class="k-menu-rodape">' +
      '<button type="button" data-guia>🧭 Orientação guiada</button>' +
      (slug ? '<a href="/teste/?t=' + encodeURIComponent(slug) + '#admin">🗺️ Área do mapa</a>' : "") +
      '<a href="' + C.voltar + '">↩ Voltar ao painel</a><a href="conta.html">👤 Minha conta</a><button type="button" data-sair-casa>⎋ Sair</button>' + temaBtn() + "</div>";
  }
  C.desenharMenu = function () {
    if (C.v2 && C.desenharMenu2) return C.desenharMenu2();
    const base = rotaBase(), d = C.pagina && C.pagina.dados || {};
    $("menu").innerHTML = '<div class="t-marca">' + C.foto(d.nome || C.eu.nome, d.foto_url || d.foto, "") + "<span>Minha Clínica</span></div>" +
      '<button class="t-busca" type="button" data-buscar>🔍 Buscar cliente <kbd>Ctrl K</kbd></button>' +
      MENU().map(function (g) { return '<div class="t-grupo">' + g[0] + "</div>" + g[1].map(function (i) { return '<a class="t-item' + (base === i[0] || (base === "#/clientes" && i[0] === "#/clientes") ? " at" : "") + '" href="' + i[0] + '"><span class="i">' + i[1] + "</span>" + i[2] + i[3] + "</a>"; }).join(""); }).join("") + rodape();
    $("menu").querySelector(".t-marca .t-foto").style.cssText = "width:36px;height:36px;padding:2px";
    const k = C.k, b = base.split("/")[1];
    $("barra").innerHTML = [["#/inicio", "🏠", "Início", n(k.alertas, true), "inicio"], ["#/clientes", "👥", "Clientes", n(k.anamneses + k.atrasadas), "clientes"], ["#/agenda", "📅", "Agenda", n(k.hoje + k.semRegistro), "agenda"], ["#/testes/respostas", "🗺️", "Mapas", "", "testes"]]
      .map(function (i) { return '<a class="' + (b === i[4] ? "at" : "") + '" href="' + i[0] + '"><span class="i">' + i[1] + "</span>" + i[2] + i[3] + "</a>"; }).join("") +
      '<a href="#" data-mais class="' + (b === "financeiro" || b === "ajustes" ? "at" : "") + '"><span class="i">☰</span>Mais' + n(k.aReceber) + "</a>";
    $("maisCorpo").innerHTML = MENU().slice(3).map(function (g) { return '<div class="t-grupo">' + g[0] + "</div>" + g[1].map(function (i) { return '<a class="t-item" href="' + i[0] + '"><span class="i">' + i[1] + "</span>" + i[2] + i[3] + "</a>"; }).join(""); }).join("") + rodape();
    TeraCores.ligarBotaoTema(C.paleta);
  };
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-mais]")) { e.preventDefault(); $("maisVeu").hidden = false; return; }
    if (e.target.closest("#maisVeu [data-fechar]") || e.target === $("maisVeu") || e.target.closest("#maisVeu a")) { $("maisVeu").hidden = true; }
    if (e.target.closest("[data-sair-casa]")) { sair(); return; }
    if (e.target.closest("[data-buscar]") || e.target.closest("#topoBusca")) { C.buscar(); }
  });
  document.addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); C.buscar(); } });

  /* ---------- busca de cliente (Ctrl K) ---------- */
  C.buscar = function () {
    if (!C.d.clientes) return;
    const j = C.janela({ titulo: "Buscar cliente", corpo: '<div class="t-campo" style="margin:0"><input type="search" id="kBusca" placeholder="Nome, e-mail ou WhatsApp" autocomplete="off"></div><div class="k-busca-res" id="kBuscaRes"></div>' });
    const caixa = j.q("#kBusca"), res = j.q("#kBuscaRes");
    function mostrar() {
      const q = caixa.value.trim().toLowerCase(), dq = q.replace(/\D/g, "");
      const l = C.d.clientes.filter(function (c) { return !q || String(c.nome).toLowerCase().indexOf(q) > -1 || String(c.email || "").toLowerCase().indexOf(q) > -1 || (dq.length > 3 && String(c.telefone || "").indexOf(dq) > -1); }).slice(0, 30);
      res.innerHTML = l.length ? l.map(function (c) { return '<a class="k-linha" href="#/clientes/' + c.id + '">' + C.foto(c.nome) + '<span class="k-meio"><b>' + C.esc(c.nome) + "</b><small>" + C.esc(c.email || "") + "</small></span></a>"; }).join("") : '<div class="t-vazio"><b>Ninguém com esse nome</b>Confira a grafia ou procure pelo e-mail.</div>';
    }
    caixa.addEventListener("input", mostrar); mostrar();
    res.addEventListener("click", function (e) { if (e.target.closest("a")) j.fechar(); });
    caixa.addEventListener("keydown", function (e) { if (e.key === "Enter") { const a = res.querySelector("a"); if (a) { location.hash = a.getAttribute("href"); j.fechar(); } } });
  };

  /* ---------- rotas ---------- */
  C.render = function () {
    const h = (location.hash || "#/inicio").replace(/^#\/?/, "").split("/");
    const corpo = $("corpo");
    const T = C.v2 && C.telas2 ? Object.assign({}, C.telas, C.telas2) : C.telas;   /* versão nova: as telas dela por cima das de hoje */
    let tela = h[0] || "inicio";
    if (!T[tela]) tela = "inicio";
    C.desenharMenu();
    $("topoTitulo").textContent = { inicio: "O meu dia", clientes: "Clientes", agenda: "Agenda", testes: "Mapas", financeiro: "Financeiro", ajustes: "Ajustes" }[tela] || "Minha Clínica";
    corpo.innerHTML = "";
    try { T[tela](corpo, h[1], h[2], h[3]); if (C.v2 && C.depois2) C.depois2(tela, corpo); } catch (e) { console.log(e); corpo.innerHTML = '<div class="t-aviso erro">Algo deu errado ao abrir esta tela. Atualize a página.</div>'; }
    if (!C.mesmaTela) window.scrollTo(0, 0);
    C.mesmaTela = false;
  };
  /* depois de salvar algo: recarrega os dados e redesenha a mesma tela sem pular para o topo */
  C.atualizar = async function () { if (C.f) C.f.velho = true; await C.carregar(); C.mesmaTela = true; C.render(); };

  /* ---------- sem a Clínica, ou suspensa ---------- */
  async function bloqueada() {
    let pessoas = 0, zap = "";
    try { const r = await supa().rpc("terapeuta_resumo"); if (r.data && r.data.ok) pessoas = r.data.pessoas || 0; } catch (e) {}
    try { const m = await supa().rpc("travas_pagina_publica", { p_slug: "mauricio" }); zap = String((m.data && m.data.dados && m.data.dados.whatsapp) || "").replace(/\D/g, ""); } catch (e) {}
    const fant = '<div class="k-fant" aria-hidden="true">' + [0, 1, 2].map(function () { return "<div><i></i><span><u></u><u></u></span><em>🔒</em></div>"; }).join("") + "</div>";
    $("bloqueioCaixa").innerHTML = "<h2>A Clínica Otimizada ainda não está na sua conta</h2>" +
      (pessoas > 0 ? '<p class="k-grande"><b>' + pessoas + "</b> " + (pessoas === 1 ? "pessoa já fez o seu mapa" : "pessoas já fizeram os seus mapas") + ".</p>" : "") +
      '<p style="color:var(--t-suave)">' + (pessoas > 0 ? "Para ver quem " + (pessoas === 1 ? "é" : "são") + ", levar cada uma para o seu consultório e acompanhar sessões, valores e anotações, contrate a Clínica Otimizada." : "Com ela você organiza os seus clientes, as sessões, os pagamentos e as anotações em um só lugar, e traz quem respondeu o seu mapa como cliente ativo.") + "</p>" + fant +
      '<ul class="k-ganha"><li>Quem são os seus clientes e o histórico de cada um</li><li>Sessões, valores e pagamentos de cada atendimento</li><li>Anamnese e acompanhamento, que você libera para cada cliente ver na área dele</li></ul>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px"><a class="t-btn" href="../produtos/clinica/">Conhecer a Clínica Otimizada</a>' +
      (zap ? '<a class="t-btn zap" target="_blank" rel="noopener" href="https://wa.me/' + zap + "?text=" + encodeURIComponent("Oi, Mauricio! Vi na minha área que a Clínica Otimizada está bloqueada" + (pessoas > 0 ? " e que " + pessoas + (pessoas === 1 ? " pessoa já fez" : " pessoas já fizeram") + " o meu mapa" : "") + ". Quero entender como funciona e como contratar.") + '">Falar com o Mauricio</a>' : "") + "</div>";
    $("bloqueio").hidden = false;
  }

  /* ---------- começar ---------- */
  C.iniciar = async function () {
    const eu = await protegerPagina(["cliente", "profissional", "master"]);
    if (!eu) return;
    C.eu = eu; C.ehMaster = eu.papel === "master";
    /* versão nova (mapa-terapia-2): liberada para todas as terapeutas. ?v1=1 volta para a versão anterior (reserva). */
    C.v2 = !/[?&]v1=1/.test(location.search);
    document.documentElement.classList.toggle("k-v2", C.v2);
    C.voltar = PAINEL_DO_PAPEL[eu.papel] || "painel-cliente.html";
    $("voltarBloq").href = C.voltar; if ($("topoVolta")) $("topoVolta").href = C.voltar;
    try { const rp = await supa().from("travas_paginas").select("slug,dados").eq("terapeuta_id", eu.id).order("atualizado_em", { ascending: false }).limit(1).maybeSingle(); C.pagina = rp.data || null; } catch (e) { C.pagina = null; }
    C.paleta = (C.pagina && C.pagina.dados && C.pagina.dados.paleta) || null;
    TeraCores.aplicar(C.paleta, TeraCores.temaSalvo("noite"));

    let liberado = C.ehMaster;
    if (!liberado) {
      const r = await supa().from("cliente_produtos").select("situacao,suspenso_em,suspenso_cobranca_id,catalogo_produtos!inner(chave)").eq("perfil_id", eu.id).eq("situacao", "adquirido").eq("catalogo_produtos.chave", "clinica");
      const tem = (r.data || [])[0];
      liberado = !!tem && !tem.suspenso_em;
      if (tem && tem.suspenso_em) {   /* suspensa por falta de pagamento: volta sozinha quando pagar */
        const rc = tem.suspenso_cobranca_id ? await supa().from("cobrancas").select("token,descricao,valor").eq("id", tem.suspenso_cobranca_id).maybeSingle() : { data: null };
        const c = rc.data;
        $("bloqueioCaixa").innerHTML = "<h2>A sua Clínica Otimizada está suspensa</h2>" +
          '<p style="color:var(--t-suave)">O acesso foi suspenso por falta de pagamento' + (c ? " de " + C.esc(c.descricao) + " (" + C.brl(c.valor) + ")" : "") + ". Os seus clientes, sessões e anotações continuam guardados. <b>Assim que o pagamento for feito, a clínica volta na hora.</b></p>" +
          (c && c.token ? '<a class="t-btn" href="../cobranca/?t=' + encodeURIComponent(c.token) + '&a=pagar">Pagar e liberar o acesso</a>' : '<a class="t-btn" href="painel-cliente.html">Ver os meus pagamentos</a>');
        $("kCarregando").hidden = true; $("bloqueio").hidden = false; return;
      }
    }
    if (!liberado) { await bloqueada(); $("kCarregando").hidden = true; return; }

    /* vídeo pelo site, gravação, transcrição e IA: o master e quem tem a Clínica comprada (quem confere é a função "sala") */
    C.podeVideo = C.ehMaster;
    const perguntar = C.ehMaster || !C.salaSite ? null : Promise.race([C.salaSite.pedir({ acao: "estado" }), new Promise(function (ok) { setTimeout(function () { ok({}); }, 6000); })]).then(function (r) { C.podeVideo = !!(r && r.liberado); }, function () {});
    await Promise.all([C.carregar(), perguntar]); C.padraoVideo();
    if (C.confirmarFuso) { try { await C.confirmarFuso(); } catch (e) {} }   /* fuso horário (casa-fuso.js) */
    $("kCarregando").hidden = true; $("casa").hidden = false; $("barra").hidden = false;
    window.addEventListener("hashchange", C.render);
    if (!location.hash) history.replaceState(null, "", "#/inicio");
    C.render();
    if (window.AgendaAvisos && C.temFuso) { AgendaAvisos.montar($("agAvisos"), { depois: function () { C.atualizar(); }, fuso: C.fusoAgenda }); }
    if (C.botaoGuia) C.botaoGuia();
    if (C.perguntarAtuacao) C.perguntarAtuacao();
  };
  return C;
})();
