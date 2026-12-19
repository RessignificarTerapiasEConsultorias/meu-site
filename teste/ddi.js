/* DDI (código do país) nos campos de WhatsApp — igual ao Jogo do Empreendedor.
   - Todo <input type="tel"> ganha, ao lado, a caixa do país: aparece "🇧🇷 +55" (Brasil é o padrão) e, ao tocar,
     abre a lista com TODOS os países. Para quem é do Brasil nada muda: é só digitar DDD e número.
   - [19/12] A lista abre por cima da tela (não é mais a lista do aparelho): tem busca por país ou código
     ("46", "Suécia") e vai em ordem de código, do menor para o maior (+1, +7, +20 … +46 … +55 …).
     Abre já no país marcado. Ao trocar o país, o campo avisa a página com o evento "ddi:pais" (detail: iso, ddi).
   - Número colado com "+código" escolhe o país sozinho; o "+55" repetido do preenchimento automático é limpo.
   - Em outro país, o campo passa a devolver o número completo com "+" na frente (ex.: "+351 912345678"),
     para o resto do sistema saber que já traz o código do país e não somar o 55.
   - window.ddiAtivar(input)  liga o seletor em um campo (os campos type=tel são ligados sozinhos)
   - window.ddiDigitos(valor) devolve só os números com o código do país (55 + número, se for do Brasil)
   - window.ddiEstrangeiro(el) diz se o campo está com outro país escolhido
   Para um campo que não deve ter a lista: data-sem-ddi */
