/* CRM · Assistente de IA (fase 1: copiloto). Aba "Assistente IA" e os botões ✨ da conversa.
   A IA roda no servidor (função crm-ia); aqui só pedimos, mostramos e guardamos o que a pessoa aprovou. */
(function () {
  "use strict";
  function iniciar() {
    var P = window.WaPainel; if (!P) return;
    var $ = P.$, esc = P.esc, supa = P.supa, aviso = P.aviso;
    var H = document.documentElement, painel = null, pendente = null;
    var ORDEM = { basico: 1, medio: 2, avancado: 3 };
    var NOME = { basico: "Básico", medio: "Médio", avancado: "Avançado" };
    var CAMPOS = { empresa: "iaEmpresa", produtos: "iaProdutos", precos: "iaPrecos", tom: "iaTom", perguntas: "iaPerguntas", nunca: "iaNunca", outros: "iaOutros" };
    async function fn(corpo) { return P.wa(corpo, "crm-ia"); }

    /* ---------- aba Assistente IA ---------- */
    function pintar() {
      var p = painel || {};
      H.dataset.ia = p.ativo ? "on" : "off";
      var s = $("iaSitu"); s.className = "selo " + (p.ativo ? "ok" : ""); s.textContent = p.ativo ? "Ligado" : "Desligado";
      $("iaAtivo").checked = !!p.ativo;
      var max = ORDEM[p.nivel_max] || 1, sel = $("iaNivel");
      Array.prototype.forEach.call(sel.options, function (o) { o.disabled = (ORDEM[o.value] || 1) > max; });
      sel.value = p.nivel || "basico";
      sel.disabled = !p.dono || max === 1 && !(window.CrmConta && window.CrmConta.master);
      $("iaNivelInfo").textContent = max < 3 ? "Seu plano inclui até o nível " + NOME[p.nivel_max || "basico"] + ". Para subir de nível, contrate um pacote adicional." : "";
      var usadas = Number(p.usadas_mes || 0), cota = Number(p.cota_mes || 0);
      $("iaCotaTxt").textContent = usadas.toLocaleString("pt-BR") + " de " + cota.toLocaleString("pt-BR");
      $("iaCotaBarra").style.width = (cota ? Math.min(100, Math.round(usadas * 100 / cota)) : 100) + "%";
      $("iaCusto").textContent = p.custo_mes_usd != null ? "Custo da IA neste mês: US$ " + Number(p.custo_mes_usd).toFixed(2) + " (cerca de R$ " + (Number(p.custo_mes_usd) * 5.5).toFixed(2).replace(".", ",") + ")" : (usadas >= cota ? "Acabaram as respostas deste mês." : "");
      var ctx = p.contexto || {};
      Object.keys(CAMPOS).forEach(function (k) { var el = $(CAMPOS[k]); if (el && document.activeElement !== el) el.value = ctx[k] || ""; el.readOnly = !p.dono; });
      $("iaAtivo").disabled = !p.dono; $("iaSalvar").hidden = !p.dono;
      $("iaExemplos").textContent = Number(p.exemplos || 0) ? "A IA já aprendeu com " + Number(p.exemplos).toLocaleString("pt-BR") + " resposta(s) que você aprovou." : "Quando você enviar uma sugestão da IA (do jeito dela ou corrigida), ela guarda como exemplo para as próximas.";
    }
    async function carregar() {
      try { painel = await P.ler(supa().rpc("crm_ia_painel")); } catch (e) { painel = null; }
      pintar();
    }
    async function regras() {
      try {
        var r = await supa().from("crm_ia_regras").select("id,texto,ativa").order("id");
        var dono = painel && painel.dono;
        $("iaRegras").innerHTML = (r.data || []).map(function (g) {
          return '<div class="sms-linha"><div><p style="margin:0">' + esc(g.texto) + "</p></div>" + (dono ? '<div><button class="btn peq contorno" type="button" data-ia-tirar="' + esc(g.id) + '">Tirar</button></div>' : "") + "</div>";
        }).join("") || '<p class="vazio">Nenhuma regra ainda.</p>';
        $("iaRegraNova").closest(".cc-add").hidden = !dono;
      } catch (e) { $("iaRegras").innerHTML = '<p class="aviso">Não consegui ler as regras.</p>'; }
    }
    async function novaRegra(texto) {
      texto = String(texto || "").trim();
      if (texto.length < 3) return aviso("Escreva a regra.", true);
      var r = await supa().from("crm_ia_regras").insert({ texto: texto.slice(0, 500) }).select("id");
      if (r.error || !(r.data && r.data.length)) return aviso("Não consegui salvar a regra (só o dono da conta pode).", true);
      aviso("Regra salva: a IA vai seguir nas próximas sugestões."); await regras();
    }
    $("iaRegraAdd").addEventListener("click", function () { novaRegra($("iaRegraNova").value).then(function () { $("iaRegraNova").value = ""; }); });
    $("iaRegras").addEventListener("click", async function (ev) {
      var b = ev.target.closest("[data-ia-tirar]"); if (!b) return;
      if (!confirm("Tirar esta regra? A IA deixa de seguir.")) return;
      var r = await supa().from("crm_ia_regras").delete().eq("id", b.dataset.iaTirar).select("id");
      if (r.error || !(r.data && r.data.length)) return aviso("Não consegui tirar a regra.", true);
      await regras();
    });
    $("iaSalvar").addEventListener("click", async function () {
      var b = this; b.disabled = true; $("iaRes").textContent = "Salvando...";
      try {
        var ctx = {}; Object.keys(CAMPOS).forEach(function (k) { var v = $(CAMPOS[k]).value.trim(); if (v) ctx[k] = v; });
        var r = await P.ler(supa().rpc("crm_ia_salvar", { p_ativo: $("iaAtivo").checked, p_nivel: $("iaNivel").value, p_contexto: ctx }));
        if (!r || !r.ok) { $("iaRes").textContent = (r && r.erro) || "Não deu certo."; return aviso((r && r.erro) || "Não deu certo.", true); }
        $("iaRes").textContent = "Salvo."; aviso("Assistente de IA salvo."); await carregar();
      } catch (e) { P.falha(e); } finally { b.disabled = false; }
    });

    /* ---------- na conversa ---------- */
    function barra(mostrar) {
      var cx = $("cvCompor"); if (!cx) return;
      var b = $("cvIaBarra");
      if (!mostrar) { if (b) b.remove(); return; }
      if (!b) {
        b = document.createElement("div"); b.id = "cvIaBarra"; b.className = "ia-sug";
        b.innerHTML = '<span>✨ Sugestão da IA: revise antes de enviar.</span>' + (painel && painel.dono ? '<button type="button" class="btn peq contorno" id="cvIaRegra">Ensinar uma regra</button>' : "");
        var form = cx.querySelector(".chat-form"); cx.insertBefore(b, form);
      }
    }
    async function pedir(modo, botao) {
      var c = P.conversaAtual && P.conversaAtual(); if (!c) return;
      if (!painel || !painel.ativo) return aviso("Ligue o assistente na aba Assistente IA.", true);
      botao.classList.add("carregando");
      try {
        var r = await fn({ acao: "sugerir", contato_id: c.id, modo: modo });
        if (!r.ok) return aviso(r.erro || "A IA não respondeu.", true);
        painel.usadas_mes = Number(painel.usadas_mes || 0) + 1;
        if (modo === "sugestao") {
          var tx = $("cvTexto"); if (!tx) return;
          if (tx.value.trim() && !confirm("Trocar o que você já escreveu pela sugestão da IA?")) return;
          tx.value = r.texto; tx.dispatchEvent(new Event("input", { bubbles: true })); tx.focus();
          pendente = { contato: c.id, sugestao: r.texto }; barra(true);
        } else {
          $("jiTitulo").textContent = modo === "resumo" ? "Resumo da conversa" : "Próximo passo sugerido";
          $("jiTexto").textContent = r.texto;
          $("jiInfo").textContent = "Gerado pela IA com o histórico desta conversa e o contexto da sua empresa. Confira antes de agir.";
          $("jIa").showModal();
        }
      } finally { botao.classList.remove("carregando"); }
    }
    document.addEventListener("click", function (ev) {
      var t = ev.target;
      if (t.closest("#cvIaBtn")) return pedir("sugestao", t.closest("#cvIaBtn"));
      if (t.closest("#cvIaResumo")) return pedir("resumo", t.closest("#cvIaResumo"));
      if (t.closest("#cvIaProximo")) return pedir("proximo", t.closest("#cvIaProximo"));
      if (t.closest("#cvIaRegra")) { var g = prompt("Que regra a IA deve seguir sempre? Ex.: quando perguntarem o preço da aula, mandar o link da agenda"); if (g) novaRegra(g); return; }
    });
    $("jiCopiar").addEventListener("click", async function () {
      try { await navigator.clipboard.writeText($("jiTexto").textContent); aviso("Copiado."); } catch (e) { aviso("Não consegui copiar.", true); }
    });
    /* quando a pessoa envia a sugestão (do jeito da IA ou corrigida), ela vira exemplo para as próximas */
    function aoEnviar() {
      var c = P.conversaAtual && P.conversaAtual(), tx = $("cvTexto");
      if (!pendente || !c || c.id !== pendente.contato || !tx) return;
      var enviada = tx.value.trim(), p = pendente; pendente = null; barra(false);
      if (enviada.length < 2) return;
      fn({ acao: "aprendeu", contato_id: p.contato, sugestao: p.sugestao, enviada: enviada }).catch(function () {});
    }
    document.addEventListener("click", function (ev) { if (ev.target.closest("#cvEnviar")) aoEnviar(); }, true);
    document.addEventListener("keydown", function (ev) { if (ev.target && ev.target.id === "cvTexto" && ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) aoEnviar(); }, true);
    /* trocou de conversa: a sugestão pendente não vale mais */
    new MutationObserver(function () { var c = P.conversaAtual && P.conversaAtual(); if (pendente && (!c || c.id !== pendente.contato)) { pendente = null; barra(false); } })
      .observe(document.body, { childList: true, subtree: false });

    window.WaIa = { abrir: async function () { await carregar(); await regras(); } };
    carregar();
  }
  if (window.WaPainel) iniciar(); else document.addEventListener("wa-painel-pronto", iniciar, { once: true });
})();
