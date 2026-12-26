/* CRM · Assistente de IA (fase 1: copiloto). Aba "Assistente IA" e os botões ✨ da conversa.
   A IA roda no servidor (função crm-ia); aqui só pedimos, mostramos e guardamos o que a pessoa aprovou. */
(function () {
  "use strict";
  function iniciar() {
    var P = window.WaPainel; if (!P) return;
    var $ = P.$, esc = P.esc, supa = P.supa, aviso = P.aviso;
    var H = document.documentElement, painel = null, pendente = null;
    var ORDEM = { basico: 1, medio: 2, avancado: 3, alto_plus: 4, extra: 5, extra_plus: 6 };
    var NOME = { basico: "Básico", medio: "Médio", avancado: "Alto", alto_plus: "Alto Plus", extra: "Extra", extra_plus: "Extra Plus" };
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
      $("iaNivelInfo").textContent = max < 6 ? "Seu plano inclui até o nível " + NOME[p.nivel_max || "basico"] + ". Para subir de nível, contrate um pacote adicional." : "";
      var usadas = Number(p.usadas_mes || 0), cota = Number(p.cota_mes || 0);
      var rn = String(p.renova_em || "").slice(0, 10).split("-");
      $("iaCotaTxt").textContent = usadas.toLocaleString("pt-BR") + " de " + cota.toLocaleString("pt-BR") + (rn.length === 3 ? " · renova em " + rn[2] + "/" + rn[1] + (p.renova_hora ? " às " + p.renova_hora : "") : "");
      $("iaCotaBarra").style.width = (cota ? Math.min(100, Math.round(usadas * 100 / cota)) : 100) + "%";
      $("iaCusto").textContent = p.custo_mes_usd != null ? "Custo da IA neste período: US$ " + Number(p.custo_mes_usd).toFixed(2) + " (cerca de R$ " + (Number(p.custo_mes_usd) * 5.5).toFixed(2).replace(".", ",") + ")" : (usadas >= cota ? "Acabaram as respostas deste mês." : "");
      var ctx = p.contexto || {};
      Object.keys(CAMPOS).forEach(function (k) { var el = $(CAMPOS[k]); if (el && document.activeElement !== el) el.value = ctx[k] || ""; el.readOnly = !p.dono; });
      $("iaAtivo").disabled = !p.dono; $("iaSalvar").hidden = !p.dono;
      $("iaQualif").checked = p.qualificar !== false; $("iaQualif").disabled = !p.dono;
      $("iaQualifInfo").textContent = Number(p.qualificados || 0) ? "(" + Number(p.qualificados).toLocaleString("pt-BR") + " leads qualificados, " + Number(p.quentes || 0).toLocaleString("pt-BR") + " quentes; não gasta as respostas do mês)" : "(quente, morno ou frio, interesse e próximo passo; não gasta as respostas do mês)";
      $("iaExemplos").textContent = Number(p.exemplos || 0) || Number(p.regras || 0) ? "A IA já aprendeu " + Number(p.exemplos || 0).toLocaleString("pt-BR") + " resposta(s) aprovada(s) e segue " + Number(p.regras || 0).toLocaleString("pt-BR") + " regra(s)." : "Quando você enviar uma sugestão da IA (do jeito dela ou corrigida), ela guarda como exemplo para as próximas.";
      /* perguntas: selo no menu e na aba */
      var n = Number(p.perguntas_abertas || 0), ps = $("iaPergSitu");
      ps.textContent = n ? n + " esperando" : "Nenhuma"; ps.className = "selo " + (n ? "pendente" : "ok");
      var aba = document.querySelector('#abas .aba[data-aba="ia"]');
      if (aba) { var bd = aba.querySelector(".ia-bd"); if (!bd) { bd = document.createElement("b"); bd.className = "crm-bd ia-bd"; aba.appendChild(bd); } bd.textContent = n; bd.hidden = !n; }
      /* resposta automática */
      var a = p.auto || {};
      var as = $("iaAutoSitu"); as.className = "selo " + (a.ativo ? "ok" : ""); as.textContent = a.ativo ? "Ligada · " + Number(a.hoje || 0) + " hoje" : "Desligada";
      $("iaAutoAtivo").checked = !!a.ativo; $("iaAutoModo").value = a.modo || "fora_horario";
      $("iaAutoIni").value = a.inicio != null ? a.inicio : 8; $("iaAutoFim").value = a.fim != null ? a.fim : 18;
      var dias = Array.isArray(a.dias) ? a.dias : [1, 2, 3, 4, 5];
      Array.prototype.forEach.call(document.querySelectorAll("[data-ia-dia]"), function (c) { c.checked = dias.indexOf(Number(c.dataset.iaDia)) > -1; });
      $("iaAutoLimite").value = a.limite || 200; $("iaAutoEspera").value = a.espera != null ? a.espera : 30;
      if (document.activeElement !== $("iaAutoMsg")) $("iaAutoMsg").value = a.msg || "";
      Array.prototype.forEach.call(document.querySelectorAll("#iaAutoCartao input, #iaAutoCartao select, #iaAutoCartao textarea"), function (el) { el.disabled = !p.dono; });
      $("iaAutoSalvar").hidden = !p.dono;
    }
    async function perguntas() {
      try {
        var r = await supa().from("crm_ia_perguntas").select("id,pergunta,cliente,vezes,criado_em,atualizado_em").eq("status", "aberta").order("atualizado_em", { ascending: false }).limit(50);
        var dono = painel && painel.dono;
        $("iaPergLista").innerHTML = (r.data || []).map(function (q) {
          return '<div class="ia-perg" data-perg="' + esc(q.id) + '"><b>P' + esc(q.id) + " · " + esc(q.pergunta) + "</b>"
            + (q.vezes > 1 ? ' <span class="selo pendente">' + esc(q.vezes) + " clientes perguntaram</span>" : "")
            + (q.cliente ? '<p class="ajuda" style="margin:4px 0 0">O cliente escreveu: "' + esc(String(q.cliente).slice(0, 240)) + '"</p>' : "")
            + (dono ? '<textarea rows="2" maxlength="2000" placeholder="Sua resposta (a IA vai usar nas próximas conversas)"></textarea>'
              + '<div class="acoes" style="margin:6px 0 0"><button class="btn peq" type="button" data-perg-acao="faq">Ensinar a IA</button><button class="btn peq contorno" type="button" data-perg-acao="regra">Salvar como regra</button><button class="btn peq contorno" type="button" data-perg-acao="ignorar">Ignorar</button></div>'
              : '<p class="ajuda">Peça ao dono da conta para responder.</p>') + "</div>";
        }).join("") || '<p class="vazio">Nenhuma pergunta esperando. Quando a IA não souber algo, a pergunta aparece aqui.</p>';
      } catch (e) { $("iaPergLista").innerHTML = '<p class="aviso">Não consegui ler as perguntas.</p>'; }
    }
    $("iaPergLista").addEventListener("click", async function (ev) {
      var b = ev.target.closest("[data-perg-acao]"); if (!b) return;
      var caixa = b.closest("[data-perg]"), id = Number(caixa.dataset.perg), ac = b.dataset.pergAcao;
      try {
        var r;
        if (ac === "ignorar") { if (!confirm("Ignorar esta pergunta? A IA continua sem saber a resposta.")) return; r = await P.ler(supa().rpc("crm_ia_pergunta_ignorar", { p_id: id })); }
        else {
          var txt = caixa.querySelector("textarea").value.trim();
          if (txt.length < 2) return aviso("Escreva a resposta.", true);
          r = await P.ler(supa().rpc("crm_ia_pergunta_responder", { p_id: id, p_resposta: txt, p_como: ac }));
        }
        if (r && r.ok === false) return aviso(r.erro || "Não deu certo.", true);
        aviso(ac === "ignorar" ? "Pergunta ignorada." : "Aprendido: a IA já usa nas próximas conversas.");
        await carregar(); await perguntas(); if (ac === "regra") await regras();
      } catch (e) { P.falha(e); }
    });
    $("iaAutoSalvar").addEventListener("click", async function () {
      var dias = Array.prototype.filter.call(document.querySelectorAll("[data-ia-dia]"), function (c) { return c.checked; }).map(function (c) { return Number(c.dataset.iaDia); });
      if ($("iaAutoAtivo").checked && !confirm("A IA vai responder sozinha os clientes no WhatsApp, " + ($("iaAutoModo").value === "sempre" ? "a qualquer hora" : "fora do horário da equipe") + ".\n\nEla usa só o contexto e as regras da empresa e passa para a equipe quando não souber. Ligar?")) return;
      try {
        var r = await P.ler(supa().rpc("crm_ia_auto_salvar", { p_ativo: $("iaAutoAtivo").checked, p_modo: $("iaAutoModo").value, p_inicio: Number($("iaAutoIni").value), p_fim: Number($("iaAutoFim").value),
          p_dias: dias, p_limite: Number($("iaAutoLimite").value), p_espera: Number($("iaAutoEspera").value), p_msg: $("iaAutoMsg").value }));
        if (r && r.ok === false) { $("iaAutoRes").textContent = r.erro || "Não deu certo."; return aviso(r.erro || "Não deu certo.", true); }
        $("iaAutoRes").textContent = "Salvo."; aviso("Resposta automática salva."); await carregar();
      } catch (e) { P.falha(e); }
    });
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
          if (r.falta) { aviso("A IA não sabia tudo e deixou uma pergunta na aba Assistente IA: " + r.falta); carregar(); }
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
      if (t.closest("#cvIaRecomecar")) return recomecar(t.closest("#cvIaRecomecar"));
      if (t.closest("#cvIaRegra")) { var g = prompt("Que regra a IA deve seguir sempre? Ex.: quando perguntarem o preço da aula, mandar o link da agenda"); if (g) novaRegra(g); return; }
    });
    /* começa do zero: a IA ignora mensagens, anotações, SMS e qualificação de antes deste momento (etiquetas e horários marcados continuam) */
    async function recomecar(botao) {
      var c = P.conversaAtual && P.conversaAtual(); if (!c) return;
      if (!confirm("Recomeçar o contexto da IA nesta conversa?\n\nA IA passa a ignorar tudo o que veio antes (mensagens, anotações, SMS e a qualificação). As etiquetas e os horários marcados continuam. O histórico continua aparecendo para você.")) return;
      botao.classList.add("carregando");
      try {
        var r = await P.ler(supa().rpc("crm_ia_recomecar", { p_contato: c.id }));
        if (!r || r.ok === false) return aviso((r && r.erro) || "Não deu certo.", true);
        pendente = null; barra(false); c.precisa_humano = false;
        aviso("Pronto: a IA recomeça do zero nesta conversa.");
      } catch (e) { P.falha(e); } finally { botao.classList.remove("carregando"); }
    }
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

    $("iaQualif").addEventListener("change", async function () {
      try { var r = await P.ler(supa().rpc("crm_ia_qualificar_salvar", { p_ativo: this.checked })); if (r && r.ok === false) return aviso(r.erro || "Não deu certo.", true); aviso(this.checked ? "A IA vai qualificar os leads sozinha." : "Qualificação desligada."); }
      catch (e) { P.falha(e); }
    });

    /* ---------- fase 2: temperatura do lead na lista e na ficha ---------- */
    var TEMP = { quente: "🔥 Quente", morno: "Morno", frio: "Frio" };
    var ETAPA = { novo: "Novo", em_conversa: "Em conversa", interessado: "Interessado", proposta: "Proposta", cliente: "Cliente", perdido: "Perdido" };
    var quals = {}, lendo = false;
    async function lerQuals(ids) {
      if (!ids.length || lendo) return; lendo = true;
      try { var r = await supa().from("crm_ia_qualificacao").select("contato_id,temperatura,interesse,objecoes,etapa_sugerida,resumo,proximo_passo,atualizado_em").in("contato_id", ids.slice(0, 200));
        ids.slice(0, 200).forEach(function (id) { quals[id] = null; });
        (r.data || []).forEach(function (q) { quals[q.contato_id] = q; }); } catch (e) { /* sem qualificação */ }
      lendo = false; marcarLista(); marcarFicha();
    }
    function marcarLista() {
      Array.prototype.forEach.call(document.querySelectorAll("#cvLista .wa-item[data-cv]"), function (it) {
        var q = quals[it.dataset.cv], b = it.querySelector(".l1 b"); if (!b) return;
        var tag = b.querySelector(".ia-temp");
        if (!q) { if (tag) tag.remove(); return; }
        var cls = "ia-temp " + q.temperatura, txt = q.temperatura === "quente" ? "🔥" : TEMP[q.temperatura];
        if (tag && tag.className === cls && tag.textContent === txt) return;          // sem mudança: não mexe (evita laço com o observador)
        if (!tag) { tag = document.createElement("span"); b.appendChild(tag); }
        tag.className = cls; tag.textContent = txt; tag.title = "IA: lead " + q.temperatura + (q.interesse ? " · " + q.interesse : "");
      });
    }
    function marcarFicha() {
      var f = $("cvFicha"), c = P.conversaAtual && P.conversaAtual(); if (!f || f.hidden || !c) return;
      var topo = f.querySelector(".wa-fc-topo"); if (!topo) return;
      var q = quals[c.id], box = f.querySelector("#fcIaQual");
      if (!q) { if (box) box.remove(); return; }
      var chave = q.contato_id + q.atualizado_em; if (box && box.dataset.k === chave) return;
      if (!box) { box = document.createElement("div"); box.id = "fcIaQual"; box.className = "ia-qual"; topo.insertAdjacentElement("afterend", box); }
      box.dataset.k = chave;
      box.innerHTML = "<b>✨ IA</b> <span class=\"ia-temp " + esc(q.temperatura) + "\">" + esc(TEMP[q.temperatura] || q.temperatura) + "</span>"
        + (q.resumo ? "<p>" + esc(q.resumo) + "</p>" : "")
        + (q.interesse ? "<p><b>Interesse:</b> " + esc(q.interesse) + "</p>" : "")
        + (q.objecoes ? "<p><b>Objeções:</b> " + esc(q.objecoes) + "</p>" : "")
        + (q.proximo_passo ? "<p><b>Próximo passo:</b> " + esc(q.proximo_passo) + "</p>" : "")
        + (q.etapa_sugerida && q.etapa_sugerida !== c.etapa ? '<p><b>Etapa sugerida:</b> ' + esc(ETAPA[q.etapa_sugerida] || q.etapa_sugerida) + ' <button type="button" class="btn peq contorno" data-ia-etapa="' + esc(q.etapa_sugerida) + '">Mover para ' + esc(ETAPA[q.etapa_sugerida] || q.etapa_sugerida) + "</button></p>" : "");
    }
    document.addEventListener("click", async function (ev) {
      var b = ev.target.closest("[data-ia-etapa]"); if (!b) return;
      var c = P.conversaAtual && P.conversaAtual(); if (!c) return;
      var r = await supa().from("wa_contatos").update({ etapa: b.dataset.iaEtapa }).eq("id", c.id).select("id");
      if (r.error || !(r.data && r.data.length)) return aviso("Não consegui mudar a etapa.", true);
      c.etapa = b.dataset.iaEtapa; aviso("Etapa atualizada para " + (ETAPA[b.dataset.iaEtapa] || b.dataset.iaEtapa) + "."); marcarFicha();
    });
    var obsT = null;
    function observar() {
      var lista = $("cvLista"), ficha = $("cvFicha");
      var mo = new MutationObserver(function () {
        clearTimeout(obsT);
        obsT = setTimeout(function () {
          var ids = Array.prototype.map.call(document.querySelectorAll("#cvLista .wa-item[data-cv]"), function (it) { return it.dataset.cv; });
          var faltam = ids.filter(function (id) { return !(id in quals); });
          if (faltam.length) lerQuals(faltam); else { marcarLista(); marcarFicha(); }
        }, 150);
      });
      if (lista) mo.observe(lista, { childList: true, subtree: true });
      if (ficha) mo.observe(ficha, { childList: true, attributes: true, attributeFilter: ["hidden"] });
    }
    observar();
    /* a qualificação muda a cada 10 minutos: relê de vez em quando com a aba aberta */
    setInterval(function () { if (document.hidden) return; var ids = Object.keys(quals); quals = {}; if (ids.length) lerQuals(ids); }, 5 * 60e3);

    /* ---------- painel de créditos da IA (só o master) ---------- */
    var usd = function (v) { return "US$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: Number(v) < 1 ? 4 : 2 }); };
    var gasto = null;
    function desenharGasto() {
      var g = gasto; if (!g) return;
      var orc = Number(g.orcamento || 120), total = Number(g.total || 0), pct = orc ? total * 100 / orc : 0;
      $("iaGNum").textContent = usd(total); $("iaGDe").textContent = " de " + usd(orc).replace(/,(\d{2})\d+$/, ",$1");
      $("iaGPct").textContent = (pct < 1 && pct > 0 ? pct.toFixed(2) : Math.round(pct)).toString().replace(".", ",") + "%";
      var barra = $("iaGBarra"); barra.setAttribute("aria-valuenow", String(Math.min(100, Math.round(pct))));
      barra.classList.toggle("alerta", pct >= 70 && pct < 90); barra.classList.toggle("critico", pct >= 90);
      $("iaGBarraI").style.width = Math.min(100, pct > 0 ? Math.max(pct, 0.6) : 0) + "%";
      var dias = g.dias || [], nDias = Number(g.dias_no_mes || 30), passados = dias.length || 1;
      var proj = total / passados * nDias;
      $("iaGProj").textContent = (g.inicio && g.fim ? "Ciclo de " + String(g.inicio).slice(8, 10) + "/" + String(g.inicio).slice(5, 7) + " a " + String(g.fim).slice(8, 10) + "/" + String(g.fim).slice(5, 7) + (g.renova_hora ? " (renova em " + String(g.renova_em).slice(8, 10) + "/" + String(g.renova_em).slice(5, 7) + " às " + g.renova_hora + ", junto com o crédito da API). " : " (renova no dia " + (g.ciclo_dia || 5) + ", o dia do pagamento). ") : "") + (total > 0 ? "No ritmo atual, o ciclo fecha em cerca de " + usd(proj) + " (" + Math.round(proj * 100 / orc) + "% do orçamento). Em reais: cerca de R$ " + (total * 5.5).toFixed(2).replace(".", ",") + " até agora." : "Nenhum uso da IA neste ciclo ainda.");
      if (!document.activeElement || document.activeElement.id !== "iaGOrc") $("iaGOrc").value = orc;
      /* crédito real da API (o que aparece no Claude Console): quanto sobra e quando vence */
      var cr = g.credito, pc = $("iaGCred");
      if (cr && cr.definido) {
        var ex = new Date(cr.expira), quando = ex.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        var pa = cr.por_agente || {};
        pc.textContent = "Crédito da API neste período: sobram " + usd(cr.resto) + " de " + usd(cr.credito) + " (vence em " + quando + "). Lia " + usd(pa.lia) + " · Bob " + usd(pa.bob) + "."
          + (cr.economia ? " Sobrou só a reserva: a IA está respondendo no nível Básico para não parar." : "");
        pc.hidden = false;
      } else pc.hidden = true;
      var T = { classificar: "qualificação", auto: "resposta automática", sugestao: "sugestões", resumo: "resumos", proximo: "próximo passo", sessao: "resumo das sessões", bob_estudo: "Bob · estudo", bob_ficha: "Bob · fichas dos leads", bob_revisao: "Bob · revisão da Lia", bob_rodada: "Bob · rodadas de estratégia", bob_conversa: "Bob · conversa com você" };
      var pt = g.por_tipo || {}; $("iaGTipos").textContent = Object.keys(pt).length ? "Onde foi gasto: " + Object.keys(pt).sort(function (a, b) { return pt[b] - pt[a]; }).map(function (k) { return (T[k] || k) + " " + usd(pt[k]); }).join(" · ") + "." : "";
      /* gráfico: gasto acumulado por dia do mês (as barras sobem); linha tracejada = orçamento, quando cabe na escala */
      var W = 640, H = 200, L = 44, R = 8, TOP = 12, B = 26, pw = W - L - R, ph = H - TOP - B;
      var acum = [], soma = 0; dias.forEach(function (d) { soma += Number(d.usd || 0); acum.push({ dia: d.dia, usd: Number(d.usd || 0), n: d.n, acum: soma }); });
      var topo = Math.max(soma * 1.25, proj * 0.5, 0.01), tetoVisivel = orc <= topo * 1.6;
      if (tetoVisivel) topo = Math.max(topo, orc * 1.08);
      var y = function (v) { return TOP + ph - (v / topo) * ph; }, slot = pw / nDias, bw = Math.max(4, slot - 2);
      var h = '<line class="eixo" x1="' + L + '" x2="' + (W - R) + '" y1="' + (TOP + ph) + '" y2="' + (TOP + ph) + '"></line>';
      [0, 0.5, 1].forEach(function (f) { var v = topo * f; h += '<text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(v === 0 ? "$0" : v >= 1 ? "$" + v.toFixed(0) : "$" + v.toFixed(v >= 0.1 ? 2 : 3)) + "</text>"; });
      for (var i = 0; i < nDias; i++) {
        var x = L + i * slot + (slot - bw) / 2, a2 = acum[i];
        if (a2) {
          var yy = y(a2.acum), alt = Math.max(TOP + ph - yy, a2.acum > 0 ? 2 : 0);
          h += '<rect class="alvo" data-i="' + i + '" x="' + (L + i * slot) + '" y="' + TOP + '" width="' + slot + '" height="' + ph + '" fill="transparent"></rect>';
          h += '<rect class="barra" x="' + x.toFixed(1) + '" y="' + (TOP + ph - alt).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + alt.toFixed(1) + '" rx="' + Math.min(4, bw / 2) + '"></rect>';
        } else h += '<rect class="barra futuro" x="' + x.toFixed(1) + '" y="' + (TOP + ph - 2) + '" width="' + bw.toFixed(1) + '" height="2" rx="1"></rect>';
        var dt = new Date(String((dias[0] && dias[0].dia) || g.inicio || "2026-01-01").slice(0, 10) + "T12:00:00Z"); dt.setUTCDate(dt.getUTCDate() + i);
        var dd = String(dt.getUTCDate()).padStart(2, "0"), passo = Math.max(1, Math.round(nDias / 6));
        if (i === 0 || i % passo === 0 || i === nDias - 1) h += '<text x="' + (L + i * slot + slot / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + (i === 0 || dt.getUTCDate() === 1 ? dd + "/" + String(dt.getUTCMonth() + 1).padStart(2, "0") : dd) + "</text>";
      }
      if (tetoVisivel) h += '<line class="teto" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(orc) + '" y2="' + y(orc) + '"></line><text x="' + (W - R) + '" y="' + (y(orc) - 5) + '" text-anchor="end">orçamento ' + esc(usd(orc)) + "</text>";
      var svg = $("iaGGraf"); svg.innerHTML = h; svg._acum = acum;
    }
    $("iaGGraf").addEventListener("mousemove", function (ev) {
      var r = ev.target.closest(".alvo"), dica = $("iaGDica"); if (!r) { dica.hidden = true; return; }
      var a = this._acum[Number(r.dataset.i)]; if (!a) return;
      var box = this.getBoundingClientRect(), x = (Number(r.getAttribute("x")) + Number(r.getAttribute("width")) / 2) / 640 * box.width;
      dica.innerHTML = "<b>Dia " + esc(String(a.dia).slice(8, 10)) + "/" + esc(String(a.dia).slice(5, 7)) + "</b><br>No dia: " + esc(usd(a.usd)) + " (" + esc(a.n) + " usos)<br>Acumulado: " + esc(usd(a.acum));
      dica.style.left = x + "px"; dica.style.top = (ev.clientY - box.top) + "px"; dica.hidden = false;
    });
    $("iaGGraf").addEventListener("mouseleave", function () { $("iaGDica").hidden = true; });
    async function carregarGasto() {
      if (!(window.CrmConta && window.CrmConta.master && window.CrmConta.principal)) return;
      try { gasto = await P.ler(supa().rpc("crm_admin_ia_gasto")); $("iaGastoCartao").hidden = false; desenharGasto(); } catch (e) { /* sem painel */ }
    }
    $("iaGSalvar").addEventListener("click", async function () {
      var v = Number($("iaGOrc").value); if (!(v >= 1)) return aviso("Escreva o orçamento em dólares (ex.: 120).", true);
      try { var r = await P.ler(supa().rpc("crm_admin_ia_orcamento", { p_usd: v })); if (r && r.ok === false) return aviso(r.erro, true); aviso("Orçamento salvo."); await carregarGasto(); } catch (e) { P.falha(e); }
    });

    window.WaIa = { abrir: async function () { await carregar(); await Promise.all([regras(), perguntas(), carregarGasto()]); } };
    carregar();
  }
  if (window.WaPainel) iniciar(); else document.addEventListener("wa-painel-pronto", iniciar, { once: true });
})();
