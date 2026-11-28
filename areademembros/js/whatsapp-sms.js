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
    function pintar() {
      var c = cfg || {};
      H.dataset.sms = c.ativo ? "on" : "off";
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
    async function carregar() {
      try { var r = await supa().from("crm_sms_config").select("*").limit(1).maybeSingle(); cfg = r.data || {}; }
      catch (e) { cfg = {}; }
      pintar();
    }
    $("smsSalvar").addEventListener("click", async function () {
      var b = this; b.disabled = true; $("smsRes").textContent = "Salvando...";
      try {
        var corpo = { acao: "salvar_config", assinatura: $("smsAssin").value, limite_dia: Number($("smsLimite").value),
          hora_inicio: Number($("smsHi").value), hora_fim: Number($("smsHf").value), ativo: $("smsAtivo").checked };
        var tk = $("smsToken").value.trim(); if (tk) corpo.token = tk;
        var r = await fn(corpo);
        if (!r.ok) { $("smsRes").textContent = r.erro || "Não deu certo."; aviso(r.erro || "Não deu certo.", true); return; }
        $("smsToken").value = ""; cfg = r; pintar();
        $("smsRes").textContent = "Salvo." + (tk ? " A GTI aceitou a chave." : "") + (r.saldo != null ? " Saldo: " + Number(r.saldo).toLocaleString("pt-BR") + " créditos." : "");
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
      if (!confirm("Mandar 1 SMS de teste para " + fone + "? Gasta 1 crédito da GTI.")) return;
      var b = this; b.disabled = true;
      try {
        var r = await fn({ acao: "enviar", telefone: fone, origem: "teste", texto: "Teste de SMS do CRM. Se chegou, esta tudo certo." });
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
        var r = await supa().from("crm_sms").select("texto,status,erro,criado_em,origem").eq("contato_id", id).order("criado_em", { ascending: false }).limit(10);
        var ROT = { fila: "na fila", enviando: "enviando", enviado: "enviado", entregue: "entregue", falhou: "falhou" };
        $("jsHist").innerHTML = (r.data || []).map(function (s) {
          return '<p style="margin:6px 0"><b>' + esc(P.dataBR ? P.dataBR(s.criado_em) : s.criado_em) + " · " + esc(ROT[s.status] || s.status) + "</b><br>" + esc(s.texto) + (s.erro ? '<br><span style="color:var(--c-erro)">' + esc(s.erro) + "</span>" : "") + "</p>";
        }).join("") || "Nenhum SMS ainda.";
      } catch (e) { $("jsHist").textContent = "Não consegui ler o histórico."; }
    }
    document.addEventListener("click", function (ev) {
      if (!ev.target.closest("#cvSmsBtn")) return;
      var c = P.conversaAtual && P.conversaAtual(); if (!c) return;
      if (!cfg || !cfg.ativo) return aviso("Ligue o SMS em Configuração, cartão SMS.", true);
      if (c.sms_sair_em) return aviso("Esta pessoa pediu para não receber SMS.", true);
      alvo = c;
      $("jsTitulo").textContent = "Mandar SMS para " + P.nomeDe(c);
      $("jsPara").textContent = "Para " + P.foneDe(c) + ". Gasta 1 crédito da GTI.";
      $("jsTexto").value = ""; contar(); historico(c.id);
      $("jSms").showModal(); $("jsTexto").focus();
    });
    $("jsTexto").addEventListener("input", contar);
    $("jsEnviar").addEventListener("click", async function () {
      if (!alvo) return;
      var b = this; b.disabled = true;
      try {
        var r = await fn({ acao: "enviar", contato_id: alvo.id, origem: "avulso", texto: $("jsTexto").value });
        if (!r.ok) { aviso(r.erro || "Não deu certo.", true); return; }
        aviso("SMS enviado."); $("jsTexto").value = ""; contar(); historico(alvo.id);
      } finally { contar(); }
    });

    /* ---------- aba SMS: os últimos envios da conta ---------- */
    var ROT = { fila: "Na fila", enviando: "Enviando", enviado: "Enviado", entregue: "Entregue", falhou: "Falhou" };
    var COR = { entregue: "ok", falhou: "erro", enviado: "pendente", enviando: "pendente", fila: "pendente" };
    var ORIG = { avulso: "Avulso", teste: "Teste", automacao: "Automação", cobranca: "Cobrança", disparo: "Disparo" };
    function quando(iso) { return iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""; }
    async function lista() {
      try {
        var r = await supa().from("crm_sms").select("telefone,texto,status,erro,origem,criado_em,contato_id,wa_contatos(nome)").order("criado_em", { ascending: false }).limit(50);
        var l = r.data || [], hoje = new Date().toDateString();
        var nHoje = l.filter(function (s) { return new Date(s.criado_em).toDateString() === hoje && s.status !== "falhou"; }).length;
        $("smsResumo").textContent = "Hoje: " + nHoje + " de " + ((cfg && cfg.limite_dia) || 300) + " SMS." + (cfg && cfg.saldo != null ? " Saldo na GTI: " + Number(cfg.saldo).toLocaleString("pt-BR") + " créditos." : "");
        $("smsLista").innerHTML = l.map(function (s) {
          var nome = s.wa_contatos && s.wa_contatos.nome;
          return '<div class="sms-linha"><div><b>' + esc(nome || s.telefone) + "</b>" + (nome ? ' <small class="vazio">' + esc(s.telefone) + "</small>" : "")
            + "<p>" + esc(s.texto) + "</p>" + (s.erro ? '<p style="color:var(--c-erro)">' + esc(s.erro) + "</p>" : "") + "</div>"
            + '<div style="text-align:right"><span class="selo ' + (COR[s.status] || "") + '">' + esc(ROT[s.status] || s.status) + '</span><br><small class="vazio">' + esc(ORIG[s.origem] || s.origem) + " · " + esc(quando(s.criado_em)) + "</small></div></div>";
        }).join("") || '<p class="vazio">Nenhum SMS enviado ainda.</p>';
      } catch (e) { $("smsLista").innerHTML = '<p class="aviso">Não consegui ler os SMS.</p>'; }
    }
    $("smsAtualizar").addEventListener("click", function () { lista(); });
    window.WaSms = { abrir: async function () { await carregar(); await lista(); } };

    carregar();
  }
  if (window.WaPainel) iniciar(); else document.addEventListener("wa-painel-pronto", iniciar, { once: true });
})();
