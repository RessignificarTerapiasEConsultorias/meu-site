/* DDI (código do país) nos campos de WhatsApp — igual ao Jogo do Empreendedor.
   - Todo <input type="tel"> ganha, ao lado, a caixa do país: aparece "🇧🇷 +55" (Brasil é o padrão) e, ao tocar,
     abre a lista com TODOS os países. Para quem é do Brasil nada muda: é só digitar DDD e número.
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
  /* Brasil primeiro; depois todos em ordem alfabética */
  var LISTA = PAISES.map(function (p) { return { iso: p[0], ddi: p[1], nome: nomeDe(p[0]) }; })
    .sort(function (a, b) { return (a.iso === "BR" ? -1 : b.iso === "BR" ? 1 : 0) || a.nome.localeCompare(b.nome, "pt-BR"); });
  var mascaraBR = function (d) {
    d = soDig(d).slice(0, 11); if (!d) return "";
    if (d.length <= 2) return "(" + d; if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    var m = d.length > 10 ? 7 : 6; return "(" + d.slice(0, 2) + ") " + d.slice(2, m) + "-" + d.slice(m);
  };
  /* número do Brasil sem o 55 repetido (ex.: "+55 55 81 99999-0000" do preenchimento automático) e com a máscara */
  var numBR = function (v) { var d = soDig(v); while (d.length > 11 && d.indexOf("55") === 0) d = d.slice(2); return mascaraBR(d); };

  if (!document.getElementById("ddi-estilo")) {
    var st = document.createElement("style"); st.id = "ddi-estilo";
    st.textContent = ".ddi-wrap{display:flex;gap:8px;align-items:stretch;width:100%}.ddi-caixa{position:relative;flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:0 26px 0 12px;white-space:nowrap;box-sizing:border-box;font-weight:600;background-repeat:no-repeat}" +
      ".ddi-caixa::after{content:'';position:absolute;right:11px;top:50%;width:7px;height:7px;margin-top:-5px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);opacity:.6}" +
      ".ddi-caixa .ddi-b{font-size:1.2em;line-height:1}.ddi-caixa select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px;border:0;margin:0}" +
      ".ddi-caixa:focus-within{outline:3px solid rgba(201,162,75,.55);outline-offset:2px}";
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

  var PADRAO = "BR";
  var SEM_ZERO = ["39", "378", "379", "225"];   // países em que o 0 da frente faz parte do número (Itália, San Marino, Vaticano, Costa do Marfim)   // o país que já vem marcado (os Mapas trocam pelo país do idioma: ddiPadrao)
  function ddiAtivar(el) {
    if (!el || el.__ddiSel || el.hasAttribute("data-sem-ddi") || !el.parentNode) return;
    var cs = getComputedStyle(el);
    if (el.maxLength > 0 && el.maxLength < 24) el.maxLength = 24;
    var wrap = document.createElement("div"); wrap.className = "ddi-wrap";
    var cx = document.createElement("div"); cx.className = "ddi-caixa";
    cx.innerHTML = '<span class="ddi-b" aria-hidden="true"></span><span class="ddi-c" aria-hidden="true"></span>';
    cx.style.minHeight = (cs.minHeight && cs.minHeight !== "0px" && cs.minHeight !== "auto") ? cs.minHeight : cs.height;
    cx.style.border = cs.border; cx.style.borderRadius = cs.borderRadius; cx.style.backgroundColor = cs.backgroundColor;
    cx.style.color = cs.color; cx.style.fontFamily = cs.fontFamily; cx.style.fontSize = cs.fontSize;
    var sel = document.createElement("select"); sel.setAttribute("aria-label", "País do WhatsApp (código do país)");
    LISTA.forEach(function (p) { var o = document.createElement("option"); o.value = p.iso; o.textContent = bandeira(p.iso) + " " + p.nome + " (+" + p.ddi + ")"; sel.appendChild(o); });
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
    sel.addEventListener("change", function () {
      var iso = sel.value, antes = cru(el); el.__ddiMexeu = true;
      escolher(el, CODIGO[iso] || "55", iso);
      setCru(el, el.dataset.ddi === "55" ? numBR(antes) : soDig(antes));
      el.dispatchEvent(new Event("input", { bubbles: true })); el.focus();
    });
  }

  /* número colado ou preenchido pelo navegador: "+código" escolhe o país; no Brasil, tira o 55 repetido (antes das máscaras do campo) */
  document.addEventListener("input", function (e) {
    var el = e.target; if (!el || !el.__ddiSel) return;
    var bruto = cru(el), s = separar(bruto);
    if (s) { escolher(el, s.ddi); setCru(el, s.ddi === "55" ? numBR(s.num) : s.num); return; }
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
  /* nomes dos países no idioma da pessoa (os Mapas em sueco mostram "Sverige", "Brasilien"…); o país marcado vem primeiro */
  window.ddiIdioma = function (loc) {
    var dn = null; try { dn = new Intl.DisplayNames([loc || "pt-BR"], { type: "region" }); } catch (e) {}
    LISTA.forEach(function (p) { try { p.nome = (dn && dn.of(p.iso)) || p.nome; } catch (e) {} });
    var pri = loc && loc !== "pt-BR" ? PADRAO : "BR";
    LISTA.sort(function (a, b) { return (a.iso === pri ? -1 : b.iso === pri ? 1 : 0) || a.nome.localeCompare(b.nome, loc || "pt-BR"); });
    Array.prototype.forEach.call(document.querySelectorAll('input[type="tel"]'), function (el) {
      var sel = el.__ddiSel; if (!sel) return; var v = sel.value; sel.innerHTML = "";
      LISTA.forEach(function (p) { var o = document.createElement("option"); o.value = p.iso; o.textContent = bandeira(p.iso) + " " + p.nome + " (+" + p.ddi + ")"; sel.appendChild(o); });
      sel.value = v; atualizaDica(el);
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
