/* DRE · casa da Fase A: menu por grupos (computador), barra embaixo com + Lançar (celular), tela "O meu mês",
   um endereço para cada tela (#/inicio, #/lancamentos, #/cartoes…), contadores no menu, troca de empresa no topo,
   modo funcionário (só Lançamentos e Cartões) e, para o master e o suporte, a lista "Empresas".
   As contas e tudo o que se grava continuam no dre.js e no fluxo.js: aqui só muda onde cada coisa fica. */
(function () {
  "use strict";
  var H = document.documentElement;
  if (!H.classList.contains("dre-casa")) return;
  var $ = function (id) { return document.getElementById(id); };

  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="dre-ic">' + d + "</svg>"; }
  var IC = {
    inicio: svg('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
    lanc: svg('<path d="M4 6h16M4 12h16M4 18h10"/>'),
    cartao: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>'),
    live: svg('<circle cx="12" cy="12" r="3"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4"/>'),
    vendas: svg('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
    dre: svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
    graf: svg('<path d="M4 19l5-6 4 3 7-9"/><path d="M4 4v15h16"/>'),
    fluxo: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    divida: svg('<path d="M12 3v18M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.8 5 3.4 5 1.5 5 3.6-2.2 3-5 3-5-1.1-5-3"/>'),
    projecao: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    servico: svg('<path d="M14 7l3-3 3 3-3 3M17 4v9a4 4 0 0 1-4 4H4"/>'),
    meta: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>'),
    produto: svg('<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/>'),
    conta: svg('<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="16" r="3"/>'),
    modulo: svg('<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><path d="M17 14v6M14 17h6"/>'),
    empresas: svg('<path d="M3 21V7l7-4v18M10 9h11v12H3M14 13h3M14 17h3"/>'),
    mais: svg('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
    busca: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>')
  };

  /* as telas, na ordem do menu (o mapa da Fase A) */
  var TELAS = [
    { r: "inicio", g: "Início", n: "O meu mês", ic: "inicio", aba: "inicio", periodo: true,
      d: "Como está o mês: entradas, saídas, resultado, a meta, o que pede a sua atenção e os próximos 7 dias." },
    { r: "lancamentos", g: "Dia a dia", n: "Lançamentos", ic: "lanc", aba: "lancar", periodo: true, func: true,
      d: "Tudo o que entrou e saiu no mês. Use Editar para mudar um lançamento." },
    { r: "cartoes", g: "Dia a dia", n: "Cartões", ic: "cartao", aba: "fluxo", sub: "cartoes", mesFluxo: true, func: true,
      d: "Cada cartão, a fatura do mês e as compras parceladas." },
    { r: "lives", g: "Dia a dia", n: "Lives", ic: "live", aba: "lives", modulo: "lives",
      d: "Cada live com o bruto, os custos e o resultado." },
    { r: "vendas", g: "Dia a dia", n: "Vendas por vendedor", ic: "vendas", link: "linkVendas" },
    { r: "dre", g: "Resultados", n: "DRE", ic: "dre", aba: "dre", periodo: true,
      d: "A DRE do ano, mês a mês e linha a linha: receita, custos, despesas e resultado." },
    { r: "graficos", g: "Resultados", n: "Gráficos e leituras", ic: "graf", aba: "painel", periodo: true,
      d: "Os números do mês em gráficos e em frases simples." },
    { r: "fluxo", g: "Planejar", n: "Fluxo 30 dias", ic: "fluxo", aba: "fluxo", calendario: true, mesFluxo: true,
      d: "O calendário do mês: faturas, parcelas e o que vai entrar, dia a dia." },
    { r: "dividas", g: "Planejar", n: "Dívidas", ic: "divida", aba: "fluxo", sub: "dividas",
      d: "Cada dívida com a parcela, quantas faltam e quando acaba." },
    { r: "projecao", g: "Planejar", n: "Projeção", ic: "projecao", aba: "fluxo", sub: "projecao",
      d: "Os próximos meses com o que já se sabe: eventos futuros, parcelas e serviços." },
    { r: "servicos", g: "Planejar", n: "Serviços futuros", ic: "servico", aba: "fluxo", sub: "servicos", soEmpresa: true,
      d: "Serviços pagos antes e feitos depois, com o custo de cada um na data." },
    { r: "meta", g: "Planejar", n: "Meta e ações", ic: "meta", aba: "fluxo", sub: "meta", mesFluxo: true,
      d: "A meta de receita do mês, o ritmo e as ações corretivas quando o mês aperta." },
    { r: "ajustes/produtos", g: "Ajustes", n: "Produtos e canais", ic: "produto", aba: "cadastros", cartao: "produtos", soEmpresa: true,
      d: "O que a empresa vende e por onde, para separar as entradas." },
    { r: "ajustes/contas", g: "Ajustes", n: "Plano de contas", ic: "conta", aba: "cadastros", cartao: "contas",
      d: "As contas de entrada e de saída, por grupo." },
    { r: "modulos", g: "Ajustes", n: "Módulos", ic: "modulo", link: "linkModulos", soGestor: true },
    { r: "empresas", g: "Você", n: "Empresas", ic: "empresas", aba: "empresas", soGestor: true, periodo: true,
      d: "Todas as DREs que você acompanha, com a saúde de cada uma. Um toque abre a DRE como o dono vê." }
  ];
  var TELA = {}; TELAS.forEach(function (t) { TELA[t.r] = t; });
  var GRUPOS = ["Início", "Dia a dia", "Resultados", "Planejar", "Ajustes", "Você"];

  var D = null, modoFunc = false, temProLabore = false, atual = null, cont = {}, agenda = null, agendaEm = 0;

  /* ---------- quem pode ver cada tela ---------- */
  function permitida(t) {
    if (!t) return false;
    if (modoFunc && !t.func) return false;
    if (t.soGestor && !D.gestor) return false;
    if (t.soEmpresa && D.pessoal) return false;
    if (t.modulo === "lives" && (!$("abaLives") || $("abaLives").hidden)) return false;
    if (t.link && (!$(t.link) || $(t.link).hidden)) return false;
    if (t.cartao === "produtos" && !$("cartaoProdutos")) return false;
    return true;
  }
  function padrao() { return modoFunc ? "lancamentos" : "inicio"; }

  /* ---------- moldura: menu, cabeçalho e barra do celular ---------- */
  function montar() {
    var area = $("areaDre"), main = document.querySelector(".conteudo-painel");
    var menu = document.createElement("aside"); menu.id = "dreMenu"; menu.setAttribute("aria-label", "Menu da DRE");
    var tipo = D.pessoal ? "Orçamento pessoal" : "Empresa";
    var h = '<div class="dre-marca"><img src="img/logo.png" alt="" width="34" height="34"><div><b>Ressignificar</b><small>DRE</small></div>' +
      '<button type="button" id="dreFechar" aria-label="Fechar o menu">×</button></div>' +
      '<div class="dre-troca"><button type="button" id="dreEmpBtn" aria-expanded="false" aria-controls="dreEmpLista"><span><small>' + tipo + "</small><b>" + esc(D.emp.nome) + "</b></span><i aria-hidden=\"true\">▾</i></button>" +
      '<div id="dreEmpLista" hidden></div></div>' +
      '<label class="dre-busca">' + IC.busca + '<input id="dreBusca" type="search" placeholder="Buscar lançamento" aria-label="Buscar lançamento" autocomplete="off"></label><nav id="dreNav">';
    GRUPOS.forEach(function (g) {
      var itens = TELAS.filter(function (t) { return t.g === g && permitida(t); });
      if (!itens.length) return;
      h += '<span class="dre-g">' + g + "</span>";
      itens.forEach(function (t) {
        var href = t.link ? $(t.link).getAttribute("href") : "#/" + t.r;
        h += '<a class="dre-i" href="' + esc(href) + '" data-r="' + t.r + '">' + IC[t.ic] + "<span>" + t.n + '</span><b class="dre-n" data-n="' + t.r + '" hidden></b></a>';
      });
    });
    h += '</nav><div class="dre-pe" id="drePe"></div>';
    menu.innerHTML = h;
    document.body.appendChild(menu);
    var veu = document.createElement("div"); veu.id = "dreVeu"; document.body.appendChild(veu);

    /* o rodapé do menu recebe os mesmos botões do topo (Voltar, Minha conta, Sair), com o que já fazem */
    var pe = $("drePe"), voltar = $("voltar"), usuario = document.querySelector(".topo-painel .usuario");
    if (voltar) { voltar.className = "dre-pe-volta"; voltar.textContent = "← Voltar ao painel"; pe.appendChild(voltar); }
    if (usuario) { var quem = document.createElement("div"); quem.className = "dre-pe-conta"; while (usuario.firstChild) quem.appendChild(usuario.firstChild); pe.appendChild(quem); }

    /* cabeçalho da tela */
    var cab = document.createElement("header"); cab.id = "dreCab";
    cab.innerHTML = '<div class="dre-cab-txt"><small id="dreOlho"></small><h1 id="dreTitulo"></h1><p id="dreDesc"></p></div><div id="dreCabAcoes"></div>';
    area.insertBefore(cab, area.firstChild);
    var acoes = $("dreCabAcoes"), periodo = $("selAno").closest(".barra-periodo");
    periodo.classList.add("dre-periodo"); acoes.appendChild(periodo);
    var pl = $("btnProLabore"); temProLabore = !!pl && !pl.hidden && !modoFunc;
    if (pl) { pl.classList.add("contorno"); acoes.appendChild(pl); }
    var bl = document.createElement("button"); bl.type = "button"; bl.className = "btn auto dre-lancar"; bl.id = "dreLancar"; bl.textContent = "+ Lançar";
    acoes.appendChild(bl);

    /* barra do celular: o + Lançar no meio */
    var barra = document.createElement("nav"); barra.id = "dreBarra"; barra.setAttribute("aria-label", "Atalhos");
    var bt = function (r, rot) { return '<a href="#/' + r + '" data-r="' + r + '">' + IC[TELA[r].ic] + "<span>" + rot + '</span><b class="dre-n" data-n="' + r + '" hidden></b></a>'; };
    var mais = '<button type="button" class="dre-barra-lancar" id="dreBarraLancar" aria-label="Lançar"><b>+</b><span>Lançar</span></button>';
    barra.innerHTML = modoFunc
      ? bt("lancamentos", "Lançamentos") + mais + bt("cartoes", "Cartões")
      : bt("inicio", "Início") + bt("lancamentos", "Lançamentos") + mais + bt("dre", "DRE") +
        '<button type="button" id="dreMais" aria-haspopup="true">' + IC.mais + "<span>Mais</span></button>";
    document.body.appendChild(barra);

    /* "Renda, gastos e pró-labore" (empresa + pessoal da mesma pessoa) passa a morar no fim de O meu mês */
    var geral = $("painelGeralDre"); if (geral) { geral.closest(".cartao").classList.add("dre-geral"); $("dreInicioGeral").appendChild(geral.closest(".cartao")); }

    /* eventos da moldura */
    function menuAberto(v) { document.body.classList.toggle("dre-menu-aberto", !!v); }
    $("dreFechar").addEventListener("click", function () { menuAberto(false); });
    veu.addEventListener("click", function () { menuAberto(false); });
    if ($("dreMais")) $("dreMais").addEventListener("click", function () { menuAberto(!document.body.classList.contains("dre-menu-aberto")); });
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") menuAberto(false); });
    menu.addEventListener("click", function (ev) { if (ev.target.closest(".dre-i")) menuAberto(false); });
    bl.addEventListener("click", function () { abrirLancar(true); });
    $("dreBarraLancar").addEventListener("click", function () { abrirLancar(true); });
    $("dreEmpBtn").addEventListener("click", trocarEmpresa);
    var tBusca = null;
    $("dreBusca").addEventListener("input", function () {
      var v = this.value; clearTimeout(tBusca);
      tBusca = setTimeout(function () {
        var f = $("filtroLanc"); f.value = v; f.dispatchEvent(new Event("input"));
        if (atual && atual.r !== "lancamentos" && v.trim()) location.hash = "#/lancamentos";
      }, 200);
    });
    $("dreBusca").addEventListener("keydown", function (ev) { if (ev.key === "Enter") { location.hash = "#/lancamentos"; menuAberto(false); } });
  }

  /* ---------- janela de lançar ---------- */
  var jan = $("janLancar");
  function abrirLancar(novo) {
    if (novo) D.novo();
    $("lSalvarOutro").hidden = !novo;
    if (!jan.open) jan.showModal();
    setTimeout(function () { $("lValor").focus(); }, 40);
  }
  document.addEventListener("dre-editar", function () { $("lSalvarOutro").hidden = true; if (!jan.open) jan.showModal(); });
  document.addEventListener("dre-salvou", function (ev) { if (!(ev.detail && ev.detail.outro)) jan.close(); atualizarContadores(); });
  var xJan = document.createElement("button"); xJan.type = "button"; xJan.className = "dre-jan-x"; xJan.setAttribute("aria-label", "Fechar"); xJan.textContent = "×";
  jan.querySelector(".dre-jan-corpo").insertBefore(xJan, $("tituloForm"));
  xJan.addEventListener("click", function () { jan.close(); });
  $("lFechar").addEventListener("click", function () { jan.close(); });
  jan.addEventListener("close", function () { if (!$("lCancelar").hidden) $("lCancelar").click(); });

  /* ---------- troca de empresa (as DREs do mesmo dono e as suas) ---------- */
  var empresasCarregadas = false;
  async function trocarEmpresa() {
    var b = $("dreEmpBtn"), l = $("dreEmpLista"), abrir = l.hidden;
    l.hidden = !abrir; b.setAttribute("aria-expanded", abrir ? "true" : "false");
    if (!abrir || empresasCarregadas) return;
    l.innerHTML = '<span class="dre-emp-vazio">Carregando…</span>';
    var ids = [D.dono, D.eu.id].filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    var rm = await supa().from("empresa_membros").select("empresa_id").in("perfil_id", ids);
    var eids = (rm.data || []).map(function (m) { return m.empresa_id; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var re = eids.length ? await supa().from("empresas").select("id,nome,tipo").in("id", eids) : { data: [] };
    var lista = (re.data || []).sort(function (a, c) { return (a.tipo === c.tipo ? 0 : a.tipo === "empresa" ? -1 : 1) || a.nome.localeCompare(c.nome, "pt-BR"); });
    empresasCarregadas = true;
    var q = new URLSearchParams(location.search), volta = q.get("voltar") ? "&voltar=" + encodeURIComponent(q.get("voltar")) : "";
    l.innerHTML = lista.length > 1 ? lista.map(function (e) {
      var aqui = e.id === D.eid;
      return '<a href="dre.html?e=' + encodeURIComponent(e.id) + volta + '#/inicio"' + (aqui ? ' aria-current="true"' : "") + "><b>" + esc(e.nome) + "</b><small>" + (e.tipo === "pessoal" ? "Orçamento pessoal" : "Empresa") + (aqui ? " · aberta" : "") + "</small></a>";
    }).join("") : '<span class="dre-emp-vazio">Só esta DRE por enquanto.</span>';
  }

  /* ---------- endereços: #/tela ou #/tela/2026-12 ---------- */
  function lerHash() {
    var s = (location.hash || "").replace(/^#\/?/, "").split("/").filter(Boolean);
    var r = s[0] === "ajustes" ? "ajustes/" + (s[1] || "contas") : (s[0] || "");
    var per = s.filter(function (x) { return /^\d{4}-\d{2}$/.test(x); })[0] || null;
    return { r: r, per: per };
  }
  var cartaoContas = null, navFluxo = null, calFluxo = null;
  async function aplicar() {
    var p = lerHash(), t = TELA[p.r];
    if (!permitida(t) || t.link) { t = TELA[padrao()]; history.replaceState(null, "", location.pathname + location.search + "#/" + t.r); }
    atual = t;
    if (p.per) {
      var a = +p.per.slice(0, 4), m = +p.per.slice(5, 7) - 1;
      if (m >= 0 && m < 12 && (a !== D.ano || m !== D.mes)) await D.irMes(a, m);
    }
    if (t.aba === "fluxo") {
      D.abrir("fluxo");
      if (calFluxo) calFluxo.hidden = !t.calendario;
      if (navFluxo) navFluxo.hidden = !t.mesFluxo;
      if (t.sub) { var b = document.querySelector('#abasFluxo [data-aba="' + t.sub + '"]'); if (b) b.click(); }
      else document.querySelectorAll("[data-painel-fluxo]").forEach(function (x) { x.hidden = true; });
    } else if (t.aba === "cadastros") {
      D.abrir("cadastros");
      if ($("cartaoProdutos")) $("cartaoProdutos").hidden = t.cartao !== "produtos";
      if (cartaoContas) cartaoContas.hidden = t.cartao !== "contas";
    } else D.abrir(t.aba);

    $("dreOlho").textContent = t.r === "inicio" || t.r === "lancamentos" ? D.emp.nome : t.g;
    $("dreTitulo").textContent = t.n;
    $("dreDesc").textContent = t.d || "";
    document.title = t.n + " · " + D.emp.nome + " | DRE";
    $("selAno").closest(".barra-periodo").hidden = !t.periodo;
    if ($("btnProLabore")) $("btnProLabore").hidden = !(temProLabore && t.r === "inicio");
    $("dreLancar").hidden = t.r === "empresas";
    document.querySelectorAll("#dreNav .dre-i, #dreBarra [data-r]").forEach(function (x) {
      if (x.dataset.r === t.r) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current");
    });
    var noMais = $("dreMais") && !document.querySelector('#dreBarra [data-r="' + t.r + '"]');
    if ($("dreMais")) { if (noMais) $("dreMais").setAttribute("aria-current", "page"); else $("dreMais").removeAttribute("aria-current"); }
    document.body.classList.remove("dre-menu-aberto");
    window.scrollTo(0, 0);
    if (t.r === "inicio") desenharInicio();
    if (t.r === "empresas") desenharEmpresas();
  }

  /* ---------- datas e o que vence (mesma conta do Fluxo 30 dias) ---------- */
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function mesIso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-01"; }
  function addMeses(d, n) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }
  function diaSemana(d) { return ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()]; }
  function filtro(q) { return q.eq("perfil_id", D.eu.id).eq("empresa_id", D.eid); }

  var agendaP = null;
  function carregarAgenda(forcar) {
    if (agenda && !forcar && Date.now() - agendaEm < 60000) return Promise.resolve(agenda);
    if (!agendaP) agendaP = buscarAgenda().finally(function () { agendaP = null; });
    return agendaP;
  }
  async function buscarAgenda() {
    var hoje = new Date(), m0 = new Date(hoje.getFullYear(), hoje.getMonth(), 1), mesRef = mesIso(hoje);
    var r = await Promise.all([
      filtro(supa().from("cartoes").select("id,nome,dia_vencimento").eq("ativo", true)),
      filtro(supa().from("gastos_cartao").select("cartao_id,valor_total,parcelas,mes_primeira_fatura").gte("mes_primeira_fatura", mesIso(addMeses(m0, -24)))),
      filtro(supa().from("faturas_cartao").select("cartao_id,mes_referencia,pago").gte("mes_referencia", mesIso(m0)).lte("mes_referencia", mesIso(addMeses(m0, 1)))),
      filtro(supa().from("recebimentos").select("descricao,valor,data_prevista,recebido,tipo,data_custo,valor_custo").eq("recebido", false)),
      filtro(supa().from("dividas").select("descricao,valor_parcela,parcelas,parcelas_pagas,data_primeira_parcela").eq("ativa", true)),
      filtro(supa().from("acoes_meta").select("status,prazo").eq("mes_referencia", mesRef)),
      filtro(supa().from("metas_receita").select("mes_referencia,valor_meta"))
    ]);
    var cartoes = r[0].data || [], gastos = r[1].data || [], faturas = r[2].data || [], recs = r[3].data || [],
      dividas = r[4].data || [], acoes = r[5].data || [], metas = r[6].data || [];
    var hojeS = iso(hoje), itens = [];
    for (var k = 0; k <= 7; k++) {
      var dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + k), dS = iso(dia), mesD = mesIso(dia);
      cartoes.forEach(function (c) {
        if (+c.dia_vencimento !== dia.getDate()) return;
        var total = 0;
        gastos.forEach(function (g) {
          if (g.cartao_id !== c.id) return;
          for (var p = 0; p < g.parcelas; p++) if (mesIso(addMeses(new Date(g.mes_primeira_fatura + "T12:00:00"), p)) === mesD) total += g.valor_total / g.parcelas;
        });
        var fat = faturas.find(function (f) { return f.cartao_id === c.id && f.mes_referencia === mesD; });
        if (total > 0 && !(fat && fat.pago)) itens.push({ dia: dia, k: k, txt: "Fatura " + c.nome, v: total, sai: true, r: "cartoes", tipo: "fatura" });
      });
      dividas.forEach(function (dv) {
        var dp = new Date(dv.data_primeira_parcela + "T12:00:00");
        var mp = (dia.getFullYear() - dp.getFullYear()) * 12 + (dia.getMonth() - dp.getMonth());
        if (mp < 0 || mp >= dv.parcelas || dp.getDate() !== dia.getDate() || mp + 1 <= dv.parcelas_pagas) return;
        itens.push({ dia: dia, k: k, txt: "Parcela " + (mp + 1) + "/" + dv.parcelas + " · " + dv.descricao, v: +dv.valor_parcela, sai: true, r: "dividas", tipo: "divida" });
      });
      recs.forEach(function (rc) {
        var custo = /^custo/.test(rc.tipo || "");
        var quando = custo && rc.data_custo ? rc.data_custo : rc.data_prevista;
        if (quando !== dS) return;
        itens.push({ dia: dia, k: k, txt: rc.descricao, v: +(custo && rc.valor_custo ? rc.valor_custo : rc.valor), sai: custo, r: "fluxo", tipo: "rec" });
      });
    }
    var atrasados = recs.filter(function (rc) { return !/^custo/.test(rc.tipo || "") && rc.tipo !== "receita_antecipada" && rc.data_prevista < hojeS; }).length;
    var acoesAtrasadas = acoes.filter(function (a) { return a.prazo && a.prazo < hojeS && a.status !== "concluida"; }).length;
    agenda = { itens: itens, atrasados: atrasados, acoesAtrasadas: acoesAtrasadas, metas: metas };
    agendaEm = Date.now();
    return agenda;
  }

  /* ---------- o que pede a sua atenção ---------- */
  function alertas(ag) {
    var T = D.T, d = D.calcular(), m = D.mes, L = [];
    var ent = d.tot.receita[m], sai = d.tot.cmv[m] + d.tot.despesa[m], res = d.resultado[m];
    if (!D.ultimoLanc) L.push(["alerta", "Ainda não há nenhum lançamento. Comece pelo + Lançar.", "lancamentos"]);
    else {
      var dias = Math.floor((Date.now() - new Date(D.ultimoLanc + "T12:00:00").getTime()) / 86400000);
      if (dias >= 7) L.push(["alerta", "Nenhum lançamento há " + dias + " dias.", "lancamentos"]);
    }
    if (ent + sai > 0 && res < 0) L.push(["erro", T.resultado + " de " + MESES_LONGOS[m] + " está negativo: " + brl(res) + ".", "dre"]);
    if (ag) {
      ag.itens.filter(function (i) { return i.tipo === "fatura" && i.k <= 3; }).forEach(function (i) {
        L.push(["erro", i.txt + " vence " + (i.k === 0 ? "hoje" : i.k === 1 ? "amanhã" : "dia " + i.dia.getDate()) + ": " + brl(i.v) + ".", "cartoes"]);
      });
      ag.itens.filter(function (i) { return i.tipo === "divida" && i.k <= 3; }).forEach(function (i) {
        L.push(["alerta", i.txt + " vence " + (i.k === 0 ? "hoje" : i.k === 1 ? "amanhã" : "dia " + i.dia.getDate()) + ": " + brl(i.v) + ".", "dividas"]);
      });
      if (ag.atrasados) L.push(["alerta", ag.atrasados + (ag.atrasados === 1 ? " valor previsto para entrar está atrasado." : " valores previstos para entrar estão atrasados."), "fluxo"]);
      if (ag.acoesAtrasadas) L.push(["erro", ag.acoesAtrasadas + (ag.acoesAtrasadas === 1 ? " ação corretiva está com o prazo vencido." : " ações corretivas estão com o prazo vencido."), "meta"]);
      var mt = metaDoMes(ag), hoje = new Date();
      if (mt && D.ano === hoje.getFullYear() && D.mes === hoje.getMonth() && ent < mt) {
        var esperado = mt * hoje.getDate() / new Date(D.ano, D.mes + 1, 0).getDate();
        if (esperado > 0 && ent / esperado < 0.85) L.push(["alerta", "No ritmo de hoje, a meta do mês não fecha (" + Math.round(ent / mt * 100) + "% feito).", "meta"]);
      }
    }
    return L;
  }
  function metaDoMes(ag) {
    var ref = D.ano + "-" + String(D.mes + 1).padStart(2, "0") + "-01";
    var x = (ag.metas || []).find(function (mm) { return mm.mes_referencia === ref; });
    return x ? +x.valor_meta : null;
  }

  /* ---------- contadores do menu ---------- */
  function pintarContador(r, n, cls) {
    document.querySelectorAll('[data-n="' + r + '"]').forEach(function (b) { b.hidden = !n; b.textContent = n || ""; b.className = "dre-n" + (cls ? " " + cls : ""); });
  }
  async function atualizarContadores(forcar) {
    if (modoFunc) {   // o funcionário vê só o que é dele: faturas dos cartões dele
      var agf = await carregarAgenda(forcar);
      pintarContador("cartoes", agf.itens.filter(function (i) { return i.tipo === "fatura" && i.k <= 3; }).length);
      return;
    }
    var ag = await carregarAgenda(forcar);
    pintarContador("inicio", alertas(ag).length);
    pintarContador("cartoes", ag.itens.filter(function (i) { return i.tipo === "fatura" && i.k <= 3; }).length);
    pintarContador("fluxo", ag.itens.length, "ouro");
    pintarContador("meta", ag.acoesAtrasadas);
  }

  /* ---------- tela O meu mês ---------- */
  function variacao(atualV, anterior, inverter) {
    if (anterior === null || !isFinite(anterior) || anterior === 0) return "";
    var v = (atualV - anterior) / Math.abs(anterior), bom = inverter ? v <= 0 : v >= 0;
    return '<span class="dre-var ' + (bom ? "bom" : "ruim") + '">' + (v >= 0 ? "▲ " : "▼ ") + Math.abs(v * 100).toFixed(0) + "% vs mês anterior</span>";
  }
  async function desenharInicio() {
    var el = $("dreInicioCorpo"); if (!el) return;
    var T = D.T, d = D.calcular(), m = D.mes, ant = m > 0 ? m - 1 : null;
    var ent = d.tot.receita[m], sai = d.tot.cmv[m] + d.tot.despesa[m], res = d.resultado[m];
    var g = function (arr) { return ant === null ? null : arr[ant]; };
    var saiAnt = ant === null ? null : d.tot.cmv[ant] + d.tot.despesa[ant];
    var marg = ent > 0 ? res / ent : null, margAnt = ant !== null && d.tot.receita[ant] > 0 ? d.resultado[ant] / d.tot.receita[ant] : null;
    var k = function (rot, val, extra, cls) { return '<div class="dre-k' + (cls ? " " + cls : "") + '"><small>' + rot + "</small><b>" + val + "</b>" + (extra || "") + "</div>"; };
    var h = '<div class="dre-kpis">' +
      k(T.entradas, brl(ent), variacao(ent, g(d.tot.receita))) +
      k(T.saidas, brl(sai), variacao(sai, saiAnt, true)) +
      k(T.resultado, brl(res), variacao(res, g(d.resultado)), res < 0 ? "neg" : "") +
      k(T.margemLiq, marg === null ? "—" : pct(marg), margAnt === null || marg === null ? "" : '<span class="dre-var ' + (marg >= margAnt ? "bom" : "ruim") + '">' + (marg >= margAnt ? "▲ " : "▼ ") + Math.abs((marg - margAnt) * 100).toFixed(1).replace(".", ",") + " pontos</span>") +
      "</div>";

    /* 6 meses (do ano aberto) */
    var ini = Math.max(0, m - 5), maxV = 1, barras = "";
    for (var i = ini; i <= m; i++) maxV = Math.max(maxV, d.tot.receita[i], d.tot.cmv[i] + d.tot.despesa[i]);
    for (var j = ini; j <= m; j++) {
      var e1 = d.tot.receita[j], s1 = d.tot.cmv[j] + d.tot.despesa[j];
      barras += '<div class="dre-6m-col' + (j === m ? " at" : "") + '"><div class="dre-6m-par"><i style="height:' + Math.max(2, e1 / maxV * 100).toFixed(1) + '%" title="' + T.entradas + ": " + brl(e1) + '"></i><i class="s" style="height:' + Math.max(2, s1 / maxV * 100).toFixed(1) + '%" title="' + T.saidas + ": " + brl(s1) + '"></i></div><small>' + MESES[j] + "</small></div>";
    }
    h += '<div class="dre-2">' +
      '<section class="cartao dre-atencao"><h2>Pede a sua atenção</h2><div id="dreAtencao"><p class="vazio">Conferindo…</p></div></section>' +
      '<section class="cartao dre-meta-box"><h2>Meta do mês</h2><div id="dreMetaBox"><p class="vazio">Conferindo…</p></div></section></div>' +
      '<div class="dre-2">' +
      '<section class="cartao"><h2>' + (D.pessoal ? "Renda x gastos" : "Entradas x saídas") + ' · últimos meses</h2><div class="dre-6m">' + barras + '</div><p class="dre-legenda"><i></i>' + T.entradas + ' <i class="s"></i>' + T.saidas + "</p></section>" +
      '<section class="cartao"><h2>Próximos 7 dias</h2><div id="dreProx"><p class="vazio">Conferindo…</p></div><a class="dre-mais-link" href="#/fluxo">Ver o Fluxo 30 dias →</a></section></div>';
    el.innerHTML = h;

    var ag = await carregarAgenda();
    if (atual !== TELA.inicio) return;
    var L = alertas(ag);
    $("dreAtencao").innerHTML = L.length ? '<ul class="dre-alertas">' + L.map(function (x) {
      return '<li class="' + x[0] + '"><a href="#/' + x[2] + '"><span>' + esc(x[1]) + "</span><em>abrir →</em></a></li>";
    }).join("") + "</ul>" : '<p class="dre-tudo-ok">✓ Nada pedindo a sua atenção agora.</p>';

    var mt = metaDoMes(ag);
    if (!mt) $("dreMetaBox").innerHTML = '<p class="ajuda">Ainda não há meta para ' + MESES_LONGOS[m] + ".</p><a class=\"btn peq contorno\" href=\"#/meta\">Definir a meta</a>";
    else {
      var p = Math.min(1, ent / mt);
      $("dreMetaBox").innerHTML = '<div class="dre-meta-num"><b>' + Math.round(ent / mt * 100) + "%</b><span>" + brl(ent) + " de " + brl(mt) + "</span></div>" +
        '<div class="dre-meta-barra"><i style="width:' + (p * 100).toFixed(1) + '%"></i></div>' +
        '<p class="ajuda">' + (ent >= mt ? "Meta batida. Parabéns!" : "Faltam " + brl(mt - ent) + ".") + '</p><a class="btn peq contorno" href="#/meta">Meta e ações</a>';
    }

    var prox = ag.itens.slice().sort(function (a, b) { return a.k - b.k; });
    $("dreProx").innerHTML = prox.length ? '<ul class="dre-prox">' + prox.slice(0, 8).map(function (i) {
      return '<li><a href="#/' + i.r + '"><span class="dre-dia"><b>' + i.dia.getDate() + "</b><small>" + (i.k === 0 ? "hoje" : diaSemana(i.dia)) + "</small></span><span class=\"dre-prox-txt\">" + esc(i.txt) + '</span><b class="' + (i.sai ? "v-saida" : "v-receita") + '">' + (i.sai ? "− " : "+ ") + brl(i.v) + "</b></a></li>";
    }).join("") + "</ul>" + (prox.length > 8 ? '<p class="ajuda">e mais ' + (prox.length - 8) + ".</p>" : "") : '<p class="vazio">Nada vencendo nem entrando nos próximos 7 dias.</p>';
  }

  /* ---------- tela Empresas (master e suporte) ---------- */
  var filtroEmp = "todas";
  async function desenharEmpresas() {
    var el = $("dreEmpresas");
    el.innerHTML = '<p class="vazio">Carregando as empresas…</p>';
    var r = await supa().rpc("dre_empresas_saude", { p_ano: D.ano, p_mes: D.mes + 1 });
    if (atual !== TELA.empresas) return;
    if (r.error) { el.innerHTML = '<p class="vazio">Não foi possível carregar a lista agora.</p>'; return; }
    var lista = r.data || [], hoje = Date.now();
    lista.forEach(function (e) {
      e.res = (+e.entradas || 0) - (+e.saidas || 0);
      e.dias = e.ultimo ? Math.floor((hoje - new Date(e.ultimo + "T12:00:00").getTime()) / 86400000) : null;
    });
    var F = [["todas", "Todas"], ["empresa", "Empresas"], ["pessoal", "Pessoais"], ["parado", "Sem lançar há 7 dias ou mais"], ["negativo", "Resultado negativo"]];
    function passa(e) {
      if (filtroEmp === "empresa" || filtroEmp === "pessoal") return e.tipo === filtroEmp;
      if (filtroEmp === "parado") return e.dias === null || e.dias >= 7;
      if (filtroEmp === "negativo") return e.res < 0;
      return true;
    }
    function pintar() {
      var vis = lista.filter(passa);
      el.innerHTML = '<div class="dre-chips" role="group" aria-label="Filtrar empresas">' + F.map(function (f) {
        var n = lista.filter(function (e) { var s = filtroEmp; filtroEmp = f[0]; var ok = passa(e); filtroEmp = s; return ok; }).length;
        return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (filtroEmp === f[0]) + '">' + f[1] + " <small>" + n + "</small></button>";
      }).join("") + "</div>" +
      (vis.length ? '<div class="dre-emp-grade">' + vis.map(function (e) {
        var pctMeta = e.meta ? Math.round((+e.entradas || 0) / e.meta * 100) : null;
        return '<a class="cartao dre-emp" href="dre.html?e=' + encodeURIComponent(e.id) + '#/inicio">' +
          '<div class="dre-emp-topo"><b>' + esc(e.nome) + '</b><span class="selo">' + (e.tipo === "pessoal" ? "Pessoal" : "Empresa") + "</span></div>" +
          '<small class="dre-emp-dono">' + esc(e.dono || "sem dono") + "</small>" +
          '<div class="dre-emp-nums"><span><small>Resultado de ' + MESES_LONGOS[D.mes] + '</small><b class="' + (e.res < 0 ? "v-saida" : "v-receita") + '">' + brl(e.res) + "</b></span>" +
          "<span><small>Meta</small><b>" + (pctMeta === null ? "—" : pctMeta + "%") + "</b></span></div>" +
          '<div class="dre-emp-selos">' +
          (e.dias === null ? '<span class="dre-tag erro">nunca lançou</span>' : e.dias >= 7 ? '<span class="dre-tag alerta">sem lançar há ' + e.dias + " dias</span>" : '<span class="dre-tag ok">lançou há ' + (e.dias === 0 ? "menos de 1 dia" : e.dias + (e.dias === 1 ? " dia" : " dias")) + "</span>") +
          (e.acoes_atrasadas ? '<span class="dre-tag erro">' + e.acoes_atrasadas + " ação atrasada</span>" : "") +
          "</div></a>";
      }).join("") + "</div>" : '<p class="vazio">Nenhuma DRE com esse filtro.</p>');
    }
    el.onclick = function (ev) { var b = ev.target.closest("[data-f]"); if (!b) return; filtroEmp = b.dataset.f; pintar(); };
    pintar();
  }

  /* ---------- começa quando o dre.js termina de carregar ---------- */
  /* ---------- Fase B: tema Noite / Dia e as cores do dono da DRE ----------
     Terapeuta com página do teste: as cores dela (igual à Minha Clínica). Sem paleta: azul-noite e dourado da Ressignificar.
     Abre em Noite; o botão ☀ Dia / ☾ Noite fica guardado em cada aparelho (o mesmo da terapia). */
  var TEMA_PARA_TODOS = true;    // liberado para todos em 03/12/2026 (aprovação do dono). Com false, só o master e ?prova=1 veem.
  var paletaDona = null, temaAtual = "noite";
  function hx(h) { h = String(h || "").replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&"); var n = parseInt(h, 16); return isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { var x = hx(a), y = hx(b); return "#" + x.map(function (v, i) { var c = Math.max(0, Math.min(255, Math.round(v + (y[i] - v) * t))); return (c < 16 ? "0" : "") + c.toString(16); }).join("").toUpperCase(); }
  function rgba(h, a) { return "rgba(" + hx(h).join(",") + "," + a + ")"; }
  function lum(h) { var k = [0.2126, 0.7152, 0.0722]; return hx(h).reduce(function (s, v, i) { v /= 255; return s + k[i] * (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); }, 0); }
  function ctr(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function garantir(cor, fundo, alvo) { var dest = lum(fundo) < 0.3 ? "#FFFFFF" : "#000000", c = cor; for (var i = 1; i <= 20 && ctr(c, fundo) < alvo; i++) c = mix(cor, dest, i * 0.05); return c; }
  function sobre(f) { return ctr("#FFFFFF", f) >= ctr("#1A1405", f) ? "#FFFFFF" : "#1A1405"; }
  function tokens(paleta, tema) {
    var v = TeraCores.calcular(paleta, tema), noite = tema === "noite", ouroB = v.ouroBruto, t = {};
    if (noite) {
      t.fundo = v.fundo; t.card = mix(mix(v.fundo, v.medio, 0.45), "#FFFFFF", 0.04); t.card2 = mix(t.card, "#FFFFFF", 0.055);
      t.borda = rgba(ouroB, 0.24); t.campo = mix(t.card, "#FFFFFF", 0.3); t.menu = mix(v.fundo, "#000000", 0.4); t.forte = ouroB;
      t.texto = garantir(v.texto, t.card2, 7); t.titulo = t.texto;
      t.ok = "#7BD9A2"; t["ok-bg"] = "rgba(98,204,142,.15)"; t["ok-borda"] = "rgba(123,217,162,.45)";
      t.at = "#F4BE4F"; t["at-bg"] = "rgba(244,190,79,.15)";
      t.erro = "#FF8A78"; t["erro-bg"] = "rgba(255,106,84,.16)"; t["erro-borda"] = "rgba(255,138,120,.5)";
      t["neutro-bg"] = "rgba(255,255,255,.08)"; t.grade = "rgba(255,255,255,.10)"; t.trilho = "rgba(255,255,255,.12)";
      t.sombra = "0 0 0 1px rgba(255,255,255,.02) inset,0 18px 40px -26px rgba(0,0,0,.9)";
    } else {
      t.fundo = v.fundo; t.card = v.fundo2; t.card2 = "#FFFFFF"; t.borda = v.borda; t.campo = v.campoBorda; t.menu = v.escuro; t.forte = v.titulo;
      t.texto = v.texto; t.titulo = v.titulo;
      t.ok = "#156B3A"; t["ok-bg"] = "#DDF2E3"; t["ok-borda"] = "#9FD3B2";
      t.at = "#8A4B0B"; t["at-bg"] = "#FBEBCF";
      t.erro = "#A3231C"; t["erro-bg"] = "#FBE4E0"; t["erro-borda"] = "#F0C2B9";
      t["neutro-bg"] = mix(v.fundo, v.texto, 0.07); t.grade = "rgba(0,0,0,.08)"; t.trilho = mix(v.fundo, v.texto, 0.09);
      t.sombra = "0 1px 0 rgba(6,20,42,.02)";
    }
    t.apoio = garantir(v.suave, t.card, 4.5); t.ouro = garantir(v.ouro, t.card, 4.5);
    t["ouro-bruto"] = ouroB; t["ouro-borda"] = rgba(ouroB, 0.45); t["sobre-ouro"] = sobre(ouroB); t["sobre-forte"] = sobre(t.forte);
    t["menu-txt"] = garantir("#FFFFFF", t.menu, 7); t["menu-apoio"] = rgba(t["menu-txt"], 0.74); t["menu2"] = mix(t.menu, "#FFFFFF", 0.07);
    t["menu-ouro"] = garantir(mix(ouroB, "#FFFFFF", 0.25), t.menu, 4.5); t["menu-ativo"] = rgba(ouroB, 0.3);
    /* botão principal: o dourado da paleta quando o texto dá leitura; senão, a cor de ação */
    var b = ctr(sobre(ouroB), ouroB) >= 4.5 ? ouroB : v.acao;
    t.btn = b; t["btn-claro"] = mix(b, "#FFFFFF", 0.42); t["btn-escuro"] = mix(b, "#000000", 0.3); t["btn-txt"] = sobre(b);
    return t;
  }
  function pintar(tema) {
    temaAtual = tema === "dia" ? "dia" : "noite";
    var t = tokens(paletaDona, temaAtual), s = H.style;
    Object.keys(t).forEach(function (k) { s.setProperty("--d-" + k, t[k]); });
    H.classList.add("dre-tema"); H.classList.toggle("noite", temaAtual === "noite"); H.classList.toggle("dia", temaAtual === "dia");
    document.querySelectorAll("#dreTemaBt [data-tema]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.tema === temaAtual ? "true" : "false"); });
  }
  function redesenhar() { if (D && D.irMes) D.irMes(D.ano, D.mes); }
  async function prepararTema() {
    if (!window.TeraCores || !(TEMA_PARA_TODOS || D.eu.papel === "master" || /[?&]prova=1\b/.test(location.search))) return;
    pintar(TeraCores.temaSalvo("noite"));
    var bt = document.createElement("div"); bt.id = "dreTemaBt"; bt.className = "dre-tema-bt"; bt.setAttribute("role", "group"); bt.setAttribute("aria-label", "Tema da tela");
    bt.innerHTML = '<button type="button" data-tema="dia">☀ Dia</button><button type="button" data-tema="noite">☾ Noite</button>';
    $("drePe").insertBefore(bt, $("drePe").firstChild);
    bt.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-tema]"); if (!b || b.dataset.tema === temaAtual) return;
      TeraCores.salvarTema(b.dataset.tema); pintar(b.dataset.tema); redesenhar();
    });
    pintar(temaAtual);
    try {
      var r = await supa().rpc("dre_paleta", { p_empresa: D.eid });
      if (r.data && typeof r.data === "object") { paletaDona = r.data; pintar(temaAtual); }
    } catch (e) {}
    redesenhar();
  }

  async function iniciar() {
    if (D) return;
    D = window.DRE;
    try {
      modoFunc = D.funcao === "funcionario" && !D.gestor;
      if (modoFunc) H.classList.add("dre-func");
      $("dreInicio").innerHTML = '<div id="dreInicioCorpo"></div><div id="dreInicioGeral"></div>';
      cartaoContas = $("formConta") ? $("formConta").closest(".cartao") : null;
      calFluxo = $("calendarioFluxo") ? $("calendarioFluxo").closest(".cartao") : null;
      navFluxo = $("fluxoMesAnterior") ? $("fluxoMesAnterior").closest(".barra-periodo") : null;
      montar();
      prepararTema();
      H.classList.add("dre-ok");
      /* links antigos (?aba=fluxo&sub=meta) viram o endereço da tela */
      var q = new URLSearchParams(location.search), aba = q.get("aba"), sub = q.get("sub");
      if (!location.hash && aba) {
        var mapa = { lancar: "lancamentos", dre: "dre", painel: "graficos", cadastros: "ajustes/contas", lives: "lives", geral: "inicio", fluxo: sub && TELA[sub] ? sub : "fluxo" };
        if (mapa[aba]) history.replaceState(null, "", location.pathname + location.search + "#/" + mapa[aba]);
      }
      window.addEventListener("hashchange", aplicar);
      document.addEventListener("dre-desenhou", function () {
        if (atual === TELA.inicio) desenharInicio();
        if (atual === TELA.empresas) desenharEmpresas();
        atualizarContadores();
      });
      await aplicar();
      atualizarContadores();
    } catch (e) {
      /* se algo falhar aqui, a DRE volta às abas de antes (nada se perde) */
      console.error(e);
      H.classList.remove("dre-casa", "dre-ok", "dre-func", "dre-tema", "noite", "dia");
      if (D && D.abrir) D.abrir("lancar");
    }
  }
  /* o tema entra antes de a DRE carregar, para a tela não piscar clara (as cores do dono chegam logo depois) */
  if (TEMA_PARA_TODOS && window.TeraCores) { try { pintar(TeraCores.temaSalvo("noite")); } catch (e) {} }
  if (window.DRE) iniciar(); else document.addEventListener("dre-pronta", iniciar);
})();