(function () {
  if (window.ddiAtivar) return;
  /* [país (ISO), código] — todos os países e territórios com telefone */
  var PAISES = [["AF","93"],["AX","358"],["AL","355"],["DZ","213"],["AS","1"],["AD","376"],["AO","244"],["AI","1"],["AG","1"],["AR","54"],["AM","374"],["AW","297"],
    ["AU","61"],["AT","43"],["AZ","994"],["BS","1"],["BH","973"],["BD","880"],["BB","1"],["BY","375"],["BE","32"],["BZ","501"],["BJ","229"],["BM","1"],["BT","975"],
    ["BO","591"],["BQ","599"],["BA","387"],["BW","267"],["BR","55"],["IO","246"],["VG","1"],["BN","673"],["BG","359"],["BF","226"],["BI","257"],["KH","855"],["CM","237"],
    ["CA","1"],["CV","238"],["KY","1"],["CF","236"],["TD","235"],["CL","56"],["CN","86"],["CX","61"],["CC","61"],["CO","57"],["KM","269"],["CG","242"],["CD","243"],
    ["CK","682"],["CR","506"],["CI","225"],["HR","385"],["CU","53"],["CW","599"],["CY","357"],["CZ","420"],["DK","45"],["DJ","253"],["DM","1"],["DO","1"],["EC","593"],
    ["EG","20"],["SV","503"],["GQ","240"],["ER","291"],["EE","372"],["SZ","268"],["ET","251"],["FK","500"],["FO","298"],["FJ","679"],["FI","358"],["FR","33"],["GF","594"],
    ["PF","689"],["GA","241"],["GM","220"],["GE","995"],["DE","49"],["GH","233"],["GI","350"],["GR","30"],["GL","299"],["GD","1"],["GP","590"],["GU","1"],["GT","502"],
    ["GG","44"],["GN","224"],["GW","245"],["GY","592"],["HT","509"],["HN","504"],["HK","852"],["HU","36"],["IS","354"],["IN","91"],["ID","62"],["IR","98"],["IQ","964"],
    ["IE","353"],["IM","44"],["IL","972"],["IT","39"],["JM","1"],["JP","81"],["JE","44"],["JO","962"],["KZ","7"],["KE","254"],["KI","686"],["XK","383"],["KW","965"],
    ["KG","996"],["LA","856"],["LV","371"],["LB","961"],["LS","266"],["LR","231"],["LY","218"],["LI","423"],["LT","370"],["LU","352"],["MO","853"],["MG","261"],["MW","265"],
    ["MY","60"],["MV","960"],["ML","223"],["MT","356"],["MH","692"],["MQ","596"],["MR","222"],["MU","230"],["YT","262"],["MX","52"],["FM","691"],["MD","373"],["MC","377"],
    ["MN","976"],["ME","382"],["MS","1"],["MA","212"],["MZ","258"],["MM","95"],["NA","264"],["NR","674"],["NP","977"],["NL","31"],["NC","687"],["NZ","64"],["NI","505"],
    ["NE","227"],["NG","234"],["NU","683"],["NF","672"],["KP","850"],["MK","389"],["MP","1"],["NO","47"],["OM","968"],["PK","92"],["PW","680"],["PS","970"],["PA","507"],
    ["PG","675"],["PY","595"],["PE","51"],["PH","63"],["PL","48"],["PT","351"],["PR","1"],["QA","974"],["RE","262"],["RO","40"],["RU","7"],["RW","250"],["BL","590"],
    ["SH","290"],["KN","1"],["LC","1"],["MF","590"],["PM","508"],["VC","1"],["WS","685"],["SM","378"],["ST","239"],["SA","966"],["SN","221"],["RS","381"],["SC","248"],
    ["SL","232"],["SG","65"],["SX","1"],["SK","421"],["SI","386"],["SB","677"],["SO","252"],["ZA","27"],["KR","82"],["SS","211"],["ES","34"],["LK","94"],["SD","249"],
    ["SR","597"],["SJ","47"],["SE","46"],["CH","41"],["SY","963"],["TW","886"],["TJ","992"],["TZ","255"],["TH","66"],["TL","670"],["TG","228"],["TK","690"],["TO","676"],
    ["TT","1"],["TN","216"],["TR","90"],["TM","993"],["TC","1"],["TV","688"],["UG","256"],["UA","380"],["AE","971"],["GB","44"],["US","1"],["UY","598"],["VI","1"],
    ["UZ","998"],["VU","678"],["VA","39"],["VE","58"],["VN","84"],["WF","681"],["EH","212"],["YE","967"],["ZM","260"],["ZW","263"]];
  /* código usado por mais de um país: qual escolher quando o número chega colado com "+" */
  var PREFERIDO = { "1": "US", "7": "RU", "44": "GB", "47": "NO", "61": "AU", "39": "IT", "358": "FI", "262": "RE", "590": "GP", "599": "CW", "212": "MA" };
  var CODIGO = {}; PAISES.forEach(function (p) { CODIGO[p[0]] = p[1]; });
  var CODIGOS = PAISES.map(function (p) { return p[1]; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).sort(function (a, b) { return b.length - a.length; });
  var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  var cru = function (el) { return desc.get.call(el); };
  var setCru = function (el, v) { desc.set.call(el, v); };
  var soDig = function (s) { return String(s || "").replace(/\D/g, ""); };
  var bandeira = function (iso) { try { return String.fromCodePoint.apply(null, iso.split("").map(function (c) { return 127397 + c.charCodeAt(0); })); } catch (e) { return ""; } };
  var nomes = null;
  try { nomes = new Intl.DisplayNames(["pt-BR"], { type: "region" }); } catch (e) {}
  var nomeDe = function (iso) { try { return (nomes && nomes.of(iso)) || iso; } catch (e) { return iso; } };
  /* [19/12] ordem de código, do menor para o maior; no mesmo código (+1, +7, +44…), o país mais comum vem primeiro e os outros por nome */
  var ordem = function (loc) { return function (a, b) {
    return (Number(a.ddi) - Number(b.ddi)) || ((PREFERIDO[a.ddi] === a.iso ? 0 : 1) - (PREFERIDO[b.ddi] === b.iso ? 0 : 1)) || a.nome.localeCompare(b.nome, loc || "pt-BR"); }; };
  var semAcento = function (s) { s = String(s || "").toLowerCase(); try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {} return s; };
  var nomesEn = null; try { nomesEn = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}
  /* a busca acha pelo nome em português, em inglês e no idioma da tela, e pela sigla do país */
  var LISTA = PAISES.map(function (p) { var pt = nomeDe(p[0]), en = p[0]; try { en = (nomesEn && nomesEn.of(p[0])) || p[0]; } catch (e) {}
    var fixo = semAcento(pt + " " + en + " " + p[0]); return { iso: p[0], ddi: p[1], nome: pt, fixo: fixo, busca: fixo }; }).sort(ordem("pt-BR"));
  var mascaraBR = function (d) {
    d = soDig(d).slice(0, 11); if (!d) return "";
    if (d.length <= 2) return "(" + d; if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    var m = d.length > 10 ? 7 : 6; return "(" + d.slice(0, 2) + ") " + d.slice(2, m) + "-" + d.slice(m);
  };
  /* número do Brasil sem o 55 repetido (ex.: "+55 55 81 99999-0000" do preenchimento automático) e com a máscara */
  var numBR = function (v) { var d = soDig(v); while (d.length > 11 && d.indexOf("55") === 0) d = d.slice(2); return mascaraBR(d); };

  if (!document.getElementById("ddi-estilo")) {
    var st = document.createElement("style"); st.id = "ddi-estilo";
    st.textContent = ".ddi-wrap{display:flex;gap:8px;align-items:stretch;width:100%}.ddi-caixa{position:relative;flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:0 26px 0 12px;white-space:nowrap;box-sizing:border-box;font-weight:600;background-repeat:no-repeat;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}" +
      ".ddi-caixa::after{content:'';position:absolute;right:11px;top:50%;width:7px;height:7px;margin-top:-5px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);opacity:.6}" +
      ".ddi-caixa .ddi-b{font-size:1.2em;line-height:1}" +
      ".ddi-caixa:focus{outline:0}.ddi-caixa:focus-visible{outline:3px solid rgba(201,162,75,.55);outline-offset:2px}";
    (document.head || document.documentElement).appendChild(st);
  }

  /* separa "+351 912345678" em código do país e número; sem "+" devolve null */
  function separar(texto) {
    var t = String(texto || "").trim();
    if (t.charAt(0) !== "+") return null;
    var d = soDig(t);
    for (var i = 0; i < CODIGOS.length; i++) if (d.indexOf(CODIGOS[i]) === 0 && d.length > CODIGOS[i].length) return { ddi: CODIGOS[i], num: d.slice(CODIGOS[i].length) };
    return null;
  }
  function mostrar(el) {
    var cx = el.__ddiCaixa; if (!cx) return;
    cx.querySelector(".ddi-b").textContent = bandeira(el.dataset.pais || "BR");
    cx.querySelector(".ddi-c").textContent = "+" + el.dataset.ddi;
    var p = LISTA.filter(function (x) { return x.iso === el.dataset.pais; })[0];
    cx.setAttribute("aria-label", txt("titulo") + ": " + (p ? p.nome + " " : "") + "+" + el.dataset.ddi);
  }
  /* escolhe o país pelo código (mantém o país atual se ele tiver o mesmo código) ou pela sigla */
  function escolher(el, ddi, iso) {
    var sel = el.__ddiSel; if (!sel) return;
    if (!iso) iso = CODIGO[el.dataset.pais] === ddi ? el.dataset.pais : (PREFERIDO[ddi] || (LISTA.filter(function (p) { return p.ddi === ddi; })[0] || {}).iso);
    el.dataset.ddi = ddi; el.dataset.pais = iso || ""; if (iso) sel.value = iso;
    mostrar(el); atualizaDica(el);
  }
  function atualizaDica(el) {
    var br = el.dataset.ddi === "55";
    if (el.__phOrig == null) el.__phOrig = el.getAttribute("placeholder") || "";
    el.setAttribute("placeholder", br ? (el.__phOrig && !/^\+/.test(el.__phOrig) ? el.__phOrig : "(00) 00000-0000") : (typeof window.maT === "function" ? window.maT("Número com o código da cidade") : "Número com o código da cidade"));
    el.setAttribute("inputmode", "tel");
  }

  /* ---------- [19/12] a lista de países: abre por cima da tela, com busca; cabe no visor mesmo com o teclado aberto ---------- */
  var TXT = {
    "pt-BR": { busca: "Buscar país ou código (ex.: 46)", vazio: "Nenhum país encontrado.", fechar: "Fechar", titulo: "País do WhatsApp (código do país)" },
    "pt-PT": { busca: "Procurar país ou indicativo (ex.: 46)", vazio: "Nenhum país encontrado.", fechar: "Fechar", titulo: "País do WhatsApp (indicativo do país)" },
    sv: { busca: "Sök land eller landsnummer (t.ex. 46)", vazio: "Inget land hittades.", fechar: "Stäng", titulo: "Land för WhatsApp (landsnummer)" },
    en: { busca: "Search country or code (e.g. 46)", vazio: "No country found.", fechar: "Close", titulo: "WhatsApp country (country code)" },
    es: { busca: "Buscar país o código (ej.: 34)", vazio: "No se encontró ningún país.", fechar: "Cerrar", titulo: "País de WhatsApp (código del país)" },
    fr: { busca: "Rechercher un pays ou un indicatif (ex. : 33)", vazio: "Aucun pays trouvé.", fechar: "Fermer", titulo: "Pays du WhatsApp (indicatif du pays)" },
    de: { busca: "Land oder Vorwahl suchen (z. B. 49)", vazio: "Kein Land gefunden.", fechar: "Schließen", titulo: "WhatsApp-Land (Ländervorwahl)" },
    zh: { busca: "搜索国家或区号（例如 86）", vazio: "未找到国家。", fechar: "关闭", titulo: "WhatsApp 所在国家（国际区号）" }
  };
  var LOC = "pt-BR";
  function txt(k) { var t = TXT[LOC] || TXT[String(LOC).split("-")[0]] || TXT["pt-BR"]; return t[k] || TXT["pt-BR"][k]; }
  /* o país mudou por escolha da pessoa (na lista ou colando "+código"): avisa a página (ex.: os Mapas trocam o idioma do link) */
  function avisar(el, era) {
    if (el.dataset.pais === era) return;
    try { el.dispatchEvent(new CustomEvent("ddi:pais", { bubbles: true, detail: { iso: el.dataset.pais, ddi: el.dataset.ddi } })); } catch (e) {}
  }
  function aoEscolher(el, iso) {
    var antes = cru(el), era = el.dataset.pais; el.__ddiMexeu = true;
    escolher(el, CODIGO[iso] || "55", iso);
    setCru(el, el.dataset.ddi === "55" ? numBR(antes) : soDig(antes));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    avisar(el, era);
  }
  var PAINEL_CSS = "*{box-sizing:border-box}" +
    ".ddp-fundo{position:fixed;top:0;right:0;bottom:0;left:0;background:rgba(4,10,24,.62);-webkit-tap-highlight-color:transparent}" +
    ".ddp-caixa{position:fixed;top:12px;left:50%;transform:translateX(-50%);width:440px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 24px);display:flex;flex-direction:column;background:#0f172a;color:#f5f1e8;border:1px solid rgba(245,241,232,.2);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.5);overflow:hidden;outline:0;font-size:16px;line-height:1.3;text-align:left}" +
    ".ddp-topo{display:flex;gap:8px;align-items:center;padding:12px;border-bottom:1px solid rgba(245,241,232,.14);flex:0 0 auto}" +
    ".ddp-busca{flex:1 1 auto;min-width:0;width:auto;height:46px;margin:0;padding:0 14px;border-radius:12px;border:1.5px solid rgba(245,241,232,.3);background:rgba(255,255,255,.06);color:inherit;font:inherit;font-size:16px;outline:0;-webkit-appearance:none;appearance:none}" +
    ".ddp-busca::placeholder{color:rgba(245,241,232,.6)}.ddp-busca:focus{border-color:#f5f1e8}" +
    ".ddp-busca::-webkit-search-cancel-button,.ddp-busca::-webkit-search-decoration{-webkit-appearance:none}" +
    ".ddp-fechar{flex:0 0 auto;width:46px;height:46px;margin:0;padding:0;border-radius:12px;border:1.5px solid rgba(245,241,232,.3);background:transparent;color:inherit;font:inherit;font-size:26px;line-height:1;cursor:pointer}" +
    ".ddp-fechar:focus-visible{outline:2px solid #f5f1e8;outline-offset:2px}" +
    ".ddp-lista{position:relative;flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:6px}" +
    ".ddp-item{display:flex;align-items:center;gap:10px;min-height:48px;padding:8px 10px;border-radius:10px;cursor:pointer;-webkit-user-select:none;user-select:none}" +
    ".ddp-item[hidden],.ddp-lista[hidden],.ddp-vazio[hidden]{display:none}" +
    ".ddp-cod{flex:0 0 56px;font-weight:700;font-variant-numeric:tabular-nums}.ddp-band{flex:0 0 auto;font-size:20px;line-height:1}.ddp-nome{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}" +
    ".ddp-item.ddp-ativo{background:rgba(245,241,232,.1)}" +
    ".ddp-item[aria-selected=true]{background:rgba(212,175,55,.16);box-shadow:inset 0 0 0 1.5px #d4af37}.ddp-item[aria-selected=true] .ddp-cod{color:#d4af37}" +
    ".ddp-vazio{padding:22px 16px;text-align:center;color:rgba(245,241,232,.75)}" +
    "@media (hover:hover){.ddp-item:hover{background:rgba(245,241,232,.08)}}";
  var painel = null;
  function painelCriar() {
    if (painel) return painel;
    var host = document.createElement("div"); host.className = "ddi-painel";
    host.style.cssText = "display:none;position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;margin:0;padding:0;border:0;background:none";
    var raiz = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;   /* isolado do CSS da página */
    raiz.innerHTML = "<style>" + PAINEL_CSS + "</style>" +
      '<div class="ddp-fundo"><div class="ddp-caixa" role="dialog" aria-modal="true" tabindex="-1"><div class="ddp-topo">' +
      '<input class="ddp-busca" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="ddp-lista" aria-autocomplete="list">' +
      '<button type="button" class="ddp-fechar">&times;</button></div>' +
      '<div class="ddp-lista" id="ddp-lista" role="listbox"></div><div class="ddp-vazio" role="status" hidden></div></div></div>';
    var p = painel = { host: host, raiz: raiz, fundo: raiz.querySelector(".ddp-fundo"), caixa: raiz.querySelector(".ddp-caixa"), busca: raiz.querySelector(".ddp-busca"),
      fechar: raiz.querySelector(".ddp-fechar"), lista: raiz.querySelector(".ddp-lista"), vazio: raiz.querySelector(".ddp-vazio"), itens: [], ativo: null, alvo: null };
    p.fundo.addEventListener("click", function (e) { if (e.target === p.fundo) painelFechar(); });
    p.fechar.addEventListener("click", function () { painelFechar(); });
    p.busca.addEventListener("input", function () { painelFiltrar(p.busca.value); });
    p.lista.addEventListener("click", function (e) {
      var no = e.target; while (no && no !== p.lista && !(no.dataset && no.dataset.iso)) no = no.parentNode;
      if (no && no !== p.lista) painelPegar(no.dataset.iso);
    });
    p.caixa.addEventListener("keydown", function (e) {
      var k = e.key;
      if (k === "Escape" || k === "Esc") { e.preventDefault(); e.stopPropagation(); painelFechar(); }
      else if (k === "ArrowDown" || k === "ArrowUp") { e.preventDefault(); painelMover(k === "ArrowDown" ? 1 : -1); }
      else if (k === "Enter") { if (p.ativo && (raiz.activeElement || document.activeElement) !== p.fechar) { e.preventDefault(); painelPegar(p.ativo.dataset.iso); } }
      else if (k === "Tab") { e.preventDefault(); ((raiz.activeElement || document.activeElement) === p.busca ? p.fechar : p.busca).focus(); }   /* o foco não sai da lista aberta */
    });
    var ajustar = function () { painelPosicao(); };
    if (window.visualViewport) { window.visualViewport.addEventListener("resize", ajustar); window.visualViewport.addEventListener("scroll", ajustar); }
    window.addEventListener("resize", ajustar);
    return p;
  }
  /* cabe sempre na parte visível da tela: no celular, com o teclado aberto, a lista encolhe em vez de ficar escondida */
  function painelPosicao() {
    var p = painel; if (!p || p.host.style.display === "none") return;
    var vv = window.visualViewport, h = (vv && vv.height) || window.innerHeight || 600, topo = (vv && vv.offsetTop) || 0;
    var alt = Math.max(180, Math.min(560, h - 24));
    p.caixa.style.height = alt + "px"; p.caixa.style.maxHeight = "none";
    p.caixa.style.top = Math.round(topo + Math.max(12, Math.min((h - alt) / 2, 72))) + "px";
  }
  function painelAtivo(no, rolar) {
    var p = painel; if (p.ativo) p.ativo.classList.remove("ddp-ativo");
    p.ativo = no || null;
    if (no) { no.classList.add("ddp-ativo"); p.busca.setAttribute("aria-activedescendant", no.id); if (rolar && no.scrollIntoView) no.scrollIntoView({ block: "nearest" }); }
    else p.busca.removeAttribute("aria-activedescendant");
  }
  function painelMover(passo) {
    var p = painel, vis = p.itens.filter(function (it) { return !it.no.hidden; }).map(function (it) { return it.no; });
    if (!vis.length) return;
    var i = vis.indexOf(p.ativo); i = i < 0 ? (passo > 0 ? 0 : vis.length - 1) : Math.max(0, Math.min(vis.length - 1, i + passo));
    painelAtivo(vis[i], true);
  }
  /* só números: procura pelo começo do código ("4" mostra +40 a +49, +420…); com letras: pelo nome do país, sem ligar para acento */
  function painelFiltrar(q) {
    var p = painel, dig = soDig(q), t = semAcento(q).replace(/[+\d]/g, "").replace(/\s+/g, " ").trim(), n = 0, primeiro = null;
    p.itens.forEach(function (it) {
      var ok = (!t || it.pais.busca.indexOf(t) > -1) && (!dig || it.pais.ddi.indexOf(dig) === 0);
      it.no.hidden = !ok; if (ok) { n++; if (!primeiro) primeiro = it.no; }
    });
    p.vazio.hidden = n > 0; p.lista.hidden = n === 0;
    if (t || dig) { p.lista.scrollTop = 0; painelAtivo(primeiro); }
  }
  function painelAbrir(el) {
    var p = painelCriar(); if (p.alvo) return;
    p.alvo = el;
    if (p.host.parentNode !== document.body) document.body.appendChild(p.host);
    try { p.host.style.fontFamily = getComputedStyle(el).fontFamily; } catch (e) {}
    p.busca.value = ""; p.busca.setAttribute("placeholder", txt("busca")); p.busca.setAttribute("aria-label", txt("busca"));
    p.caixa.setAttribute("aria-label", txt("titulo")); p.fechar.setAttribute("aria-label", txt("fechar")); p.vazio.textContent = txt("vazio");
    p.lista.innerHTML = ""; p.itens = []; p.ativo = null;
    var marcado = null;
    LISTA.forEach(function (pais) {
      var no = document.createElement("div"); no.className = "ddp-item"; no.id = "ddp-" + pais.iso; no.setAttribute("role", "option"); no.dataset.iso = pais.iso;
      var c = document.createElement("span"); c.className = "ddp-cod"; c.textContent = "+" + pais.ddi;
      var b = document.createElement("span"); b.className = "ddp-band"; b.setAttribute("aria-hidden", "true"); b.textContent = bandeira(pais.iso);
      var nm = document.createElement("span"); nm.className = "ddp-nome"; nm.textContent = pais.nome;
      no.appendChild(c); no.appendChild(b); no.appendChild(nm);
      var sel = pais.iso === el.dataset.pais; no.setAttribute("aria-selected", sel ? "true" : "false"); if (sel) marcado = no;
      p.lista.appendChild(no); p.itens.push({ no: no, pais: pais });
    });
    p.rolagem = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden";
    p.host.style.display = "block"; p.vazio.hidden = true; p.lista.hidden = false;
    painelPosicao();
    if (marcado) { p.lista.scrollTop = Math.max(0, marcado.offsetTop - (p.lista.clientHeight - marcado.offsetHeight) / 2); painelAtivo(marcado); }   /* abre já no país marcado: +46 fica logo acima do +55 */
    if (el.__ddiCaixa) el.__ddiCaixa.setAttribute("aria-expanded", "true");
    var fino = false; try { fino = window.matchMedia("(hover: hover) and (pointer: fine)").matches; } catch (e) {}
    try { (fino ? p.busca : p.caixa).focus({ preventScroll: true }); } catch (e) {}   /* no celular o teclado só sobe quando a pessoa toca na busca */
  }
  function painelFechar(semFoco) {
    var p = painel; if (!p || !p.alvo) return;
    var el = p.alvo; p.alvo = null;
    p.host.style.display = "none"; document.documentElement.style.overflow = p.rolagem || "";
    if (el.__ddiCaixa) { el.__ddiCaixa.setAttribute("aria-expanded", "false"); if (!semFoco) { try { el.__ddiCaixa.focus({ preventScroll: true }); } catch (e) {} } }
  }
  function painelPegar(iso) {
    var p = painel, el = p && p.alvo; if (!el || !CODIGO[iso]) return;
    painelFechar(true); aoEscolher(el, iso);
    try { el.focus(); } catch (e) {}
  }

  var PADRAO = "BR";
  var SEM_ZERO = ["39", "378", "379", "225"];   // países em que o 0 da frente faz parte do número (Itália, San Marino, Vaticano, Costa do Marfim)   // o país que já vem marcado (os Mapas trocam pelo país do idioma: ddiPadrao)
  function ddiAtivar(el) {
    if (!el || el.__ddiSel || el.hasAttribute("data-sem-ddi") || !el.parentNode) return;
    var cs = getComputedStyle(el);
    if (el.maxLength > 0 && el.maxLength < 24) el.maxLength = 24;
    var wrap = document.createElement("div"); wrap.className = "ddi-wrap";
    var cx = document.createElement("div"); cx.className = "ddi-caixa"; cx.setAttribute("role", "button"); cx.tabIndex = 0; cx.setAttribute("aria-haspopup", "listbox"); cx.setAttribute("aria-expanded", "false");
    cx.innerHTML = '<span class="ddi-b" aria-hidden="true"></span><span class="ddi-c" aria-hidden="true"></span>';
    cx.style.minHeight = (cs.minHeight && cs.minHeight !== "0px" && cs.minHeight !== "auto") ? cs.minHeight : cs.height;
    cx.style.border = cs.border; cx.style.borderRadius = cs.borderRadius; cx.style.backgroundColor = cs.backgroundColor;
    cx.style.color = cs.color; cx.style.fontFamily = cs.fontFamily; cx.style.fontSize = cs.fontSize;
    /* a lista do aparelho saiu da tela (no iPhone ela abria colada no topo e sem busca); o <select> fica só guardando o país escolhido */
    var sel = document.createElement("select"); sel.hidden = true; sel.style.display = "none"; sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
    LISTA.forEach(function (p) { var o = document.createElement("option"); o.value = p.iso; o.textContent = p.nome + " (+" + p.ddi + ")"; sel.appendChild(o); });
    cx.appendChild(sel);
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(cx); wrap.appendChild(el);
    el.style.flex = "1 1 auto"; el.style.minWidth = "0"; el.style.width = "auto";
    el.__ddiSel = sel; el.__ddiCaixa = cx; el.dataset.ddi = CODIGO[PADRAO] || "55"; el.dataset.pais = CODIGO[PADRAO] ? PADRAO : "BR"; sel.value = el.dataset.pais;
    mostrar(el); atualizaDica(el);

    /* o resto do sistema lê .value: no Brasil continua igual; em outro país devolve "+código número" */
    Object.defineProperty(el, "value", {
      configurable: true,
      get: function () {
        var r = cru(el).trim(); if (el.dataset.ddi === "55" || !r) return el.dataset.ddi === "55" ? cru(el) : "";
        if (SEM_ZERO.indexOf(el.dataset.ddi) < 0) r = r.replace(/^0/, "");   // 070-123 45 67 na Suécia vira +46 70-123 45 67 (o 0 da frente não vai no número internacional)
        return "+" + el.dataset.ddi + " " + r;
      },
      set: function (v) {
        var s = separar(v);
        if (s) { escolher(el, s.ddi); setCru(el, s.ddi === "55" ? numBR(s.num) : s.num); }
        else { if (v && String(v).trim().charAt(0) === "(" && el.dataset.ddi !== "55") escolher(el, "55", "BR"); setCru(el, v == null ? "" : v); }   // número do Brasil gravado pelo sistema: volta para +55
      }
    });
    sel.addEventListener("change", function () { aoEscolher(el, sel.value); el.focus(); });
    cx.addEventListener("click", function () { if (!el.disabled) painelAbrir(el); });
    cx.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar" || e.key === "ArrowDown") { e.preventDefault(); if (!el.disabled) painelAbrir(el); }
    });
  }

  /* número colado ou preenchido pelo navegador: "+código" escolhe o país; no Brasil, tira o 55 repetido (antes das máscaras do campo) */
  document.addEventListener("input", function (e) {
    var el = e.target; if (!el || !el.__ddiSel) return;
    var bruto = cru(el), s = separar(bruto);
    if (s) { var era = el.dataset.pais; escolher(el, s.ddi); setCru(el, s.ddi === "55" ? numBR(s.num) : s.num); avisar(el, era); return; }
    if (el.dataset.ddi === "55") {
      var d = soDig(bruto);
      if (d.length > 11 && d.indexOf("55") === 0) setCru(el, numBR(d));
    }
  }, true);

  /* em outros países o campo aceita só números, espaço e traço (a máscara do Brasil não roda: cada máscara confere window.ddiEstrangeiro) */
  document.addEventListener("input", function (e) {
    var el = e.target; if (!el || !el.__ddiSel || el.dataset.ddi === "55") return;
    var limpo = cru(el).replace(/[^\d\s-]/g, "").slice(0, 18);
    if (limpo !== cru(el)) setCru(el, limpo);
  }, true);

  function varrer(raiz) {
    Array.prototype.forEach.call((raiz || document).querySelectorAll ? (raiz || document).querySelectorAll('input[type="tel"]') : [], ddiAtivar);
  }
  function iniciar() {
    varrer(document);
    if ("MutationObserver" in window) new MutationObserver(function (ms) {
      ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) {
        if (n.nodeType !== 1) return;
        if (n.matches && n.matches('input[type="tel"]')) ddiAtivar(n); else if (n.querySelectorAll) varrer(n);
      }); });
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();

  window.ddiAtivar = ddiAtivar;
  window.ddiEstrangeiro = function (el) { return !!(el && el.dataset && el.dataset.ddi && el.dataset.ddi !== "55"); };
  window.ddiMascaraBR = mascaraBR;
  /* país de um campo (ex.: a terapeuta escolheu o idioma sueco para a pessoa: 🇸🇪 +46) */
  window.ddiPais = function (el, iso) { if (el && el.__ddiSel && CODIGO[iso]) escolher(el, CODIGO[iso], iso); };
  /* país que já vem marcado nos campos novos; os campos vazios em que a pessoa ainda não escolheu o país também mudam */
  /* nomes dos países no idioma da pessoa (os Mapas em sueco mostram "Sverige", "Brasilien"…); a ordem continua por código */
  window.ddiIdioma = function (loc) {
    var dn = null; try { dn = new Intl.DisplayNames([loc || "pt-BR"], { type: "region" }); } catch (e) {}
    LOC = loc || "pt-BR";
    LISTA.forEach(function (p) { try { p.nome = (dn && dn.of(p.iso)) || p.nome; } catch (e) {} p.busca = p.fixo + " " + semAcento(p.nome); });
    LISTA.sort(ordem(LOC));
    Array.prototype.forEach.call(document.querySelectorAll('input[type="tel"]'), function (el) {
      var sel = el.__ddiSel; if (!sel) return; var v = sel.value; sel.innerHTML = "";
      LISTA.forEach(function (p) { var o = document.createElement("option"); o.value = p.iso; o.textContent = p.nome + " (+" + p.ddi + ")"; sel.appendChild(o); });
      sel.value = v; mostrar(el); atualizaDica(el);
    });
  };
  window.ddiPadrao = function (iso) {
    if (!CODIGO[iso] || iso === PADRAO) return; PADRAO = iso;
    Array.prototype.forEach.call(document.querySelectorAll('input[type="tel"]'), function (el) { if (el.__ddiSel && !el.__ddiMexeu && !cru(el).trim()) escolher(el, CODIGO[iso], iso); });
  };
  /* só os números, já com o código do país. "+351 912345678" -> 351912345678 · "(81) 99999-9999" -> 5581999999999 */
  window.ddiDigitos = function (v) {
    var t = String(v || "").trim(), d = soDig(t);
    if (!d) return "";
    if (t.charAt(0) === "+") return d;
    if (d.length === 10 || d.length === 11) return "55" + d;
    return d;
  };
})();
