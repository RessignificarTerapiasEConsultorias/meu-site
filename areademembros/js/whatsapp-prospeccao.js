/* CRM · Prospecção B2B (Fase 3): abordagem humana, uma empresa por vez.
   Esta tela NÃO envia mensagem: abre o canal (Instagram, ligação, WhatsApp de outro aparelho) e registra o que a pessoa fez.
   As regras que valem (teto de 15 por dia, cruzamento, um retorno só) moram no banco: crm-prospeccao/migracao.sql.
   A tela conversa com uma "fonte de dados": no CRM é o Supabase; na prévia é window.ProspeccaoDados, com empresas inventadas. */
(function () {
  "use strict";
  var RAIOX = "https://ressignificarterapiaseconsultorias.com/raio-x-express/";
  var UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
  var CANAL = { instagram: "Instagram", telefone: "Ligação", whatsapp_externo: "WhatsApp de outro aparelho" };
  var STATUS = { novo: "Para abordar", abordado: "Abordada", respondeu: "Respondeu", descartado: "Descartada", promovido: "No CRM" };
  var EVENTO = { cadastro: "Cadastrada", abordagem: "Primeira abordagem", retorno: "Retorno", tentativa: "Ligou e não atendeu", resposta: "Respondeu", convite: "Convite gerado", proximo: "Próximo passo", descarte: "Descartada", reabertura: "Reaberta" };
  var MARCA = { saiu: "Saiu da lista", bloqueado: "Não enviar", nao_contatar: "Pediu para não ser contatada", cliente: "Já é cliente", contato: "Já é contato da Lia", repetida: "Já cadastrada", sem_telefone: "Sem telefone para conferir", livre: "Livre para abordar", invalido: "Telefone incompleto" };

  /* ---------- colar e entender: nome, telefone, site, @instagram, link do Google Maps, endereço ---------- */
  function soDigitos(t) { return String(t || "").replace(/\D/g, ""); }
  function entender(texto) {
    var r = {}, t = String(texto || "").replace(/\u200e|\u200f/g, "").replace(/\r/g, ""), m;
    function tira(re, fn) { t = t.replace(re, function () { var v = fn.apply(null, arguments); return v === false ? arguments[0] : "\n"; }); }
    tira(/(https?:\/\/)?(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.[a-z.]+|(www\.)?google\.[a-z.]+\/maps|share\.google|g\.co\/kgs)\S*/gi, function (u) {
      if (r.maps_url) return ""; r.maps_url = /^http/i.test(u) ? u.replace(/^http:/i, "https:") : "https://" + u;
      if ((m = u.match(/\/place\/([^/@?]+)/))) { try { r.empresa = decodeURIComponent(m[1].replace(/\+/g, " ")); } catch (e) { /* nome ilegível no link: fica sem */ } }
    });
    tira(/(https?:\/\/)?(api\.whatsapp\.com\/send\/?\?phone=|wa\.me\/)(\d{10,13})\S*/gi, function (u, a, b, n) { if (!r.telefone) r.telefone = n; });
    tira(/(https?:\/\/)?(www\.)?instagram\.com\/([a-z0-9._]{2,30})\S*/gi, function (u, a, b, n) { if (/^(p|reel|reels|explore|stories)$/i.test(n)) return ""; if (!r.instagram) r.instagram = n.toLowerCase(); });
    tira(/\S+@[a-z0-9-]+\.[a-z.]{2,}/gi, function () { return ""; });                                 // e-mail não é usado aqui
    tira(/(^|[\s(:])@([a-z0-9._]{2,30})/gi, function (u, a, n) { if (!r.instagram) r.instagram = n.toLowerCase().replace(/\.$/, ""); });
    tira(/\d{2}\.?\d{3}\.?\d{3}\/\d{4}-?\d{2}/g, function (n) { r.cnpj = soDigitos(n); });
    tira(/(^|\n)[^\n]*?((rua|r\.|av\.?|avenida|travessa|praça|pça\.?|rodovia|rod\.|estrada|alameda|al\.|largo)\s[^\n]+)/gi, function (u, a, e) {
      if (r.endereco) return false; r.endereco = e.trim().slice(0, 200);
      if ((m = e.match(/([A-Za-zÀ-ú' ]{3,40})\s*[-–,/]\s*([A-Z]{2})\b/)) && UFS.indexOf(m[2]) > -1) { r.cidade = m[1].trim(); r.uf = m[2]; }
    });
    tira(/(\+?55[\s.-]*)?\(?0?[1-9]\d\)?[\s.-]*9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)|0800[\s.-]?\d{3}[\s.-]?\d{4}/g, function (n) { if (!r.telefone) r.telefone = n.trim(); });
    tira(/(https?:\/\/|www\.)[^\s]+|(^|[\s:])([a-z0-9-]+\.)+(com|net|org|art|med|adv|eng|app|site|online|blog)(\.br)?(\/\S*)?(?=\s|$)/gi, function (u) { if (!r.site) { u = u.trim().replace(/^:/, "").trim(); r.site = /^http/i.test(u) ? u : "https://" + u; } });
    tira(/(^|\n)\s*([1-5][.,]\d)\s*(★+|estrelas)?\s*(\(([\d.]+)\))?/g, function (u, a, n, e, p, q) { r.nota_google = n.replace(",", "."); if (q) r.avaliacoes = soDigitos(q); });
    var linhas = t.split(/\n|\s[·|•]\s/).map(function (l) {
      return l.replace(/^\s*(nome|empresa|telefone|tel|fone|whats(app)?|site|instagram|insta|endereço|local|maps?|google maps|cidade|segmento|ramo)\s*:\s*/i, "").replace(/[·|•,;:\s-]+$/, "").replace(/^[·|•,;:\s-]+/, "").trim();
    }).filter(function (l) { return l.length > 1 && !/^(\(?[\d.]+\)?|aberto.*|fechado.*|abre às.*|rotas|salvar|compartilhar|ligar|site|cnpj|telefone|endereço|instagram)$/i.test(l); });
    linhas = linhas.filter(function (l) {
      var c = l.match(/^([A-Za-zÀ-ú' ]{3,40})\s*[-–/]\s*([A-Z]{2})$/); if (c && UFS.indexOf(c[2]) > -1) { r.cidade = r.cidade || c[1].trim(); r.uf = r.uf || c[2]; return false; } return true;
    });
    if (!r.empresa && linhas.length) r.empresa = linhas.shift().slice(0, 120);
    else if (r.empresa) linhas = linhas.filter(function (l) { return l.toLowerCase() !== r.empresa.toLowerCase(); });
    if (linhas.length && linhas[0].length <= 60) r.segmento = linhas[0];
    return r;
  }

  function foneBonito(n) {
    var d = String(n || ""); if (/^55\d{10,11}$/.test(d)) d = d.slice(2);
    if (d.length === 11 && d[0] !== "0") return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
    if (d.length === 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    if (d.length === 11) return d.slice(0, 4) + " " + d.slice(4, 7) + " " + d.slice(7);
    return d;
  }

  /* ---------- fonte de dados do CRM (Supabase) ---------- */
  function dadosDoBanco(P) {
    function rpc(nome, args) { return P.ler(P.supa().rpc(nome, args || {})); }
    return {
      placar: function () { return rpc("prospeccao_placar"); },
      lista: function () { return rpc("prospeccao_lista"); },
      conferir: function (x) { return rpc("prospeccao_conferir", { p_telefone: x.telefone || null, p_instagram: x.instagram || null, p_id: x.id || null }); },
      salvar: function (p) { return rpc("prospeccao_salvar", { p: p }); },
      abordar: function (id, canal, gancho, texto, resultado) { return rpc("prospeccao_abordar", { p_id: id, p_canal: canal, p_gancho: gancho, p_texto: texto || null, p_resultado: resultado || "feita" }); },
      anotar: function (id, tipo, texto, proximo) { return rpc("prospeccao_anotar", { p_id: id, p_tipo: tipo, p_texto: texto || null, p_proximo: proximo || null }); },
      descartar: function (id, motivo, nunca) { return rpc("prospeccao_descartar", { p_id: id, p_motivo: motivo, p_nao_contatar: !!nunca }); },
      convite: function (id) { return rpc("prospeccao_convite", { p_id: id }); }
    };
  }

  function iniciar() {
    var P = window.WaPainel, D = window.ProspeccaoDados || (P && dadosDoBanco(P)), raiz = document.querySelector('[data-painel="prospeccao"]');
    if (!D || !raiz) return;
    var esc = P ? P.esc : window.esc, aviso = P ? P.aviso : window.aviso;
    var lista = [], placar = { teto: 15, usadas: 0 }, aberta = null, filtro = "novo", busca = "", canalAberto = null, conferencia = null, espera = null, editando = null, rascunhos = {};
    var $ = function (id) { return raiz.querySelector("#" + id); };
    var ic = {
      instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/></svg>',
      telefone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h3l2 5-2.5 1.8a13 13 0 0 0 5.7 5.7L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/></svg>',
      whatsapp_externo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>'
    };

    raiz.innerHTML =
      '<div class="pp-topo">' +
        '<div class="cartao pp-dia"><div class="pp-dia-txt"><b id="ppUsadas"></b><span id="ppRestam"></span></div><div class="pp-regua" id="ppRegua" role="img"></div><p class="ajuda" id="ppRetornos"></p></div>' +
        '<div class="pp-regra"><p><b>A Lia não participa.</b> Quem fala é uma pessoa, uma empresa por vez. Nada é enviado desta tela, e nenhuma empresa daqui entra em disparo.</p><p id="ppConferidos"></p></div>' +
      '</div>' +
      '<div class="pp-barra"><div class="pp-filtros" id="ppFiltros" role="group" aria-label="Mostrar"></div>' +
        '<input id="ppBusca" type="search" placeholder="Buscar empresa, cidade ou segmento" aria-label="Buscar empresa"><button class="btn auto" type="button" id="ppNova">Adicionar empresa</button></div>' +
      '<div class="pp-corpo"><div class="pp-lista" id="ppLista"></div><div class="pp-ficha cartao" id="ppFicha"></div></div>' +
      '<dialog class="janela pp-janela" id="ppDlg" aria-labelledby="ppDlgT"><h2 id="ppDlgT">Adicionar empresa</h2>' +
        '<div class="pp-fonte" role="group" aria-label="De onde vem"><button type="button" class="wa-chip" aria-pressed="true" id="ppFonteM">Cadastro rápido</button><button type="button" class="wa-chip" aria-pressed="false" id="ppFonteG">Buscar no Google</button></div>' +
        '<form id="ppForm" class="f"><div id="ppColarBox"><label for="ppColar">Cole o que você tem</label><textarea id="ppColar" rows="4" placeholder="Nome, telefone, site, @instagram, endereço ou o link do Google Maps, na ordem que vier"></textarea><small id="ppEntendi">A tela separa cada coisa no campo certo. Você confere antes de salvar.</small></div>' +
          '<div class="pp-campos">' +
            campo("empresa", "Nome da empresa", "", 120, "largo") + campo("telefone", "Telefone com DDD", "tel", 30) + campo("instagram", "Instagram", "", 60) + campo("site", "Site", "url", 200) + campo("maps_url", "Link do Google Maps", "url", 500) +
            campo("segmento", "Segmento", "", 60) + campo("responsavel", "Com quem falar", "", 80) + campo("endereco", "Endereço", "", 200) + '<div class="pp-cid">' + campo("cidade", "Cidade", "", 80) + campo("uf", "UF", "", 2) + '</div></div>' +
          '<div class="acoes pp-rodape"><div class="pp-marca" id="ppConf" role="status" hidden></div><button class="btn auto" id="ppSalvar">Salvar e abrir a ficha</button><button class="btn auto contorno" type="button" data-fecha>Fechar</button></div></form>' +
        '<div id="ppGoogle" hidden><div class="pp-campos f"><div><label for="ppGs">Segmento</label><input id="ppGs" disabled placeholder="Clínica odontológica"></div><div><label for="ppGc">Cidade</label><input id="ppGc" disabled placeholder="Recife"></div><div><label for="ppGb">Bairro</label><input id="ppGb" disabled placeholder="Boa Viagem"></div></div>' +
          '<p class="ajuda">A busca automática entra na Fase 4. Ela vai trazer nome, telefone, site, nota e link do mapa para esta mesma lista, com o mesmo cruzamento e o mesmo teto por dia.</p><div class="acoes"><button class="btn auto" type="button" disabled>Buscar</button><button class="btn auto contorno" type="button" data-fecha>Fechar</button></div></div>' +
      '</dialog>';
    function campo(id, rot, tipo, max, cls) {
      return '<div class="' + (cls || "") + '"><label for="pp_' + id + '">' + rot + '</label><input id="pp_' + id + '" maxlength="' + max + '"' + (tipo === "tel" ? ' inputmode="tel"' : tipo === "url" ? ' inputmode="url"' : "") + ' autocomplete="off"></div>';
    }
    var CAMPOS = ["empresa", "telefone", "instagram", "site", "maps_url", "segmento", "responsavel", "cidade", "uf", "endereco"], extras = {},
      NOMES = { empresa: "nome", telefone: "telefone", instagram: "Instagram", site: "site", maps_url: "link do mapa", segmento: "segmento", cidade: "cidade", uf: "UF", endereco: "endereço" };

    /* ---------- apoio ---------- */
    function hoje() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function dia(iso) { if (!iso) return ""; var p = String(iso).slice(0, 10).split("-"); return p[2] + "/" + p[1]; }
    function quando(iso) { var d = new Date(iso); return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + " às " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
    function achar(id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return null; }
    function tem(e, tipo) { return (e.eventos || []).some(function (h) { return h.tipo === tipo; }); }
    function vencido(e) { return (e.status === "abordado" || e.status === "respondeu" || e.status === "novo") && e.proximo_em && e.proximo_em <= hoje(); }
    function barrada(e) { return e.nao_contatar || (e.cruzamento && e.cruzamento.acao === "bloqueia"); }
    function marca(x, curto) {
      if (!x) return ""; var c = x.acao === "bloqueia" ? "ruim" : x.acao === "avisa" ? "atencao" : "bom";
      return '<div class="pp-marca ' + c + '"><b>' + esc(MARCA[x.nivel] || "") + "</b>" + (curto ? "" : " " + esc(x.motivo || "")) + "</div>";
    }
    function copiar(texto, msg) {
      function velho() { var a = document.createElement("textarea"); a.value = texto; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) { /* sem cópia automática */ } a.remove(); aviso(ok ? msg : "Não consegui copiar. Selecione o texto e copie.", !ok); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(function () { aviso(msg); }, velho); else velho();
    }
    async function tentar(fn) { try { return await fn(); } catch (e) { if (P && P.falha) P.falha(e, "Não consegui concluir."); else aviso("Não consegui concluir.", true); return null; } }

    /* ---------- topo: teto do dia ---------- */
    function pintarTopo() {
      var u = placar.usadas, t = placar.teto, r = Math.max(0, t - u), g = "";
      $("ppUsadas").textContent = u + " de " + t + " abordagens hoje";
      $("ppRestam").textContent = r ? (r === 1 ? "Resta 1." : "Restam " + r + ".") + " Zera à meia-noite." : "Teto do dia atingido. Volta amanhã.";
      for (var i = 0; i < t; i++) g += '<i class="' + (i < u ? "on" : "") + '"></i>';
      $("ppRegua").innerHTML = g; $("ppRegua").setAttribute("aria-label", u + " de " + t + " abordagens feitas hoje"); $("ppRegua").classList.toggle("cheia", !r);
      var v = lista.filter(vencido).length;
      $("ppRetornos").textContent = v ? (v === 1 ? "1 empresa espera" : v + " empresas esperam") + " o seu próximo passo hoje." : "Nenhum retorno marcado para hoje.";
      $("ppConferidos").textContent = "Cada número é conferido com os " + Number(placar.contatos_conferidos || 0).toLocaleString("pt-BR") + " contatos atuais ao cadastrar e de novo na hora de abordar.";
    }

    /* ---------- lista ---------- */
    var FILTROS = [["novo", "Para abordar"], ["hoje", "Passo de hoje"], ["abordado", "Abordadas"], ["respondeu", "Responderam"], ["descartado", "Descartadas"], ["todas", "Todas"]];
    function passa(e, f) { return f === "todas" ? true : f === "hoje" ? vencido(e) : e.status === f; }
    function pintarLista() {
      $("ppFiltros").innerHTML = FILTROS.map(function (f) { return '<button type="button" class="wa-chip" data-f="' + f[0] + '" aria-pressed="' + (filtro === f[0]) + '">' + f[1] + " <b>" + lista.filter(function (e) { return passa(e, f[0]); }).length + "</b></button>"; }).join("");
      var b = busca.trim().toLowerCase(), v = lista.filter(function (e) { return passa(e, filtro) && (!b || [e.empresa, e.cidade, e.segmento, e.responsavel, e.bairro, e.instagram].join(" ").toLowerCase().indexOf(b) > -1); });
      $("ppLista").innerHTML = v.length ? v.map(function (e) {
        var c = [e.instagram && "Instagram", e.telefone && (e.telefone_tipo === "celular" ? "Celular" : e.telefone_tipo === "fixo" ? "Fixo" : "Central")].filter(Boolean).join(" · ");
        var x = barrada(e) ? { nivel: e.nao_contatar ? "nao_contatar" : e.cruzamento.nivel, acao: "bloqueia" } : e.cruzamento && e.cruzamento.acao === "avisa" ? e.cruzamento : null;
        return '<button type="button" class="pp-item' + (aberta === e.id ? " ativa" : "") + '" data-id="' + esc(e.id) + '"><span class="pp-l1"><b>' + esc(e.empresa) + "</b>" + (e.raiox === "concluido" ? '<span class="selo ok">Raio-X</span>' : "") + "</span>" +
          "<span>" + esc([e.segmento, e.cidade && e.cidade + (e.uf ? "/" + e.uf : "")].filter(Boolean).join(" · ") || "Sem segmento") + "</span>" +
          '<span class="pp-l3">' + esc(c || "Sem canal") + (e.proximo_em && e.status !== "descartado" ? ' · <em class="' + (vencido(e) ? "venceu" : "") + '">' + (e.proximo_em === hoje() ? "passo hoje" : "passo em " + dia(e.proximo_em)) + "</em>" : "") + "</span>" + (x ? marca(x, true) : "") + "</button>";
      }).join("") : '<p class="vazio">' + (b ? "Nada encontrado com essa busca." : filtro === "novo" ? "Nenhuma empresa esperando abordagem. Use “Adicionar empresa”." : "Nenhuma empresa aqui.") + "</p>";
    }

    /* ---------- ficha ---------- */
    function linkCanal(e, c) {
      if (c === "instagram") return e.instagram ? "https://ig.me/m/" + e.instagram : "";
      if (c === "telefone") return e.telefone ? "tel:" + (e.telefone_tipo === "central" ? e.telefone : "+" + e.telefone) : "";
      return e.telefone && e.telefone_tipo === "celular" ? "https://wa.me/" + e.telefone : "";
    }
    function motivoSemCanal(e, c) { return c === "instagram" ? "Sem Instagram" : c === "telefone" ? "Sem telefone" : e.telefone ? "Não é celular" : "Sem celular"; }
    function podeAbordar(e) {
      if (barrada(e)) return "Abordagem bloqueada: " + (e.nao_contatar ? "a empresa pediu para não ser contatada." : e.cruzamento.motivo);
      if (e.status === "descartado") return "Empresa descartada. Reabra para abordar.";
      if (e.status === "promovido") return "Já está no CRM. Continue pela conversa.";
      if (e.status === "respondeu") return "conversa";
      if (tem(e, "retorno")) return "A abordagem e o único retorno já foram feitos. Agora é esperar a resposta ou descartar.";
      if (placar.usadas >= placar.teto) return "As " + placar.teto + " abordagens de hoje já foram feitas. Os canais voltam amanhã.";
      return "";
    }
    function textoConvite(e, link) {
      return "Oi" + (e.responsavel ? ", " + e.responsavel.split(" ")[0] : "") + "! Aqui é o Mauricio Pinho, da Ressignificar. Preparei um Raio-X Express para empresas: são de 3 a 5 minutos e ele mostra um retrato rápido da " + e.empresa + ". Se fizer sentido para você, é por aqui: " + link;
    }
    function pintarFicha() {
      var e = achar(aberta), F = $("ppFicha");
      document.body.classList.toggle("pp-aberta", !!e);
      if (!e) { F.innerHTML = '<div class="pp-vazia"><b>Escolha uma empresa</b><p>A ficha mostra o cruzamento, os canais disponíveis, o convite do Raio-X e o histórico.</p></div>'; return; }
      var r = rascunhos[e.id] = rascunhos[e.id] || {}, trava = podeAbordar(e), conversa = trava === "conversa", segunda = e.status === "abordado", link = e.convite ? RAIOX + "?c=" + e.convite : "", h = "";
      if (r.gancho === undefined) r.gancho = e.gancho || "";
      h += '<button type="button" class="pp-voltar" data-a="voltar">‹ Empresas</button>';
      h += '<div class="pp-cab"><div><h2>' + esc(e.empresa) + '</h2><p>' + esc([e.responsavel && "Falar com " + e.responsavel, e.segmento, e.cidade && e.cidade + (e.uf ? "/" + e.uf : "")].filter(Boolean).join(" · ")) + '</p></div><span class="selo ' + (e.status === "respondeu" ? "ok" : e.status === "descartado" ? "off" : "") + '">' + STATUS[e.status] + "</span></div>";
      h += '<p class="pp-links">' + [e.site && '<a href="' + esc(e.site) + '" target="_blank" rel="noopener">Site</a>', e.maps_url && '<a href="' + esc(e.maps_url) + '" target="_blank" rel="noopener">Google Maps</a>', e.nota_google && "<span>Google " + String(e.nota_google).replace(".", ",") + (e.avaliacoes ? " (" + e.avaliacoes + " avaliações)" : "") + "</span>", e.endereco && "<span>" + esc(e.endereco) + "</span>", '<button type="button" data-a="editar">Editar dados</button>'].filter(Boolean).join("") + "</p>";
      if (e.cruzamento && !e.nao_contatar) h += marca(e.cruzamento) + (e.cruzamento.contato_id ? '<button type="button" class="btn peq contorno pp-conversa" data-a="conversa">Ver a conversa na Lia</button>' : "");
      if (e.nao_contatar) h += marca({ nivel: "nao_contatar", acao: "bloqueia", motivo: "É definitivo. O número também está na lista de não enviar da Lia." });

      h += '<section class="pp-sec"><h3>' + (conversa ? "Continuar a conversa" : segunda ? "Fazer o único retorno" : "Abordar") + "</h3>";
      if (!conversa) h += '<div class="f"><label for="ppGancho">Gancho: por que esta empresa</label><textarea id="ppGancho" rows="2" maxlength="400" placeholder="Em uma frase, o que você viu no site, no Instagram ou na cidade que justifica o contato"' + (trava ? " disabled" : "") + ">" + esc(r.gancho) + "</textarea></div>";
      if (trava && !conversa) h += '<p class="pp-trava">' + esc(trava) + "</p>";
      h += '<div class="pp-canais">' + ["instagram", "telefone", "whatsapp_externo"].map(function (c) {
        var u = linkCanal(e, c), fora = !u || (trava && !conversa), det = c === "instagram" ? (e.instagram ? "@" + e.instagram : "") : u ? foneBonito(e.telefone) : "";
        var miolo = ic[c] + "<span><b>" + (c === "instagram" ? "Mandar DM" : c === "telefone" ? "Ligar" : "WhatsApp em outro aparelho") + "</b><small>" + esc(u ? det : motivoSemCanal(e, c)) + "</small></span>";
        if (fora) return '<span class="pp-canal fora' + (c === "whatsapp_externo" ? " sec" : "") + '">' + miolo + "</span>";
        return c === "whatsapp_externo" ? '<button type="button" class="pp-canal sec" data-canal="' + c + '">' + miolo + "</button>" : '<a class="pp-canal" data-canal="' + c + '" href="' + esc(u) + '"' + (c === "instagram" ? ' target="_blank" rel="noopener"' : "") + ">" + miolo + "</a>";
      }).join("") + "</div>";
      if (canalAberto && (!trava || conversa)) h += registro(e, conversa);
      if (e.status === "abordado" || conversa) h += '<div class="acoes pp-ac"><button class="btn peq contorno" type="button" data-a="respondeu">' + (conversa ? "Anotar nova resposta" : "A empresa respondeu") + "</button></div>";
      if (r.caixa === "resposta") h += '<div class="pp-caixa f"><label for="ppResp">O que a empresa disse</label><textarea id="ppResp" rows="2" maxlength="600"></textarea><div class="acoes"><button class="btn peq" type="button" data-a="gravarResposta">Salvar resposta</button><button class="btn peq contorno" type="button" data-a="fecharCaixa">Cancelar</button></div></div>';
      h += "</section>";

      if (e.status !== "descartado" && !barrada(e)) {
        h += '<section class="pp-sec pp-raiox"><h3>Convite do Raio-X Express</h3>';
        if (!link) h += '<p class="ajuda">Gera um link só desta empresa. Quando ela preencher e aceitar, passa a existir a autorização para entrar no CRM (Fase 5).</p><div class="acoes"><button class="btn peq" type="button" data-a="convite">Gerar o convite</button></div>';
        else {
          if (r.convite === undefined) r.convite = textoConvite(e, link);
          h += '<p class="pp-rx ' + (e.raiox || "") + '">' + (e.raiox === "concluido" ? "A empresa concluiu o Raio-X. Na Fase 5, ela vai para o CRM com um toque." : e.raiox === "comecou" ? "A empresa começou a responder." : "Ainda não respondeu.") + "</p>";
          h += '<div class="pp-link"><code>' + esc(link) + '</code><button class="btn peq" type="button" data-a="copiarLink">Copiar link</button></div>';
          h += '<div class="f"><label for="ppConvite">Texto do convite</label><textarea id="ppConvite" rows="4">' + esc(r.convite) + '</textarea></div><div class="acoes"><button class="btn peq contorno" type="button" data-a="copiarConvite">Copiar texto com o link</button></div>';
        }
        h += "</section>";
        h += '<section class="pp-sec"><h3>Próximo passo</h3><div class="pp-prox f"><div><label for="ppPasso">O que fazer</label><input id="ppPasso" maxlength="160" value="' + esc(e.proximo_passo || "") + '"></div><div><label for="ppEm">Quando</label><input id="ppEm" type="date" min="' + hoje() + '" value="' + esc(e.proximo_em || "") + '"></div><button class="btn peq contorno" type="button" data-a="gravarPasso">Salvar</button></div></section>';
      }
      h += '<section class="pp-sec"><h3>Histórico</h3><ol class="pp-hist">' + (e.eventos || []).map(function (v) { return "<li><b>" + esc(EVENTO[v.tipo] || v.tipo) + (v.canal ? " · " + esc(CANAL[v.canal]) : "") + "</b><time>" + quando(v.em) + "</time>" + (v.texto ? "<p>" + esc(v.texto) + "</p>" : "") + "</li>"; }).join("") + "</ol></section>";
      if (e.status === "descartado") { if (!e.nao_contatar) h += '<div class="acoes"><button class="btn peq contorno" type="button" data-a="reabrir">Reabrir empresa</button></div>'; }
      else if (r.caixa === "descarte") h += '<div class="pp-caixa f"><label for="ppMotivo">Motivo</label><select id="ppMotivo"><option>Sem interesse</option><option>Fora do perfil</option><option>Contato errado ou empresa fechada</option><option value="nunca">Pediu para não ser contatada (definitivo)</option></select><small>“Pediu para não ser contatada” não tem volta e coloca o número na lista de não enviar da Lia.</small><div class="acoes"><button class="btn peq perigo" type="button" data-a="gravarDescarte">Descartar</button><button class="btn peq contorno" type="button" data-a="fecharCaixa">Cancelar</button></div></div>';
      else h += '<div class="acoes"><button class="btn peq perigo" type="button" data-a="descartar">Descartar empresa</button></div>';
      F.innerHTML = h;
    }
    function registro(e, conversa) {
      var c = canalAberto, h = '<div class="pp-registro" role="group" aria-label="Registrar o canal usado">';
      if (c === "whatsapp_externo") h += "<p>Use o seu WhatsApp pessoal ou comercial, em outro aparelho. <b>Nunca o número da Lia.</b></p><div class=\"pp-num\"><strong>" + esc(foneBonito(e.telefone)) + '</strong><button class="btn peq contorno" type="button" data-a="copiarNumero">Copiar número</button><a class="btn peq contorno" href="' + esc(linkCanal(e, c)) + '" target="_blank" rel="noopener">Abrir o WhatsApp daqui</a></div>';
      if (conversa) return h + '<p class="ajuda">A empresa já respondeu: esta conversa não conta no teto do dia.</p><div class="acoes"><button class="btn peq contorno" type="button" data-a="cancelarCanal">Fechar</button></div></div>';
      h += "<p><b>" + (c === "telefone" ? "Como foi a ligação?" : "Você mandou a mensagem pelo " + CANAL[c] + "?") + "</b> Só conta no teto quando você registra.</p>";
      h += '<div class="f"><label for="ppFala">O que você disse <span class="vazio">(opcional)</span></label><input id="ppFala" maxlength="600"></div><div class="acoes"><button class="btn peq" type="button" data-a="feita">' + (c === "telefone" ? "Falei com a empresa" : "Sim, registrar") + "</button>" + (c === "telefone" ? '<button class="btn peq contorno" type="button" data-a="naoAtendeu">Não atendeu</button>' : "") + '<button class="btn peq contorno" type="button" data-a="cancelarCanal">' + (c === "telefone" ? "Não liguei" : "Não mandei") + "</button></div></div>";
      return h;
    }

    async function recarregar() {
      var r = await tentar(function () { return Promise.all([D.lista(), D.placar()]); }); if (!r) return;
      lista = r[0] || []; placar = r[1] || placar; pintarTopo(); pintarLista(); pintarFicha();
    }
    async function fazer(fn, msg) { var r = await tentar(fn); if (!r) return false; if (!r.ok) { aviso(r.erro || "Não consegui concluir.", true); await recarregar(); return false; } if (msg) aviso(typeof msg === "function" ? msg(r) : msg); return r; }

    raiz.addEventListener("input", function (ev) {
      var e = achar(aberta), id = ev.target.id;
      if (id === "ppGancho" && e) rascunhos[e.id].gancho = ev.target.value;
      if (id === "ppConvite" && e) rascunhos[e.id].convite = ev.target.value;
      if (id === "ppBusca") { busca = ev.target.value; pintarLista(); }
    });
    raiz.addEventListener("click", async function (ev) {
      var f = ev.target.closest("[data-f]"); if (f) { filtro = f.dataset.f; pintarLista(); return; }
      var it = ev.target.closest(".pp-item"); if (it) { aberta = it.dataset.id; canalAberto = null; pintarLista(); pintarFicha(); $("ppFicha").scrollTop = 0; return; }
      var e = achar(aberta); if (!e) return;
      var r = rascunhos[e.id], c = ev.target.closest("[data-canal]");
      if (c) {
        if (e.status !== "respondeu" && (r.gancho || "").trim().length < 10) { ev.preventDefault(); aviso("Escreva o gancho antes: por que esta empresa, em uma frase.", true); $("ppGancho").focus(); return; }
        canalAberto = c.dataset.canal; setTimeout(function () { pintarFicha(); var g = raiz.querySelector(".pp-registro"); if (g) g.scrollIntoView({ block: "nearest" }); }, 0); return;   // o link abre sozinho; a ficha já fica pronta para registrar
      }
      var b = ev.target.closest("[data-a]"); if (!b) return; var a = b.dataset.a, x;
      if (a === "voltar") { aberta = null; pintarLista(); pintarFicha(); }
      else if (a === "editar") abrirForm(e);
      else if (a === "conversa") { if (P && P.abrirConversaDe) P.abrirConversaDe(e.cruzamento.contato_id); else aviso("No CRM, este botão abre a conversa da pessoa na Lia."); }
      else if (a === "cancelarCanal") { canalAberto = null; pintarFicha(); }
      else if (a === "copiarNumero") copiar(foneBonito(e.telefone), "Número copiado.");
      else if (a === "feita" || a === "naoAtendeu") {
        b.disabled = true; x = $("ppFala").value; var canal = canalAberto;
        if (await fazer(function () { return D.abordar(e.id, canal, r.gancho, x, a === "feita" ? "feita" : "nao_atendeu"); }, function (k) { return "Registrado. " + k.usadas + " de " + k.teto + " hoje."; })) { canalAberto = null; filtro = filtro === "novo" && a === "feita" ? "abordado" : filtro; await recarregar(); }
      }
      else if (a === "respondeu") { r.caixa = "resposta"; pintarFicha(); $("ppResp").focus(); }
      else if (a === "gravarResposta") { x = $("ppResp").value; if (!x.trim()) return aviso("Escreva o que a empresa disse.", true); if (await fazer(function () { return D.anotar(e.id, "resposta", x); }, "Resposta anotada.")) { r.caixa = null; canalAberto = null; filtro = "respondeu"; await recarregar(); } }
      else if (a === "convite") { b.disabled = true; if (await fazer(function () { return D.convite(e.id); }, "Convite gerado.")) await recarregar(); }
      else if (a === "copiarLink") copiar(RAIOX + "?c=" + e.convite, "Link do Raio-X copiado.");
      else if (a === "copiarConvite") copiar($("ppConvite").value, "Convite copiado.");
      else if (a === "gravarPasso") { x = [$("ppPasso").value, $("ppEm").value]; if (await fazer(function () { return D.anotar(e.id, "proximo", x[0], x[1]); }, "Próximo passo salvo.")) await recarregar(); }
      else if (a === "descartar") { r.caixa = "descarte"; pintarFicha(); $("ppMotivo").focus(); }
      else if (a === "gravarDescarte") { x = $("ppMotivo").value; if (await fazer(function () { return D.descartar(e.id, x === "nunca" ? "A empresa pediu" : x, x === "nunca"); }, "Empresa descartada.")) { r.caixa = null; filtro = "descartado"; await recarregar(); } }
      else if (a === "reabrir") { if (await fazer(function () { return D.anotar(e.id, "reabertura"); }, "Empresa reaberta.")) { filtro = "todas"; await recarregar(); } }
      else if (a === "fecharCaixa") { r.caixa = null; pintarFicha(); }
    });

    /* ---------- cadastro rápido ---------- */
    var dlg = $("ppDlg");
    function abrirForm(e) {
      editando = e || null; extras = {}; conferencia = null; $("ppConf").hidden = true; $("ppColar").value = ""; $("ppColarBox").hidden = !!e; fonte(false);
      $("ppEntendi").textContent = "A tela separa cada coisa no campo certo. Você confere antes de salvar.";
      $("ppDlgT").textContent = e ? "Editar dados" : "Adicionar empresa"; raiz.querySelector(".pp-fonte").hidden = !!e; $("ppSalvar").textContent = e ? "Salvar" : "Salvar e abrir a ficha";
      CAMPOS.forEach(function (k) { $("pp_" + k).value = e ? (k === "telefone" ? foneBonito(e[k]) : e[k] || "") : ""; });
      dlg.showModal(); (e ? $("pp_empresa") : $("ppColar")).focus();
    }
    function fonte(google) { $("ppForm").hidden = google; $("ppGoogle").hidden = !google; $("ppFonteM").setAttribute("aria-pressed", !google); $("ppFonteG").setAttribute("aria-pressed", google); }
    $("ppNova").addEventListener("click", function () { abrirForm(); });
    $("ppFonteM").addEventListener("click", function () { fonte(false); }); $("ppFonteG").addEventListener("click", function () { fonte(true); });
    dlg.addEventListener("click", function (ev) { if (ev.target.closest("[data-fecha]")) dlg.close(); });
    $("ppColar").addEventListener("input", function () {
      var r = entender(this.value), n = [];
      CAMPOS.forEach(function (k) { if (r[k] !== undefined) { $("pp_" + k).value = k === "telefone" ? foneBonito(soDigitos(r[k])) : r[k]; n.push(NOMES[k]); } });
      extras = { nota_google: r.nota_google, avaliacoes: r.avaliacoes, cnpj: r.cnpj };
      $("ppEntendi").textContent = n.length ? "Encontrei: " + n.join(", ") + ". Confira abaixo." : "A tela separa cada coisa no campo certo. Você confere antes de salvar."; conferirDepois();
    });
    $("ppForm").addEventListener("input", function (ev) { if (ev.target.id === "pp_telefone" || ev.target.id === "pp_instagram") conferirDepois(); });
    function insta(v) { return String(v || "").trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//, "").replace(/^@/, "").replace(/[/?].*$/, ""); }
    function conferirDepois() { clearTimeout(espera); espera = setTimeout(conferir, 250); }
    async function conferir() {
      var t = $("pp_telefone").value, i = insta($("pp_instagram").value), k = $("ppConf"); conferencia = null; $("ppSalvar").disabled = false;
      if (soDigitos(t).length < 8 && !i) { k.hidden = true; return; }
      var r = await tentar(function () { return D.conferir({ telefone: t, instagram: i, id: editando && editando.id }); }); if (!r) return;
      conferencia = r; k.hidden = false; k.className = "pp-marca " + (r.acao === "bloqueia" ? "ruim" : r.acao === "avisa" ? "atencao" : "bom"); k.innerHTML = "<b>" + esc(MARCA[r.nivel] || "") + "</b> " + esc(r.motivo || ""); $("ppSalvar").disabled = r.acao === "bloqueia";
    }
    $("ppForm").addEventListener("submit", async function (ev) {
      ev.preventDefault(); var p = {}; CAMPOS.forEach(function (k) { p[k] = $("pp_" + k).value.trim(); });
      p.instagram = insta(p.instagram); if (p.site && !/^https?:\/\//i.test(p.site)) p.site = "https://" + p.site; if (p.maps_url && !/^https?:\/\//i.test(p.maps_url)) p.maps_url = "https://" + p.maps_url;
      if (editando) { p.id = editando.id; p.gancho = editando.gancho || ""; } else { p.fonte = "manual"; Object.keys(extras).forEach(function (k) { if (extras[k]) p[k] = extras[k]; }); }
      var b = $("ppSalvar"); b.disabled = true; var r = await fazer(function () { return D.salvar(p); }, editando ? "Dados salvos." : "Empresa salva."); b.disabled = false;
      if (r) { if (!editando) { filtro = "novo"; busca = ""; $("ppBusca").value = ""; } aberta = r.id; canalAberto = null; dlg.close(); await recarregar(); }
    });

    window.WaProspeccao = { abrir: recarregar, novo: abrirForm, estado: function () { return { aberta: aberta, filtro: filtro }; }, ir: function (id, f) { aberta = id; filtro = f || filtro; canalAberto = null; return recarregar(); } };
    if (window.ProspeccaoDados) recarregar();
  }
  window.ProspeccaoEntender = entender; window.ProspeccaoFone = foneBonito;
  if (window.WaPainel || window.ProspeccaoDados) iniciar(); else document.addEventListener("wa-painel-pronto", iniciar, { once: true });
})();
