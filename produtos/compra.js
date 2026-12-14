/* Caixa de compra das páginas de produto.
   - Quem já está logada (mesma aba da Área de Membros) só confirma.
   - "Já sou cliente": entra com e-mail e senha e o produto vai para a conta dela.
   - "Sou nova": cria o acesso; se os dados já forem de uma cliente, avisa "você já é cliente". */
(function () {
  var FUNCAO = SUPABASE_URL + "/functions/v1/loja";
  var ZAP = "558192864351";
  var caixa = document.getElementById("comprar");
  var PRODUTO = caixa.getAttribute("data-produto"), NOME = caixa.getAttribute("data-nome"), PRECO = caixa.getAttribute("data-preco");
  var SO_CLIENTE = caixa.getAttribute("data-so-cliente") === "1";   /* produto só para quem já tem conta */
  /* link pessoal de oferta (?oferta=...): mostra o preço especial da pessoa antes mesmo de ela entrar */
  var OFERTA = (new URLSearchParams(location.search).get("oferta") || "").replace(/[^0-9a-f-]/gi, "").slice(0, 36);
  try { if (OFERTA) sessionStorage.setItem("oferta_" + PRODUTO, OFERTA); else OFERTA = sessionStorage.getItem("oferta_" + PRODUTO) || ""; } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  var modo = "nova", sessao = null, eu = null;
  var aviso = $("cAviso"), botao = $("cBotao");
  var rotuloBotao = "Assinar agora · " + PRECO;
  /* planos dos testes (data-planos="1"): Anual e Mensal. O servidor diz os preços e se o mensal está disponível.
     [13/12] O vitalício saiu da oferta (Mapas, Ansiedade, Caráter, DISC e MPCC): o servidor não manda mais; o código fica só para o caso de voltar. */
  var COM_PLANOS = caixa.getAttribute("data-planos") === "1";
  var plano = "anual", planosInfo = null, rotuloAnual = rotuloBotao;
  var planoUrl = (new URLSearchParams(location.search).get("plano") || "").toLowerCase();
  var resumoEl = document.querySelector("#comprar .resumo-compra span"), resumoAnual = resumoEl ? resumoEl.innerHTML : "";
  var brl = function (c) { return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/,00$/, ""); };

  function chamar(corpo, token) {
    if (corpo.acao === "iniciar" && COM_PLANOS) corpo.plano = plano;
    var cab = { "Content-Type": "application/json" };
    if (token) cab.Authorization = "Bearer " + token;
    return fetch(FUNCAO, { method: "POST", headers: cab, body: JSON.stringify(corpo) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.__s = r.status; return j; }); });
  }
  function avisar(msg, ok) { aviso.textContent = msg || ""; aviso.classList.toggle("on", !!msg); aviso.classList.toggle("ok", !!ok); }
  /* [13/12] WhatsApp com DDI, igual ao Jogo: um campo só, sem a lista de países e sem a máscara do Brasil.
     Aceita +55, +1, +351, +46… com espaço, traço ou só números. Sem DDI: aviso na tela, sem apagar o que a pessoa escreveu.
     Vai para o servidor como "+" e os números; o servidor grava só os números, já com o DDI. */
  var SEM_DDI = "Coloque o DDI do seu país, por exemplo +55 para o Brasil.";
  function zapDdi(texto) {
    var t = String(texto || "").trim(), comMais = /^(\+|00)/.test(t), dig = t.replace(/\D/g, "");
    if (/^00/.test(t)) dig = dig.replace(/^00/, "");
    if (!dig) return { erro: "Escreva o seu WhatsApp com DDI e DDD. Exemplo: +55 81 99999-0000." };
    if (!comMais && dig.length >= 10 && dig.length <= 11) return { erro: SEM_DDI };
    var ok = dig.indexOf("55") === 0 ? (dig.length === 12 || dig.length === 13) : (comMais ? dig.length >= 8 && dig.length <= 15 : dig.length >= 12 && dig.length <= 15);
    if (!ok) return { erro: comMais || dig.length > 11 ? "Confira o número: DDI, DDD e número. Exemplo: +55 81 99999-0000." : SEM_DDI };
    return { numero: "+" + dig };
  }
  (function campoZap() {
    var el = $("cZap"); if (!el) return;
    el.setAttribute("data-sem-ddi", "");                       // a lista de países (teste/ddi.js) não entra neste campo
    if (el.__ddiSel) {                                          // se a lista já tiver entrado, tira
      var w = el.parentNode; w.parentNode.insertBefore(el, w); w.parentNode.removeChild(w);
      try { delete el.value; } catch (e) {} el.__ddiSel = null; el.style.flex = el.style.minWidth = el.style.width = "";
    }
    el.setAttribute("placeholder", "+55 81 99999-0000"); el.setAttribute("maxlength", "24");
    var rot = document.querySelector('label[for="cZap"]'); if (rot) rot.textContent = "WhatsApp com DDI e DDD";
  })();
  function ocupado(sim, txt) { botao.disabled = sim; botao.textContent = sim ? (txt || "Aguarde…") : rotuloBotao; }
  function mostrarAbas() { $("cAbas").hidden = SO_CLIENTE || plano === "upgrade" || !!sessao; }
  /* preço desta pessoa: se houver condição especial, mostra na caixa e no botão */
  function precoDaPessoa(token) {
    chamar({ acao: "preco", produto: PRODUTO, oferta: token ? "" : OFERTA }, token).then(function (j) {
      if (!j || !j.ok) return;
      if (token) { quemUpgrade = j.pode_upgrade ? "pode" : j.ja_vitalicio ? "ja" : "nao"; ajustarUpgrade(); }
      if (j.precisa_travas) avisar("Esta conta ainda não tem uma página de testes. Entre com a conta do seu teste ou fale com o Mauricio pelo WhatsApp.");
      if (!j.especial) return;
      var txt = (j.preco_centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + (j.anual ? "/ano" : "/mês");
      rotuloAnual = "Assinar agora · " + txt;
      if (plano === "anual") { rotuloBotao = rotuloAnual; if (!botao.disabled) botao.textContent = rotuloBotao; }
      var r = document.querySelector("#comprar .resumo-compra span"); if (r) { resumoAnual = "<s>" + PRECO + "</s> " + txt; if (plano === "anual") r.innerHTML = resumoAnual; }
      var e = $("cEspecial"); if (e) { e.textContent = "Condição especial para você: " + txt + "."; e.hidden = false; }
      /* troca o preço normal pelo especial nos outros lugares da página (topo, oferta e barra do celular) */
      var normal = (PRECO.match(/R\$\s?([\d.]+)(,\d{2})?/) || [])[1], valor = txt.replace(/\/(ano|mês)$/, "");
      if (normal) {
        var re = new RegExp("R\\$\\s?" + normal.replace(".", "\\.") + "(,00)?(?!\\d)", "g");
        document.querySelectorAll(".cta-linha small, #barra .btn, .preco-grande, .ancora .nossa").forEach(function (el) { el.innerHTML = el.innerHTML.replace(re, valor); });
        var pd = document.querySelector(".por-dia"); if (pd) pd.textContent = "Condição especial para você";
      }
      /* veio pelo link pessoal e ainda não entrou: abre "Já sou cliente" com o e-mail dela */
      if (!token && j.email && !sessao) {
        trocarModo("cliente"); $("cEmailCli").value = j.email;
        if (e) e.textContent = "Condição especial para você: " + txt + ". Entre com a sua senha para garantir.";
      }
    }).catch(function () {});
  }
  /* [upgrade] quem já tem o anual deste teste vira vitalício pagando só a diferença fixa (R$ 97), entrando com a própria conta */
  var quemUpgrade = "";   /* "" = não sabe (não entrou), "pode" = tem o anual, "ja" = já é vitalício, "nao" = não tem o anual */
  function ajustarUpgrade() {
    var op = document.querySelector('#cPlanos input[value="upgrade"]'); if (!op) return;
    op.closest("label").hidden = quemUpgrade === "nao" || quemUpgrade === "ja";
    if (quemUpgrade === "pode" && !/^(anual|vitalicio|mensal)$/.test(planoUrl)) aplicarPlano("upgrade");
    else if (op.closest("label").hidden && plano === "upgrade") aplicarPlano("anual");
  }
  function aplicarPlano(p) {
    var pi = planosInfo || {};
    var antes = plano;
    plano = (p === "vitalicio" && pi.vitalicio) || (p === "mensal" && pi.mensal) || (p === "upgrade" && pi.upgrade) ? p : "anual";
    if (plano === "upgrade") { rotuloBotao = "Virar vitalício · +\u00a0" + brl(pi.upgrade); if (resumoEl) resumoEl.textContent = "+\u00a0" + brl(pi.upgrade) + " · do anual para vitalício"; }
    else if (plano === "vitalicio") { rotuloBotao = "Comprar o vitalício · " + brl(pi.vitalicio.preco); if (resumoEl) resumoEl.textContent = brl(pi.vitalicio.preco) + " · vitalício"; }
    else if (plano === "mensal") { rotuloBotao = "Assinar o mensal · " + brl(pi.mensal.preco) + "/mês"; if (resumoEl) resumoEl.textContent = brl(pi.mensal.preco) + "/mês"; }
    else { rotuloBotao = rotuloAnual; if (resumoEl) resumoEl.innerHTML = resumoAnual; }
    var seguro = document.querySelector("#comprar .seguro");
    if (seguro) seguro.textContent = plano === "mensal" && pi.mapas && pi.mensal.cartao ? "🔒 Assinatura mensal pela InfinitePay · só cartão de crédito, cobrança automática"
      : plano === "mensal" && !pi.mapas ? "🔒 Assinatura mensal pela InfinitePay · débito automático no cartão" : "🔒 Pagamento seguro pela InfinitePay · Pix ou cartão";
    if ($("cNotaMensal")) $("cNotaMensal").hidden = plano !== "mensal";
    if ($("cNotaVit")) $("cNotaVit").hidden = plano !== "vitalicio";
    if ($("cNotaUp")) $("cNotaUp").hidden = plano !== "upgrade" || !!sessao;
    /* o upgrade só existe para quem já tem conta: abre "Já sou cliente" e esconde o cadastro novo */
    /* no upgrade, as dicas gerais da compra (montar a página, o teste novo entrar na página) não se aplicam */
    document.querySelectorAll('#cForm > p.dica, #cForm [data-so="cliente"] > p.dica').forEach(function (d) { d.hidden = plano === "upgrade"; });
    if (plano === "upgrade" && !sessao) trocarModo("cliente");
    else if (antes === "upgrade" && !sessao && !SO_CLIENTE) trocarModo("nova");
    mostrarAbas();
    if (!botao.disabled) botao.textContent = rotuloBotao;
    document.querySelectorAll("#cPlanos input").forEach(function (i) { i.checked = i.value === plano; });
  }
  function montarPlanos(pl) {
    if (!pl || (!pl.vitalicio && !pl.mensal) || $("cPlanos") || !resumoEl) return;
    planosInfo = pl;
    var v = pl.vitalicio;
    /* [fase 4] Mapas Ressignificar (pl.mapas): Anual e Mensal (1º mês agora, depois link por e-mail). [13/12] Sem vitalício. */
    if (pl.mapas) return montarPlanosMapas(pl);
    var h = '<div class="planos" id="cPlanos" role="radiogroup" aria-label="Escolha o plano">' +
      '<label class="plano"><input type="radio" name="cPlano" value="anual"><span><b>Anual</b><small>' + brl(pl.anual) + ' por ano · Pix ou cartão em até 12x</small></span></label>' +
      (v ? '<label class="plano"><input type="radio" name="cPlano" value="vitalicio"><span><b>Vitalício' + (v.promo ? ' <em>promoção</em>' : '') + '</b><small>' + brl(v.preco) + ' uma vez só, sem renovação · Pix ou cartão em até 12x</small>' +
        (v.promo && v.ate ? '<small class="prazo">Preço promocional até ' + v.ate + '. Depois, ' + brl(v.cheio) + '.</small>' : '') + '</span></label>' : '') +
      (pl.upgrade ? '<label class="plano"><input type="radio" name="cPlano" value="upgrade"><span><b>Já tenho o anual · virar vitalício</b><small>+&nbsp;' + brl(pl.upgrade) + ' uma vez só · a renovação anual é encerrada · Pix ou cartão</small></span></label>' : '') +
      (pl.mensal ? '<label class="plano"><input type="radio" name="cPlano" value="mensal"><span><b>Mensal no cartão</b><small>' + brl(pl.mensal.preco) + ' por mês · débito automático no cartão</small></span></label>' : '') +
      '</div><p class="dica nota-mensal" id="cNotaMensal" hidden>No mensal, a assinatura é feita na InfinitePay. Assim que ela aparecer para mim, eu libero o seu acesso e te aviso pelo WhatsApp.</p>' +
      (v ? '<p class="dica nota-mensal" id="cNotaVit" hidden>' + (v.promo && v.ate ? 'O vitalício sai por ' + brl(v.preco) + ' até ' + v.ate + '; depois, ' + brl(v.cheio) + '. ' : 'O vitalício sai por ' + brl(v.preco) + '. ') +
        (pl.upgrade ? 'Já tem o plano anual deste teste? Não precisa pagar o vitalício inteiro: escolha <b>Já tenho o anual</b> e pague só +&nbsp;' + brl(pl.upgrade) + ', em qualquer data.' : '') + '</p>' : '') +
      (pl.upgrade ? '<p class="dica nota-mensal" id="cNotaUp" hidden>Entre com o e-mail e a senha da conta onde está o seu plano anual. O valor do upgrade é fixo (+&nbsp;' + brl(pl.upgrade) + '), não muda com a promoção.</p>' : '');
    resumoEl.parentNode.insertAdjacentHTML("afterend", h);
    document.querySelectorAll("#cPlanos input").forEach(function (i) { i.addEventListener("change", function () { aplicarPlano(i.value); }); });
    aplicarPlano(planoUrl);
    if (quemUpgrade) ajustarUpgrade();
  }
  function montarPlanosMapas(pl) {
    /* [14/12] mensal só no cartão: quando o produto tem o plano criado no app da InfinitePay (pl.mensal.cartao), o mensal é assinatura no cartão, sem Pix */
    var cartao = !!pl.mensal.cartao;
    var h = '<div class="planos" id="cPlanos" role="radiogroup" aria-label="Escolha o plano">' +
      '<label class="plano"><input type="radio" name="cPlano" value="anual"><span><b>Anual</b><small>' + brl(pl.anual) + ' por ano · Pix ou cartão em até 12x</small></span></label>' +
      (cartao
        ? '<label class="plano"><input type="radio" name="cPlano" value="mensal"><span><b>Mensal no cartão</b><small>' + brl(pl.mensal.preco) + ' por mês · cobrança automática no cartão de crédito (não aceita Pix)</small></span></label>' +
          '</div><p class="dica nota-mensal" id="cNotaMensal" hidden>No mensal, a assinatura é feita no cartão de crédito, na InfinitePay, e a mensalidade é cobrada sozinha todo mês. Assim que a assinatura aparecer para mim, eu libero o seu acesso e te aviso pelo WhatsApp.</p>'
        : '<label class="plano"><input type="radio" name="cPlano" value="mensal"><span><b>Mensal</b><small>' + brl(pl.mensal.preco) + ' por mês · o 1º mês agora; depois, um link de pagamento por mês. Não é débito automático.</small></span></label>' +
          '</div><p class="dica nota-mensal" id="cNotaMensal" hidden>No mensal não tem cobrança automática no cartão: você paga o primeiro mês agora e, nos meses seguintes, recebe por e-mail o link de pagamento da mensalidade (Pix ou cartão). Se uma mensalidade ficar em atraso, o acesso é pausado até o pagamento.</p>');
    resumoEl.parentNode.insertAdjacentHTML("afterend", h);
    document.querySelectorAll("#cPlanos input").forEach(function (i) { i.addEventListener("change", function () { aplicarPlano(i.value); }); });
    aplicarPlano(planoUrl);
  }
  function carregarPlanos() {
    if (!COM_PLANOS) return;
    chamar({ acao: "preco", produto: PRODUTO }).then(function (j) { if (j && j.ok) montarPlanos(j.planos); }).catch(function () {});
  }
  function trocarModo(m) {
    modo = m;
    document.querySelectorAll("#cAbas button").forEach(function (b) { b.setAttribute("aria-selected", String(b.getAttribute("data-modo") === m)); });
    document.querySelectorAll("[data-so]").forEach(function (el) { el.hidden = el.getAttribute("data-so") !== m; });
    avisar("");
  }
  function mostrarJaCliente(j, emailDigitado) {
    $("cJaTxt").textContent = (j.por === "whatsapp" ? "Este WhatsApp já está na sua conta da Ressignificar" : "Este e-mail já está cadastrado na Ressignificar") +
      ". Entre com o seu e-mail (" + j.email_mascarado + ") e a sua senha: o produto entra direto na sua conta, sem criar outra.";
    $("cJaCliente").classList.add("on");
    $("cIrLogin").onclick = function () {
      $("cJaCliente").classList.remove("on"); trocarModo("cliente");
      if (j.por === "email" && emailDigitado) $("cEmailCli").value = emailDigitado;
      ($("cEmailCli").value ? $("cSenhaCli") : $("cEmailCli")).focus();
    };
    $("cJaCliente").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function irParaPagamento(j) {
    try { localStorage.setItem("loja_pedido_" + PRODUTO, j.token); } catch (e) {}
    ocupado(true, "Abrindo o pagamento…");
    location.href = j.url;
  }
  function tratar(j) {
    if (j.ja_cliente) { ocupado(false); mostrarJaCliente(j, $("cEmail").value.trim().toLowerCase()); return false; }
    if (j.ja_tem) {
      ocupado(false);
      $("cJaTem").hidden = false; $("cJaTemLink").href = j.destino; $("cForm").hidden = true; $("cAbas").hidden = true;
      if (j.ja_vitalicio) { var h3 = document.querySelector("#cJaTem h3"); if (h3) h3.textContent = "O seu acesso já é vitalício"; }
      return false;
    }
    if (!j.ok || !j.url) { ocupado(false); avisar(j.erro || "Não foi possível abrir o pagamento. Tente de novo."); return false; }
    return true;
  }

  /* checa e-mail e WhatsApp enquanto ela preenche o cadastro novo */
  var ultimaChecagem = "";
  function checar() {
    if (modo !== "nova" || sessao) return;
    var email = $("cEmail").value.trim().toLowerCase(), zap = $("cZap").value.trim();
    var zd = zapDdi(zap); if (zd.numero) zap = zd.numero;
    var chave = email + "|" + zap.replace(/\D/g, "");
    if (chave === ultimaChecagem || (!/@.+\./.test(email) && zap.replace(/\D/g, "").length < 10)) return;
    ultimaChecagem = chave;
    chamar({ acao: "checar", email: email, whatsapp: zap }).then(function (j) {
      if (j && j.cliente) mostrarJaCliente(j, email); else $("cJaCliente").classList.remove("on");
    }).catch(function () {});
  }
  $("cEmail").addEventListener("blur", checar);
  $("cZap").addEventListener("blur", checar);
  $("cZap").addEventListener("input", function () {   // aceita só números, +, espaço, traço e parênteses (sem máscara: o DDI fica como a pessoa escreveu)
    var limpo = this.value.replace(/[^\d+\s().-]/g, "");
    if (limpo !== this.value) this.value = limpo;
  });
  document.querySelectorAll("#cAbas button").forEach(function (b) { b.addEventListener("click", function () { trocarModo(b.getAttribute("data-modo")); }); });
  $("cEsqueci").href = "https://wa.me/" + ZAP + "?text=" + encodeURIComponent("Olá, Mauricio! Esqueci a senha da Área de Membros e quero assinar " + NOME + ".");

  /* visita da página (conta uma vez por dia por aparelho; com a conta, identifica quem entrou) */
  function registrarVisita() {
    try {
      var v = localStorage.getItem("rs_visitante");
      if (!v) { v = "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); localStorage.setItem("rs_visitante", v); }
      var origem = (new URLSearchParams(location.search).get("de") || "").slice(0, 40);
      supa().rpc("produto_visita", { p_chave: PRODUTO, p_visitante: v, p_origem: origem || null }).then(function () {}, function () {});
    } catch (e) {}
  }
  /* já logada nesta aba? */
  supa().auth.getSession().then(function (r) {
    sessao = r && r.data && r.data.session;
    registrarVisita();
    if (!sessao) { if (OFERTA) precoDaPessoa(null); return; }
    return supa().from("perfis").select("nome,email,ativo").eq("id", sessao.user.id).maybeSingle().then(function (rp) {
      eu = rp.data; if (!eu || !eu.ativo) { sessao = null; return; }
      $("cLogNome").textContent = eu.nome.split(" ")[0];
      $("cLogEmail").textContent = eu.email;
      $("cLogIni").textContent = eu.nome.trim().charAt(0).toUpperCase();
      $("cLogada").hidden = false; $("cAbas").hidden = true; $("cJaCliente").classList.remove("on");
      document.querySelectorAll("[data-so]").forEach(function (el) { el.hidden = true; });
      precoDaPessoa(sessao.access_token);
    });
  }).catch(function () {});
  $("cSair").addEventListener("click", function (ev) {
    ev.preventDefault();
    supa().auth.signOut().then(function () { sessao = null; quemUpgrade = ""; $("cLogada").hidden = true; trocarModo("cliente"); ajustarUpgrade(); aplicarPlano(plano); });
  });

  $("cForm").addEventListener("submit", function (ev) {
    ev.preventDefault(); avisar("");
    if (sessao) {
      ocupado(true, "Preparando o pagamento…");
      chamar({ acao: "iniciar", produto: PRODUTO, modo: "cliente", negocio: $("cNegocioCli") ? $("cNegocioCli").value : "" }, sessao.access_token)
        .then(function (j) { if (j.relogar) { sessao = null; $("cLogada").hidden = true; mostrarAbas(); trocarModo("cliente"); ocupado(false); avisar(j.erro); return; } if (tratar(j)) irParaPagamento(j); })
        .catch(function () { ocupado(false); avisar("Sem conexão. Confira a internet e tente de novo."); });
      return;
    }
    if (modo === "cliente") {
      var email = $("cEmailCli").value.trim().toLowerCase(), senha = $("cSenhaCli").value;
      if (!/@.+\./.test(email)) { avisar("Escreva o e-mail da sua conta."); $("cEmailCli").focus(); return; }
      if (!senha) { avisar("Escreva a sua senha."); $("cSenhaCli").focus(); return; }
      ocupado(true, "Entrando…");
      supa().auth.signInWithPassword({ email: email, password: senha }).then(function (r) {
        if (r.error || !r.data || !r.data.session) { ocupado(false); avisar(/Invalid login/i.test((r.error || {}).message || "") ? "E-mail ou senha incorretos." : "Não foi possível entrar agora. Tente de novo."); return; }
        sessao = r.data.session; registrarVisita(); ocupado(true, "Preparando o pagamento…");
        return chamar({ acao: "iniciar", produto: PRODUTO, modo: "cliente", negocio: $("cNegocioCli") ? $("cNegocioCli").value : "" }, sessao.access_token).then(function (j) { if (tratar(j)) irParaPagamento(j); });
      }).catch(function () { ocupado(false); avisar("Sem conexão. Confira a internet e tente de novo."); });
      return;
    }
    var corpo = { acao: "iniciar", produto: PRODUTO, modo: "nova", nome: $("cNome").value, email: $("cEmail").value.trim().toLowerCase(), whatsapp: $("cZap").value, senha: $("cSenha").value, negocio: $("cNegocio") ? $("cNegocio").value : "" };
    if (corpo.nome.trim().split(/\s+/).length < 2) { avisar("Escreva o seu nome e sobrenome."); $("cNome").focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(corpo.email)) { avisar("Confira o seu e-mail."); $("cEmail").focus(); return; }
    var zz = zapDdi(corpo.whatsapp);
    if (zz.erro) { avisar(zz.erro); $("cZap").focus(); return; }
    corpo.whatsapp = zz.numero;
    if (corpo.senha.length < 8) { avisar("Crie uma senha com pelo menos 8 caracteres."); $("cSenha").focus(); return; }
    ocupado(true, "Criando o seu acesso…");
    chamar(corpo).then(function (j) {
      if (!tratar(j)) return;
      ocupado(true, "Abrindo o pagamento…");
      /* já deixa a pessoa logada nesta aba: quando voltar do pagamento, cai direto na conta dela */
      return supa().auth.signInWithPassword({ email: corpo.email, password: corpo.senha }).catch(function () {}).then(function () { irParaPagamento(j); });
    }).catch(function () { ocupado(false); avisar("Sem conexão. Confira a internet e tente de novo."); });
  });

  trocarModo(SO_CLIENTE || /[?&]cliente=1/.test(location.search) ? "cliente" : "nova");
  mostrarAbas();
  ocupado(false);
  carregarPlanos();

  /* barra fixa no celular: aparece depois do topo e some quando a caixa de compra está na tela */
  var barra = document.getElementById("barra");
  if (barra && "IntersectionObserver" in window) {
    var heroFora = false, caixaVisivel = false;
    var atualizar = function () { barra.classList.toggle("on", heroFora && !caixaVisivel); };
    new IntersectionObserver(function (e) { heroFora = !e[0].isIntersecting; atualizar(); }).observe(document.querySelector(".hero"));
    new IntersectionObserver(function (e) { caixaVisivel = e[0].isIntersecting; atualizar(); }).observe(caixa);
  }
  document.addEventListener("click", function (ev) {
    var w = ev.target.closest && ev.target.closest("[data-wa]"); if (!w) return;
    ev.preventDefault(); window.open("https://wa.me/" + ZAP + "?text=" + encodeURIComponent(w.getAttribute("data-wa")), "_blank", "noopener");
  });
})();
