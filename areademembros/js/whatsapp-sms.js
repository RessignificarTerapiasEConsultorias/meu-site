/* CRM · SMS (GTI SMS). Cartão "SMS" na Configuração e o botão "Mandar SMS" na conversa.
   A chave da GTI vai direto para o servidor (função crm-sms) e nunca volta para a tela. */
(function () {
  "use strict";
  function iniciar() {
    var P = window.WaPainel; if (!P) return;
    var $ = P.$, esc = P.esc, supa = P.supa, aviso = P.aviso;
    var H = document.documentElement, cfg = null;

    /* mesmo tratamento do servidor: sem acento, sem emoji, até 160 letras */
    var PERMITIDO = /[A-Za-z0-9 \n.,;:!?()'"/+\-_%&*#=@$<>]/;
    function textoSms(t) {
      var s = String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[“”«»]/g, '"').replace(/[‘’´`]/g, "'").replace(/[–—]/g, "-").replace(/…/g, "...")
        .replace(/º/g, "o").replace(/ª/g, "a").replace(/\r/g, "").replace(/\t/g, " ");
      var out = ""; Array.from(s).forEach(function (ch) { if (PERMITIDO.test(ch)) out += ch; });
      return out.replace(/[ ]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    }
    function comAssinatura(t) {
      var a = textoSms(cfg && cfg.assinatura || "");
      if (!a) return t;
      return t.toLowerCase().indexOf(a.toLowerCase()) === 0 ? t : a + ": " + t;
    }
    async function fn(corpo) { return P.wa(corpo, "crm-sms"); }

    /* ---------- cartão da Configuração ---------- */
    function algumAtivo() { return !!(cfg && (cfg.ativo || cfg.android_ativo)); }
    /* escolha da instância: só aparece quando as duas estão ligadas; senão, vai pela que estiver ligada */
    function ajustarEscolha(sel) {
      var g = !!(cfg && cfg.ativo), a = !!(cfg && cfg.android_ativo);
      Array.prototype.forEach.call(sel.options, function (o) { o.disabled = (o.value === "gti" && !g) || (o.value === "android" && !a); });
      if (sel.selectedOptions[0] && sel.selectedOptions[0].disabled || !sel.value) sel.value = g && a ? (cfg.padrao || "gti") : a ? "android" : "gti";
      return g && a;
    }
    function pintar() {
      var c = cfg || {};
      H.dataset.sms = algumAtivo() ? "on" : "off";
      var as = $("smsAndSitu");
      as.className = "selo " + (c.android_ativo ? "ok" : c.android_configurado ? "pendente" : "");
      as.textContent = c.android_ativo ? "Ligado" + (c.android_respostas ? " · respostas chegando aqui" : "") : c.android_configurado ? "Login salvo, desligado" : "Desligado";
      $("smsAndInfo").textContent = c.android_configurado ? "Login salvo no servidor" + (c.android_respostas ? " e respostas ligadas." : ", mas o aviso de respostas não foi criado: salve de novo.") + " Para trocar, cole novos dados." : "Usuário, senha e chave ficam só no servidor.";
      $("smsAndLimite").value = c.android_limite_dia || 100;
      $("smsAndAtivo").checked = !!c.android_ativo;
      $("smsPadrao").value = c.padrao || "gti";
      ajustarEscolha($("smsTesteProv")); ajustarEscolha($("sdProv")); ajustarIntervalo();
      var situ = $("smsSitu");
      situ.className = "selo " + (c.ativo ? "ok" : c.token_configurado ? "pendente" : "");
      situ.textContent = c.ativo ? "Ligado" + (c.saldo != null ? " · " + Number(c.saldo).toLocaleString("pt-BR") + " créditos" : "") : c.token_configurado ? "Chave salva, desligado" : "Desligado";
      $("smsTokenInfo").textContent = c.token_configurado ? "Chave salva no servidor. Para trocar, cole uma nova." : "Fica guardada só no servidor. Depois de salva, nem você vê de novo.";
      $("smsAssin").value = c.assinatura || "";
      $("smsLimite").value = c.limite_dia || 300;
      $("smsHi").value = c.hora_inicio != null ? c.hora_inicio : 8;
      $("smsHf").value = c.hora_fim != null ? c.hora_fim : 20;
      $("smsAtivo").checked = !!c.ativo;
      if (c.ultimo_erro) $("smsRes").textContent = "Último aviso da GTI: " + c.ultimo_erro;
    }
    /* pacote de créditos da GTI: o SMS não renova por mês, então a barra mostra quanto do pacote comprado já foi usado */
    async function pacote() {
      var r; try { r = await P.ler(supa().rpc("crm_sms_pacote")); } catch (e) { return; }
      if (!r || (!r.comprados && !r.usados && r.saldo == null)) { $("smsPacote").hidden = !(r && r.dono); if (r && r.dono) { $("smsPacTxt").textContent = "Informe o pacote"; $("smsPacInfo").textContent = "Diga quantos créditos você comprou para acompanhar o uso."; } return; }
      $("smsPacote").hidden = false;
      var usados = Number(r.usados || 0), comp = Number(r.comprados || 0), pct = comp ? Math.min(100, usados * 100 / comp) : 0, n = function (v) { return Number(v || 0).toLocaleString("pt-BR"); };
      var desde = String(r.desde || "").slice(0, 10).split("-");
      $("smsPacTxt").textContent = comp ? n(usados) + " de " + n(comp) + " (" + Math.round(pct) + "%)" : n(usados) + " usados";
      $("smsPacBarra").style.width = (comp ? Math.max(pct, usados ? 1 : 0) : 0) + "%";
      $("smsPacBarraBox").setAttribute("aria-valuenow", String(Math.round(pct)));
      $("smsPacBarra").style.background = pct >= 90 ? "var(--c-erro)" : pct >= 70 ? "#d97706" : "";
      $("smsPacInfo").textContent = (desde.length === 3 ? "Desde " + desde[2] + "/" + desde[1] + ". " : "") + (comp ? "Faltam " + n(Math.max(0, comp - usados)) + " créditos. " : "")
        + (r.saldo != null ? "Saldo informado pela GTI: " + n(r.saldo) + " (é o número oficial). " : "") + "Gasto: cerca de R$ " + (usados * Number(r.preco || 0.065)).toFixed(2).replace(".", ",") + ".";
      $("smsPacEdit").hidden = !r.dono; $("smsPacSalvar").closest(".acoes").hidden = !r.dono;
      if (document.activeElement !== $("smsPacCred")) $("smsPacCred").value = comp || "";
      if (document.activeElement !== $("smsPacDesde")) $("smsPacDesde").value = String(r.desde || "").slice(0, 10);
      if (document.activeElement !== $("smsPacPreco")) $("smsPacPreco").value = Number(r.preco || 0.065);
    }
    $("smsPacSalvar").addEventListener("click", async function () {
      var c = Number($("smsPacCred").value), p = Number($("smsPacPreco").value);
      if (!(c >= 1) || !(p > 0)) return aviso("Preencha os créditos comprados e o preço de cada SMS.", true);
      try { var r = await P.ler(supa().rpc("crm_sms_pacote_salvar", { p_creditos: Math.round(c), p_preco: p, p_desde: $("smsPacDesde").value || null })); if (r && r.ok === false) return aviso(r.erro, true); aviso("Pacote salvo."); await pacote(); } catch (e) { P.falha(e); }
    });
    async function carregar() {
      try { var r = await supa().from("crm_sms_config").select("*").limit(1).maybeSingle(); cfg = r.data || {}; }
      catch (e) { cfg = {}; }
      pintar(); pacote();
    }
    $("smsSalvar").addEventListener("click", async function () {
      var b = this; b.disabled = true; $("smsRes").textContent = "Salvando...";
      try {
        var corpo = { acao: "salvar_config", assinatura: $("smsAssin").value, limite_dia: Number($("smsLimite").value),
          hora_inicio: Number($("smsHi").value), hora_fim: Number($("smsHf").value), ativo: $("smsAtivo").checked,
          android_ativo: $("smsAndAtivo").checked, android_limite_dia: Number($("smsAndLimite").value), padrao: $("smsPadrao").value };
        var tk = $("smsToken").value.trim(); if (tk) corpo.token = tk;
        var au = $("smsAndUser").value.trim(), asn = $("smsAndSenha").value.trim(), ak = $("smsAndChave").value.trim();
        if (au || asn) { corpo.android_usuario = au; corpo.android_senha = asn; }
        if (ak) corpo.android_chave = ak;
        var r = await fn(corpo);
        if (!r.ok) { $("smsRes").textContent = r.erro || "Não deu certo."; aviso(r.erro || "Não deu certo.", true); return; }
        $("smsToken").value = ""; $("smsAndUser").value = ""; $("smsAndSenha").value = ""; $("smsAndChave").value = ""; await carregar(); lista();
        $("smsRes").textContent = "Salvo." + (tk ? " A GTI aceitou a chave." : "") + (au ? " O app do celular aceitou o login" + (r.android_respostas ? " e as respostas vão chegar aqui." : ", mas não consegui ligar as respostas.") : "") + (r.saldo != null ? " Saldo da GTI: " + Number(r.saldo).toLocaleString("pt-BR") + " créditos." : "");
        aviso("SMS salvo.");
      } finally { b.disabled = false; }
    });
    $("smsSaldoBtn").addEventListener("click", async function () {
      var r = await fn({ acao: "saldo" });
      $("smsRes").textContent = r.ok ? "Saldo na GTI: " + (r.saldo != null ? Number(r.saldo).toLocaleString("pt-BR") + " créditos." : "não informado.") : (r.erro || "Não consegui ver o saldo.");
      if (r.ok) await carregar();
    });
    $("smsTesteBtn").addEventListener("click", async function () {
      var fone = $("smsTesteFone").value.trim();
      if (String(fone).replace(/\D/g, "").length < 10) return aviso("Escreva o seu celular com DDD.", true);
      var prov = $("smsTesteProv").value;
      if (!confirm("Mandar 1 SMS de teste para " + fone + (prov === "android" ? " pelo seu chip?" : " pela GTI? Gasta 1 crédito."))) return;
      var b = this; b.disabled = true;
      try {
        var r = await fn({ acao: "enviar", telefone: fone, origem: "teste", provedor: prov, texto: "Teste de SMS do CRM" + (prov === "android" ? " pelo seu chip" : "") + ". Se chegou, esta tudo certo." });
        $("smsRes").textContent = r.ok ? "Enviado: \"" + r.texto + "\". Deve chegar em até 1 minuto." : (r.erro || "Não deu certo.");
        if (r.ok) aviso("SMS de teste enviado."); else aviso(r.erro || "Não deu certo.", true);
      } finally { b.disabled = false; }
    });

    /* ---------- "Mandar SMS" na conversa ---------- */
    var alvo = null;
    function contar() {
      var corpo = textoSms($("jsTexto").value), t = corpo ? comAssinatura(corpo) : "", n = t.length, passou = n > 160;
      $("jsConta").textContent = n + " de 160" + (passou ? " · passou do limite, encurte o texto" : "");
      $("jsConta").style.color = passou ? "var(--c-erro)" : "";
      $("jsPrevia").textContent = t || "(a mensagem aparece aqui)";
      $("jsEnviar").disabled = corpo.length < 2 || passou;
    }
    async function historico(id) {
      try {
        var r = await supa().from("crm_sms").select("texto,status,erro,criado_em,origem,direcao,provedor").eq("contato_id", id).order("criado_em", { ascending: false }).limit(10);
        var ROT = { fila: "na fila", enviando: "enviando", enviado: "enviado", entregue: "entregue", falhou: "falhou", recebido: "a pessoa respondeu" };
        $("jsHist").innerHTML = (r.data || []).map(function (s) {
          return '<p style="margin:6px 0"><b>' + esc(P.dataBR ? P.dataBR(s.criado_em) : s.criado_em) + " · " + esc(ROT[s.status] || s.status) + "</b><br>" + esc(s.texto) + (s.erro ? '<br><span style="color:var(--c-erro)">' + esc(s.erro) + "</span>" : "") + "</p>";
        }).join("") || "Nenhum SMS ainda.";
      } catch (e) { $("jsHist").textContent = "Não consegui ler o histórico."; }
    }
    document.addEventListener("click", function (ev) {
      if (!ev.target.closest("#cvSmsBtn")) return;
      var c = P.conversaAtual && P.conversaAtual(); if (!c) return;
      if (!algumAtivo()) return aviso("Ligue o SMS na aba SMS.", true);
      if (c.sms_sair_em) return aviso("Esta pessoa pediu para não receber SMS.", true);
      alvo = c;
      $("jsTitulo").textContent = "Mandar SMS para " + P.nomeDe(c);
      $("jsPara").textContent = "Para " + P.foneDe(c) + ".";
      $("jsProv").value = (cfg && cfg.padrao) || "gti";
      $("jsProvBox").hidden = !ajustarEscolha($("jsProv"));
      $("jsTexto").value = ""; contar(); historico(c.id);
      $("jSms").showModal(); $("jsTexto").focus();
    });
    $("jsTexto").addEventListener("input", contar);
    $("jsEnviar").addEventListener("click", async function () {
      if (!alvo) return;
      var b = this; b.disabled = true;
      try {
        var r = await fn({ acao: "enviar", contato_id: alvo.id, origem: "avulso", provedor: $("jsProv").value, texto: $("jsTexto").value });
        if (!r.ok) { aviso(r.erro || "Não deu certo.", true); return; }
        aviso("SMS enviado."); $("jsTexto").value = ""; contar(); historico(alvo.id);
      } finally { contar(); }
    });

    /* ---------- aba SMS: os últimos envios da conta ---------- */
    var ROT = { fila: "Na fila", enviando: "Enviando", enviado: "Enviado", entregue: "Entregue", falhou: "Falhou", recebido: "Resposta" };
    var COR = { entregue: "ok", falhou: "erro", enviado: "pendente", enviando: "pendente", fila: "pendente", recebido: "ok" };
    var ORIG = { avulso: "Avulso", teste: "Teste", automacao: "Automação", cobranca: "Cobrança", disparo: "Disparo", resposta: "Recebido" };
    var PROV = { gti: "GTI", android: "Seu chip" };
    function quando(iso) { return iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""; }
    async function lista() {
      try {
        var r = await supa().from("crm_sms").select("telefone,texto,status,erro,origem,criado_em,contato_id,direcao,provedor,wa_contatos(nome)").order("criado_em", { ascending: false }).limit(50);
        var l = r.data || [], hoje = new Date().toDateString();
        var conta = function (p) { return l.filter(function (s) { return new Date(s.criado_em).toDateString() === hoje && s.status !== "falhou" && s.direcao !== "entrada" && (s.provedor || "gti") === p; }).length; };
        var resp = l.filter(function (s) { return s.direcao === "entrada" && new Date(s.criado_em).toDateString() === hoje; }).length;
        $("smsResumo").textContent = "Hoje: " + conta("gti") + " de " + ((cfg && cfg.limite_dia) || 300) + " pela GTI"
          + (cfg && (cfg.android_ativo || cfg.android_configurado) ? " · " + conta("android") + " de " + (cfg.android_limite_dia || 100) + " pelo seu chip · " + resp + " resposta(s)" : "") + "."
          + (cfg && cfg.saldo != null ? " Saldo na GTI: " + Number(cfg.saldo).toLocaleString("pt-BR") + " créditos." : "");
        $("smsLista").innerHTML = l.map(function (s) {
          var nome = s.wa_contatos && s.wa_contatos.nome;
          return '<div class="sms-linha' + (s.direcao === "entrada" ? " sms-entrada" : "") + '"><div><b>' + (s.direcao === "entrada" ? "↩ " : "") + esc(nome || s.telefone) + "</b>" + (nome ? ' <small class="vazio">' + esc(s.telefone) + "</small>" : "")
            + "<p>" + esc(s.texto) + "</p>" + (s.erro ? '<p style="color:var(--c-erro)">' + esc(s.erro) + "</p>" : "") + "</div>"
            + '<div style="text-align:right"><span class="selo ' + (COR[s.status] || "") + '">' + esc(ROT[s.status] || s.status) + '</span><br><small class="vazio">' + esc(ORIG[s.origem] || s.origem) + " · " + esc(PROV[s.provedor] || "GTI") + " · " + esc(quando(s.criado_em)) + "</small></div></div>";
        }).join("") || '<p class="vazio">Nenhum SMS enviado ainda.</p>';
      } catch (e) { $("smsLista").innerHTML = '<p class="aviso">Não consegui ler os SMS.</p>'; }
    }
    $("smsAtualizar").addEventListener("click", function () { lista(); });

    /* ---------- disparo de SMS ---------- */
    var numeroWhats = "", conferido = null, timerSd = null;
    function personalizar(t, nome) {
      var n = String(nome || "").trim(), p = n.split(/\s+/)[0] || "";
      return String(t || "").replace(/\{primeiro_nome\}/g, p).replace(/\{nome\}/g, n)
        .replace(/\s+([,!.?])/g, "$1").replace(/,\s*([!.?])/g, "$1").replace(/[ ]{2,}/g, " ").trim();
    }
    function montar(nome) { var c = textoSms(personalizar($("sdTexto").value, nome)); return c.length < 2 ? "" : comAssinatura(c); }
    function contarSd() {
      conferido = null; $("sdEnviar").disabled = true;
      var ex = montar("Maria"), maior = montar("Maximiliano"), n = maior.length, passou = n > 160;
      $("sdConta").textContent = ex.length + " de 160" + (/\{(primeiro_)?nome\}/.test($("sdTexto").value) ? " (com nome comprido: " + n + ")" : "") + (passou ? " · passou do limite, encurte o texto" : "");
      $("sdConta").style.color = passou ? "var(--c-erro)" : "";
      $("sdPrevia").textContent = ex || "(a mensagem aparece aqui)";
    }
    function ajustarIntervalo() {
      var chip = $("sdProv").value === "android", sel = $("sdIntervalo");
      Array.prototype.forEach.call(sel.options, function (o) { o.disabled = chip && Number(o.value) < 30; o.hidden = o.disabled; });
      if (chip && Number(sel.value) < 30) sel.value = "60";
    }
    $("sdProv").addEventListener("change", function () { ajustarIntervalo(); conferido = null; $("sdEnviar").disabled = true; $("sdRes").textContent = ""; });
    $("sdTexto").addEventListener("input", contarSd);
    $("sdLista").addEventListener("change", function () { conferido = null; $("sdEnviar").disabled = true; $("sdRes").textContent = ""; });
    function inserir(txt) {
      var t = $("sdTexto"), i = t.selectionStart != null ? t.selectionStart : t.value.length;
      t.value = t.value.slice(0, i) + txt + t.value.slice(t.selectionEnd != null ? t.selectionEnd : i); t.focus(); contarSd();
    }
    $("sdNomeBtn").addEventListener("click", function () { inserir("{primeiro_nome}"); });
    $("sdLinkBtn").addEventListener("click", function () {
      if (!numeroWhats) return aviso("Não achei o número do WhatsApp oficial na Configuração.", true);
      var p = prompt("Palavra que a pessoa vai mandar no WhatsApp ao tocar no link (ex.: AULA). A automação com essa palavra responde sozinha.", "AULA");
      if (p === null) return;
      p = textoSms(p).replace(/\s+/g, "").toUpperCase().slice(0, 20);
      inserir("wa.me/" + numeroWhats + (p ? "?text=" + p : ""));
    });
    async function preencherListas() {
      var ets = (P.etiquetas ? P.etiquetas() : []);
      if (!ets.length) { try { var r = await supa().from("wa_contatos").select("etiquetas").not("etiquetas", "is", null).limit(5000); ets = Array.from(new Set((r.data || []).reduce(function (a, c) { return a.concat(c.etiquetas || []); }, []))).sort(); } catch (e) { ets = []; } }
      var atual = $("sdLista").value;
      $("sdLista").innerHTML = '<option value="">Escolha a lista</option>' + ets.map(function (e) { return '<option value="' + esc(e) + '"' + (e === atual ? " selected" : "") + ">" + esc(e.replace(/^lista:/, "Lista: ")) + "</option>"; }).join("");
      try { var w = await supa().from("wa_config").select("numero_exibicao").limit(1).maybeSingle(); numeroWhats = String((w.data && w.data.numero_exibicao) || "").replace(/\D/g, ""); } catch (e) { numeroWhats = ""; }
    }
    var MOT = { "telefone que não recebe SMS": "telefone fixo, estrangeiro ou inválido", "pediu para não receber SMS": "pediu para não receber SMS", "saiu da lista": "saiu da lista", "está em Não enviar": "estão em Não enviar", "telefone repetido na lista": "telefone repetido" };
    $("sdConferir").addEventListener("click", async function () {
      var et = $("sdLista").value; if (!et) return aviso("Escolha a lista.", true);
      if (textoSms($("sdTexto").value).length < 2) return aviso("Escreva a mensagem.", true);
      $("sdRes").textContent = "Conferindo...";
      try {
        var r = await P.ler(supa().rpc("crm_sms_disparo_conferir", { p_etiqueta: et }));
        var maior = montar(r.maior_nome || ""), passou = maior.length > 160, falta = r.saldo != null && r.saldo < r.vao;
        var pul = Object.keys(r.pulos || {}).map(function (k) { return r.pulos[k] + " " + (MOT[k] || k); }).join(", ");
        var ex = (r.exemplos || []).map(function (n) { return "<li>" + esc(montar(n)) + "</li>"; }).join("");
        $("sdRes").innerHTML = "<p><b>" + r.vao + " de " + r.base + " pessoas vão receber.</b>" + (pul ? " Ficam de fora: " + esc(pul) + "." : "") + "</p>"
          + "<p>Créditos: " + r.vao + " (cerca de R$ " + (r.vao * 0.065).toFixed(2).replace(".", ",") + "). Saldo na GTI: " + (r.saldo != null ? r.saldo : "?") + (falta ? ' · <b style="color:var(--c-erro)">o saldo não dá para todos: o disparo pausa quando acabar</b>' : "") + ".</p>"
          + (passou ? '<p style="color:var(--c-erro)"><b>Com o nome mais comprido da lista (' + esc(r.maior_nome) + ") a mensagem passa de 160 letras (" + maior.length + "). Encurte o texto.</b></p>" : "")
          + (ex ? "<p>Como chega para 3 pessoas da lista:</p><ul>" + ex + "</ul>" : "")
          + (!r.ativo ? '<p style="color:var(--c-erro)">O SMS está desligado: ligue acima.</p>' : "");
        var chip = $("sdProv").value === "android", ligado = chip ? r.android_ativo : r.ativo;
        if (chip) $("sdRes").innerHTML = $("sdRes").innerHTML.replace(/<p>Créditos:[\s\S]*?<\/p>/, "<p>Pelo seu chip: sem custo por SMS. Limite de " + (r.android_limite_dia || 100) + " por dia" + (r.vao > (r.android_limite_dia || 100) ? ": <b>o resto continua nos próximos dias</b>" : "") + ".</p>").replace(/<p style="color:var\(--c-erro\)">O SMS está desligado: ligue acima.<\/p>/, "");
        if (!ligado) $("sdRes").innerHTML += '<p style="color:var(--c-erro)">O SMS ' + (chip ? "pelo seu chip" : "pela GTI") + " está desligado: ligue acima.</p>";
        conferido = (!passou && r.vao > 0 && ligado) ? { etiqueta: et, vao: r.vao } : null;
        $("sdEnviar").disabled = !conferido;
      } catch (e) { $("sdRes").textContent = "Não consegui conferir: " + (e && e.message ? e.message : e); }
    });
    $("sdTeste").addEventListener("click", async function () {
      var fone = $("smsTesteFone").value.trim() || prompt("Seu celular com DDD, para o teste:", "");
      if (!fone) return; $("smsTesteFone").value = fone;
      var texto = personalizar($("sdTexto").value, "Maria");
      if (textoSms(texto).length < 2) return aviso("Escreva a mensagem.", true);
      var prov = $("sdProv").value;
      if (!confirm("Mandar o teste para " + fone + ' (com o nome "Maria" no lugar do nome) ' + (prov === "android" ? "pelo seu chip?" : "pela GTI? Gasta 1 crédito."))) return;
      var r = await fn({ acao: "enviar", telefone: fone, origem: "teste", provedor: prov, texto: texto });
      if (r.ok) aviso("Teste enviado: confira no celular."); else aviso(r.erro || "Não deu certo.", true);
    });
    $("sdEnviar").addEventListener("click", async function () {
      if (!conferido) return;
      var nome = $("sdNome").value.trim() || ("SMS " + new Date().toLocaleDateString("pt-BR"));
      if (!confirm("Começar o disparo \"" + nome + "\" " + ($("sdProv").value === "android" ? "pelo seu chip" : "pela GTI") + " para " + conferido.vao + " pessoas agora?\n\nSai um SMS a cada " + $("sdIntervalo").value + " segundos, só no horário configurado. Dá para pausar ou cancelar a qualquer momento.")) return;
      var b = this; b.disabled = true;
      try {
        var c = await P.ler(supa().rpc("crm_sms_disparo_criar", { p_nome: nome, p_etiqueta: conferido.etiqueta, p_texto: $("sdTexto").value, p_intervalo: Number($("sdIntervalo").value), p_provedor: $("sdProv").value }));
        if (!c.ok) { aviso(c.erro || "Não deu certo.", true); b.disabled = false; return; }
        var a = await P.ler(supa().rpc("crm_sms_disparo_acao", { p_id: c.id, p_acao: "iniciar" }));
        if (!a.ok) { aviso(a.erro || "Criado, mas não começou.", true); }
        else aviso("Disparo começou: " + c.total + " pessoas.");
        $("sdTexto").value = ""; $("sdNome").value = ""; contarSd(); $("sdRes").textContent = "";
        await disparos();
      } catch (e) { P.falha(e); b.disabled = false; }
    });
    var SIT = { pronto: "Pronto", enviando: "Enviando", pausado: "Pausado", concluido: "Concluído", cancelado: "Cancelado" };
    var SCOR = { enviando: "pendente", pausado: "pendente", concluido: "ok", cancelado: "erro", pronto: "" };
    async function disparos() {
      try {
        var r = await supa().from("crm_sms_disparos").select("*").order("criado_em", { ascending: false }).limit(20);
        var l = r.data || [];
        $("sdLista2").innerHTML = l.map(function (d) {
          var feitos = d.enviados + d.falhas, pct = d.total ? Math.round(feitos * 100 / d.total) : 0;
          var bts = d.status === "enviando" ? '<button class="btn peq contorno" type="button" data-sd="pausar" data-id="' + esc(d.id) + '">Pausar</button>'
            : d.status === "pausado" ? '<button class="btn peq" type="button" data-sd="retomar" data-id="' + esc(d.id) + '">Retomar</button>' : "";
          if (["pronto", "enviando", "pausado"].indexOf(d.status) > -1) bts += '<button class="btn peq contorno" type="button" data-sd="cancelar" data-id="' + esc(d.id) + '">Cancelar</button>';
          return '<div class="sms-linha"><div><b>' + esc(d.nome) + '</b> <span class="selo ' + (SCOR[d.status] || "") + '">' + esc(SIT[d.status] || d.status) + "</span>"
            + "<p>" + feitos + " de " + d.total + " (" + pct + "%) · " + d.enviados + " enviados · " + d.falhas + " com falha" + (d.pulados ? " · " + d.pulados + " ficaram de fora" : "") + " · lista: " + esc(String(d.publico).replace(/^lista:/, "")) + " · " + esc(PROV[d.provedor] || "GTI") + "</p>"
            + (d.aviso ? '<p class="ajuda" style="margin:2px 0 0">' + esc(d.aviso) + "</p>" : "")
            + '<p class="ajuda" style="margin:2px 0 0">' + esc(d.texto) + "</p></div>"
            + '<div class="acoes" style="margin:0">' + bts + "</div></div>";
        }).join("") || '<p class="vazio">Nenhum disparo de SMS ainda.</p>';
        clearTimeout(timerSd);
        if (l.some(function (d) { return d.status === "enviando"; })) timerSd = setTimeout(function () { if (!document.hidden && !$("sdCartao").closest("[hidden]")) { disparos(); lista(); } }, 15000);
      } catch (e) { $("sdLista2").innerHTML = '<p class="aviso">Não consegui ler os disparos.</p>'; }
    }
    $("sdLista2").addEventListener("click", async function (ev) {
      var b = ev.target.closest("[data-sd]"); if (!b) return;
      var ac = b.dataset.sd;
      if (ac === "cancelar" && !confirm("Cancelar este disparo? Quem ainda não recebeu fica sem receber.")) return;
      try { var r = await P.ler(supa().rpc("crm_sms_disparo_acao", { p_id: b.dataset.id, p_acao: ac })); if (!r.ok) aviso(r.erro || "Não deu certo.", true); await disparos(); }
      catch (e) { P.falha(e); }
    });

    /* ---------- lembrete de cobrança por SMS (conta principal) ---------- */
    function pintarCobranca() { $("scAtivo").checked = !!(cfg && cfg.cobranca_ativo); $("scSoSem").checked = !cfg || cfg.cobranca_so_sem_whats !== false; }
    $("scSalvar").addEventListener("click", async function () {
      if ($("scAtivo").checked && !(cfg && cfg.ativo)) return aviso("Ligue o SMS acima antes.", true);
      try {
        var r = await supa().from("crm_sms_config").update({ cobranca_ativo: $("scAtivo").checked, cobranca_so_sem_whats: $("scSoSem").checked }).eq("conta_id", cfg.conta_id).select("conta_id");
        if (r.error || !(r.data && r.data.length)) return aviso("Não consegui salvar.", true);
        aviso("Lembrete de cobrança por SMS " + ($("scAtivo").checked ? "ligado." : "desligado.")); await carregar();
      } catch (e) { P.falha(e); }
    });

    window.WaSms = { abrir: async function () { await carregar(); pintarCobranca(); await Promise.all([lista(), preencherListas(), disparos()]); contarSd(); } };

    carregar();
  }
  if (window.WaPainel) iniciar(); else document.addEventListener("wa-painel-pronto", iniciar, { once: true });
})();
