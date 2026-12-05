/* CRM · Bob, o estrategista que acompanha a Lia.
   De um lado o que a Lia faz com os leads, do outro o que o Bob revisa, corrige e ensina.
   O Bob roda no servidor (função crm-bob); aqui só mostramos, ligamos, pausamos e respondemos os pedidos dele. */
(function () {
  "use strict";
  function iniciar() {
    var P = window.WaPainel; if (!P) return;
    var $ = P.$, esc = P.esc, supa = P.supa, aviso = P.aviso;
    var secao = document.querySelector('[data-painel="bob"]'); if (!secao) return;
    var painel = null, ultimo = 0, relogio = null, voltas = 0, primeira = true;
    var NIVEL = { basico: "Básico", medio: "Médio", avancado: "Alto", alto_plus: "Alto Plus", extra: "Extra", extra_plus: "Extra Plus" };
    var ROTULO = {
      lia: { rascunho: "Escreveu e mandou para o Bob revisar", escalada: "Pediu ajuda ao Bob", enviada: "Enviou", equipe: "Passou para a equipe", descartada: "Não enviou" },
      bob: { revisao: "Revisão", licao: "Lição para a Lia", apresentacao: "Apresentação", estudo: "Estudo das aulas", fichas: "Fichas dos leads", conflito: "Regra em conflito com as aulas", decisao: "Preciso da sua decisão",
        duvida: "Dúvida para você", explicacao: "Explicação", aprovacao: "Pedido de aprovação", rodada: "Rodada de follow-up", conversa: "Resposta para você", erro: "Erro", parado: "Parei", aviso: "Aviso" },
      mauricio: { conversa: "Você escreveu", decisao: "Você decidiu" }, sistema: {}
    };
    function usd(v) { return "US$ " + Number(v || 0).toFixed(2).replace(".", ","); }
    function quando(iso) { var d = new Date(iso); return (d.toDateString() === new Date().toDateString() ? "" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " ") + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); }
    function visivel() { return !secao.hidden && !document.hidden; }

    /* ---------- situação, placar e chaves ---------- */
    function pintar() {
      var p = painel || {};
      var s = $("bobSitu");
      if (!p.existe) { s.className = "selo"; s.textContent = "Não disponível nesta conta"; $("bobCorpo").hidden = true; return; }
      $("bobCorpo").hidden = false;
      var estudando = (p.lotes || []).some(function (l) { return l.status === "enviado"; });
      var ligado = p.ativo && (p.revisar || p.rodadas);
      s.className = "selo " + (ligado ? "ok" : estudando ? "pendente" : "");
      s.textContent = !p.ativo ? "Desligado" : estudando ? "Estudando" : ligado ? "Trabalhando" : p.tem_manual ? "Pausado" : "Aguardando o estudo";
      $("bobMissao").textContent = "Missão: " + (p.missao || "") + " · Bob no nível " + (NIVEL[p.nivel] || p.nivel || "") + ", Lia no nível " + (NIVEL[p.nivel_lia] || p.nivel_lia || "") + ".";
      var h = p.hoje || {}, f = p.fichas || {};
      var itens = [
        [h.lia_respostas, "respostas da Lia hoje"], [h.aprovadas, "o Bob aprovou"], [h.corrigidas, "o Bob corrigiu"], [h.para_mauricio, "vieram para você"],
        [h.sem_revisao, "saíram sem revisão"], [p.licoes, "lições ativas"], [f.quentes, "leads quentes"], [f.mornos, "leads mornos"], [p.reunioes, "reuniões marcadas"]
      ];
      $("bobPlacar").innerHTML = itens.map(function (i) { return '<div class="bob-num"><b>' + esc(Number(i[0] || 0).toLocaleString("pt-BR")) + "</b><span>" + esc(i[1]) + "</span></div>"; }).join("");
      var c = p.credito, g = p.gasto_hoje || {}, cr = $("bobCredito");
      if (c && c.definido) {
        var v = new Date(c.expira), pct = Number(c.credito) ? Math.round(Number(c.gasto) * 100 / Number(c.credito)) : 0;
        cr.hidden = false;
        cr.textContent = "Crédito da API: sobram " + usd(c.resto) + " de " + usd(c.credito) + " (" + pct + "% usado; vence em " + v.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " às " + v.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
          + "). No período: Lia " + usd((c.por_agente || {}).lia) + " · Bob " + usd((c.por_agente || {}).bob) + ". Hoje: Lia " + usd(g.lia) + " · Bob " + usd(g.bob) + "."
          + (c.economia ? " A Lia está no modo econômico (nível Básico) para não parar." : "");
      } else cr.hidden = true;
      var nv = $("bobNivel");
      if (document.activeElement !== nv) nv.value = p.nivel || "extra_plus";
      nv.disabled = !p.dono || !p.ativo;
      nivelInfo();
      var rv = $("bobRevisar"), rd = $("bobRodadas");
      if (document.activeElement !== rv) rv.checked = !!p.revisar;
      if (document.activeElement !== rd) rd.checked = !!p.rodadas;
      rv.disabled = rd.disabled = !p.dono || !p.ativo;
      $("bobPausar").hidden = !p.dono || !ligado;
      $("bobSemManual").hidden = !!p.tem_manual;
      $("bobManualVer").hidden = !p.tem_manual || !p.dono;
      var n = Number(p.aprovacoes_pendentes || 0), aba = document.querySelector('#abas .aba[data-aba="bob"]');
      if (aba) { var bd = aba.querySelector(".bob-bd"); if (!bd) { bd = document.createElement("b"); bd.className = "crm-bd bob-bd"; aba.appendChild(bd); } bd.textContent = n; bd.hidden = !n; }
    }
    async function carregar() {
      try { painel = await P.ler(supa().rpc("crm_bob_painel")); pintar(); } catch (e) { /* sem acesso: a aba fica vazia */ }
    }
    async function ligar(revisar, rodadas) {
      try {
        var r = await P.ler(supa().rpc("crm_bob_ligar", { p_revisar: revisar, p_rodadas: rodadas }));
        if (r && r.ok === false) aviso(r.erro, true); else aviso("Pronto: o Bob já está seguindo o que você marcou.");
      } catch (e) { P.falha(e, "Não consegui mudar o Bob."); }
      await carregar();
    }
    /* ---------- nível do Bob: o preço por token de cada nível (saída, US$ por milhão), o mesmo da função crm-bob ---------- */
    var PRECO = { basico: 0.5, medio: 10, avancado: 20, alto_plus: 20, extra: 40, extra_plus: 40 };
    var ROT_NIVEL = {};
    Array.prototype.forEach.call($("bobNivel").options, function (o) { ROT_NIVEL[o.value] = o.textContent; });
    function nivelInfo() {
      var p = painel || {}, medias = p.revisao_media_usd && typeof p.revisao_media_usd === "object" ? p.revisao_media_usd : {};
      /* referência: a média real do nível atual; se ainda não tem, a de qualquer nível que já rodou */
      var ref = medias[p.nivel] ? p.nivel : Object.keys(medias).filter(function (k) { return PRECO[k] && Number(medias[k]); })[0], m = ref ? Number(medias[ref]) : 0;
      Array.prototype.forEach.call($("bobNivel").options, function (o) {
        var est = m && PRECO[o.value] ? m * PRECO[o.value] / PRECO[ref] : 0;
        o.textContent = ROT_NIVEL[o.value] + (est ? " · " + (est < 0.01 ? "menos de US$ 0,01" : "~" + usd(est)) + " por revisão" : "");
      });
      var t = !p.dono ? "Só o dono da conta muda o nível."
        : m ? (ref === p.nivel ? "Hoje cada revisão do Bob custa em média " + usd(m) + " (últimos 7 dias). " : "") + "Os valores da lista são estimativas por revisão; o estudo das aulas e as fichas dos leads custam mais."
        : "Quanto mais alto o nível, melhor a estratégia do Bob e maior o custo de cada revisão.";
      $("bobNivelInfo").textContent = t + " A mudança vale a partir da próxima revisão.";
    }
    $("bobNivel").addEventListener("change", async function () {
      var sel = this, novo = sel.value;
      sel.disabled = true;
      try {
        var r = await P.ler(supa().rpc("crm_bob_nivel", { p_nivel: novo }));
        if (r && r.ok === false) aviso(r.erro, true); else aviso("Pronto: o Bob agora está no nível " + (NIVEL[novo] || novo) + ".");
      } catch (e) { P.falha(e, "Não consegui mudar o nível do Bob."); }
      sel.blur(); await carregar();
    });
    $("bobRevisar").addEventListener("change", function () { ligar(this.checked, null); });
    $("bobRodadas").addEventListener("change", function () { ligar(null, this.checked); });
    $("bobPausar").addEventListener("click", function () { ligar(false, false); });

    /* ---------- ao vivo: duas conversas ---------- */
    function bolha(m) {
      var r = (ROTULO[m.agente] || {})[m.tipo] || "";
      var quem = m.agente === "mauricio" ? " eu" : m.agente === "sistema" ? " sis" : "";
      return '<div class="bob-msg' + quem + (m.tipo === "erro" || m.tipo === "parado" ? " erro" : "") + '" data-fio="' + esc(m.id) + '">'
        + '<small>' + esc(quando(m.criado_em)) + (r ? " · " + esc(r) : "") + (m.contato ? " · " + esc(m.contato) : "") + "</small>"
        + "<p>" + esc(m.texto || "").replace(/\n/g, "<br>") + "</p></div>";
    }
    function acrescentar(lista) {
      if (!lista.length) return;
      var cols = { lia: $("bobFioLia"), bob: $("bobFioBob") };
      Object.keys(cols).forEach(function (k) {
        var col = cols[k], meus = lista.filter(function (m) { return k === "lia" ? m.agente === "lia" : m.agente !== "lia"; });
        if (!meus.length) return;
        var noFim = col.scrollHeight - col.scrollTop - col.clientHeight < 80;
        var vz = col.querySelector(".vazio"); if (vz) vz.remove();
        col.insertAdjacentHTML("beforeend", meus.map(bolha).join(""));
        while (col.children.length > 300) col.removeChild(col.firstChild);
        if (noFim || primeira) col.scrollTop = col.scrollHeight;
      });
      ultimo = Math.max(ultimo, lista[lista.length - 1].id);
    }
    async function fio() {
      try { acrescentar(await P.ler(supa().rpc("crm_bob_feed_lista", { p_depois: ultimo })) || []); primeira = false; } catch (e) { /* tenta de novo na próxima volta */ }
    }

    /* ---------- pedidos do Bob (o que tem custo espera o seu sim) ---------- */
    async function pedidos() {
      try {
        var l = await P.ler(supa().rpc("crm_bob_pedidos")) || [], abertos = l.filter(function (a) { return a.status === "pendente"; });
        var dono = painel && painel.dono;
        $("bobPedCartao").hidden = !l.length;
        var st = $("bobPedSitu"); st.textContent = abertos.length ? abertos.length + " esperando" : "Nenhum esperando"; st.className = "selo " + (abertos.length ? "pendente" : "ok");
        var NOME = { aprovado: "Aprovado", recusado: "Você disse agora não", executado: "Feito", erro: "Deu erro", vencido: "Venceu" };
        $("bobPedidos").innerHTML = l.map(function (a) {
          return '<div class="ia-perg"><b>M' + esc(a.id) + " · " + esc(a.titulo) + "</b>"
            + (Number(a.custo_brl) ? ' <span class="selo pendente">cerca de R$ ' + esc(Number(a.custo_brl).toFixed(2).replace(".", ",")) + "</span>" : ' <span class="selo ok">sem custo</span>')
            + (a.explicacao ? '<p class="ajuda" style="margin:6px 0 0;white-space:pre-wrap">' + esc(a.explicacao) + "</p>" : "")
            + (a.status === "pendente" ? (dono ? '<div class="acoes" style="margin-top:8px"><button class="btn peq" type="button" data-bob-dec="aprovar" data-bob-id="' + esc(a.id) + '">Aprovar</button> <button class="btn peq contorno" type="button" data-bob-dec="recusar" data-bob-id="' + esc(a.id) + '">Agora não</button></div>' : "")
              : '<p class="ajuda" style="margin:6px 0 0"><b>' + esc(NOME[a.status] || a.status) + "</b>" + (a.decidido_em ? " em " + esc(quando(a.decidido_em)) : "") + "</p>")
            + "</div>";
        }).join("");
      } catch (e) { /* sem pedidos */ }
    }
    $("bobPedidos").addEventListener("click", async function (ev) {
      var b = ev.target.closest("[data-bob-dec]"); if (!b) return;
      b.disabled = true;
      try {
        var r = await P.ler(supa().rpc("crm_bob_decidir", { p_id: Number(b.dataset.bobId), p_decisao: b.dataset.bobDec }));
        if (r && r.ok === false) aviso(r.erro, true); else aviso(b.dataset.bobDec === "aprovar" ? "Aprovado. O Bob vai executar." : "Combinado: o Bob não faz este.");
      } catch (e) { P.falha(e, "Não consegui registrar a decisão."); }
      await Promise.all([pedidos(), carregar()]);
    });

    /* ---------- fila do Bob: a ficha e o próximo passo de cada lead ---------- */
    var ONDE = { dor: "esfriou na dor", conexao: "esfriou na conexão", valor: "esfriou no valor", preco: "esfriou no preço", nao_esfriou: "não esfriou", sem_conversa: "nunca respondeu" };
    async function fila() {
      try {
        var l = await P.ler(supa().rpc("crm_bob_fila")) || [];
        $("bobFilaSitu").textContent = l.length ? l.length + " leads" : "Vazia"; $("bobFilaSitu").className = "selo " + (l.length ? "ok" : "");
        $("bobFila").innerHTML = l.map(function (f) {
          var onde = f.optout ? "pediu para não receber" : f.parar ? "o Bob parou: " + (f.motivo_parar || "sem motivo anotado") : (ONDE[f.onde_esfriou] || "");
          return '<details class="bob-ficha"><summary><b>' + esc(f.nome) + '</b> <span class="ia-temp ' + esc(f.temperatura || "") + '">' + esc(f.temperatura || "sem leitura") + "</span>"
            + (f.janela ? ' <span class="selo ok">conversa aberta</span>' : "") + (f.com_equipe ? ' <span class="selo pendente">com a equipe</span>' : "")
            + '<span class="vazio"> ' + esc(onde) + "</span></summary>"
            + (f.resumo ? "<p><b>Leitura do Bob:</b> " + esc(f.resumo) + "</p>" : "")
            + (f.objecao ? "<p><b>Objeção:</b> " + esc(f.objecao) + "</p>" : "")
            + (f.proximo_passo ? "<p><b>Próximo passo:</b> " + esc(f.proximo_passo) + "</p>" : "")
            + (f.mensagem ? '<p><b>Mensagem que ele sugere:</b> "' + esc(f.mensagem) + '"</p>' : "")
            + '<p><button class="btn peq contorno" type="button" data-bob-conv="' + esc(f.contato_id) + '">Abrir a conversa</button></p></details>';
        }).join("") || '<p class="vazio">O Bob monta a fila depois de estudar as aulas e ler a conversa de cada lead do lançamento.</p>';
      } catch (e) { $("bobFila").innerHTML = '<p class="aviso">Não consegui ler a fila.</p>'; }
    }
    $("bobFila").addEventListener("click", function (ev) { var b = ev.target.closest("[data-bob-conv]"); if (b && P.abrirConversaDe) P.abrirConversaDe(b.dataset.bobConv); });

    /* ---------- lições que o Bob ensinou (são regras da Lia: dá para tirar) ---------- */
    async function licoes() {
      try {
        var r = await supa().from("crm_ia_regras").select("id,texto,motivo,criado_em").eq("origem", "bob").eq("ativa", true).order("id", { ascending: false });
        var l = r.data || [], dono = painel && painel.dono;
        $("bobLicSitu").textContent = l.length; $("bobLicSitu").className = "selo " + (l.length ? "ok" : "");
        $("bobLicoes").innerHTML = l.map(function (g) {
          return '<div class="sms-linha"><div><p style="margin:0">' + esc(g.texto) + "</p>" + (g.motivo ? '<p class="ajuda" style="margin:2px 0 0">Por quê: ' + esc(g.motivo) + "</p>" : "") + "</div>"
            + (dono ? '<div><button class="btn peq contorno" type="button" data-bob-tirar="' + esc(g.id) + '">Tirar</button></div>' : "") + "</div>";
        }).join("") || '<p class="vazio">Nenhuma lição ainda. Elas aparecem aqui assim que o Bob ensinar algo à Lia.</p>';
      } catch (e) { $("bobLicoes").innerHTML = '<p class="aviso">Não consegui ler as lições.</p>'; }
    }
    $("bobLicoes").addEventListener("click", async function (ev) {
      var b = ev.target.closest("[data-bob-tirar]"); if (!b) return;
      if (b.dataset.certeza !== "1") { b.dataset.certeza = "1"; b.textContent = "Tirar mesmo?"; setTimeout(function () { b.dataset.certeza = ""; b.textContent = "Tirar"; }, 4000); return; }
      var r = await supa().from("crm_ia_regras").delete().eq("id", b.dataset.bobTirar).select("id");
      if (r.error || !(r.data && r.data.length)) return aviso("Não consegui tirar a lição.", true);
      aviso("Lição tirada: a Lia deixa de seguir."); await Promise.all([licoes(), carregar()]);
    });

    /* ---------- manual do Bob ---------- */
    $("bobManualVer").addEventListener("click", async function () {
      var cx = $("bobManual");
      if (!cx.hidden) { cx.hidden = true; this.textContent = "Ver o manual"; return; }
      try {
        var m = await P.ler(supa().rpc("crm_bob_manual")) || {};
        cx.textContent = (m.mapa ? "COMO O BOB EXPLICA O MAPA\n" + m.mapa + "\n\n" : "") + (m.manual || "O manual ainda não foi escrito.");
        cx.hidden = false; this.textContent = "Fechar o manual";
      } catch (e) { P.falha(e, "Não consegui abrir o manual."); }
    });

    /* ---------- atualização sozinha enquanto a aba está aberta ---------- */
    function volta() {
      if (!visivel()) return;
      voltas++;
      fio();
      if (voltas % 4 === 0) { carregar(); pedidos(); }
      if (voltas % 12 === 0) { fila(); licoes(); }
    }
    window.WaBob = { abrir: async function () {
      await carregar();
      await Promise.all([fio(), pedidos(), fila(), licoes()]);
      if (!relogio) relogio = setInterval(volta, 5000);
    } };
    carregar();
  }
  if (window.WaPainel) iniciar(); else document.addEventListener("wa-painel-pronto", iniciar, { once: true });
})();
