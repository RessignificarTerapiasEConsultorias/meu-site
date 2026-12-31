/* Casa da terapeuta: telas do menu (Início, Clientes, Agenda, Mapas, Financeiro, Ajustes) e as janelas que várias telas usam. */
(function (C) {
  const esc = C.esc, brl = C.brl;
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  C.MESES = MESES;
  const Mes = function (m) { return MESES[m].charAt(0).toUpperCase() + MESES[m].slice(1); };
  C.CONVITE_PADRAO = "Preparei uma área só sua para acompanharmos o seu processo: os seus mapas, a anamnese, as ações combinadas e o resumo de cada sessão. Tudo fica guardado com sigilo: só você e eu vemos.";
  C.MODELO_PADRAO = [
    { k: "queixa", p: "O que te trouxe até aqui? O que mais incomoda hoje?" },
    { k: "objetivos", p: "O que você espera alcançar com o processo?" },
    { k: "historico", p: "Momentos marcantes da sua história (perdas, mudanças, fases difíceis)" },
    { k: "familia", p: "Família e relacionamentos" },
    { k: "trabalho", p: "Trabalho e finanças" },
    { k: "saude", p: "Saúde: doenças, acompanhamento médico, psicológico ou psiquiátrico" },
    { k: "medicacao", p: "Medicações em uso" },
    { k: "sono", p: "Como está o seu sono?" },
    { k: "rotina", p: "Alimentação, atividade física e rotina" },
    { k: "tentativas", p: "O que você já tentou antes para resolver?" },
    { k: "observacoes", p: "Algo mais que você queira contar" }
  ];
  C.modelo = function () { const m = C.d.ajustes && C.d.ajustes.anamnese_modelo; return Array.isArray(m) && m.length ? m : C.MODELO_PADRAO; };
  C.testesAtivos = function () {
    if (C.ehMaster) return C.TESTES_ORDEM.slice();
    const l = C.pagina && C.pagina.dados && C.pagina.dados.testes;   // os mapas ativos na página da terapeuta
    return Array.isArray(l) ? C.TESTES_ORDEM.filter(function (t) { return l.indexOf(t) > -1; }) : ["travas"];
  };

  /* chave liga/desliga dentro de formulários */
  C.chave = function (nome, on, rot) { return '<button type="button" class="t-chave' + (on ? " on" : "") + '" role="switch" aria-checked="' + !!on + '" aria-label="' + esc(rot || nome) + '" data-chave="' + nome + '"></button>'; };
  C.lerChave = function (raiz, nome) { const b = raiz.querySelector('[data-chave="' + nome + '"]'); return !!(b && b.classList.contains("on")); };
  document.addEventListener("click", function (e) {
    const b = e.target.closest("[data-chave]");
    if (b && !b.disabled) { const on = !b.classList.contains("on"); b.classList.toggle("on", on); b.setAttribute("aria-checked", on); b.dispatchEvent(new Event("change", { bubbles: true })); }
    const c = e.target.closest("[data-chip-toggle]");
    if (c) c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") !== "true");
  });
  /* master: quem é só de mentoria ou de consultoria também está na lista, com o serviço ao lado do nome */
  const rotServ = function (c) { const s = c.terapia === false && c.servicos ? c.servicos : []; return s.length ? " · " + s.map(function (x) { return x === "mentoria" ? "Mentoria" : "Consultoria"; }).join(" e ") : ""; };
  const selCliente = function (sel, so) {
    const l = C.d.clientes.filter(function (c) { return so === "todos" || c.situacao === "ativo" || c.id === sel; });
    return '<select id="jCli"><option value="">Escolha o cliente</option>' + l.map(function (c) { return '<option value="' + c.id + '"' + (c.id === sel ? " selected" : "") + ">" + esc(c.nome) + rotServ(c) + "</option>"; }).join("") + "</select>";
  };
  const valorTxt = function (v) { return v == null ? "" : String(Number(v).toFixed(2)).replace(".", ","); };
  C.proxima = function (pid) { return C.d.sessoes.find(function (s) { return s.perfil_id === pid && s.situacao === "agendada" && s.data >= C.hoje; }); };
  /* já começou (ou já passou)? Só aí aparece "Registrar". */
  C.agoraMin = function () { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  C.minutos = function (h) { if (!h) return null; const p = String(h).split(":"); return Number(p[0]) * 60 + Number(p[1] || 0); };
  C.passou = function (s) { return s.data < C.hoje || (s.data === C.hoje && (!s.hora || C.minutos(s.hora) <= C.agoraMin())); };
  /* versão nova: Agendar | Registrar na mesma janela */
  C.alternar = function (at) { return '<div class="k-alt" role="group" aria-label="O que fazer">' + [["agendar", "Agendar"], ["registrar", "Registrar"]].map(function (o) { return '<button type="button" data-alt="' + o[0] + '" aria-pressed="' + (o[0] === at) + '">' + o[1] + "</button>"; }).join("") + "</div>"; };
  C.numSessao = function (s) { return C.d.sessoes.filter(function (x) { return x.perfil_id === s.perfil_id && x.situacao === "realizada" && (x.data < s.data || (x.data === s.data && x.id !== s.id && String(x.hora || "") < String(s.hora || ""))); }).length + 1; };

  /* ---------- função do servidor (novo cliente e convite) ---------- */
  C.funcao = async function (corpo) {
    const s = (await supa().auth.getSession()).data.session;
    const r = await fetch(SUPABASE_URL + "/functions/v1/paciente-conta", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + (s ? s.access_token : "") }, body: JSON.stringify(corpo) });
    const j = await r.json().catch(function () { return {}; });
    if (!r.ok || j.erro) throw new Error(j.erro || "Não deu certo agora. Tente de novo.");
    return j;
  };

  /* ================= JANELAS ================= */
  /* master: os clientes dele nascem no painel master, em Pessoas. Aqui ele escolhe quem já tem cadastro e passa a atender em terapia */
  C.novoClienteMaster = function () {
    const j = C.janela({ titulo: "Novo cliente", corpo:
      '<p style="margin:0 0 14px">Escolha quem já tem cadastro. A pessoa passa a ter o processo terapêutico com os acessos padrão: ver e mudar o próprio cadastro, as áreas e ações e a anamnese; só ver as sessões e os mapas. Você muda isso depois, na ficha dela, em “O que o cliente vê”.</p>' +
      '<div class="t-campo"><label for="nmPessoa">Pessoa</label><select id="nmPessoa" disabled><option value="">Carregando…</option></select></div>' +
      '<p class="k-mini" style="margin:0">Quem ainda não tem cadastro você cria primeiro no <a href="painel-master.html">painel master</a>, em Pessoas e acessos.</p>',
      botoes: [{ txt: "Adicionar como cliente", acao: async function (j) {
        const v = j.q("#nmPessoa").value; if (!v) { C.toast("Escolha a pessoa.", true); return; }
        const r = await supa().rpc("terapia_paciente_adicionar", { p_perfil: v });
        if (r.error || !r.data || !r.data.ok) { C.toast("Não consegui adicionar. Tente de novo.", true); return; }
        j.fechar(); C.toast("Cliente adicionado."); await C.carregar(); location.hash = "#/clientes/" + v;
      } }, { txt: "Cancelar", cls: "sec" }] });
    supa().from("perfis").select("id,nome,papel,ativo").eq("papel", "cliente").order("nome").then(function (r) {
      const sel = j.q("#nmPessoa"); if (!sel) return;
      const livres = (r.data || []).filter(function (p) { const c = C.d.porId[p.id]; return p.ativo && (!c || c.terapia === false); });
      if (r.error) { sel.innerHTML = '<option value="">Não consegui carregar a lista</option>'; return; }
      sel.innerHTML = livres.length ? '<option value="">Escolha a pessoa</option>' + livres.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nome) + "</option>"; }).join("") : '<option value="">Todos com cadastro já são seus clientes</option>';
      sel.disabled = !livres.length;
    }, function () { const sel = j.q("#nmPessoa"); if (sel) sel.innerHTML = '<option value="">Não consegui carregar a lista</option>'; });
  };
  C.novoCliente = function (pre) {
    pre = pre || {};
    if (C.ehMaster) return C.novoClienteMaster();
    if (!C.pagina || !C.pagina.slug) return C.janela({ titulo: "Novo cliente", corpo: '<div class="t-aviso atencao">Monte a sua página do mapa primeiro: é por ela que o cliente entra na área dele.</div>', botoes: [{ txt: "Entendi", cls: "sec" }] });
    const pad = C.d.ajustes.valor_sessao;
    C.janela({ titulo: pre.titulo || "Novo cliente", corpo:
      '<div class="t-campo"><label for="nNome">Nome completo</label><input id="nNome" maxlength="120" autocomplete="off" value="' + esc(pre.nome || "") + '"></div>' +
      '<div class="t-campo"><label for="nEmail">E-mail</label><input id="nEmail" type="email" maxlength="160" autocomplete="off" value="' + esc(pre.email || "") + '"><div class="ajuda">É por ele que o cliente entra na área dele. Nada é enviado agora: o convite você manda quando quiser.</div></div>' +
      '<div class="t-linha2"><div class="t-campo"><label for="nZap">WhatsApp</label><input id="nZap" inputmode="tel" maxlength="20" value="' + esc(pre.whatsapp || "") + '"></div>' +
      '<div class="t-campo"><label for="nValor">Valor da sessão</label><input id="nValor" inputmode="decimal" placeholder="' + (pad != null ? esc(valorTxt(pad)) : "Ex.: 180,00") + '"><div class="ajuda">' + (pad != null ? "Em branco: usa o seu valor padrão (" + brl(pad) + ")." : "Pode deixar em branco e definir depois.") + "</div></div></div>",
      botoes: [{ txt: "Cadastrar cliente", acao: async function (j) {
        const v = j.q("#nValor").value.trim(), valor = v ? C.lerValor(v) : null;
        if (v && valor === null) { C.toast("Confira o valor da sessão.", true); return; }
        try {
          const r = await C.funcao({ acao: "novo", nome: j.q("#nNome").value.trim(), email: j.q("#nEmail").value.trim(), whatsapp: j.q("#nZap").value.trim(), valor_sessao: valor });
          j.fechar(); await C.carregar();
          location.hash = "#/clientes/" + r.id;
          if (r.ja_era) { C.toast("Esta pessoa já era sua cliente."); return; }
          const c = C.d.porId[r.id];
          C.janela({ titulo: "Cliente cadastrado", semFoco: true, corpo: "<p style=\"margin:0\"><b>" + esc(c ? c.nome : "O cliente") + "</b> já está na sua clínica. Quer mandar agora o e-mail para " + esc(C.primeiro(c && c.nome)) + " criar a senha e entrar na área dele?</p>",
            botoes: [{ txt: "Mandar o convite", acao: function (j2) { return C.convidar(r.id).then(function () { j2.fechar(); }); } }, { txt: "Depois", cls: "sec" }] });
        } catch (e) { C.toast(e.message, true); }
      } }, { txt: "Cancelar", cls: "sec" }] });
  };
  C.convidar = async function (pid) {
    try { const r = await C.funcao({ acao: "convidar", paciente_id: pid }); C.toast("Convite enviado para " + r.email + "."); return true; }
    catch (e) { C.toast(e.message, true); return false; }
  };

  /* horário que já passou: pergunta antes de agendar (5 minutos de folga para quem marca "agora").
     Devolve a hora a usar, ou null se a pessoa quiser corrigir. Antes do meio-dia, oferece a mesma hora da tarde (06:22 → 18:22). */
  C.conferirHorario = function (data, hora) {
    const rel = C.temFuso && window.Fuso ? Fuso.relogio(new Date(), C.fusoAgenda()) : null, hoje = rel ? rel.data : C.hoje, agora = rel ? C.minutos(rel.hora) : C.agoraMin();   /* o relógio da agenda, não o do aparelho */
    const antes = data < hoje || (data === hoje && !!hora && C.minutos(hora) < agora - 5);
    if (!antes) return Promise.resolve({ hora: hora });
    const m = hora ? C.minutos(hora) + 720 : 0, tarde = data === hoje && m > agora && m < 1440 && m - 720 < 720 ? String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0") : "";
    return new Promise(function (ok) {
      const b = function (txt, cls, v) { return { txt: txt, cls: cls, acao: function (j) { j.fechar(); ok(v); } }; };
      C.janela({ titulo: "Esse horário já passou", fixa: true, semFoco: true, corpo: '<p style="margin:0">Você escolheu <b>' + (data === hoje ? "hoje" : C.data(data)) + (hora ? ", às " + esc(hora) : "") + "</b>. É isso mesmo?" + (tarde ? " Se era à tarde ou à noite, toque em “Agendar às " + tarde + "”." : "") + "</p>",
        botoes: (tarde ? [b("Agendar às " + tarde, "", { hora: tarde })] : []).concat([b("Corrigir o horário", tarde ? "sec" : "", null), b("Agendar assim mesmo", "sec", { hora: hora })]) });
    });
  };

  /* agendar uma sessão (ou várias, toda semana no mesmo horário) */
  C.agendarSessao = function (pid, data, hora) {
    const aj = C.d.ajustes;
    C.janela({ titulo: C.v2 ? "Sessão" : "Agendar sessão", semFoco: C.v2, corpo: (C.v2 ? C.alternar("agendar") : "") +
      '<div class="t-campo"><label for="jCli">Cliente</label>' + selCliente(pid) + "</div>" +
      '<div class="t-linha2"><div class="t-campo"><label for="aData">Data</label><input id="aData" type="date" value="' + (data || C.hoje) + '"></div><div class="t-campo"><label for="aHora">Hora</label><input id="aHora" type="time" value="' + esc(hora || C.hora(aj.inicio) || "") + '"></div></div>' +
      (C.temFuso ? '<p class="k-fuso" id="aFuso" aria-live="polite"></p><div id="aFusoCli"></div>' : "") +
      '<div class="t-linha2"><div class="t-campo"><label for="aDur">Duração (minutos)</label><input id="aDur" type="number" min="10" max="300" value="' + (aj.duracao_min || 50) + '"></div>' +
      '<div class="t-campo"><label for="aRep">Repetir</label><select id="aRep"><option value="1">Só esta</option><option value="4">Toda semana, 4 vezes</option><option value="8">Toda semana, 8 vezes</option><option value="12">Toda semana, 12 vezes</option><option value="q4">A cada 15 dias, 4 vezes</option></select></div></div>' +
      (C.temFuso ? C.linkCampo("aLink", "") : ""),
      botoes: [{ txt: "Agendar", acao: async function (j) {
        const p = j.q("#jCli").value, d = j.q("#aData").value, rep = j.q("#aRep").value;
        if (!p) { C.toast("Escolha o cliente.", true); return; }
        if (!d) { C.toast("Escolha a data.", true); return; }
        const link = C.temFuso ? C.lerLink(j.q("#aLink").value) : { ok: true, valor: null };
        if (!link.ok) { C.toast("O endereço da videochamada precisa começar com https://", true); return; }
        const passo = rep === "q4" ? 14 : 7, vezes = rep === "q4" ? 4 : Number(rep), dur = Number(j.q("#aDur").value) || null;
        const certo = await C.conferirHorario(d, j.q("#aHora").value || null); if (!certo) return;
        const hr = certo.hora;
        const cli = C.d.porId[p], linhas = [];
        /* fuso: a sessão é marcada no relógio de quem atende; o banco calcula o instante exato para o cliente ver no horário dele */
        const comFuso = C.temFuso ? { fuso: C.fusoAgenda(), link_chamada: link.valor } : {};
        for (let i = 0; i < vezes; i++) linhas.push(Object.assign({ perfil_id: p, data: C.somaDias(d, i * passo), hora: hr, duracao_min: dur, situacao: "agendada", valor: cli ? cli.valor : null }, comFuso));
        if (C.temFuso && j.q("#aFusoSel") && !(await C.salvarFusoCliente(p, j.q("#aFusoSel").value))) { C.toast("Não consegui salvar o fuso do cliente. Tente de novo.", true); return; }
        const r = await supa().from("terapia_sessoes").insert(linhas);
        if (r.error) { C.toast("Não consegui agendar. Tente de novo.", true); return; }
        j.fechar(); C.toast(vezes > 1 ? vezes + " sessões agendadas." : "Sessão agendada."); await C.atualizar();
        if (C.temFuso && hr) { const nova = C.d.sessoes.find(function (x) { return x.perfil_id === p && x.data === d && C.hora(x.hora) === hr && x.situacao === "agendada"; }); C.convite({ pid: p, data: d, hora: hr, minutos: dur || aj.duracao_min || 50, vezes: vezes, passo: passo, link: link.valor || (nova && nova.link_chamada) || null }); }
      } }, { txt: "Cancelar", cls: "sec" }],
      aoAbrir: function (j) {
        const b = j.q('[data-alt="registrar"]'); if (b) b.addEventListener("click", function () { const p = j.q("#jCli").value; j.fechar(); C.registrarSessao(null, p); });
        if (!C.temFuso) return;
        /* mostra o horário do cliente ao lado do seu, e avisa quando a série atravessa uma virada de horário de verão */
        const pinta = function (trocouCliente) {
          const p = j.q("#jCli").value, d = j.q("#aData").value, hr = j.q("#aHora").value, rep = j.q("#aRep").value, passo = rep === "q4" ? 14 : 7, vezes = rep === "q4" ? 4 : Number(rep);
          if (trocouCliente) j.q("#aFusoCli").innerHTML = p ? C.fusoCampo(p, "aFusoSel") : "";
          const sel = j.q("#aFusoSel"), ap = ((C.d.fichas || {})[p] || {}).fuso_aparelho, datas = [];
          for (let i = 0; i < vezes && d; i++) datas.push(C.somaDias(d, i * passo));
          j.q("#aFuso").innerHTML = d && hr ? C.fusoTexto(p, d, hr, datas, sel ? (sel.value || (Fuso.valido(ap) ? ap : "")) : null) : "";
        };
        j.el.addEventListener("change", function (e) { pinta(e.target.id === "jCli"); });
        j.el.addEventListener("input", function (e) { if (e.target.id === "aData" || e.target.id === "aHora") pinta(false); });
        pinta(true);
      } });
  };

  /* grava uma sessão (nova ou já existente), a tarefa como ação do plano e as notas privadas.
     Usada pela janela de registrar e pelo Encerrar da tela da sessão (casa-sessao.js).
     o = { tarefaAcao: a tarefa também vira ação, texto: notas privadas de agora, nota: notas privadas que já estavam no banco }
     Devolve { ok, id, semAcao, semNota }: semAcao e semNota avisam que a sessão foi salva mas aquela parte não. */
  C.gravarSessao = async function (s, reg, o) {
    o = o || {};
    const pid = reg.perfil_id;
    let id = s.id;
    const r = id ? await supa().from("terapia_sessoes").update(reg).eq("id", id) : await supa().from("terapia_sessoes").insert(reg).select("id").single();
    if (r.error) return { ok: false };
    if (!id) id = r.data.id;
    const res = { ok: true, id: id, semAcao: false, semNota: false };
    /* versão nova: a tarefa entra no plano como ação (sem repetir uma ação com o mesmo texto) */
    if (C.v2 && reg.situacao === "realizada" && reg.tarefa && reg.tarefa !== (s.tarefa || "") && o.tarefaAcao) {
      const igual = C.d.acoes.some(function (a) { return a.perfil_id === pid && a.status !== "cancelado" && String(a.titulo).trim().toLowerCase() === reg.tarefa.toLowerCase(); });
      if (!igual) {
        /* prazo: a próxima sessão marcada (nunca uma data que já passou); sem ela, 7 dias */
        const base = reg.data > C.hoje ? reg.data : C.hoje;
        const prox = C.d.sessoes.filter(function (x) { return x.perfil_id === pid && x.situacao === "agendada" && x.data > reg.data && x.data >= C.hoje; }).sort(function (a, b) { return a.data < b.data ? -1 : 1; })[0];
        const ra = await supa().from("acoes").insert({ perfil_id: pid, contexto: "terapia", titulo: reg.tarefa.slice(0, 140), responsavel: C.primeiro(C.nome(pid)) || null, prazo: prox ? prox.data : C.somaDias(base, 7) });
        if (ra.error) res.semAcao = true;
      }
    }
    if (o.texto || o.nota) {
      const rn = o.texto ? await supa().from("terapia_notas_privadas").upsert({ sessao_id: id, texto: o.texto, atualizado_em: new Date().toISOString() }, { onConflict: "sessao_id" }) : await supa().from("terapia_notas_privadas").delete().eq("sessao_id", id);
      if (rn.error) res.semNota = true;
    }
    return res;
  };

  /* registrar (ou editar) uma sessão: humor, tema, resumo, tarefa, notas privadas, valor e pagamento */
  C.registrarSessao = async function (s, pidNovo) {
    s = s || { perfil_id: pidNovo || "", data: C.hoje, situacao: "realizada" };
    let nota = "";
    if (s.id) { const rn = await supa().from("terapia_notas_privadas").select("texto").eq("sessao_id", s.id).maybeSingle(); nota = (rn.data && rn.data.texto) || ""; }
    const cli = C.d.porId[s.perfil_id];
    /* rascunho da tela da sessão (casa-sessao.js): o que já foi escrito lá aparece aqui, para nada se perder */
    const pre = (s.id && s.situacao === "agendada" && C.rascunhoDaSessao && C.rascunhoDaSessao(s.id)) || {};
    const de = function (k) { return pre[k] != null && pre[k] !== "" ? pre[k] : s[k]; };
    const futura = C.v2 && s.id && s.situacao === "agendada" && !C.passou(s);   /* versão nova: sessão que ainda vai acontecer abre para remarcar, não para registrar */
    const sit = s.situacao === "agendada" && !futura ? "realizada" : s.situacao;
    const valor = s.valor != null ? s.valor : (cli ? cli.valor : null);
    const j = C.janela({ titulo: futura ? "Sessão agendada" : s.id ? (s.situacao === "agendada" ? "Registrar sessão" : "Sessão de " + C.data(s.data)) : (C.v2 ? "Sessão" : "Registrar sessão"), selo: cli ? C.primeiro(cli.nome) + " · sessão " + C.numSessao(s) : "", semFoco: C.v2, corpo:
      (C.v2 && !s.id ? C.alternar("registrar") : "") +
      (cli && s.id && C.v2 ? '<div class="k-ir">' + (s.situacao === "agendada" ? '<a class="t-btn mini" href="#/sessao/' + s.id + '">Entrar na sala</a>' : "") + '<a class="t-btn sec mini" href="#/clientes/' + s.perfil_id + '">Área de ' + esc(C.primeiro(cli.nome)) + '</a><a class="t-btn sec mini" href="plano-de-acao.html?p=' + s.perfil_id + '">Ações de ' + esc(C.primeiro(cli.nome)) + "</a></div>" +
        (futura && "cliente_confirmou_em" in s ? '<p class="k-ir-c' + (s.cliente_confirmou_em ? " ok" : "") + '">' + (s.cliente_confirmou_em ? "✓ " + esc(C.primeiro(cli.nome)) + " confirmou" : esc(C.primeiro(cli.nome)) + " ainda não confirmou") + "</p>" : "") : "") +
      (cli ? "" : '<div class="t-campo"><label for="jCli">Cliente</label>' + selCliente("") + "</div>") +
      '<div class="t-linha2"><div class="t-campo"><label for="rData">Data</label><input id="rData" type="date" value="' + esc(s.data) + '"></div><div class="t-campo"><label for="rHora">Hora</label><input id="rHora" type="time" value="' + esc(C.hora(s.hora)) + '"></div></div>' +
      (futura && C.temFuso ? '<p class="k-fuso" id="rFuso" aria-live="polite"></p>' : "") +
      '<div class="t-campo"><label for="rSit">Como foi</label><select id="rSit">' + [["realizada", "Realizada"], ["faltou", "O cliente faltou"], ["cancelada", "Cancelada"], ["agendada", "Ainda vai acontecer (agendada)"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === sit ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>" +
      '<div id="rDetalhe">' +
      '<div class="t-campo"><span class="t-rot">Como chegou (0 a 10)</span>' + C.escala("antes", de("humor_antes")) + "</div>" +
      '<div class="t-campo"><span class="t-rot">Como saiu (0 a 10)</span>' + C.escala("depois", s.humor_depois) + "</div>" +
      '<div class="t-campo"><label for="rTema">Tema da sessão</label><input id="rTema" maxlength="160" value="' + esc(de("tema") || "") + '"></div>' +
      '<div class="t-campo"><label for="rResumo">Resumo para o cliente <span class="t-selo ve">👁 O cliente pode ver</span></label><textarea id="rResumo" maxlength="4000">' + esc(de("resumo_cliente") || "") + "</textarea></div>" +
      '<div class="t-campo"><label for="rTarefa">Tarefa até a próxima sessão <span class="t-selo ve">👁 O cliente pode ver</span></label><input id="rTarefa" maxlength="400" value="' + esc(de("tarefa") || "") + '">' +
        (C.v2 ? '<label class="k-check k-check-p">' + C.chave("tarefaAcao", true, "Também vira ação no plano") + "<span>Também vira ação no plano" + (cli ? " de " + esc(C.primeiro(cli.nome)) : "") + "</span></label>" : "") + "</div>" +
      '<div class="t-campo t-privado"><label for="rNota">Notas privadas <span class="t-selo so">🔒 Só você vê</span></label><textarea id="rNota" maxlength="10000">' + esc(pre.nota != null ? pre.nota : nota) + '</textarea><div class="ajuda">Nunca aparecem para o cliente, mesmo com Sessões liberada.</div></div>' +
      "</div>" +
      '<div class="t-linha2"><div class="t-campo"><label for="rValor">Valor da sessão</label><input id="rValor" inputmode="decimal" value="' + esc(valorTxt(valor)) + '" placeholder="Sem valor"></div>' +
      '<div class="t-campo"><span class="t-rot">Pagamento</span><label class="k-check" style="padding:9px 0">' + C.chave("pago", s.pago, "Pago") + "<span>Já foi pago</span></label></div></div>" +
      '<div class="t-campo"><label for="rDur">Duração (minutos)</label><input id="rDur" type="number" min="10" max="300" value="' + (s.duracao_min || C.d.ajustes.duracao_min || 50) + '"></div>' +
      (futura && C.temFuso ? C.linkCampo("rLink", s.link_chamada) + '<p style="margin:0"><a href="#" class="k-link" data-convite>Agenda Google e aviso pelo WhatsApp →</a></p>' : ""),
      botoes: [{ txt: "Salvar sessão", acao: async function (jj) {
        const pid = cli ? s.perfil_id : jj.q("#jCli").value;
        if (!pid) { C.toast("Escolha o cliente.", true); return; }
        const vTxt = jj.q("#rValor").value.trim(), v = vTxt ? C.lerValor(vTxt) : null;
        if (vTxt && v === null) { C.toast("Confira o valor da sessão.", true); return; }
        const pago = C.lerChave(jj.el, "pago");
        const reg = { perfil_id: pid, data: jj.q("#rData").value, hora: jj.q("#rHora").value || null, situacao: jj.q("#rSit").value,
          humor_antes: C.lerEscala(jj.el, "antes"), humor_depois: C.lerEscala(jj.el, "depois"), tema: jj.q("#rTema").value.trim() || null,
          resumo_cliente: jj.q("#rResumo").value.trim() || null, tarefa: jj.q("#rTarefa").value.trim() || null, valor: v,
          pago: pago, pago_em: pago ? (s.pago_em || C.hoje) : null, duracao_min: Number(jj.q("#rDur").value) || null };
        if (!reg.data) { C.toast("Escolha a data.", true); return; }
        if (C.temFuso && reg.situacao === "agendada") {   /* sessão que ainda vai acontecer: fica no fuso da agenda de quem atende */
          const lk = jj.q("#rLink") ? C.lerLink(jj.q("#rLink").value) : null;
          if (lk && !lk.ok) { C.toast("O endereço da videochamada precisa começar com https://", true); return; }
          reg.fuso = C.fusoAgenda(); if (lk) reg.link_chamada = lk.valor;
        }
        if (reg.situacao === "agendada" && (!s.id || reg.data !== s.data || (reg.hora || "") !== C.hora(s.hora))) {
          const certo = await C.conferirHorario(reg.data, reg.hora); if (!certo) return;
          reg.hora = certo.hora;
        }
        const g = await C.gravarSessao(s, reg, { tarefaAcao: C.lerChave(jj.el, "tarefaAcao"), texto: jj.q("#rNota").value.trim(), nota: nota });
        if (!g.ok) { C.toast("Não consegui salvar a sessão. Tente de novo.", true); return; }
        if (g.semAcao) C.toast("A sessão foi salva, mas a tarefa não entrou no plano.", true);
        if (g.semNota) { C.toast("A sessão foi salva, mas as notas privadas não. Tente de novo.", true); jj.fechar(); C.atualizar(); return; }
        jj.fechar(); C.toast("Sessão salva."); C.atualizar();
      } }, { txt: "Cancelar", cls: "sec" }].concat(s.id ? [{ txt: "Apagar", cls: "sec", acao: async function (jj) {
        if (!(await C.confirmar("Apagar esta sessão?", "A sessão de " + C.data(s.data) + " e as notas privadas dela serão apagadas. Não dá para desfazer.", "Apagar", true))) return;
        const ga = await supa().from("terapia_gravacoes").select("id").eq("sessao_id", s.id).eq("drive_aberto", true).limit(1);
        if (ga.data && ga.data.length) { C.toast("A gravação desta sessão está liberada. Tire o acesso antes de apagar.", true); return; }
        const r = await supa().from("terapia_sessoes").delete().eq("id", s.id);
        if (r.error) { C.toast("Não consegui apagar.", true); return; }
        jj.fechar(); C.toast("Sessão apagada."); C.atualizar();
      } }] : []) });
    const alt = j.q('[data-alt="agendar"]');
    if (alt) alt.addEventListener("click", function () { const p = cli ? s.perfil_id : j.q("#jCli").value; j.fechar(); C.agendarSessao(p); });
    if (j.q("#rFuso")) {
      const pintaR = function () { const d = j.q("#rData").value, hr = j.q("#rHora").value; j.q("#rFuso").innerHTML = d && hr ? C.fusoTexto(s.perfil_id, d, hr, [d]) : ""; };
      j.q("#rData").addEventListener("input", pintaR); j.q("#rHora").addEventListener("input", pintaR); pintaR();
      j.q("[data-convite]").addEventListener("click", function (e) { e.preventDefault(); const d = j.q("#rData").value, hr = j.q("#rHora").value; if (!d || !hr) { C.toast("Escolha a data e a hora.", true); return; } C.convite({ pid: s.perfil_id, data: d, hora: hr, minutos: Number(j.q("#rDur").value) || 50, link: s.link_chamada }); });
    }
    const det = j.q("#rDetalhe"), sel = j.q("#rSit");
    const ver = function () { det.hidden = sel.value !== "realizada"; };
    sel.addEventListener("change", ver); ver();
  };

  /* agendar um mapa para um cliente (gera o código sozinho) */
  C.agendarTeste = function (pid) {
    const ts = C.testesAtivos();
    C.janela({ titulo: "Agendar mapa", corpo:
      '<div class="t-campo"><label for="jCli">Cliente</label>' + selCliente(pid) + "</div>" +
      '<div class="t-campo"><label for="tTeste">Mapa</label><select id="tTeste">' + ts.map(function (t) { return '<option value="' + t + '">' + C.TESTE[t][0] + " " + C.TESTE[t][1] + "</option>"; }).join("") + "</select></div>" +
      '<div class="t-campo"><label for="tData">Disponível a partir de</label><input id="tData" type="date" value="' + C.hoje + '"><div class="ajuda">O mapa aparece logo na primeira tela da área do cliente. O botão de fazer abre nesta data.</div></div>' +
      '<label class="k-check">' + C.chave("mostrar", false, "Mostrar o resultado") + "<span>Mostrar o resultado ao cliente assim que ele terminar</span></label>",
      botoes: [{ txt: "Agendar mapa", acao: async function (j) {
        const p = j.q("#jCli").value; if (!p) { C.toast("Escolha o cliente.", true); return; }
        const r = await supa().rpc("terapia_agendar_teste", { p_perfil: p, p_teste: j.q("#tTeste").value, p_data: j.q("#tData").value || C.hoje, p_mostrar: C.lerChave(j.el, "mostrar") });
        if (r.error || !r.data || r.data.erro) { C.toast((r.data && r.data.erro) || "Não consegui agendar o mapa.", true); return; }
        /* sem a parte "Mapas" ligada, o cliente não vê o que foi agendado: agendar já liga (dá para desligar em "O que o cliente vê") */
        const a = await supa().rpc("terapia_acesso_definir", { p_paciente: p, p_perfil: p, p_secao: "testes", p_ver: true, p_editar: false });
        const ligou = !a.error && a.data && a.data.ok;
        j.fechar(); C.toast(ligou ? "Mapa agendado. Código " + r.data.codigo + ". O cliente já vê na área dele." : "Mapa agendado, código " + r.data.codigo + ". Falta ligar “Mapas” em “O que o cliente vê”.", !ligou); C.atualizar();
      } }, { txt: "Cancelar", cls: "sec" }] });
  };
  C.liberarResultado = async function (id, ver) {
    const r = await supa().rpc("terapia_liberar_resultado", { p_id: id, p_ver: ver });
    if (r.error || (r.data && r.data.erro)) { C.toast((r.data && r.data.erro) || "Não consegui mudar.", true); return false; }
    C.toast(ver ? "Resultado liberado para o cliente." : "Resultado escondido do cliente."); return true;
  };

  /* recebimento de uma sessão */
  C.receber = function (s) {
    C.janela({ titulo: "Recebi o pagamento", selo: C.primeiro(C.nome(s.perfil_id)) + " · " + C.data(s.data), corpo:
      '<p style="margin:0 0 12px">Sessão de <b>' + esc(C.nome(s.perfil_id)) + "</b> em " + C.data(s.data) + ": <b>" + brl(s.valor) + "</b>.</p>" +
      '<div class="t-campo"><label for="pEm">Data do recebimento</label><input id="pEm" type="date" value="' + C.hoje + '"></div>',
      botoes: [{ txt: "Marcar como recebido", acao: async function (j) {
        const r = await supa().from("terapia_sessoes").update({ pago: true, pago_em: j.q("#pEm").value || C.hoje }).eq("id", s.id);
        if (r.error) { C.toast("Não consegui salvar.", true); return; }
        j.fechar(); C.toast("Recebimento registrado."); C.atualizar();
      } }, { txt: "Cancelar", cls: "sec" }] });
  };
  C.desfazerRecebido = async function (s) {
    if (!(await C.confirmar("Desfazer o recebimento?", "A sessão de " + C.data(s.data) + " volta para “A receber”.", "Desfazer"))) return;
    const r = await supa().from("terapia_sessoes").update({ pago: false, pago_em: null }).eq("id", s.id);
    if (r.error) { C.toast("Não consegui salvar.", true); return; }
    C.toast("Voltou para A receber."); C.atualizar();
  };

  /* linha de sessão usada no Início e na Agenda */
  C.linhaSessao = function (s, comData) {
    const c = C.d.porId[s.perfil_id] || {}, sel = C.SES[s.situacao] || ["", "neutro"];
    const passou = s.situacao === "agendada" && s.data < C.hoje, futura = C.v2 && s.situacao === "agendada" && !C.passou(s);
    return '<div class="k-linha">' + '<span class="k-hora">' + (C.hora(s.hora) || "—") + "</span>" +
      '<a class="k-meio" href="#/clientes/' + s.perfil_id + '" style="color:inherit;text-decoration:none"><b>' + esc(c.nome || "—") + "</b><small>" + (comData ? C.data(s.data) + " · " : "") + (s.tema ? esc(s.tema) : (s.duracao_min ? s.duracao_min + " min" : "")) + (s.valor ? " · " + brl(s.valor) : "") + (s.situacao === "agendada" && C.notaFuso && C.notaFuso(s) ? " · " + C.notaFuso(s) : "") + "</small></a>" +
      '<span class="k-fim">' + (passou ? '<span class="t-selo atencao">Sem registro</span>' : '<span class="t-selo ' + sel[1] + '">' + sel[0] + "</span>") +
      '<button class="t-btn mini' + (s.situacao === "agendada" && !futura ? "" : " sec") + '" type="button" data-sessao="' + s.id + '">' + (s.situacao === "agendada" ? (futura ? "Remarcar" : "Registrar") : "Abrir") + "</button></span></div>";
  };
  document.addEventListener("click", function (e) {
    const b = e.target.closest("[data-sessao]"); if (b) { const s = C.d.sessoes.find(function (x) { return x.id === b.dataset.sessao; }); if (s) C.registrarSessao(s); return; }
    const r = e.target.closest("[data-receber]"); if (r) { const s = C.d.sessoes.find(function (x) { return x.id === r.dataset.receber; }); if (s) C.receber(s); return; }
    const d = e.target.closest("[data-desfazer]"); if (d) { const s = C.d.sessoes.find(function (x) { return x.id === d.dataset.desfazer; }); if (s) C.desfazerRecebido(s); return; }
    if (e.target.closest("[data-novo-cliente]")) { C.novoCliente(); return; }
    const ag = e.target.closest("[data-agendar]"); if (ag) { C.agendarSessao(ag.dataset.agendar || "", ag.dataset.dia || "", ag.dataset.hora || ""); return; }
    const at = e.target.closest("[data-agendar-teste]"); if (at) { C.agendarTeste(at.dataset.agendarTeste || ""); return; }
    if (e.target.closest("[data-nova-sessao]")) { C.registrarSessao(null, e.target.closest("[data-nova-sessao]").dataset.novaSessao || ""); }
  });
  const sub = function (base, at, itens) { return '<nav class="k-sub">' + itens.map(function (i) { return '<a href="' + base + i[0] + '" class="' + (i[0] === at ? "at" : "") + '">' + i[1] + "</a>"; }).join("") + "</nav>"; };
  const kpi = function (rot, val, em) { return '<div class="t-kpi"><small>' + rot + "</small><b>" + val + "</b>" + (em ? "<em>" + em + "</em>" : "") + "</div>"; };

  /* ================= INÍCIO ================= */
  C.telas.inicio = function (corpo) {
    const d = C.d, k = C.k, h = new Date().getHours();
    const nome = C.primeiro((C.pagina && C.pagina.dados && C.pagina.dados.nome) || C.eu.nome);
    const hoje = d.sessoes.filter(function (s) { return s.data === C.hoje && s.situacao !== "cancelada"; });
    const mes = C.hoje.slice(0, 7);
    const recebidoMes = d.sessoes.filter(function (s) { return s.pago && String(s.pago_em || s.data).slice(0, 7) === mes; }).reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
    const aReceber = d.sessoes.filter(C.aReceber).reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
    const ativos = d.clientes.filter(function (c) { return c.situacao === "ativo"; }).length;
    const alerta = [];
    d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data < C.hoje; }).slice(-8).reverse().forEach(function (s) { alerta.push(C.linhaSessao(s, true)); });
    d.clientes.filter(function (c) { return C.anamneseNova(c.id); }).forEach(function (c) { alerta.push('<a class="k-linha" href="#/clientes/' + c.id + '/anamnese">' + C.foto(c.nome) + '<span class="k-meio"><b>' + esc(c.nome) + "</b><small>Respondeu ou mudou a anamnese</small></span><span class=\"t-selo ve\">Anamnese nova</span></a>"); });
    const atr = {}; d.acoes.filter(C.atrasada).forEach(function (a) { atr[a.perfil_id] = (atr[a.perfil_id] || 0) + 1; });
    Object.keys(atr).forEach(function (pid) { alerta.push('<a class="k-linha" href="#/clientes/' + pid + '/areas">' + C.foto(C.nome(pid)) + '<span class="k-meio"><b>' + esc(C.nome(pid)) + "</b><small>Ações com o prazo vencido</small></span><span class=\"t-selo erro\">" + atr[pid] + (atr[pid] === 1 ? " atrasada" : " atrasadas") + "</span></a>"); });
    const prox = d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data > C.hoje && s.data <= C.somaDias(C.hoje, 7); });
    let proxHtml = "", dia = "";
    prox.forEach(function (s) { if (s.data !== dia) { dia = s.data; proxHtml += '<div class="k-grupo-t">' + C.diaLongo(s.data) + "</div>"; } proxHtml += C.linhaSessao(s); });
    corpo.innerHTML =
      '<div class="k-cab"><div><h1>' + (h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite") + ", " + esc(nome) + "</h1><p>" + C.diaLongo(C.hoje) + '</p></div><div class="k-dir"><button class="t-btn" type="button" data-agendar>+ Agendar sessão</button><button class="t-btn sec" type="button" data-novo-cliente>+ Novo cliente</button></div></div>' +
      '<div class="t-kpis">' + kpi("Sessões hoje", hoje.length) + kpi("Clientes ativos", ativos) + kpi("A receber", brl(aReceber), k.aReceber ? k.aReceber + (k.aReceber === 1 ? " sessão" : " sessões") : "") + kpi("Recebido em " + MESES[Number(mes.slice(5)) - 1], brl(recebidoMes)) + "</div>" +
      '<div class="t-grade2"><section class="t-cartao"><h3>Hoje</h3>' + (hoje.length ? '<div class="k-lista">' + hoje.map(function (s) { return C.linhaSessao(s); }).join("") + "</div>" : '<div class="t-vazio"><b>Nenhuma sessão hoje</b>' + (prox.length ? "A próxima é " + C.diaLongo(prox[0].data).toLowerCase() + "." : "Use “Agendar sessão” para marcar a próxima.") + "</div>") + "</section>" +
      '<section class="t-cartao"><h3>Pede a sua atenção</h3>' + (alerta.length ? '<div class="k-lista">' + alerta.join("") + "</div>" : '<div class="t-vazio"><b>Tudo em dia</b>Nenhuma sessão sem registro, anamnese nova ou ação atrasada.</div>') + "</section></div>" +
      '<section class="t-cartao" style="margin-top:14px"><h3>Próximos 7 dias</h3>' + (proxHtml ? '<div class="k-lista">' + proxHtml + "</div>" : '<p class="k-mini" style="margin:0">Nenhuma sessão agendada para os próximos dias.</p>') + "</section>" +
      (d.clientes.length ? "" : '<section class="t-cartao" style="margin-top:14px"><h3>Comece por aqui</h3><p style="margin:0 0 12px;color:var(--t-suave)">Cadastre o seu primeiro cliente ou traga quem já respondeu o seu mapa.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="t-btn" type="button" data-novo-cliente>+ Novo cliente</button><a class="t-btn sec" href="#/testes/trazer">Trazer quem fez o mapa</a></div></section>');
  };

  /* ================= CLIENTES ================= */
  C.filtro = C.filtro || { q: "", sit: "ativo" };
  C.telas.clientes = function (corpo, id, aba) {
    if (id) return C.ficha(corpo, id, aba);
    const d = C.d, f = C.filtro;
    const atencao = function (c) { return C.anamneseNova(c.id) || d.acoes.some(function (a) { return a.perfil_id === c.id && C.atrasada(a); }) || d.sessoes.some(function (s) { return s.perfil_id === c.id && s.situacao === "agendada" && s.data < C.hoje; }); };
    const cont = { ativo: 0, pausado: 0, encerrado: 0 }; d.clientes.forEach(function (c) { cont[c.situacao] = (cont[c.situacao] || 0) + 1; });
    corpo.innerHTML =
      '<div class="k-cab"><div><h1>Clientes</h1><p>' + cont.ativo + (cont.ativo === 1 ? " ativo" : " ativos") + " · " + d.clientes.length + ' no total</p></div><div class="k-dir"><button class="t-btn" type="button" data-novo-cliente>+ Novo cliente</button></div></div>' +
      '<div class="t-aviso info k-sigilo">🔒 <span>' + (C.ehMaster ? "Só você vê os seus clientes de terapia. A equipe de suporte não vê nada daqui." : "Só você vê os seus clientes. Ninguém mais, nem o Mauricio nem a equipe de suporte.") + "</span></div>" +
      '<div class="k-filtros"><input type="search" id="cBusca" placeholder="Buscar por nome, e-mail ou WhatsApp" value="' + esc(f.q) + '" aria-label="Buscar cliente">' +
      [["ativo", "Ativos"], ["atencao", "Pedem atenção"], ["pausado", "Pausados"], ["encerrado", "Encerrados"], ["todos", "Todos"]].map(function (o) { return '<button type="button" class="k-chip" data-sit="' + o[0] + '" aria-pressed="' + (f.sit === o[0]) + '">' + o[1] + "</button>"; }).join("") + "</div>" +
      '<div class="k-lista" id="cLista"></div>';
    function desenhar() {
      const q = f.q.trim().toLowerCase(), dq = q.replace(/\D/g, "");
      const l = d.clientes.filter(function (c) {
        if (f.sit === "atencao" ? !atencao(c) : (f.sit !== "todos" && c.situacao !== f.sit)) return false;
        return !q || String(c.nome).toLowerCase().indexOf(q) > -1 || String(c.email || "").toLowerCase().indexOf(q) > -1 || (dq.length > 3 && String(c.telefone || "").replace(/\D/g, "").indexOf(dq) > -1);
      });
      corpo.querySelector("#cLista").innerHTML = l.length ? l.map(function (c) {
        const p = C.proxima(c.id), nAtr = d.acoes.filter(function (a) { return a.perfil_id === c.id && C.atrasada(a); }).length;
        const info = [p ? "Próxima: " + C.dataCurta(p.data) + (p.hora ? " às " + C.hora(p.hora) : "") : "", c.ultima_sessao ? "Última: " + C.dataCurta(c.ultima_sessao) : "Ainda sem sessão"].filter(Boolean).join(" · ");
        return '<a class="k-linha" href="#/clientes/' + c.id + '">' + C.foto(c.nome) + '<span class="k-meio"><b>' + esc(c.nome) + "</b><small>" + info + "</small></span><span class=\"k-fim\">" +
          (C.anamneseNova(c.id) ? '<span class="t-selo ve">Anamnese nova</span>' : "") + (nAtr ? '<span class="t-selo erro">' + nAtr + (nAtr === 1 ? " ação atrasada" : " ações atrasadas") + "</span>" : "") +
          (c.situacao !== "ativo" ? '<span class="t-selo ' + C.SITUACAO[c.situacao][1] + '">' + C.SITUACAO[c.situacao][0] + "</span>" : "") + "</span></a>";
      }).join("") : '<div class="t-vazio"><b>' + (d.clientes.length ? "Ninguém nesta lista" : "Nenhum cliente ainda") + "</b>" + (d.clientes.length ? "Troque o filtro ou a busca." : "Use “Novo cliente” ou traga quem respondeu o seu mapa, em Mapas.") + "</div>";
    }
    corpo.querySelector("#cBusca").addEventListener("input", function (e) { f.q = e.target.value; desenhar(); });
    corpo.querySelector(".k-filtros").addEventListener("click", function (e) { const b = e.target.closest("[data-sit]"); if (!b) return; f.sit = b.dataset.sit; corpo.querySelectorAll("[data-sit]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); desenhar(); });
    desenhar();
  };

  /* ================= AGENDA ================= */
  C.telas.agenda = function (corpo, ym) {
    if (!/^\d{4}-\d{2}$/.test(ym || "")) ym = (C.diaSel || C.hoje).slice(0, 7);
    if (!C.diaSel || C.diaSel.slice(0, 7) !== ym) C.diaSel = ym === C.hoje.slice(0, 7) ? C.hoje : ym + "-01";
    const ano = Number(ym.slice(0, 4)), mes = Number(ym.slice(5)) - 1;
    const ant = new Date(ano, mes - 1, 15).toISOString().slice(0, 7), seg = new Date(ano, mes + 1, 15).toISOString().slice(0, 7);
    const ini = new Date(ano, mes, 1), dIni = C.somaDias(ym + "-01", -ini.getDay());
    const ultimo = new Date(ano, mes + 1, 0).getDate(), semanas = Math.ceil((ini.getDay() + ultimo) / 7);
    const porDia = {}; C.d.sessoes.forEach(function (s) { (porDia[s.data] = porDia[s.data] || []).push(s); });
    let g = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map(function (x) { return '<div class="k-dsem">' + x + "</div>"; }).join("");
    for (let i = 0; i < semanas * 7; i++) {
      const dia = C.somaDias(dIni, i), l = (porDia[dia] || []).filter(function (s) { return s.situacao !== "cancelada"; });
      g += '<button type="button" class="k-dia' + (dia.slice(0, 7) !== ym ? " fora" : "") + (dia === C.hoje ? " hoje" : "") + '" data-dia-sel="' + dia + '" aria-pressed="' + (dia === C.diaSel) + '" aria-label="' + C.diaLongo(dia) + ", " + l.length + (l.length === 1 ? " sessão" : " sessões") + '"' + (dia === C.diaSel ? ' style="border-color:var(--t-ouro-bruto)"' : "") + '><span class="n">' + Number(dia.slice(8)) + "</span>" +
        l.slice(0, 4).map(function (s) { return '<span class="k-ev ' + (s.situacao === "agendada" && s.data < C.hoje ? "passou" : s.situacao) + '">' + C.hora(s.hora) + " " + esc(C.primeiro(C.nome(s.perfil_id))) + "</span>"; }).join("") + (l.length > 4 ? '<span class="k-mini">+' + (l.length - 4) + "</span>" : "") + "</button>";
    }
    const sem = C.d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data < C.hoje; });
    const nHoje = (porDia[C.hoje] || []).filter(function (s) { return s.situacao !== "cancelada"; }).length;
    corpo.innerHTML =
      '<div class="k-cab"><div><h1>Agenda</h1><p>' + nHoje + (nHoje === 1 ? " sessão hoje" : " sessões hoje") + '</p></div><div class="k-dir"><button class="t-btn" type="button" data-agendar>+ Agendar sessão</button></div></div>' +
      (sem.length ? '<div class="t-aviso atencao" style="margin-bottom:14px">⚠ <span>' + sem.length + (sem.length === 1 ? " sessão que já passou está" : " sessões que já passaram estão") + ' sem registro. <a href="#/inicio" style="color:inherit;font-weight:700">Ver no Início</a></span></div>' : "") +
      '<section class="t-cartao"><div class="k-mes-cab"><a class="t-btn sec redondo mini" href="#/agenda/' + ant + '" aria-label="Mês anterior">‹</a><h2>' + Mes(mes) + " de " + ano + '</h2><span style="display:flex;gap:6px"><a class="t-btn sec mini" href="#/agenda/' + C.hoje.slice(0, 7) + '" data-ir-hoje>Hoje</a><a class="t-btn sec redondo mini" href="#/agenda/' + seg + '" aria-label="Próximo mês">›</a></span></div>' +
      '<div class="k-mes">' + g + "</div></section>" +
      '<section class="t-cartao" style="margin-top:14px" id="aDia"></section>';
    function diaLista() {
      const l = porDia[C.diaSel] || [];
      corpo.querySelector("#aDia").innerHTML = '<div class="k-mes-cab"><h2 style="font-size:19px;text-transform:none">' + C.diaLongo(C.diaSel) + '</h2><button class="t-btn mini" type="button" data-agendar data-dia="' + C.diaSel + '">+ Agendar neste dia</button></div>' +
        (l.length ? '<div class="k-lista">' + l.map(function (s) { return C.linhaSessao(s); }).join("") + "</div>" : '<p class="k-mini" style="margin:0">Nenhuma sessão neste dia.</p>');
    }
    corpo.querySelector(".k-mes").addEventListener("click", function (e) {
      const b = e.target.closest("[data-dia-sel]"); if (!b) return;
      C.diaSel = b.dataset.diaSel;
      if (C.diaSel.slice(0, 7) !== ym) { location.hash = "#/agenda/" + C.diaSel.slice(0, 7); return; }
      corpo.querySelectorAll("[data-dia-sel]").forEach(function (x) { const at = x === b; x.setAttribute("aria-pressed", at); x.style.borderColor = at ? "var(--t-ouro-bruto)" : ""; });
      diaLista();
    });
    corpo.querySelector("[data-ir-hoje]").addEventListener("click", function () { C.diaSel = C.hoje; if (ym === C.hoje.slice(0, 7)) { C.mesmaTela = true; C.render(); } });
    diaLista();
  };

  /* ================= TESTES ================= */
  async function carregarRespostas() {
    if (C.respostas) return C.respostas;
    const r = await Promise.all([
      supa().from("travas_respostas").select("id,nome,dados,criado_em").eq("terapeuta_id", C.eu.id).order("criado_em", { ascending: false }).limit(500),
      supa().from("testes_respostas").select("id,nome,teste,criado_em").order("criado_em", { ascending: false }).limit(300)
    ]);
    const emails = {}; C.d.clientes.forEach(function (c) { if (c.email) emails[String(c.email).toLowerCase()] = c.id; });
    C.respostas = (r[0].data || []).map(function (x) { const d = x.dados || {}; const em = String(d.email || "").trim().toLowerCase(); return { id: x.id, nome: x.nome || d.nome || "Sem nome", teste: "Teste de Travas Mentais", ic: "🔑", em: x.criado_em, email: em, whatsapp: d.whatsapp || "", info: d.travaMaisForte ? "Trava mais forte: " + d.travaMaisForte : "", dor: d.dor || d.motivo || "", cliente: emails[em] || null }; })
      .concat((r[1].data || []).map(function (x) { return { id: x.id, nome: x.nome || "Sem nome", teste: "Mapa " + (x.teste || ""), ic: "🗺️", em: x.criado_em, email: "", whatsapp: "", info: "", cliente: null }; }))
      .sort(function (a, b) { return a.em < b.em ? 1 : -1; });
    return C.respostas;
  }
  C.telas.testes = async function (corpo, aba) {
    aba = ["respostas", "trazer", "agendar"].indexOf(aba) > -1 ? aba : "respostas";
    const slug = C.pagina && C.pagina.slug;
    corpo.innerHTML = '<div class="k-cab"><div><h1>Mapas</h1><p>Quem respondeu o seu mapa e os mapas que você agendou para os seus clientes.</p></div>' + (slug ? '<div class="k-dir"><a class="t-btn sec" href="/teste/?t=' + encodeURIComponent(slug) + '#admin">Abrir a área dos mapas</a></div>' : "") + "</div>" +
      sub("#/testes/", aba, [["respostas", "Respostas dos mapas"], ["trazer", "Trazer para a Clínica"], ["agendar", "Agendar mapa"]]) + '<div id="tCorpo"><div class="t-esq"></div><div class="t-esq" style="width:70%"></div></div>';
    const box = corpo.querySelector("#tCorpo");
    if (aba === "agendar") return testesAgendados(box);
    const l = await carregarRespostas();
    if (aba === "respostas") {
      box.innerHTML = l.length ? '<p class="k-mini" style="margin:0 0 10px">' + l.length + (l.length === 1 ? " resposta" : " respostas") + '. O resultado completo de cada uma fica na área dos mapas.</p><div class="k-lista">' + l.slice(0, 200).map(function (r) {
        return '<div class="k-linha"><span class="t-foto"><b style="font-size:18px">' + r.ic + '</b></span><span class="k-meio"><b>' + esc(r.nome) + "</b><small>" + esc(r.teste) + " · " + C.data(r.em) + (r.info ? " · " + esc(r.info) : "") + "</small></span><span class=\"k-fim\">" +
          (r.cliente ? '<a class="t-selo ok" href="#/clientes/' + r.cliente + '">Já é cliente</a>' : (r.email ? '<button class="t-btn mini sec" type="button" data-trazer="' + r.id + '">Trazer</button>' : "")) + "</span></div>";
      }).join("") + "</div>" : '<div class="t-vazio"><b>Ninguém respondeu ainda</b>Quando alguém fizer o seu mapa, aparece aqui.</div>';
    } else {
      const vistos = {}, novos = l.filter(function (r) { if (!r.email || r.cliente || vistos[r.email]) return false; vistos[r.email] = 1; return true; });
      box.innerHTML = (C.ehMaster ? '<div class="t-aviso info" style="margin-bottom:12px">Os seus clientes você cadastra pelo painel master, em Pessoas. Esta lista mostra quem respondeu o seu mapa e ainda não é cliente.</div>' :
        '<div class="t-aviso info" style="margin-bottom:12px">Ao trazer, a pessoa vira sua cliente com o nome, o e-mail e o WhatsApp que deixou no mapa. Nada é enviado para ela: o convite você manda depois, se quiser.</div>') +
        (novos.length ? '<div class="k-lista">' + novos.map(function (r) {
          return '<div class="k-linha">' + C.foto(r.nome) + '<span class="k-meio"><b>' + esc(r.nome) + "</b><small>" + esc(r.teste) + " em " + C.data(r.em) + (r.info ? " · " + esc(r.info) : "") + "</small>" + (r.dor ? '<small style="white-space:normal">“' + esc(String(r.dor).slice(0, 140)) + "”</small>" : "") + '</span><span class="k-fim">' +
            (C.zap(r.whatsapp) ? '<a class="t-btn mini zap" target="_blank" rel="noopener" href="' + C.zap(r.whatsapp) + '">WhatsApp</a>' : "") + '<button class="t-btn mini" type="button" data-trazer="' + r.id + '">Trazer para a Clínica</button></span></div>';
        }).join("") + "</div>" : '<div class="t-vazio"><b>Ninguém novo para trazer</b>Todo mundo que respondeu com e-mail já é seu cliente.</div>');
    }
    box.addEventListener("click", function (e) {
      const b = e.target.closest("[data-trazer]"); if (!b) return;
      const r = l.find(function (x) { return x.id === b.dataset.trazer; }); if (!r) return;
      C.respostas = null;
      C.novoCliente({ titulo: "Trazer para a Clínica", nome: r.nome, email: r.email, whatsapp: r.whatsapp });
    });
  };
  function testesAgendados(box) {
    const l = C.d.testes.filter(function (t) { return t.status !== "cancelado"; }).slice().reverse();
    const ts = C.testesAtivos();
    box.innerHTML = '<div class="k-cab" style="margin-top:0"><p style="margin:0">Mapas ativos na sua conta: ' + ts.map(function (t) { return C.TESTE[t][0] + " " + C.TESTE[t][1]; }).join(", ") + '.</p><div class="k-dir"><button class="t-btn" type="button" data-agendar-teste>+ Agendar mapa</button></div></div>' +
      (l.length ? l.map(function (t) {
        const c = C.d.porId[t.perfil_id] || {}, T = C.TESTE[t.teste] || ["🗺️", t.teste];
        const msg = "Oi, " + C.primeiro(c.nome) + "! Separei o " + T[1] + " para você. Ele aparece logo na primeira tela da sua área" + (t.disponivel_em > C.hoje ? ", e abre em " + C.data(t.disponivel_em) : "") + ". Se pedir um código, use " + t.codigo + ".";
        return '<div class="t-teste"><div><b>' + T[0] + " " + esc(T[1]) + (t.status === "feito" ? ' <span class="t-selo ok">Feito</span>' : ' <span class="t-selo atencao">Agendado</span>') + "</b><small>" + esc(c.nome || "") + " · " + (t.status === "feito" && t.feito_em ? "feito em " + C.data(t.feito_em) : "disponível a partir de " + C.data(t.disponivel_em)) + " · código " + esc(t.codigo) + "</small></div>" +
          '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><label class="k-check" style="font-size:14px">' + '<button type="button" class="t-chave' + (t.mostrar_resultado ? " on" : "") + '" role="switch" aria-checked="' + t.mostrar_resultado + '" aria-label="Resultado liberado ao cliente" data-liberar="' + t.id + '"></button>Cliente vê o resultado</label>' +
          (t.status !== "feito" && C.zap(c.telefone) ? '<a class="t-btn mini zap" target="_blank" rel="noopener" href="' + C.zap(c.telefone, msg) + '">Avisar no WhatsApp</a>' : "") + "</div></div>";
      }).join("") : '<div class="t-vazio"><b>Nenhum mapa agendado</b>Agende um mapa para um cliente: o código é criado sozinho.</div>');
  }
  document.addEventListener("click", async function (e) {
    const b = e.target.closest("[data-liberar]"); if (!b) return;
    const on = !b.classList.contains("on");
    b.disabled = true;
    if (await C.liberarResultado(b.dataset.liberar, on)) { b.classList.toggle("on", on); b.setAttribute("aria-checked", on); const t = C.d.testes.find(function (x) { return x.id === b.dataset.liberar; }); if (t) t.mostrar_resultado = on; }
    b.disabled = false;
  });

  /* ================= FINANCEIRO ================= */
  C.telas.financeiro = function (corpo, aba, quando) {
    aba = ["a-receber", "recebido", "dre"].indexOf(aba) > -1 ? aba : "a-receber";
    const S = C.d.sessoes;
    let h = '<div class="k-cab"><div><h1>Financeiro</h1><p>Tudo calculado pelas sessões que você registra.</p></div></div>' + sub("#/financeiro/", aba, [["a-receber", "A receber"], ["recebido", "Recebido"], ["dre", "DRE"]]);
    if (aba === "a-receber") {
      const l = S.filter(C.aReceber).sort(function (a, b) { return a.data < b.data ? -1 : 1; });
      const tot = l.reduce(function (t, s) { return t + Number(s.valor); }, 0);
      const semValor = S.filter(function (s) { return s.situacao === "realizada" && !s.pago && !(Number(s.valor) > 0); }).length;
      const por = {}; l.forEach(function (s) { (por[s.perfil_id] = por[s.perfil_id] || []).push(s); });
      h += '<div class="t-kpis" style="margin-bottom:14px">' + kpi("Total a receber", brl(tot)) + kpi("Sessões", l.length) + kpi("Clientes", Object.keys(por).length) + kpi("Mais antiga", l.length ? C.data(l[0].data) : "—") + "</div>" +
        (semValor ? '<div class="t-aviso atencao" style="margin-bottom:14px">⚠ <span>' + semValor + (semValor === 1 ? " sessão realizada está" : " sessões realizadas estão") + " sem valor. Abra a sessão e coloque o valor para ela entrar aqui.</span></div>" : "") +
        (l.length ? Object.keys(por).map(function (pid) {
          const ls = por[pid], c = C.d.porId[pid] || {}, t = ls.reduce(function (x, s) { return x + Number(s.valor); }, 0);
          const msg = "Oi, " + C.primeiro(c.nome) + "! Passando para lembrar " + (ls.length === 1 ? "da sessão de " + C.data(ls[0].data) : "das sessões de " + ls.map(function (s) { return C.dataCurta(s.data); }).join(", ")) + ", no total de " + brl(t) + ". Obrigada!";
          return '<section class="t-cartao" style="margin-bottom:12px"><div class="k-area-cab"><a href="#/clientes/' + pid + '/financeiro" style="color:inherit;text-decoration:none"><b>' + esc(c.nome || "—") + '</b></a><span style="display:flex;gap:8px;align-items:center"><span class="k-nota">' + brl(t) + "</span>" + (C.zap(c.telefone) ? '<a class="t-btn mini zap" target="_blank" rel="noopener" href="' + C.zap(c.telefone, msg) + '">Lembrar</a>' : "") + "</span></div>" +
            ls.map(function (s) { return '<div class="t-acao"><div style="flex:1"><span>Sessão de ' + C.data(s.data) + "</span><small>" + (s.tema ? esc(s.tema) : "") + "</small></div><b>" + brl(s.valor) + '</b><button class="t-btn mini" type="button" data-receber="' + s.id + '">Recebi</button></div>'; }).join("") + "</section>";
        }).join("") : '<div class="t-vazio"><b>Nada a receber</b>Todas as sessões realizadas estão pagas.</div>');
    } else if (aba === "recebido") {
      const ym = /^\d{4}-\d{2}$/.test(quando || "") ? quando : C.hoje.slice(0, 7);
      const a = Number(ym.slice(0, 4)), m = Number(ym.slice(5)) - 1;
      const ant = new Date(a, m - 1, 15).toISOString().slice(0, 7), seg = new Date(a, m + 1, 15).toISOString().slice(0, 7);
      const l = S.filter(function (s) { return s.pago && String(s.pago_em || s.data).slice(0, 7) === ym; }).sort(function (x, y) { return String(x.pago_em || x.data) < String(y.pago_em || y.data) ? -1 : 1; });
      const tot = l.reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
      h += '<section class="t-cartao"><div class="k-mes-cab"><a class="t-btn sec redondo mini" href="#/financeiro/recebido/' + ant + '" aria-label="Mês anterior">‹</a><h2>' + Mes(m) + " de " + a + '</h2><a class="t-btn sec redondo mini" href="#/financeiro/recebido/' + seg + '" aria-label="Próximo mês">›</a></div>' +
        (l.length ? l.map(function (s) { return '<div class="t-acao"><div style="flex:1;min-width:0"><span>' + esc(C.nome(s.perfil_id)) + "</span><small>Sessão de " + C.data(s.data) + " · recebido em " + C.data(s.pago_em || s.data) + "</small></div><b>" + brl(s.valor) + '</b><button class="t-btn mini sec" type="button" data-desfazer="' + s.id + '" aria-label="Desfazer recebimento">↩</button></div>'; }).join("") +
          '<div class="k-total"><span>Total recebido</span><b>' + brl(tot) + "</b></div>" : '<p class="k-mini" style="margin:0">Nenhum recebimento neste mês.</p>') + "</section>";
    } else {
      const ano = /^\d{4}$/.test(quando || "") ? quando : C.hoje.slice(0, 4);
      const linhas = [], tt = { rec: 0, real: 0, falt: 0, pend: 0 };
      for (let m = 0; m < 12; m++) {
        const ym = ano + "-" + String(m + 1).padStart(2, "0");
        const rec = S.filter(function (s) { return s.pago && String(s.pago_em || s.data).slice(0, 7) === ym; }).reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
        const real = S.filter(function (s) { return s.situacao === "realizada" && s.data.slice(0, 7) === ym; }).length;
        const falt = S.filter(function (s) { return s.situacao === "faltou" && s.data.slice(0, 7) === ym; }).length;
        const pend = S.filter(function (s) { return C.aReceber(s) && s.data.slice(0, 7) === ym; }).reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
        tt.rec += rec; tt.real += real; tt.falt += falt; tt.pend += pend;
        linhas.push("<tr" + (ym === C.hoje.slice(0, 7) ? ' class="at"' : "") + "><th>" + MESES[m].slice(0, 3) + "</th><td>" + brl(rec) + "</td><td>" + real + "</td><td>" + falt + "</td><td>" + (real ? brl(rec / real) : "—") + "</td><td>" + brl(pend) + "</td></tr>");
      }
      h += '<section class="t-cartao"><div class="k-mes-cab"><a class="t-btn sec redondo mini" href="#/financeiro/dre/' + (Number(ano) - 1) + '" aria-label="Ano anterior">‹</a><h2>' + ano + '</h2><a class="t-btn sec redondo mini" href="#/financeiro/dre/' + (Number(ano) + 1) + '" aria-label="Próximo ano">›</a></div>' +
        '<div class="t-kpis" style="margin-bottom:14px">' + kpi("Receita no ano", brl(tt.rec)) + kpi("Sessões realizadas", tt.real) + kpi("Faltas", tt.falt) + kpi("A receber do ano", brl(tt.pend)) + "</div>" +
        '<div class="k-tab-caixa"><table class="k-tab"><thead><tr><th>Mês</th><th>Recebido</th><th>Sessões</th><th>Faltas</th><th>Média por sessão</th><th>A receber</th></tr></thead><tbody>' + linhas.join("") +
        "</tbody><tfoot><tr><th>Total</th><td>" + brl(tt.rec) + "</td><td>" + tt.real + "</td><td>" + tt.falt + "</td><td>" + (tt.real ? brl(tt.rec / tt.real) : "—") + "</td><td>" + brl(tt.pend) + "</td></tr></tfoot></table></div>" +
        '<p class="k-mini" style="margin:10px 0 0">Recebido conta pela data do recebimento. Sessões, faltas e a receber contam pela data da sessão.</p></section>';
    }
    corpo.innerHTML = h;
  };

  /* ================= AJUSTES ================= */
  async function salvarAjustes(mud) {
    const reg = Object.assign({}, C.d.ajustes, mud, { terapeuta_id: C.eu.id, atualizado_em: new Date().toISOString() });
    const r = await supa().from("terapeuta_ajustes").upsert(reg, { onConflict: "terapeuta_id" }).select("*").single();
    if (r.error) { C.toast("Não consegui salvar. Tente de novo.", true); return false; }
    C.d.ajustes = r.data; C.toast("Salvo."); await C.carregar(); return true;
  }
  C.salvarAjustes = salvarAjustes;   /* a orientação guiada liga a gravação e a transcrição por aqui */
  C.telas.ajustes = function (corpo, aba) {
    aba = ["valores", "anamnese", "textos", "uso"].concat(C.agendaG && (C.agendaG.configurada || C.ehMaster) ? ["agenda"] : []).concat(C.podeVideo ? ["sessao"] : []).indexOf(aba) > -1 ? aba : "valores";
    const aj = C.d.ajustes;
    let h = '<div class="k-cab"><div><h1>Ajustes</h1><p>Valem para todos os seus clientes. O que for diferente para um cliente você muda na ficha dele.</p></div></div>' + sub("#/ajustes/", aba, [["valores", "Valores e horários"], ["anamnese", "Modelo de anamnese"], ["textos", "Textos para o cliente"], ["uso", "Como você usa"]].concat(C.agendaG && (C.agendaG.configurada || C.ehMaster && C.agendaG.pronta) ? [["agenda", "Agenda Google"]] : []).concat(C.podeVideo ? [["sessao", "Gravação e transcrição"]] : []));
    if (aba === "sessao") { corpo.innerHTML = h + '<div id="jSessao"></div>'; C.ajustesSessao(corpo.querySelector("#jSessao"), salvarAjustes); }
    else if (aba === "agenda") { corpo.innerHTML = h + '<div id="jAgenda"></div>'; C.ajustesAgenda(corpo.querySelector("#jAgenda")); }
    else if (aba === "uso") { corpo.innerHTML = h + '<div id="jUso"></div>'; C.ajustesAtuacao(corpo.querySelector("#jUso")); }
    else if (aba === "valores") {
      const dias = Array.isArray(aj.dias) ? aj.dias : [1, 2, 3, 4, 5];
      h += '<section class="t-cartao" style="max-width:640px">' +
        '<div class="t-linha2"><div class="t-campo"><label for="jValor">Valor padrão da sessão</label><input id="jValor" inputmode="decimal" placeholder="Ex.: 180,00" value="' + esc(valorTxt(aj.valor_sessao)) + '"><div class="ajuda">Vale para quem não tem um valor próprio na ficha.</div></div>' +
        '<div class="t-campo"><label for="jDur">Duração da sessão (minutos)</label><input id="jDur" type="number" min="10" max="300" value="' + (aj.duracao_min || 50) + '"></div></div>' +
        '<div class="t-campo"><span class="t-rot">Dias de atendimento</span><div class="k-filtros" style="margin:0" id="jDias">' + ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map(function (x, i) { return '<button type="button" class="k-chip" data-chip-toggle data-d="' + i + '" aria-pressed="' + (dias.indexOf(i) > -1) + '">' + x + "</button>"; }).join("") + "</div></div>" +
        '<div class="t-linha2"><div class="t-campo"><label for="jIni">Começo do expediente</label><input id="jIni" type="time" value="' + esc(C.hora(aj.inicio)) + '"></div><div class="t-campo"><label for="jFim">Fim do expediente</label><input id="jFim" type="time" value="' + esc(C.hora(aj.fim)) + '"></div></div>' +
        (C.temFuso ? '<div class="t-campo"><label for="jFuso">Fuso da sua agenda</label><select id="jFuso">' + Fuso.opcoes(C.fusoAgenda()) + '</select><div class="ajuda">É o horário em que você marca as sessões. Cada cliente vê a sessão no horário dele. Mudar aqui vale para as sessões novas; as já agendadas continuam como estão.</div></div>' +
          '<div class="t-campo"><label for="jLink">Endereço padrão da videochamada</label><input id="jLink" inputmode="url" maxlength="400" placeholder="https://meet.google.com/…" value="' + esc(aj.link_chamada || "") + '"><div class="ajuda">Se você atende sempre na mesma sala, cole o endereço aqui. O cliente vê o botão Entrar na sessão na área dele, 15 minutos antes. Dá para trocar em uma sessão específica.</div></div>' : "") +
        '<button class="t-btn" type="button" id="jSalvar">Salvar</button></section>';
      corpo.innerHTML = h;
      corpo.querySelector("#jSalvar").addEventListener("click", async function (e) {
        const vt = corpo.querySelector("#jValor").value.trim(), v = vt ? C.lerValor(vt) : null;
        if (vt && v === null) { C.toast("Confira o valor.", true); return; }
        const dur = Number(corpo.querySelector("#jDur").value) || 50;
        if (dur < 10 || dur > 300) { C.toast("A duração vai de 10 a 300 minutos.", true); return; }
        const fz = {};
        if (C.temFuso) {
          const lk = C.lerLink(corpo.querySelector("#jLink").value);
          if (!lk.ok) { C.toast("O endereço da videochamada precisa começar com https://", true); return; }
          fz.fuso = corpo.querySelector("#jFuso").value; fz.link_chamada = lk.valor;
        }
        e.target.classList.add("carregando");
        await salvarAjustes(Object.assign({ valor_sessao: v, duracao_min: dur, dias: Array.prototype.map.call(corpo.querySelectorAll('#jDias [aria-pressed="true"]'), function (b) { return Number(b.dataset.d); }), inicio: corpo.querySelector("#jIni").value || null, fim: corpo.querySelector("#jFim").value || null }, fz));
        e.target.classList.remove("carregando");
      });
    } else if (aba === "anamnese") {
      let mod = C.modelo().map(function (x) { return { k: x.k, p: x.p }; });
      h += '<div class="t-aviso info" style="margin-bottom:14px">📝 <span>Estas são as perguntas da anamnese dos seus clientes. Quando você liberar a anamnese para um cliente, ele responde estas perguntas na área dele. As respostas que já existem continuam guardadas.</span></div>' +
        '<section class="t-cartao"><div id="mLista"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="t-btn sec" type="button" id="mMais">+ Pergunta</button><button class="t-btn sec" type="button" id="mPadrao">Voltar ao modelo padrão</button><button class="t-btn" type="button" id="mSalvar">Salvar modelo</button></div></section>';
      corpo.innerHTML = h;
      const lista = corpo.querySelector("#mLista");
      const ler = function () { lista.querySelectorAll("input").forEach(function (i, n) { mod[n].p = i.value; }); };
      const des = function () {
        lista.innerHTML = mod.map(function (x, i) { return '<div class="k-modelo"><span class="k-mini">' + (i + 1) + '</span><input value="' + esc(x.p) + '" maxlength="300" aria-label="Pergunta ' + (i + 1) + '"><button type="button" class="t-btn sec redondo mini" data-m="sobe" data-i="' + i + '" aria-label="Subir"' + (i ? "" : " disabled") + '>↑</button><button type="button" class="t-btn sec redondo mini" data-m="tira" data-i="' + i + '" aria-label="Remover">✕</button></div>'; }).join("") || '<p class="k-mini">Nenhuma pergunta. Use “+ Pergunta”.</p>';
      };
      lista.addEventListener("click", function (e) {
        const b = e.target.closest("[data-m]"); if (!b) return; ler();
        const i = Number(b.dataset.i);
        if (b.dataset.m === "sobe" && i > 0) { const t = mod[i - 1]; mod[i - 1] = mod[i]; mod[i] = t; }
        if (b.dataset.m === "tira") mod.splice(i, 1);
        des();
      });
      corpo.querySelector("#mMais").addEventListener("click", function () { ler(); mod.push({ k: "p" + Date.now().toString(36), p: "" }); des(); const ins = lista.querySelectorAll("input"); ins[ins.length - 1].focus(); });
      corpo.querySelector("#mPadrao").addEventListener("click", function () { mod = C.MODELO_PADRAO.map(function (x) { return { k: x.k, p: x.p }; }); des(); C.toast("Modelo padrão de volta. Clique em Salvar para guardar."); });
      corpo.querySelector("#mSalvar").addEventListener("click", async function (e) {
        ler(); const m = mod.map(function (x) { return { k: x.k, p: x.p.trim() }; }).filter(function (x) { return x.p; });
        if (!m.length) { C.toast("Deixe pelo menos uma pergunta.", true); return; }
        e.target.classList.add("carregando"); await salvarAjustes({ anamnese_modelo: m }); e.target.classList.remove("carregando");
        mod = m; des();
      });
      des();
    } else {
      const nomeT = (C.pagina && C.pagina.dados && C.pagina.dados.nome) || C.eu.nome;
      h += '<div class="t-grade2" style="margin-top:0"><section class="t-cartao"><h3>Convite para a área do cliente</h3>' +
        '<div class="t-campo"><label for="xConv">Texto do e-mail</label><textarea id="xConv" maxlength="2000" style="min-height:150px">' + esc(aj.texto_convite || C.CONVITE_PADRAO) + '</textarea><div class="ajuda">Vai no e-mail que o cliente recebe quando você clica em “Mandar convite”. O nome dele e o botão para criar a senha entram sozinhos.</div></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="t-btn" type="button" id="xSalvar">Salvar texto</button><button class="t-btn sec" type="button" id="xPadrao">Voltar ao texto padrão</button></div></section>' +
        '<section class="t-cartao"><h3>Como o cliente recebe</h3><div style="background:#fff;color:#2a2a2a;border-radius:14px;padding:18px;font:15px/1.55 Karla,system-ui,sans-serif"><p style="margin:0 0 8px"><b>Olá, Ana!</b></p><p style="margin:0 0 10px;white-space:pre-wrap" id="xPrev"></p><p style="margin:0 0 14px">Para entrar, crie a sua senha pelo botão abaixo (o link vale por 1 hora).</p><span style="display:inline-block;background:#2a1d0f;color:#fff;border-radius:999px;padding:10px 18px;font-weight:700">Criar a minha senha</span><p style="margin:14px 0 0;color:#777;font-size:13px">— ' + esc(nomeT) + "</p></div><p class=\"k-mini\" style=\"margin:10px 0 0\">Assunto: " + esc(C.primeiro((C.pagina && C.pagina.dados && C.pagina.dados.primeiro) || nomeT)) + " preparou a sua área</p></section></div>";
      corpo.innerHTML = h;
      const t = corpo.querySelector("#xConv"), prev = function () { corpo.querySelector("#xPrev").textContent = t.value.trim() || C.CONVITE_PADRAO; };
      t.addEventListener("input", prev); prev();
      corpo.querySelector("#xPadrao").addEventListener("click", function () { t.value = C.CONVITE_PADRAO; prev(); });
      corpo.querySelector("#xSalvar").addEventListener("click", async function (e) {
        const v = t.value.trim();
        e.target.classList.add("carregando"); await salvarAjustes({ texto_convite: v && v !== C.CONVITE_PADRAO ? v : null }); e.target.classList.remove("carregando");
      });
    }
  };
})(window.Casa);
