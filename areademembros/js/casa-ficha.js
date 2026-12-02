/* Casa da terapeuta: a ficha do cliente (9 abas). Tudo o que aparece aqui passa pelas regras de sigilo do banco. */
(function (C) {
  const esc = C.esc, brl = C.brl;
  const ABAS = [["resumo", "Resumo"], ["anamnese", "Anamnese"], ["areas", "Áreas e ações"], ["sessoes", "Sessões"], ["testes", "Testes"], ["evolucao", "Evolução"], ["cliente-ve", "O que o cliente vê"], ["cadastro", "Cadastro"], ["financeiro", "Financeiro"]];
  const SECAO_DA_ABA = { anamnese: "anamnese", areas: "areas", sessoes: "sessoes", testes: "testes", evolucao: "areas", cadastro: "cadastro" };
  const SECOES = [
    ["cadastro", "Cadastro", "Nome, contato, endereço e dados pessoais.", "Pode corrigir os próprios dados"],
    ["anamnese", "Anamnese", "Responde as perguntas do seu modelo e vê as próprias respostas.", "Pode responder e mudar as respostas"],
    ["areas", "Áreas e ações", "A roda da vida, as notas de cada área e as ações combinadas.", "Pode marcar ações e dar notas"],
    ["sessoes", "Sessões", "Data, tema, resumo e tarefa de cada sessão. Nunca as notas privadas.", ""],
    ["testes", "Testes", "Os testes agendados e os resultados que você liberar.", ""]
  ];
  const STATUS = { a_fazer: "A fazer", em_andamento: "Em andamento", feito: "Feito", cancelado: "Cancelado" };
  const SUGESTOES = ["Financeira", "Amorosa", "Família", "Amizades", "Estudos", "Carreira", "Saúde física", "Saúde emocional", "Autoestima", "Espiritualidade", "Lazer", "Propósito"];
  const num1 = function (v) { return v.toFixed(1).replace(".", ","); };

  /* ---------- gráficos em SVG (cores do tema) ---------- */
  function roda(nomes, inicio, agora) {
    const cx = 170, cy = 150, R = 100, n = nomes.length, pt = function (i, v) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v / 10, cy + Math.sin(a) * R * v / 10]; };
    let g = "";
    [2, 4, 6, 8, 10].forEach(function (v) { g += '<polygon points="' + nomes.map(function (_, i) { return pt(i, v).join(","); }).join(" ") + '" fill="none" stroke="var(--t-linha)" stroke-width="1"/>'; });
    nomes.forEach(function (nm, i) {
      const p = pt(i, 10), l = pt(i, 11.6), anc = l[0] < cx - 8 ? "end" : l[0] > cx + 8 ? "start" : "middle";
      g += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0] + '" y2="' + p[1] + '" stroke="var(--t-linha)"/><text x="' + l[0] + '" y="' + (l[1] + 4) + '" text-anchor="' + anc + '" font-size="13" fill="var(--t-suave)" font-family="Karla">' + esc(nm.length > 17 ? nm.slice(0, 16) + "…" : nm) + "</text>";
    });
    g += '<polygon points="' + inicio.map(function (v, i) { return pt(i, v).join(","); }).join(" ") + '" fill="color-mix(in srgb,var(--t-suave) 14%,transparent)" stroke="var(--t-suave)" stroke-dasharray="4 3" stroke-width="1.6"/>';
    g += '<polygon points="' + agora.map(function (v, i) { return pt(i, v).join(","); }).join(" ") + '" fill="color-mix(in srgb,var(--t-ouro-bruto) 34%,transparent)" stroke="var(--t-acao)" stroke-width="2.4"/>';
    agora.forEach(function (v, i) { const p = pt(i, v); g += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.6" fill="var(--t-acao)" stroke="var(--t-cartao)" stroke-width="1.5"/>'; });
    return '<svg class="t-graf k-roda" viewBox="-60 0 460 300" role="img" aria-label="Roda da vida: início e agora">' + g + "</svg>";
  }
  function linhas(rotulos, a, b, rotulo) {
    const W = 320, H = 150, n = rotulos.length, x = function (i) { return n === 1 ? W / 2 : 28 + i * (W - 48) / (n - 1); }, y = function (v) { return H - 22 - v * (H - 40) / 10; };
    let g = "";
    [0, 5, 10].forEach(function (v) { g += '<line x1="22" x2="' + (W - 12) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--t-linha)"/><text x="8" y="' + (y(v) + 4) + '" font-size="10" fill="var(--t-suave)" font-family="Karla">' + v + "</text>"; });
    const linha = function (arr, cor, tr) {
      const pts = arr.map(function (v, i) { return v == null ? null : [x(i), y(v)]; }).filter(Boolean);
      return '<polyline fill="none" stroke="' + cor + '" stroke-width="2.4" ' + (tr ? 'stroke-dasharray="5 4"' : "") + ' points="' + pts.map(function (p) { return p.join(","); }).join(" ") + '"/>' + pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.4" fill="' + cor + '"/>'; }).join("");
    };
    if (a) g += linha(a, "var(--t-suave)", true);
    g += linha(b, "var(--t-acao)");
    const passo = Math.ceil(n / 8);
    rotulos.forEach(function (r, i) { if (i % passo === 0 || i === n - 1) g += '<text x="' + x(i) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="10" fill="var(--t-suave)" font-family="Karla">' + esc(r) + "</text>"; });
    return '<svg class="t-graf" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(rotulo) + '">' + g + "</svg>";
  }
  const leg = function (a, b) { return '<div class="t-leg"><span><i style="background:var(--t-suave)"></i>' + a + '</span><span><i style="background:var(--t-acao)"></i>' + b + "</span></div>"; };

  /* ---------- dados só deste cliente ---------- */
  async function carregarFicha(id) {
    const c = C.d.porId[id];
    const ids = C.d.sessoes.filter(function (s) { return s.perfil_id === id; }).map(function (s) { return s.id; });
    const r = await Promise.all([
      supa().from("areas_vida").select("id,nome,meta,ordem,ativo").eq("perfil_id", id).order("ordem").order("criado_em"),
      supa().from("areas_avaliacoes").select("id,area_id,data,nota,comentario").eq("perfil_id", id).order("data"),
      ids.length ? supa().from("terapia_notas_privadas").select("sessao_id").in("sessao_id", ids) : Promise.resolve({ data: [] }),
      supa().from("terapia_anamnese").select("dados,atualizado_em,atualizado_por").eq("perfil_id", id).maybeSingle(),
      supa().rpc("terapia_acessos_ler", { p_paciente: id }),
      supa().rpc("perfil_dados_ler", { p_perfil: id }),
      supa().from("testes_resultados").select("id,teste,data,pontuacao,observacao").eq("perfil_id", id).order("data"),
      c && c.email ? supa().from("travas_respostas").select("id,dados,criado_em").eq("terapeuta_id", C.eu.id).eq("dados->>email", String(c.email).toLowerCase()).order("criado_em", { ascending: false }).limit(5) : Promise.resolve({ data: [] })
    ]);
    const notas = {}; (r[2].data || []).forEach(function (x) { notas[x.sessao_id] = true; });
    C.f = { id: id, areas: (r[0].data || []).filter(function (a) { return a.ativo; }), aval: r[1].data || [], notas: notas, anam: r[3].data || null,
      acessos: (r[4].data && r[4].data.ok) ? r[4].data : { paciente: { secoes: {} }, acompanhantes: [], candidatos: [] }, cad: r[5].data || {}, resultados: r[6].data || [], travas: r[7].data || [] };
  }
  const verSecao = function (secao) { const s = C.f.acessos.paciente.secoes[secao]; return !!(s && (s.ver || s.editar)); };
  const seloSecao = function (aba) {
    if (aba === "financeiro") return '<span class="t-selo so">🔒 Só você vê</span>';
    const s = SECAO_DA_ABA[aba]; if (!s) return "";
    return '<a href="#/clientes/' + C.f.id + '/cliente-ve" style="text-decoration:none">' + (verSecao(s) ? '<span class="t-selo ve">👁 O cliente vê</span>' : '<span class="t-selo so">🔒 Só você vê</span>') + "</a>";
  };
  const secao = function (titulo, aba, dir) { return '<div class="t-secao"><h2>' + titulo + '</h2><span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' + seloSecao(aba) + (dir || "") + "</span></div>"; };
  async function salvarFicha(id, mud) {
    const atual = C.d.fichas[id] || { perfil_id: id, situacao: "ativo" };
    const reg = Object.assign({ perfil_id: id, situacao: atual.situacao || "ativo", valor_sessao: atual.valor_sessao == null ? null : atual.valor_sessao, anamnese_lida_em: atual.anamnese_lida_em || null }, mud, { atualizado_em: new Date().toISOString() });
    const r = await supa().from("terapia_fichas").upsert(reg, { onConflict: "perfil_id" });
    if (r.error) { C.toast("Não consegui salvar. Tente de novo.", true); return false; }
    C.d.fichas[id] = reg; return true;
  }
  const notasDe = function (aid) { return C.f.aval.filter(function (v) { return v.area_id === aid; }); };
  const ultima = function (aid) { const l = notasDe(aid); return l.length ? l[l.length - 1].nota : null; };
  const primeira = function (aid) { const l = notasDe(aid); return l.length ? l[0].nota : null; };

  /* ================= A FICHA ================= */
  C.ficha = async function (corpo, id, aba) {
    const c = C.d.porId[id];
    if (!c) { corpo.innerHTML = '<div class="t-vazio"><b>Cliente não encontrado</b>Esta pessoa não está na sua lista. <a href="#/clientes">Voltar aos clientes</a></div>'; return; }
    aba = ABAS.some(function (a) { return a[0] === aba; }) ? aba : "resumo";
    $topo(c.nome);
    if (!C.f || C.f.id !== id || C.f.velho) {
      if (!C.f || C.f.id !== id) corpo.innerHTML = '<div class="t-esq" style="width:40%;height:22px"></div><div class="t-esq" style="height:90px;border-radius:24px"></div><div class="t-esq"></div><div class="t-esq" style="width:80%"></div>';
      await carregarFicha(id);
      if ((location.hash || "").indexOf(id) === -1) return;   /* a pessoa já saiu desta ficha */
    }
    const p = C.proxima(id), ses = C.d.sessoes.filter(function (s) { return s.perfil_id === id; });
    const nReal = ses.filter(function (s) { return s.situacao === "realizada"; }).length, sit = C.SITUACAO[c.situacao];
    const zap = C.zap(c.telefone, "Oi, " + C.primeiro(c.nome) + "!");
    corpo.innerHTML =
      '<div class="k-trilha"><a href="#/clientes">Clientes</a> › <b>' + esc(c.nome) + "</b></div>" +
      '<section class="t-cab">' + C.foto(c.nome) + '<div><h1>' + esc(c.nome) + '</h1><div class="sub"><span class="t-selo ' + sit[1] + '">' + sit[0] + "</span> &nbsp;" +
      (p ? "Próxima sessão: " + C.diaLongo(p.data).split(",")[0].toLowerCase() + ", " + C.dataCurta(p.data) + (p.hora ? " às " + C.hora(p.hora) : "") : (nReal ? nReal + (nReal === 1 ? " sessão realizada" : " sessões realizadas") : "Ainda sem sessão")) + "</div></div>" +
      '<div class="acoes"><button class="t-btn" type="button" data-f-registrar>Registrar sessão</button>' + (zap ? '<a class="t-btn zap" target="_blank" rel="noopener" href="' + zap + '">WhatsApp</a>' : "") + '<button class="t-btn sec redondo" type="button" data-f-mais aria-label="Mais ações">⋯</button></div></section>' +
      '<nav class="t-abas" role="tablist" aria-label="Partes da ficha">' + ABAS.map(function (a) { return '<a class="t-aba' + (a[0] === aba ? " at" : "") + '" role="tab" aria-selected="' + (a[0] === aba) + '" href="#/clientes/' + id + "/" + a[0] + '">' + a[1] + (a[0] === "anamnese" && C.anamneseNova(id) ? '<span class="ponto" aria-label="anamnese nova"></span>' : "") + "</a>"; }).join("") + "</nav>" +
      '<div id="fCorpo"></div>';
    const f = corpo.querySelector("#fCorpo");
    ABA[aba](f, c);
    const at = corpo.querySelector(".t-aba.at"); if (at && at.scrollIntoView && window.innerWidth < 860) at.scrollIntoView({ block: "nearest", inline: "center" });
  };
  function $topo(nome) { C.$("topoTitulo").textContent = C.primeiro(nome); }
  document.addEventListener("click", function (e) {
    if (!C.f) return;
    const id = C.f.id;
    if (e.target.closest("[data-f-registrar]")) {
      const pend = C.d.sessoes.filter(function (s) { return s.perfil_id === id && s.situacao === "agendada" && s.data <= C.hoje; });
      C.registrarSessao(pend[0] || null, id); return;
    }
    if (e.target.closest("[data-f-mais]")) maisAcoes(id);
  });
  function maisAcoes(id) {
    const c = C.d.porId[id];
    const j = C.janela({ titulo: "Mais ações", selo: C.primeiro(c.nome), semFoco: true, corpo:
      '<div class="k-lista">' +
      '<button class="k-linha" type="button" data-x="agendar"><span class="t-foto"><b>📅</b></span><span class="k-meio"><b>Agendar sessão</b><small>Uma ou várias, toda semana no mesmo horário</small></span></button>' +
      '<button class="k-linha" type="button" data-x="teste"><span class="t-foto"><b>🧪</b></span><span class="k-meio"><b>Agendar teste</b><small>O código é criado sozinho</small></span></button>' +
      (C.ehMaster ? "" : '<button class="k-linha" type="button" data-x="convite"><span class="t-foto"><b>✉️</b></span><span class="k-meio"><b>Mandar convite para a área</b><small>E-mail para ' + esc(C.primeiro(c.nome)) + " criar a senha e entrar</small></span></button>") +
      "</div>" +
      '<div class="t-campo" style="margin:16px 0 0"><span class="t-rot">Situação</span><div class="k-filtros" style="margin:0">' + ["ativo", "pausado", "encerrado"].map(function (s) { return '<button type="button" class="k-chip" data-sit-f="' + s + '" aria-pressed="' + (c.situacao === s) + '">' + C.SITUACAO[s][0] + "</button>"; }).join("") + '</div><div class="ajuda">Pausados e encerrados saem da lista principal, mas nada é apagado.</div></div>' });
    j.el.addEventListener("click", async function (e) {
      const x = e.target.closest("[data-x]");
      if (x) { j.fechar(); if (x.dataset.x === "agendar") C.agendarSessao(id); else if (x.dataset.x === "teste") C.agendarTeste(id); else C.convidar(id); return; }
      const s = e.target.closest("[data-sit-f]");
      if (s && await salvarFicha(id, { situacao: s.dataset.sitF })) { j.fechar(); C.toast("Situação: " + C.SITUACAO[s.dataset.sitF][0] + "."); C.atualizar(); }
    });
  }

  /* ================= ABAS ================= */
  const ABA = {};

  /* ---------- Resumo ---------- */
  ABA.resumo = function (f, c) {
    const id = c.id, ses = C.d.sessoes.filter(function (s) { return s.perfil_id === id; });
    const real = ses.filter(function (s) { return s.situacao === "realizada"; });
    const mes = C.hoje.slice(0, 7), esteMes = real.filter(function (s) { return s.data.slice(0, 7) === mes; }).length;
    const acs = C.d.acoes.filter(function (a) { return a.perfil_id === id && a.status !== "cancelado"; }), feitas = acs.filter(function (a) { return a.status === "feito"; }).length;
    const comNota = C.f.areas.filter(function (a) { return ultima(a.id) !== null; });
    const media = function (fn) { return comNota.length ? comNota.reduce(function (t, a) { return t + fn(a.id); }, 0) / comNota.length : null; };
    const mA = media(ultima), mI = media(primeira);
    const comHumor = real.filter(function (s) { return s.humor_antes != null || s.humor_depois != null; });
    const uh = comHumor[comHumor.length - 1];
    const pend = acs.filter(function (a) { return a.status === "a_fazer" || a.status === "em_andamento"; }).sort(function (a, b) { return (a.prazo || "9999") < (b.prazo || "9999") ? -1 : 1; }).slice(0, 5);
    const u = real[real.length - 1];
    const testes = C.d.testes.filter(function (t) { return t.perfil_id === id && t.status !== "cancelado"; });
    f.innerHTML = secao("Resumo", "resumo") +
      '<div class="t-kpis">' +
      '<div class="t-kpi"><small>Sessões</small><b>' + real.length + "</b>" + (esteMes ? "<em>+" + esteMes + " este mês</em>" : "") + "</div>" +
      '<div class="t-kpi"><small>Ações feitas</small><b>' + feitas + "/" + acs.length + "</b></div>" +
      '<div class="t-kpi"><small>Média das áreas</small><b>' + (mA === null ? "–" : num1(mA)) + "</b>" + (mA !== null && mI !== null && mA !== mI ? "<em" + (mA < mI ? ' style="color:var(--t-erro)"' : "") + ">" + (mA > mI ? "+" : "−") + num1(Math.abs(mA - mI)) + " desde o início</em>" : "") + "</div>" +
      '<div class="t-kpi"><small>Humor na última</small><b>' + (uh ? (uh.humor_antes == null ? "–" : uh.humor_antes) + " → " + (uh.humor_depois == null ? "–" : uh.humor_depois) : "–") + "</b></div></div>" +
      '<div class="t-grade2"><div class="t-cartao"><h3>Roda da vida</h3>' + (comNota.length >= 3 ? roda(comNota.map(function (a) { return a.nome; }), comNota.map(function (a) { return primeira(a.id); }), comNota.map(function (a) { return ultima(a.id); })) + leg("Início", "Agora") : '<div class="t-vazio"><b>Ainda sem roda</b>Dê nota a pelo menos 3 áreas em <a href="#/clientes/' + id + '/areas">Áreas e ações</a>.</div>') + "</div>" +
      '<div class="t-cartao"><h3>Próximas ações</h3>' + (pend.length ? pend.map(htmlAcao).join("") : '<p class="k-mini" style="margin:0">Nenhuma ação pendente.</p>') +
      '<h3 style="margin-top:16px">Última sessão</h3>' + (u ? '<div class="t-tempo"><div class="t-ses"><b>' + C.dataCurta(u.data) + (u.tema ? " · " + esc(u.tema) : "") + "</b><small>" + (u.humor_antes != null || u.humor_depois != null ? 'Humor <span class="t-humor-mini">' + (u.humor_antes == null ? "–" : u.humor_antes) + " → " + (u.humor_depois == null ? "–" : u.humor_depois) + "</span>" : "") + (u.tarefa ? (u.humor_antes != null ? " · " : "") + "tarefa: " + esc(u.tarefa) : "") + "</small>" + (C.f.notas[u.id] ? '<span class="t-selo so" style="margin-top:6px">🔒 Nota privada · só você vê</span>' : "") + "</div></div>" : '<p class="k-mini" style="margin:0">Nenhuma sessão registrada ainda.</p>') + "</div></div>" +
      '<div class="t-grade2"><div class="t-cartao"><h3>Humor antes e depois das sessões</h3>' + (comHumor.length >= 2 ? linhas(comHumor.map(function (s, i) { return "S" + (i + 1); }), comHumor.map(function (s) { return s.humor_antes; }), comHumor.map(function (s) { return s.humor_depois; }), "Humor antes e depois de cada sessão") + leg("Antes", "Depois") : '<p class="k-mini" style="margin:0">O gráfico aparece depois de duas sessões com o humor marcado.</p>') + "</div>" +
      '<div class="t-cartao"><h3>Testes</h3>' + (testes.length ? testes.map(function (t) { const T = C.TESTE[t.teste] || ["🧪", t.teste]; return '<div class="t-acao"><span style="font-size:20px">' + T[0] + "</span><div><span>" + esc(T[1]) + "</span><small>" + (t.status === "feito" ? "Feito em " + C.data(t.feito_em) : "Agendado para " + C.data(t.disponivel_em)) + "</small></div>" + (t.status === "feito" ? (t.mostrar_resultado ? '<span class="t-selo ve" style="margin-left:auto">👁 Liberado</span>' : '<span class="t-selo so" style="margin-left:auto">🔒 Só você</span>') : '<span class="t-selo atencao" style="margin-left:auto">Agendado</span>') + "</div>"; }).join("") : '<p class="k-mini" style="margin:0">Nenhum teste agendado.</p>') +
      '<div style="margin-top:14px"><button class="t-btn sec mini" type="button" data-agendar-teste="' + id + '">+ Agendar teste</button></div></div></div>';
  };

  /* ---------- Anamnese ---------- */
  ABA.anamnese = function (f, c) {
    const a = C.f.anam, dados = (a && a.dados) || {}, mod = C.modelo(), nova = C.anamneseNova(c.id);
    const chaves = {}; mod.forEach(function (m) { chaves[m.k] = 1; });
    const rotPadrao = {}; C.MODELO_PADRAO.forEach(function (m) { rotPadrao[m.k] = m.p; });
    const extras = Object.keys(dados).filter(function (k) { return !chaves[k] && String(dados[k] || "").trim(); });
    const resp = function (k, p) { const v = String(dados[k] || "").trim(); return '<div class="k-perg"><b>' + esc(p) + "</b>" + (v ? "<p>" + esc(v) + "</p>" : '<p class="vazia">Sem resposta</p>') + "</div>"; };
    const quem = a ? (a.atualizado_por === c.id ? C.primeiro(c.nome) : (a.atualizado_por === C.eu.id ? "você" : "outra pessoa com acesso")) : "";
    f.innerHTML = secao("Anamnese", "anamnese", '<button class="t-btn mini" type="button" id="anEd">' + (a ? "Editar" : "Preencher") + "</button>") +
      (nova ? '<div class="t-aviso info" style="margin-bottom:12px">✨ <span><b>' + esc(C.primeiro(c.nome)) + "</b> respondeu ou mudou a anamnese em " + C.data(a.atualizado_em) + ".</span></div>" : "") +
      (verSecao("anamnese") ? "" : '<div class="t-aviso atencao" style="margin-bottom:12px">🔒 <span>A anamnese ainda não está liberada. Libere em <a href="#/clientes/' + c.id + '/cliente-ve" style="color:inherit;font-weight:700">O que o cliente vê</a> para ' + esc(C.primeiro(c.nome)) + " responder na própria área, ou preencha você aqui.</span></div>") +
      '<section class="t-cartao">' + mod.map(function (m) { return resp(m.k, m.p); }).join("") + "</section>" +
      (extras.length ? '<section class="t-cartao" style="margin-top:14px"><h3>Outras respostas</h3><p class="k-mini" style="margin:0 0 6px">De perguntas que não estão mais no seu modelo.</p>' + extras.map(function (k) { return resp(k, rotPadrao[k] || k); }).join("") + "</section>" : "") +
      (a ? '<p class="k-mini">Última mudança em ' + C.data(a.atualizado_em) + " por " + esc(quem) + ".</p>" : "");
    f.querySelector("#anEd").addEventListener("click", function () {
      C.janela({ titulo: "Anamnese", selo: C.primeiro(c.nome), corpo: mod.map(function (m) { return '<div class="t-campo"><label for="an_' + esc(m.k) + '">' + esc(m.p) + '</label><textarea id="an_' + esc(m.k) + '" data-k="' + esc(m.k) + '" maxlength="6000">' + esc(dados[m.k] || "") + "</textarea></div>"; }).join(""),
        botoes: [{ txt: "Salvar", acao: async function (j) {
          const nd = Object.assign({}, dados); j.el.querySelectorAll("textarea[data-k]").forEach(function (t) { nd[t.dataset.k] = t.value.trim(); });
          const agora = new Date().toISOString();
          const r = await supa().from("terapia_anamnese").upsert({ perfil_id: c.id, dados: nd, atualizado_em: agora, atualizado_por: C.eu.id }, { onConflict: "perfil_id" });
          if (r.error) { C.toast("Não consegui salvar a anamnese.", true); return; }
          await salvarFicha(c.id, { anamnese_lida_em: agora });
          j.fechar(); C.toast("Anamnese salva."); C.atualizar();
        } }, { txt: "Cancelar", cls: "sec" }] });
    });
    if (nova) salvarFicha(c.id, { anamnese_lida_em: new Date().toISOString() }).then(function (ok) { if (ok) { C.contar(); C.desenharMenu(); } });
  };

  /* ---------- Áreas e ações ---------- */
  function htmlAcao(a) {
    const area = C.f.areas.find(function (x) { return x.id === a.area_id; });
    const info = [];
    if (area) info.push(esc(area.nome));
    if (a.responsavel) info.push(esc(a.responsavel));
    if (a.prazo) info.push(C.atrasada(a) ? '<b style="color:var(--t-erro)">atrasada desde ' + C.dataCurta(a.prazo) + "</b>" : "até " + C.dataCurta(a.prazo));
    if (a.status === "em_andamento") info.push("em andamento");
    if (a.status === "feito" && a.concluida_em) info.push("feito em " + C.dataCurta(a.concluida_em));
    return '<div class="t-acao' + (a.status === "feito" ? " feita" : "") + '"><button type="button" class="t-caixa' + (a.status === "feito" ? " ok" : "") + '" data-acao-ok="' + a.id + '" aria-label="' + (a.status === "feito" ? "Desmarcar" : "Marcar como feita") + '" style="cursor:pointer">' + (a.status === "feito" ? "✓" : "") + '</button><div style="flex:1;min-width:0"><span>' + esc(a.titulo) + "</span><small>" + info.join(" · ") + "</small>" +
      (a.comentario_cliente ? '<small style="font-style:italic">Cliente: “' + esc(a.comentario_cliente) + "”</small>" : "") + '</div><button type="button" class="t-btn sec mini" data-acao-ed="' + a.id + '">Editar</button></div>';
  }
  ABA.areas = function (f, c) {
    const id = c.id, ex = C.f.areas.map(function (a) { return a.nome.toLowerCase(); });
    const livres = SUGESTOES.filter(function (s) { return ex.indexOf(s.toLowerCase()) === -1; });
    const acs = C.d.acoes.filter(function (a) { return a.perfil_id === id && a.status !== "cancelado"; });
    const soltas = acs.filter(function (a) { return !a.area_id || !C.f.areas.some(function (x) { return x.id === a.area_id; }); });
    f.innerHTML = secao("Áreas e ações", "areas", '<button class="t-btn mini" type="button" data-nova-area>+ Área</button>') +
      (livres.length ? '<div class="k-filtros"><span class="k-mini">Sugestões:</span>' + livres.map(function (s) { return '<button type="button" class="k-chip" data-sug="' + esc(s) + '">+ ' + esc(s) + "</button>"; }).join("") + "</div>" : "") +
      (C.f.areas.length ? C.f.areas.map(function (a) {
        const n = ultima(a.id), n0 = primeira(a.id), l = acs.filter(function (x) { return x.area_id === a.id; });
        return '<section class="t-cartao" style="margin-bottom:12px"><div class="k-area-cab"><span><b>' + esc(a.nome) + "</b>" + (a.meta ? '<small class="k-mini" style="display:block">Meta: ' + esc(a.meta) + "</small>" : "") + '</span><span style="display:flex;gap:8px;align-items:center"><span class="k-nota">' + (n === null ? "sem nota" : n + "/10") + "</span>" +
          (n !== null && n0 !== null && n !== n0 ? '<span class="t-selo ' + (n > n0 ? "ok" : "erro") + '">' + (n > n0 ? "▲ " : "▼ ") + Math.abs(n - n0) + "</span>" : "") + "</span></div>" +
          '<div class="k-barra-nota"><i style="width:' + ((n || 0) * 10) + '%"></i></div>' +
          (l.length ? l.map(htmlAcao).join("") : '<p class="k-mini" style="margin:6px 0">Nenhuma ação nesta área ainda.</p>') +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="t-btn mini" type="button" data-nota-area="' + a.id + '">Dar nota</button><button class="t-btn sec mini" type="button" data-nova-acao="' + a.id + '">+ Ação</button><button class="t-btn sec mini" type="button" data-ed-area="' + a.id + '">Editar área</button></div></section>';
      }).join("") : '<div class="t-vazio" style="margin-bottom:12px"><b>Nenhuma área ainda</b>Escolha nas sugestões acima as áreas que ' + esc(C.primeiro(c.nome)) + " quer trabalhar.</div>") +
      (soltas.length ? '<section class="t-cartao"><h3>Outras ações</h3>' + soltas.map(htmlAcao).join("") + "</section>" : "") +
      (C.f.areas.length ? "" : '<button class="t-btn sec mini" type="button" data-nova-acao="">+ Ação sem área</button>');
    f.onclick = async function (e) {
      const sug = e.target.closest("[data-sug]"); if (sug) return criarArea(id, sug.dataset.sug, "");
      if (e.target.closest("[data-nova-area]")) return janelaArea(id, null);
      const ea = e.target.closest("[data-ed-area]"); if (ea) return janelaArea(id, C.f.areas.find(function (x) { return x.id === ea.dataset.edArea; }));
      const na = e.target.closest("[data-nota-area]"); if (na) return janelaNota(id, C.f.areas.find(function (x) { return x.id === na.dataset.notaArea; }));
      const nac = e.target.closest("[data-nova-acao]"); if (nac) return janelaAcao(id, null, nac.dataset.novaAcao || null);
    };
  };
  document.addEventListener("click", async function (e) {
    if (!C.f) return;
    const ok = e.target.closest("[data-acao-ok]");
    if (ok) {
      const a = C.d.acoes.find(function (x) { return x.id === ok.dataset.acaoOk; }); if (!a) return;
      const feito = a.status !== "feito";
      ok.disabled = true;
      const r = await supa().from("acoes").update({ status: feito ? "feito" : "a_fazer", concluida_em: feito ? C.hoje : null }).eq("id", a.id);
      if (r.error) { ok.disabled = false; C.toast("Não consegui atualizar a ação.", true); return; }
      C.toast(feito ? "Ação concluída." : "Ação reaberta."); C.atualizar(); return;
    }
    const ed = e.target.closest("[data-acao-ed]");
    if (ed) { const a = C.d.acoes.find(function (x) { return x.id === ed.dataset.acaoEd; }); if (a) janelaAcao(a.perfil_id, a, a.area_id); }
  });
  async function criarArea(id, nome, meta) {
    if (String(nome).trim().length < 2) { C.toast("Escreva o nome da área.", true); return false; }
    const r = await supa().from("areas_vida").insert({ perfil_id: id, nome: String(nome).trim().slice(0, 60), meta: meta || null, ordem: C.f.areas.length + 1 });
    if (r.error) { C.toast("Não consegui adicionar a área.", true); return false; }
    C.toast("Área “" + nome + "” adicionada."); C.atualizar(); return true;
  }
  function janelaArea(id, a) {
    C.janela({ titulo: a ? "Editar área" : "Nova área", corpo: '<div class="t-campo"><label for="arNome">Nome da área</label><input id="arNome" maxlength="60" value="' + esc(a ? a.nome : "") + '"></div><div class="t-campo"><label for="arMeta">Meta (opcional)</label><input id="arMeta" maxlength="200" value="' + esc(a && a.meta || "") + '" placeholder="Ex.: dormir 7 horas por noite"></div>',
      botoes: [{ txt: "Salvar", acao: async function (j) {
        const nome = j.q("#arNome").value.trim(), meta = j.q("#arMeta").value.trim() || null;
        if (!a) { if (await criarArea(id, nome, meta)) j.fechar(); return; }
        if (nome.length < 2) { C.toast("Escreva o nome da área.", true); return; }
        const r = await supa().from("areas_vida").update({ nome: nome, meta: meta }).eq("id", a.id);
        if (r.error) { C.toast("Não consegui salvar.", true); return; }
        j.fechar(); C.toast("Área salva."); C.atualizar();
      } }, { txt: "Cancelar", cls: "sec" }].concat(a ? [{ txt: "Remover", cls: "sec", acao: async function (j) {
        if (!(await C.confirmar("Remover a área “" + a.nome + "”?", "Ela sai da roda e da lista. As notas e as ações continuam guardadas.", "Remover", true))) return;
        const r = await supa().from("areas_vida").update({ ativo: false }).eq("id", a.id);
        if (r.error) { C.toast("Não consegui remover.", true); return; }
        j.fechar(); C.toast("Área removida."); C.atualizar();
      } }] : []) });
  }
  function janelaNota(id, a) {
    const n = ultima(a.id);
    C.janela({ titulo: "Nota de " + a.nome, selo: n === null ? "primeira nota" : "última: " + n, corpo:
      '<div class="t-campo"><span class="t-rot">De 0 a 10, como está esta área hoje?</span>' + C.escala("nota", null) + "</div>" +
      '<div class="t-linha2"><div class="t-campo"><label for="nvData">Data</label><input id="nvData" type="date" value="' + C.hoje + '"></div><div class="t-campo"><label for="nvCom">Comentário (opcional)</label><input id="nvCom" maxlength="140"></div></div>',
      botoes: [{ txt: "Salvar nota", acao: async function (j) {
        const v = C.lerEscala(j.el, "nota"); if (v === null) { C.toast("Toque em um número de 0 a 10.", true); return; }
        const r = await supa().from("areas_avaliacoes").insert({ area_id: a.id, perfil_id: id, data: j.q("#nvData").value || C.hoje, nota: v, comentario: j.q("#nvCom").value.trim() || null });
        if (r.error) { C.toast("Não consegui salvar a nota.", true); return; }
        j.fechar(); C.toast("Nota salva."); C.atualizar();
      } }, { txt: "Cancelar", cls: "sec" }] });
  }
  function janelaAcao(id, a, areaId) {
    const c = C.d.porId[id];
    C.janela({ titulo: a ? "Editar ação" : "Nova ação", corpo:
      '<div class="t-campo"><label for="acTit">O que fazer</label><input id="acTit" maxlength="140" value="' + esc(a ? a.titulo : "") + '"></div>' +
      '<div class="t-campo"><label for="acPlano">Como fazer (opcional)</label><textarea id="acPlano" maxlength="2000">' + esc(a && a.plano || "") + "</textarea></div>" +
      '<div class="t-campo"><label for="acArea">Área</label><select id="acArea"><option value="">Sem área</option>' + C.f.areas.map(function (x) { return '<option value="' + x.id + '"' + (x.id === areaId ? " selected" : "") + ">" + esc(x.nome) + "</option>"; }).join("") + "</select></div>" +
      '<div class="t-linha2"><div class="t-campo"><label for="acResp">Quem faz</label><input id="acResp" maxlength="60" value="' + esc(a ? (a.responsavel || "") : C.primeiro(c && c.nome)) + '"></div><div class="t-campo"><label for="acPrazo">Prazo</label><input id="acPrazo" type="date" value="' + esc(a && a.prazo || "") + '"></div></div>' +
      (a ? '<div class="t-campo"><label for="acSit">Situação</label><select id="acSit">' + Object.keys(STATUS).map(function (k) { return '<option value="' + k + '"' + (a.status === k ? " selected" : "") + ">" + STATUS[k] + "</option>"; }).join("") + "</select></div>" : ""),
      botoes: [{ txt: "Salvar ação", acao: async function (j) {
        const reg = { titulo: j.q("#acTit").value.trim(), plano: j.q("#acPlano").value.trim() || null, area_id: j.q("#acArea").value || null, responsavel: j.q("#acResp").value.trim() || null, prazo: j.q("#acPrazo").value || null };
        if (reg.titulo.length < 2) { C.toast("Escreva o que deve ser feito.", true); return; }
        if (a) { reg.status = j.q("#acSit").value; reg.concluida_em = reg.status === "feito" ? (a.concluida_em || C.hoje) : null; }
        const r = a ? await supa().from("acoes").update(reg).eq("id", a.id) : await supa().from("acoes").insert(Object.assign(reg, { perfil_id: id, contexto: "terapia" }));
        if (r.error) { C.toast("Não consegui salvar a ação.", true); return; }
        j.fechar(); C.toast("Ação salva."); C.atualizar();
      } }, { txt: "Cancelar", cls: "sec" }].concat(a ? [{ txt: "Apagar", cls: "sec", acao: async function (j) {
        if (!(await C.confirmar("Apagar esta ação?", "“" + esc(a.titulo) + "” sai da lista. Não dá para desfazer.", "Apagar", true))) return;
        const r = await supa().from("acoes").delete().eq("id", a.id);
        if (r.error) { C.toast("Não consegui apagar.", true); return; }
        j.fechar(); C.toast("Ação apagada."); C.atualizar();
      } }] : []) });
  }

  /* ---------- Sessões ---------- */
  ABA.sessoes = function (f, c) {
    const ses = C.d.sessoes.filter(function (s) { return s.perfil_id === c.id; });
    const futuras = ses.filter(function (s) { return s.situacao === "agendada" && s.data >= C.hoje; });
    const hist = ses.filter(function (s) { return !(s.situacao === "agendada" && s.data >= C.hoje); }).reverse();
    const comHumor = ses.filter(function (s) { return s.situacao === "realizada" && (s.humor_antes != null || s.humor_depois != null); });
    let n = 0; const numero = {}; ses.forEach(function (s) { if (s.situacao === "realizada") numero[s.id] = ++n; });
    f.innerHTML = secao("Sessões", "sessoes", '<button class="t-btn mini" type="button" data-nova-sessao="' + c.id + '">Registrar sessão</button><button class="t-btn sec mini" type="button" data-agendar="' + c.id + '">Agendar</button>') +
      (comHumor.length >= 2 ? '<section class="t-cartao" style="margin-bottom:14px"><h3>Humor antes e depois</h3>' + linhas(comHumor.map(function (s) { return C.dataCurta(s.data); }), comHumor.map(function (s) { return s.humor_antes; }), comHumor.map(function (s) { return s.humor_depois; }), "Humor antes e depois de cada sessão") + leg("Antes", "Depois") + "</section>" : "") +
      (futuras.length ? '<div class="k-grupo-t">Agendadas</div><div class="k-lista">' + futuras.map(function (s) { return C.linhaSessao(s, true); }).join("") + "</div>" : "") +
      '<div class="k-grupo-t">Histórico</div>' +
      (hist.length ? '<section class="t-cartao"><div class="t-tempo">' + hist.map(function (s) {
        const sel = s.situacao === "agendada" ? ["Sem registro", "atencao"] : C.SES[s.situacao];
        return '<div class="t-ses"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div style="min-width:0"><b>' + (numero[s.id] ? "Sessão " + numero[s.id] + " · " : "") + C.data(s.data) + (s.tema ? " · " + esc(s.tema) : "") + "</b>" +
          "<small>" + [s.humor_antes != null || s.humor_depois != null ? 'Humor <span class="t-humor-mini">' + (s.humor_antes == null ? "–" : s.humor_antes) + " → " + (s.humor_depois == null ? "–" : s.humor_depois) + "</span>" : "", s.tarefa ? "tarefa: " + esc(s.tarefa) : "", s.valor ? brl(s.valor) + (s.pago ? " pago" : " a receber") : ""].filter(Boolean).join(" · ") + "</small>" +
          '<span style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + (s.situacao !== "realizada" ? '<span class="t-selo ' + sel[1] + '">' + sel[0] + "</span>" : "") + (C.f.notas[s.id] ? '<span class="t-selo so">🔒 Nota privada</span>' : "") + "</span></div>" +
          '<button class="t-btn mini' + (s.situacao === "agendada" ? "" : " sec") + '" type="button" data-sessao="' + s.id + '">' + (s.situacao === "agendada" ? "Registrar" : "Abrir") + "</button></div></div>";
      }).join("") + "</div></section>" : '<div class="t-vazio"><b>Nenhuma sessão ainda</b>Use “Registrar sessão” depois de atender, ou “Agendar” para marcar.</div>');
  };

  /* ---------- Testes ---------- */
  ABA.testes = function (f, c) {
    const ts = C.d.testes.filter(function (t) { return t.perfil_id === c.id && t.status !== "cancelado"; });
    const slug = C.pagina && C.pagina.slug;
    f.innerHTML = secao("Testes", "testes", '<button class="t-btn mini" type="button" data-agendar-teste="' + c.id + '">+ Agendar teste</button>') +
      (ts.length ? ts.map(function (t) {
        const T = C.TESTE[t.teste] || ["🧪", t.teste];
        return '<div class="t-teste"><div><b>' + T[0] + " " + esc(T[1]) + (t.status === "feito" ? ' <span class="t-selo ok">Feito</span>' : ' <span class="t-selo atencao">Agendado</span>') + "</b><small>" + (t.status === "feito" && t.feito_em ? "Feito em " + C.data(t.feito_em) : "Disponível a partir de " + C.data(t.disponivel_em)) + " · código " + esc(t.codigo) + "</small></div>" +
          '<label class="k-check" style="font-size:14px"><button type="button" class="t-chave' + (t.mostrar_resultado ? " on" : "") + '" role="switch" aria-checked="' + t.mostrar_resultado + '" aria-label="Resultado liberado ao cliente" data-liberar="' + t.id + '"></button>Cliente vê o resultado</label></div>';
      }).join("") : '<div class="t-vazio" style="margin-bottom:12px"><b>Nenhum teste agendado</b>Agende um teste: ele aparece em “Meus testes”, na área de ' + esc(C.primeiro(c.nome)) + ".</div>") +
      (C.f.travas.length ? '<section class="t-cartao" style="margin-top:14px"><h3>Respostas no seu Teste de Travas</h3>' + C.f.travas.map(function (r) { const d = r.dados || {}; return '<div class="t-acao"><span style="font-size:20px">🔑</span><div><span>Respondeu em ' + C.data(r.criado_em) + "</span><small>" + (d.travaMaisForte ? "Trava mais forte: " + esc(d.travaMaisForte) : "") + (d.geral != null ? " · índice geral " + esc(d.geral) : "") + "</small></div></div>"; }).join("") + (slug ? '<a class="t-btn sec mini" style="margin-top:10px" href="/teste/?t=' + encodeURIComponent(slug) + '#admin">Ver o resultado completo na área do teste</a>' : "") + "</section>" : "") +
      (C.f.resultados.length ? '<section class="t-cartao" style="margin-top:14px"><h3>Resultados registrados</h3>' + C.f.resultados.map(function (r) { return '<div class="t-acao"><span style="font-size:20px">📋</span><div><span>' + esc(r.teste) + "</span><small>" + C.data(r.data) + (r.pontuacao != null ? " · pontuação " + esc(r.pontuacao) : "") + (r.observacao ? " · " + esc(r.observacao) : "") + "</small></div></div>"; }).join("") + "</section>" : "");
  };

  /* ---------- Evolução ---------- */
  ABA.evolucao = function (f, c) {
    const comNota = C.f.areas.filter(function (a) { return ultima(a.id) !== null; });
    const real = C.d.sessoes.filter(function (s) { return s.perfil_id === c.id && s.situacao === "realizada" && (s.humor_antes != null || s.humor_depois != null); });
    f.innerHTML = secao("Evolução", "evolucao") +
      '<div class="t-grade2" style="margin-top:0"><section class="t-cartao"><h3>Roda da vida</h3>' + (comNota.length >= 3 ? roda(comNota.map(function (a) { return a.nome; }), comNota.map(function (a) { return primeira(a.id); }), comNota.map(function (a) { return ultima(a.id); })) + leg("Início", "Agora") : '<div class="t-vazio"><b>Ainda sem roda</b>Dê nota a pelo menos 3 áreas.</div>') + "</section>" +
      '<section class="t-cartao"><h3>Humor antes e depois</h3>' + (real.length >= 2 ? linhas(real.map(function (s) { return C.dataCurta(s.data); }), real.map(function (s) { return s.humor_antes; }), real.map(function (s) { return s.humor_depois; }), "Humor antes e depois") + leg("Antes", "Depois") : '<p class="k-mini" style="margin:0">Aparece depois de duas sessões com o humor marcado.</p>') + "</section></div>" +
      (comNota.length ? '<div class="k-grupo-t">Cada área</div><div class="k-evo">' + comNota.map(function (a) {
        const l = notasDe(a.id), n = ultima(a.id), n0 = primeira(a.id);
        return '<section class="t-cartao"><div class="k-area-cab"><b>' + esc(a.nome) + '</b><span class="k-nota">' + n + "/10" + (n !== n0 ? ' <small style="color:' + (n > n0 ? "var(--t-ok)" : "var(--t-erro)") + '">' + (n > n0 ? "▲" : "▼") + Math.abs(n - n0) + "</small>" : "") + "</span></div>" +
          (l.length >= 2 ? linhas(l.map(function (v) { return C.dataCurta(v.data); }), null, l.map(function (v) { return v.nota; }), "Notas de " + a.nome) : '<p class="k-mini" style="margin:8px 0 0">Uma nota até agora (' + C.data(l[0].data) + ").</p>") + "</section>";
      }).join("") + "</div>" : "");
  };

  /* ---------- O que o cliente vê ---------- */
  ABA["cliente-ve"] = function (f, c) {
    const A = C.f.acessos, pri = esc(C.primeiro(c.nome));
    const linhaChaves = function (pid, secs) {
      return SECOES.map(function (s) {
        const v = secs[s[0]] || {}, ver = !!(v.ver || v.editar), ed = !!v.editar;
        return '<div class="k-sec"><b>' + s[1] + "</b><small>" + s[2] + (s[3] ? " " + s[3] + " quando “Editar” estiver ligado." : "") + "</small></div>" +
          '<button type="button" class="t-chave' + (ver ? " on" : "") + '" role="switch" aria-checked="' + ver + '" aria-label="' + s[1] + ': ver" data-ac="' + pid + '|' + s[0] + '|ver"></button>' +
          '<button type="button" class="t-chave' + (ed ? " on" : "") + '" role="switch" aria-checked="' + ed + '" aria-label="' + s[1] + ': editar" data-ac="' + pid + '|' + s[0] + '|editar"' + (s[3] ? "" : " disabled") + "></button>";
      }).join("");
    };
    f.innerHTML = secao("O que o cliente vê", "") +
      '<div class="t-aviso info" style="margin-bottom:14px">👁 <span>Você escolhe o que ' + pri + " vê na própria área. As notas privadas das sessões e o financeiro nunca aparecem. Cada chave vale na hora.</span></div>" +
      (C.ehMaster ? "" : '<section class="t-cartao" style="margin-bottom:14px"><div class="k-area-cab"><span><b>Acesso à área</b><small class="k-mini" style="display:block">' + pri + " entra com o e-mail " + esc(c.email || "(sem e-mail)") + " e a senha que criar pelo convite.</small></span><button class=\"t-btn mini\" type=\"button\" data-convidar>Mandar convite por e-mail</button></div></section>") +
      '<section class="t-cartao"><div class="k-ver"><span></span><span class="k-col">Ver</span><span class="k-col">Editar</span>' + linhaChaves(c.id, A.paciente.secoes || {}) + "</div></section>" +
      '<div class="k-grupo-t">Acompanhantes</div><p class="k-mini" style="margin:0 0 10px">Alguém que também é seu cliente e acompanha o processo de ' + pri + " (por exemplo, a mãe de uma criança). Cada acompanhante vê só o que você ligar para ele.</p>" +
      (A.acompanhantes.length ? A.acompanhantes.map(function (q) {
        return '<section class="t-cartao" style="margin-bottom:12px"><div class="k-area-cab" style="margin-bottom:10px"><b>' + esc(q.nome) + '</b><button class="t-btn sec mini" type="button" data-tirar-acomp="' + q.id + '">Remover</button></div><div class="k-ver"><span></span><span class="k-col">Ver</span><span class="k-col">Editar</span>' + linhaChaves(q.id, q.secoes || {}) + "</div></section>";
      }).join("") : "") +
      (A.candidatos.length ? '<div class="k-filtros"><select id="acCand" style="flex:1;min-width:200px;padding:11px 14px;border-radius:12px;border:1.5px solid var(--t-campo-borda);background:var(--t-campo);color:var(--t-texto);font:400 16px var(--t-sans)"><option value="">Escolha um cliente para acompanhar</option>' + A.candidatos.map(function (q) { return '<option value="' + q.id + '">' + esc(q.nome) + "</option>"; }).join("") + '</select><button class="t-btn sec" type="button" id="acAdd">+ Adicionar acompanhante</button></div>' : (A.acompanhantes.length ? "" : '<p class="k-mini">Para ter um acompanhante, cadastre a pessoa como cliente primeiro.</p>'));
    f.onclick = async function (e) {
      const b = e.target.closest("[data-ac]");
      if (b && !b.disabled) {
        const p = b.dataset.ac.split("|"), pid = p[0], sec = p[1], nivel = p[2];
        const verB = f.querySelector('[data-ac="' + pid + "|" + sec + '|ver"]'), edB = f.querySelector('[data-ac="' + pid + "|" + sec + '|editar"]');
        let ver = verB.classList.contains("on"), ed = edB.classList.contains("on");
        if (nivel === "ver") { ver = !ver; if (!ver) ed = false; } else { ed = !ed; if (ed) ver = true; }
        b.disabled = true;
        const r = await supa().rpc("terapia_acesso_definir", { p_paciente: c.id, p_perfil: pid, p_secao: sec, p_ver: ver, p_editar: ed });
        b.disabled = false;
        if (r.error || (r.data && (r.data.erro || r.data.ok === false))) { C.toast("Não consegui mudar. Tente de novo.", true); return; }
        [[verB, ver], [edB, ed]].forEach(function (x) { x[0].classList.toggle("on", x[1]); x[0].setAttribute("aria-checked", x[1]); });
        const alvo = pid === c.id ? A.paciente : A.acompanhantes.find(function (q) { return q.id === pid; });
        if (alvo) { alvo.secoes = alvo.secoes || {}; alvo.secoes[sec] = { ver: ver, editar: ed }; }
        C.toast((SECOES.find(function (s) { return s[0] === sec; }) || ["", sec])[1] + ": " + (ed ? "vê e edita" : ver ? "vê" : "não vê") + ".");
        return;
      }
      if (e.target.closest("[data-convidar]")) { const bt = e.target.closest("[data-convidar]"); bt.classList.add("carregando"); await C.convidar(c.id); bt.classList.remove("carregando"); return; }
      const t = e.target.closest("[data-tirar-acomp]");
      if (t) {
        if (!(await C.confirmar("Remover o acompanhante?", "Ele deixa de ver o processo de " + pri + ".", "Remover", true))) return;
        const r = await supa().rpc("terapia_acompanhante_remover", { p_paciente: c.id, p_acompanhante: t.dataset.tirarAcomp });
        if (r.error || (r.data && r.data.erro)) { C.toast("Não consegui remover.", true); return; }
        C.toast("Acompanhante removido."); C.atualizar(); return;
      }
      if (e.target.closest("#acAdd")) {
        const q = f.querySelector("#acCand").value; if (!q) { C.toast("Escolha o cliente.", true); return; }
        const r = await supa().rpc("terapia_acompanhante_adicionar", { p_paciente: c.id, p_acompanhante: q });
        if (r.error || (r.data && (r.data.erro || r.data.ok === false))) { C.toast((r.data && r.data.erro) || "Não consegui adicionar.", true); return; }
        C.toast("Acompanhante adicionado. Agora ligue o que ele pode ver."); C.atualizar();
      }
    };
  };

  /* ---------- Cadastro ---------- */
  ABA.cadastro = function (f, c) {
    const d = C.f.cad || {}, fi = C.d.fichas[c.id] || {}, podeContato = !C.ehMaster, podeDados = d.pode_editar !== false;
    const campo = function (id, rot, v, extra) { return '<div class="t-campo"><label for="' + id + '">' + rot + '</label><input id="' + id + '" value="' + esc(v || "") + '"' + (extra || "") + "></div>"; };
    f.innerHTML = secao("Cadastro", "cadastro") +
      '<section class="t-cartao" style="max-width:760px">' +
      '<div class="t-linha2">' + campo("cdNome", "Nome completo", d.nome || c.nome, ' maxlength="120"' + (podeContato ? "" : " disabled")) + campo("cdZap", "WhatsApp", d.telefone || c.telefone, ' inputmode="tel" maxlength="20"' + (podeContato ? "" : " disabled")) + "</div>" +
      '<div class="t-campo"><label for="cdEmail">E-mail</label><input id="cdEmail" value="' + esc(d.email || c.email || "") + '" disabled><div class="ajuda">É o acesso do cliente à área dele. Para trocar, fale com o Mauricio.</div></div>' +
      (podeContato ? "" : '<p class="k-mini" style="margin:-6px 0 12px">Nome, WhatsApp e e-mail dos seus clientes você muda no painel master, em Pessoas.</p>') +
      '<div class="t-linha2">' + campo("cdProf", "Profissão", d.profissao, ' maxlength="120"') + campo("cdCivil", "Estado civil", d.estado_civil, ' maxlength="60"') + "</div>" +
      '<div class="t-linha2">' + campo("cdCpf", "CPF", d.cpf, ' maxlength="20" inputmode="numeric"') + '<div class="t-campo"><label for="cdValor">Valor da sessão deste cliente</label><input id="cdValor" inputmode="decimal" value="' + esc(fi.valor_sessao != null ? String(Number(fi.valor_sessao).toFixed(2)).replace(".", ",") : "") + '" placeholder="' + (C.d.ajustes.valor_sessao != null ? "Padrão: " + esc(brl(C.d.ajustes.valor_sessao)) : "Sem valor") + '"><div class="ajuda">Em branco: usa o seu valor padrão.</div></div></div>' +
      '<div class="t-campo"><label for="cdEnd">Endereço</label><textarea id="cdEnd" maxlength="400" style="min-height:64px">' + esc(d.endereco || "") + "</textarea></div>" +
      '<div class="t-campo"><label for="cdSit">Situação</label><select id="cdSit">' + ["ativo", "pausado", "encerrado"].map(function (s) { return '<option value="' + s + '"' + (c.situacao === s ? " selected" : "") + ">" + C.SITUACAO[s][0] + "</option>"; }).join("") + "</select></div>" +
      '<p class="k-mini">' + (c.desde ? "Cliente desde " + C.data(c.desde) : "") + (c.origem ? " · veio " + ({ terapeuta: "do seu cadastro", teste: "do seu teste", venda: "de uma compra" }[c.origem] || "de " + esc(c.origem)) : "") + "</p>" +
      '<button class="t-btn" type="button" id="cdSalvar"' + (podeDados ? "" : " disabled") + ">Salvar cadastro</button></section>";
    f.querySelector("#cdSalvar").addEventListener("click", async function (e) {
      const vt = f.querySelector("#cdValor").value.trim(), v = vt ? C.lerValor(vt) : null;
      if (vt && v === null) { C.toast("Confira o valor da sessão.", true); return; }
      const nome = f.querySelector("#cdNome").value.trim();
      if (podeContato && nome.length < 2) { C.toast("Escreva o nome do cliente.", true); return; }
      e.target.classList.add("carregando");
      try {
        if (podeContato && (nome !== (d.nome || c.nome) || f.querySelector("#cdZap").value.trim() !== String(d.telefone || c.telefone || ""))) {
          const r1 = await supa().rpc("terapia_cliente_contato", { p_perfil: c.id, p_nome: nome, p_telefone: f.querySelector("#cdZap").value.trim() });
          if (r1.error || (r1.data && (r1.data.erro || r1.data.ok === false))) throw new Error((r1.data && r1.data.erro) || "Não consegui salvar o nome e o WhatsApp.");
        }
        const r2 = await supa().rpc("perfil_dados_salvar", { p_perfil: c.id, p_endereco: f.querySelector("#cdEnd").value.trim(), p_cpf: f.querySelector("#cdCpf").value.trim(), p_profissao: f.querySelector("#cdProf").value.trim(), p_estado_civil: f.querySelector("#cdCivil").value.trim() });
        if (r2.error || (r2.data && (r2.data.erro || r2.data.ok === false))) throw new Error((r2.data && r2.data.erro) || "Não consegui salvar os dados pessoais.");
        if (!(await salvarFicha(c.id, { valor_sessao: v, situacao: f.querySelector("#cdSit").value }))) throw new Error("Não consegui salvar a situação e o valor.");
        C.toast("Cadastro salvo."); C.atualizar();
      } catch (err) { C.toast(err.message, true); }
      e.target.classList.remove("carregando");
    });
  };

  /* ---------- Financeiro do cliente ---------- */
  ABA.financeiro = function (f, c) {
    const ses = C.d.sessoes.filter(function (s) { return s.perfil_id === c.id && (s.situacao === "realizada" || s.situacao === "faltou" || Number(s.valor) > 0) && s.situacao !== "cancelada" && !(s.situacao === "agendada"); }).reverse();
    const pago = ses.filter(function (s) { return s.pago; }).reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
    const aRec = ses.filter(C.aReceber).reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
    f.innerHTML = secao("Financeiro", "financeiro") +
      '<div class="t-kpis" style="margin-bottom:14px"><div class="t-kpi"><small>Recebido</small><b>' + brl(pago) + '</b></div><div class="t-kpi"><small>A receber</small><b>' + brl(aRec) + '</b></div><div class="t-kpi"><small>Sessões realizadas</small><b>' + ses.filter(function (s) { return s.situacao === "realizada"; }).length + '</b></div><div class="t-kpi"><small>Valor da sessão</small><b>' + (c.valor != null ? brl(c.valor) : "–") + '</b><em><a href="#/clientes/' + c.id + '/cadastro" style="color:inherit">mudar</a></em></div></div>' +
      (ses.length ? '<section class="t-cartao">' + ses.map(function (s) {
        return '<div class="t-acao"><div style="flex:1;min-width:0"><span>Sessão de ' + C.data(s.data) + (s.situacao === "faltou" ? " · faltou" : "") + "</span><small>" + (s.pago ? "Recebido em " + C.data(s.pago_em || s.data) : (Number(s.valor) > 0 ? "A receber" : "Sem valor")) + "</small></div><b>" + (Number(s.valor) > 0 ? brl(s.valor) : "–") + "</b>" +
          (s.pago ? '<button class="t-btn mini sec" type="button" data-desfazer="' + s.id + '" aria-label="Desfazer recebimento">↩</button>' : (Number(s.valor) > 0 ? '<button class="t-btn mini" type="button" data-receber="' + s.id + '">Recebi</button>' : '<button class="t-btn mini sec" type="button" data-sessao="' + s.id + '">Pôr valor</button>')) + "</div>";
      }).join("") + "</section>" : '<div class="t-vazio"><b>Nada por aqui ainda</b>Os valores aparecem quando você registra as sessões.</div>');
  };
})(window.Casa);
