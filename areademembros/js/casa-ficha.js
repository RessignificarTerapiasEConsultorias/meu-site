/* Casa da terapeuta: a ficha do cliente (9 abas). Tudo o que aparece aqui passa pelas regras de sigilo do banco. */
(function (C) {
  const esc = C.esc, brl = C.brl;
  const ABAS = [["resumo", "Resumo"], ["anamnese", "Anamnese"], ["areas", "Áreas e ações"], ["sessoes", "Sessões"], ["testes", "Mapas"], ["evolucao", "Evolução"], ["cliente-ve", "O que o cliente vê"], ["cadastro", "Cadastro"], ["financeiro", "Financeiro"]];
  const SECAO_DA_ABA = { anamnese: "anamnese", areas: "areas", sessoes: "sessoes", testes: "testes", evolucao: "areas", cadastro: "cadastro" };
  const SECOES = [
    ["cadastro", "Cadastro", "Nome, contato, endereço e dados pessoais.", "Pode corrigir os próprios dados"],
    ["anamnese", "Anamnese", "Responde as perguntas do seu modelo e vê as próprias respostas.", "Pode responder e mudar as respostas"],
    ["areas", "Áreas e ações", "A roda da vida, as notas de cada área e as ações combinadas.", "Pode marcar ações e dar notas"],
    ["sessoes", "Sessões", "Data, tema, resumo e tarefa de cada sessão. Nunca as notas privadas.", ""],
    ["testes", "Mapas", "Os mapas agendados e os resultados que você liberar.", ""]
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
      supa().from("testes_resultados").select("id,teste,data,pontuacao,menor_melhor,dimensoes,observacao,visivel_cliente,resposta_id").eq("perfil_id", id).order("data"),
      c && c.email ? supa().from("travas_respostas").select("id,dados,criado_em").eq("terapeuta_id", C.eu.id).eq("dados->>email", String(c.email).toLowerCase()).order("criado_em", { ascending: false }).limit(5) : Promise.resolve({ data: [] }),
      ids.length ? supa().from("terapia_gravacoes").select(C.CAMPOS_GRAVACAO).in("sessao_id", ids).order("criado_em") : Promise.resolve({ data: [] }),
      ids.length ? supa().from("terapia_transcricoes").select("sessao_id,usada,sugestao").in("sessao_id", ids) : Promise.resolve({ data: [] })
    ]);
    const transc = {}; (r[9].data || []).forEach(function (t) { transc[t.sessao_id] = t; });
    const grav = {}; (r[8].data || []).forEach(function (g) { (grav[g.sessao_id] = grav[g.sessao_id] || []).push(g); });
    const notas = {}; (r[2].data || []).forEach(function (x) { notas[x.sessao_id] = true; });
    C.f = { id: id, areas: (r[0].data || []).filter(function (a) { return a.ativo; }), aval: r[1].data || [], notas: notas, grav: grav, transc: transc, anam: r[3].data || null,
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
    C.d.fichas[id] = Object.assign({}, atual, reg); return true;
  }
  const notasDe = function (aid) { return C.f.aval.filter(function (v) { return v.area_id === aid; }); };
  const ultima = function (aid) { const l = notasDe(aid); return l.length ? l[l.length - 1].nota : null; };
  const primeira = function (aid) { const l = notasDe(aid); return l.length ? l[0].nota : null; };

  /* ================= A FICHA ================= */
  C.ficha = async function (corpo, id, aba, sub) {
    if (C.v2) return ficha2(corpo, id, aba, sub);
    const c = C.d.porId[id];
    if (!c) { corpo.innerHTML = '<div class="t-vazio"><b>Cliente não encontrado</b>Esta pessoa não está na sua lista. <a href="#/clientes">Voltar aos clientes</a>' + (C.ehMaster && /^[0-9a-f-]{36}$/i.test(String(id || "")) ? '<br>Se ela já foi sua cliente de terapia, o processo continua guardado: <a href="terapia.html?p=' + id + '&antiga=1">abrir pela página antiga</a>.' : "") + "</div>"; return; }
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
      (C.iniciarSessao ? '<button class="k-linha" type="button" data-x="iniciar"><span class="t-foto"><b>▶️</b></span><span class="k-meio"><b>Iniciar uma sessão agora</b><small>Abre a tela da sessão: roteiro, ações, mapas e notas</small></span></button>' : "") +
      '<button class="k-linha" type="button" data-x="agendar"><span class="t-foto"><b>📅</b></span><span class="k-meio"><b>Agendar sessão</b><small>Uma ou várias, toda semana no mesmo horário</small></span></button>' +
      '<button class="k-linha" type="button" data-x="teste"><span class="t-foto"><b>🗺️</b></span><span class="k-meio"><b>Agendar mapa</b><small>O código é criado sozinho</small></span></button>' +
      (C.ehMaster ? "" : '<button class="k-linha" type="button" data-x="convite"><span class="t-foto"><b>✉️</b></span><span class="k-meio"><b>Mandar convite para a área</b><small>E-mail para ' + esc(C.primeiro(c.nome)) + " criar a senha e entrar</small></span></button>") +
      "</div>" +
      '<div class="t-campo" style="margin:16px 0 0"><span class="t-rot">Situação</span><div class="k-filtros" style="margin:0">' + ["ativo", "pausado", "encerrado"].map(function (s) { return '<button type="button" class="k-chip" data-sit-f="' + s + '" aria-pressed="' + (c.situacao === s) + '">' + C.SITUACAO[s][0] + "</button>"; }).join("") + '</div><div class="ajuda">Pausados e encerrados saem da lista principal, mas nada é apagado.</div></div>' });
    j.el.addEventListener("click", async function (e) {
      const x = e.target.closest("[data-x]");
      if (x) { j.fechar(); if (x.dataset.x === "iniciar") C.iniciarSessao(id); else if (x.dataset.x === "agendar") C.agendarSessao(id); else if (x.dataset.x === "teste") C.agendarTeste(id); else C.convidar(id); return; }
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
      '<div class="t-cartao"><h3>Mapas</h3>' + (testes.length ? testes.map(function (t) { const T = C.TESTE[t.teste] || ["🗺️", t.teste]; return '<div class="t-acao"><span style="font-size:20px">' + T[0] + "</span><div><span>" + esc(T[1]) + "</span><small>" + (t.status === "feito" ? "Feito em " + C.data(t.feito_em) : "Agendado para " + C.data(t.disponivel_em)) + "</small></div>" + (t.status === "feito" ? (t.mostrar_resultado ? '<span class="t-selo ve" style="margin-left:auto">👁 Liberado</span>' : '<span class="t-selo so" style="margin-left:auto">🔒 Só você</span>') : '<span class="t-selo atencao" style="margin-left:auto">Agendado</span>') + "</div>"; }).join("") : '<p class="k-mini" style="margin:0">Nenhum mapa agendado.</p>') +
      '<div style="margin-top:14px"><button class="t-btn sec mini" type="button" data-agendar-teste="' + id + '">+ Agendar mapa</button></div></div></div>';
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
          '<span style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + (s.situacao !== "realizada" ? '<span class="t-selo ' + sel[1] + '">' + sel[0] + "</span>" : "") + (C.f.notas[s.id] ? '<span class="t-selo so">🔒 Nota privada</span>' : "") + C.botaoGravacao(s.id) + C.botaoTranscricao(s.id) + "</span></div>" +
          '<button class="t-btn mini' + (s.situacao === "agendada" ? "" : " sec") + '" type="button" data-sessao="' + s.id + '">' + (s.situacao === "agendada" ? "Registrar" : "Abrir") + "</button></div></div>";
      }).join("") + "</div></section>" : '<div class="t-vazio"><b>Nenhuma sessão ainda</b>Use “Registrar sessão” depois de atender, ou “Agendar” para marcar.</div>');
  };

  /* ---------- Mapas ---------- */
  ABA.testes = function (f, c) {
    const ts = C.d.testes.filter(function (t) { return t.perfil_id === c.id && t.status !== "cancelado"; });
    const slug = C.pagina && C.pagina.slug;
    f.innerHTML = secao("Mapas", "testes", '<button class="t-btn sec mini" type="button" data-puxar-mapa="' + c.id + '">Puxar mapa já feito</button><button class="t-btn sec mini" type="button" data-resultado-novo="' + c.id + '">+ Lançar resultado</button><button class="t-btn mini" type="button" data-agendar-teste="' + c.id + '">+ Agendar mapa</button>') +
      (ts.length ? ts.map(function (t) {
        const T = C.TESTE[t.teste] || ["🗺️", t.teste];
        return '<div class="t-teste"><div><b>' + T[0] + " " + esc(T[1]) + (t.status === "feito" ? ' <span class="t-selo ok">Feito</span>' : ' <span class="t-selo atencao">Agendado</span>') + "</b><small>" + (t.status === "feito" && t.feito_em ? "Feito em " + C.data(t.feito_em) : "Disponível a partir de " + C.data(t.disponivel_em)) + " · código " + esc(t.codigo) + "</small></div>" +
          '<label class="k-check" style="font-size:14px"><button type="button" class="t-chave' + (t.mostrar_resultado ? " on" : "") + '" role="switch" aria-checked="' + t.mostrar_resultado + '" aria-label="Resultado liberado ao cliente" data-liberar="' + t.id + '"></button>Cliente vê o resultado</label></div>';
      }).join("") : '<div class="t-vazio" style="margin-bottom:12px"><b>Nenhum mapa agendado</b>Agende um mapa: ele aparece para ' + esc(C.primeiro(c.nome)) + ' na primeira tela da área.</div>') +
      (C.f.travas.length ? '<section class="t-cartao" style="margin-top:14px"><h3>Respostas no seu Teste de Travas</h3>' + C.f.travas.map(function (r) { const d = r.dados || {}; return '<div class="t-acao"><span style="font-size:20px">🔑</span><div><span>Respondeu em ' + C.data(r.criado_em) + "</span><small>" + (d.travaMaisForte ? "Trava mais forte: " + esc(d.travaMaisForte) : "") + (d.geral != null ? " · índice geral " + esc(d.geral) : "") + "</small></div></div>"; }).join("") + (slug ? '<a class="t-btn sec mini" style="margin-top:10px" href="/teste/?t=' + encodeURIComponent(slug) + '#admin">Ver o resultado completo na área dos mapas</a>' : "") + "</section>" : "") +
      (C.f.resultados.length ? '<section class="t-cartao" style="margin-top:14px"><h3>Resultados registrados</h3>' + C.f.resultados.map(function (r) {
        const dims = Array.isArray(r.dimensoes) ? r.dimensoes.filter(function (d) { return d && d.nome; }) : [];
        return '<div class="t-acao"><span style="font-size:20px">📋</span><div><span>' + esc(r.teste) + "</span><small>" + C.data(r.data) + (r.pontuacao != null ? " · pontuação " + esc(String(r.pontuacao).replace(".", ",")) + (r.menor_melhor ? " (quanto menor, melhor)" : "") : "") + (r.observacao ? " · " + esc(r.observacao) : "") + "</small>" +
          (dims.length ? '<small style="display:block">' + dims.map(function (d) { return esc(d.nome) + ": <b>" + esc(String(d.nota).replace(".", ",")) + "</b>"; }).join(" · ") + "</small>" : "") +
          (r.resposta_id ? '<label class="k-check" style="font-size:14px;margin-top:6px"><button type="button" class="t-chave' + (r.visivel_cliente ? " on" : "") + '" role="switch" aria-checked="' + !!r.visivel_cliente + '" aria-label="Resultado liberado ao cliente" data-resultado-ver="' + esc(r.id) + '"></button>Cliente vê o resultado</label>' : "") +
          '</div><button class="t-btn sec mini" type="button" style="margin-left:auto" data-resultado-apagar="' + esc(r.id) + '" aria-label="Apagar o resultado de ' + esc(r.teste) + ", de " + C.data(r.data) + '">Apagar</button></div>';
      }).join("") + "</section>" : "");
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
      (C.temFuso ? C.fusoCampo(c.id, "cdFuso").replace("</select></div>", '</select><div class="ajuda">Serve para mostrar o horário do cliente ao lado do seu na hora de agendar. No automático, vale o do aparelho dele.</div></div>') : "") +
      '<p class="k-mini">' + (c.desde ? "Cliente desde " + C.data(c.desde) : "") + (c.origem ? " · veio " + ({ terapeuta: "do seu cadastro", teste: "do seu mapa", venda: "de uma compra" }[c.origem] || "de " + esc(c.origem)) : "") + "</p>" +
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
        const fz = C.temFuso && f.querySelector("#cdFuso") ? { fuso: f.querySelector("#cdFuso").value || null } : {};
        if (!(await salvarFicha(c.id, Object.assign({ valor_sessao: v, situacao: f.querySelector("#cdSit").value }, fz)))) throw new Error("Não consegui salvar a situação e o valor.");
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

  /* ================= FICHA · versão nova (4 abas) =================
     Visão geral · Linha do tempo · Plano · Sobre. "O que o cliente vê" vira o botão "Como [nome] vê".
     Os endereços antigos (#/clientes/ID/sessoes etc.) continuam valendo: viram o da aba nova. */
  const ABAS2 = [["visao", "Visão geral"], ["linha", "Linha do tempo"], ["plano", "Plano"], ["sobre", "Sobre"]];
  const VELHA = { resumo: ["visao"], evolucao: ["visao"], sessoes: ["linha", "sessoes"], testes: ["linha", "testes"], areas: ["plano"], anamnese: ["sobre", "anamnese"], cadastro: ["sobre", "cadastro"], financeiro: ["sobre", "financeiro"] };
  const MES_NOME = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const pill = function (cls, txt) { return '<span class="k-pill ' + cls + '">' + txt + "</span>"; };
  function haQuanto(iso) {
    if (!iso) return "";
    const d0 = new Date(String(iso).slice(0, 10) + "T12:00:00"), d1 = new Date(C.hoje + "T12:00:00"), dias = Math.round((d1 - d0) / 864e5);
    if (dias < 1) return "começou hoje";
    if (dias < 14) return "há " + dias + (dias === 1 ? " dia" : " dias");
    if (dias < 60) return "há " + Math.round(dias / 7) + " semanas";
    const m = Math.round(dias / 30.4); return m < 24 ? "há " + m + " meses" : "há " + Math.round(m / 12) + " anos";
  }
  async function ficha2(corpo, id, aba, sub) {
    const c = C.d.porId[id];
    if (!c) { corpo.innerHTML = '<div class="t-vazio"><b>Cliente não encontrado</b>Esta pessoa não está na sua lista. <a href="#/clientes">Voltar aos clientes</a>' + (C.ehMaster && /^[0-9a-f-]{36}$/i.test(String(id || "")) ? '<br>Se ela já foi sua cliente de terapia, o processo continua guardado: <a href="terapia.html?p=' + id + '&antiga=1">abrir pela página antiga</a>.' : "") + "</div>"; return; }
    if (VELHA[aba]) { const m = VELHA[aba]; aba = m[0]; sub = m[1] || sub; history.replaceState(null, "", "#/clientes/" + id + "/" + aba + (sub ? "/" + sub : "")); }
    if (aba !== "cliente-ve" && !ABAS2.some(function (a) { return a[0] === aba; })) aba = "visao";
    $topo(c.nome);
    if (!C.f || C.f.id !== id || C.f.velho) {
      if (!C.f || C.f.id !== id) corpo.innerHTML = '<div class="t-esq" style="width:40%;height:22px"></div><div class="t-esq" style="height:96px;border-radius:24px"></div><div class="t-esq"></div><div class="t-esq" style="width:80%"></div>';
      await carregarFicha(id);
      if ((location.hash || "").indexOf(id) === -1) return;   /* a pessoa já saiu desta ficha */
    }
    const ses = C.d.sessoes.filter(function (s) { return s.perfil_id === id; });
    const real = ses.filter(function (s) { return s.situacao === "realizada"; }), p = C.proxima(id), sit = C.SITUACAO[c.situacao];
    const acs = C.d.acoes.filter(function (a) { return a.perfil_id === id && a.status !== "cancelado"; }), feitas = acs.filter(function (a) { return a.status === "feito"; }).length;
    const atr = acs.filter(C.atrasada).length, pri = C.primeiro(c.nome);
    const zap = C.zap(c.telefone, "Oi, " + pri + "!");
    const comeco = (ses[0] && ses[0].data) || c.desde;
    corpo.innerHTML =
      '<div class="k-trilha"><a href="#/clientes">Clientes</a> › <b>' + esc(c.nome) + "</b>" + (aba === "cliente-ve" ? " › Como " + esc(pri) + " vê" : "") + "</div>" +
      '<section class="k-heroi">' + C.anelAv(c.nome, acs.length ? feitas / acs.length : 0, "g", feitas + " de " + acs.length + " ações feitas") +
      "<div><h1>" + esc(c.nome) + "</h1><p>" + pill(sit[1] === "ok" ? "ok" : sit[1] === "atencao" ? "at" : "", sit[0]) +
      "<span>" + [haQuanto(comeco), real.length ? real.length + (real.length === 1 ? " sessão" : " sessões") : "ainda sem sessão"].filter(Boolean).join(" · ") + "</span>" +
      (p ? "<span>Próxima: <b>" + C.quando(p) + "</b></span>" : "") + "</p></div>" +
      '<div class="k-heroi-acs"><a class="t-btn sec" href="#/clientes/' + id + '/cliente-ve" aria-label="Como ' + esc(pri) + ' vê a área dela">' + C.ic("olho") + '<span class="lg">Como ' + esc(pri) + " vê</span></a>" +
      (zap ? '<a class="t-btn zap" target="_blank" rel="noopener" href="' + zap + '">WhatsApp</a>' : "") +
      (C.sessaoDeAgora && C.sessaoDeAgora(id) ? '<button class="t-btn" type="button" data-iniciar-sessao="' + C.sessaoDeAgora(id).id + '">' + C.ic("sessao") + "Iniciar sessão</button>" + C.btnSessao(id, "sec") : C.btnSessao(id)) +
      '<button class="t-btn sec redondo" type="button" data-f-mais aria-label="Mais ações">⋯</button></div></section>' +
      (aba !== "cliente-ve" && C.quadroOnline ? C.quadroOnline(id) : "") +
      (aba === "cliente-ve" ? '<a class="k-voltar" href="#/clientes/' + id + '/visao">‹ Voltar à ficha</a>' :
        '<nav class="k-abas" aria-label="Partes da ficha">' + ABAS2.map(function (a) {
          return '<a href="#/clientes/' + id + "/" + a[0] + '"' + (a[0] === aba ? ' aria-current="page" class="at"' : "") + ">" + a[1] +
            (a[0] === "plano" && atr ? '<em class="erro">' + atr + "</em>" : "") + (a[0] === "sobre" && C.anamneseNova(id) ? '<span class="ponto" aria-label="anamnese nova"></span>' : "") + "</a>";
        }).join("") + "</nav>") +
      '<div id="fCorpo"></div>';
    const f = corpo.querySelector("#fCorpo");
    f.onclick = null;
    if (C.ligarOnline) C.ligarOnline();
    if (aba === "cliente-ve") { ABA["cliente-ve"](f, c); const h2 = f.querySelector(".t-secao h2"); if (h2) h2.textContent = "Como " + pri + " vê"; }
    else ABA2[aba](f, c, sub);
    const at = corpo.querySelector(".k-abas .at"); if (at && at.scrollIntoView && window.innerWidth < 860) at.scrollIntoView({ block: "nearest", inline: "center" });
  }
  const ABA2 = {};
  const sub2 = function (id, aba, at, itens) { return '<nav class="k-chips2">' + itens.map(function (i) { return '<a href="#/clientes/' + id + "/" + aba + (i[0] ? "/" + i[0] : "") + '"' + (i[0] === at ? ' aria-current="true"' : "") + ">" + i[1] + "</a>"; }).join("") + "</nav>"; };

  /* ---------- Visão geral ---------- */
  ABA2.visao = function (f, c) {
    const id = c.id, ses = C.d.sessoes.filter(function (s) { return s.perfil_id === id; });
    const real = ses.filter(function (s) { return s.situacao === "realizada"; }), faltas = ses.filter(function (s) { return s.situacao === "faltou"; }).length;
    const esteMes = real.filter(function (s) { return s.data.slice(0, 7) === C.hoje.slice(0, 7); }).length;
    const acs = C.d.acoes.filter(function (a) { return a.perfil_id === id && a.status !== "cancelado"; }), feitas = acs.filter(function (a) { return a.status === "feito"; }).length;
    const comNota = C.f.areas.filter(function (a) { return ultima(a.id) !== null; });
    const media = function (fn) { return comNota.length ? comNota.reduce(function (t, a) { return t + fn(a.id); }, 0) / comNota.length : null; };
    const mA = media(ultima), mI = media(primeira);
    const comHumor = real.filter(function (s) { return s.humor_antes != null || s.humor_depois != null; }), uh = comHumor[comHumor.length - 1];
    const pend = acs.filter(function (a) { return a.status === "a_fazer" || a.status === "em_andamento"; }).sort(function (a, b) { return (a.prazo || "9999") < (b.prazo || "9999") ? -1 : 1; });
    const u = real[real.length - 1];
    const semReg = ses.filter(function (s) { return s.situacao === "agendada" && C.passou(s); });
    const hc = function (v, o) { return "<b" + (o ? ' class="o"' : "") + ">" + (v == null ? "–" : v) + "</b>"; };
    f.innerHTML =
      (semReg.length ? (C.podeIniciar && C.podeIniciar(semReg[0]) ?
        '<button type="button" class="k-al info" data-iniciar-sessao="' + semReg[0].id + '">' + C.ic("sessao") + "<span><b>Sessão de " + C.quando(semReg[0]) + " acontecendo agora</b><small>Abra a tela da sessão: roteiro, ações, mapas e notas.</small></span><em>Abrir a sessão →</em></button>" :
        '<button type="button" class="k-al erro" data-sessao="' + semReg[0].id + '">' + C.ic("registro") + "<span><b>Sessão de " + C.quando(semReg[0]) + " sem registro</b><small>Registre para o humor, a tarefa e o valor entrarem.</small></span><em>Registrar →</em></button>") : "") +
      '<div class="t-kpis k-kpis2">' +
      '<div class="t-kpi"><small>Sessões</small><b>' + real.length + '</b><span class="k-apoio">' + [faltas ? faltas + (faltas === 1 ? " falta" : " faltas") : "nenhuma falta", esteMes ? "+" + esteMes + " este mês" : ""].filter(Boolean).join(" · ") + "</span></div>" +
      '<div class="t-kpi"><small>Ações feitas</small><b>' + feitas + ' <span class="k-de">de ' + acs.length + '</span></b><div class="k-prog"><i style="width:' + (acs.length ? Math.round(feitas / acs.length * 100) : 0) + '%"></i></div></div>' +
      '<div class="t-kpi"><small>Média das áreas</small><b>' + (mA === null ? "–" : num1(mA)) + "</b>" + (mA !== null && mI !== null && mA !== mI ? pill(mA > mI ? "ok" : "erro", (mA > mI ? "▲ " : "▼ ") + num1(Math.abs(mA - mI)) + " desde o início") : '<span class="k-apoio">' + (comNota.length ? "ainda sem comparação" : "sem notas ainda") + "</span>") + "</div>" +
      '<div class="t-kpi"><small>Humor na última</small>' + (uh ? '<div class="k-humor">' + hc(uh.humor_antes) + '<span class="seta">→</span>' + hc(uh.humor_depois, true) + "</div>" : "<b>–</b>") + "</div></div>" +
      '<div class="t-grade2 k-igual">' +
      '<section class="t-cartao"><div class="k-bh"><h3>Roda da vida</h3>' + (comNota.length >= 3 ? leg("Início", "Agora") : "") + "</div>" + (comNota.length >= 3 ? roda(comNota.map(function (a) { return a.nome; }), comNota.map(function (a) { return primeira(a.id); }), comNota.map(function (a) { return ultima(a.id); })) : '<div class="t-vazio"><b>Ainda sem roda</b>Dê nota a pelo menos 3 áreas no <a href="#/clientes/' + id + '/plano">Plano</a>.</div>') + "</section>" +
      '<section class="t-cartao"><div class="k-bh"><h3>Humor antes e depois</h3>' + (comHumor.length >= 2 ? leg("Antes", "Depois") : "") + "</div>" + (comHumor.length >= 2 ? linhas(comHumor.map(function (s) { return C.dataCurta(s.data); }), comHumor.map(function (s) { return s.humor_antes; }), comHumor.map(function (s) { return s.humor_depois; }), "Humor antes e depois de cada sessão") : '<p class="k-apoio" style="margin:0">Aparece depois de duas sessões com o humor marcado.</p>') + "</section></div>" +
      '<div class="t-grade2">' +
      '<section class="t-cartao"><div class="k-bh"><h3>Até a próxima sessão</h3><a class="k-link" href="#/clientes/' + id + '/plano">Ver o plano →</a></div>' + (pend.length ? pend.slice(0, 6).map(htmlAcao).join("") + (pend.length > 6 ? '<p class="k-apoio" style="margin:8px 0 0">e mais ' + (pend.length - 6) + " no plano.</p>" : "") : '<p class="k-apoio" style="margin:0">Nenhuma ação pendente. Combine uma no <a href="#/clientes/' + id + '/plano">Plano</a> ou pela tarefa da sessão.</p>') + "</section>" +
      '<section class="t-cartao"><div class="k-bh"><h3>Última sessão</h3>' + (u ? '<span class="k-apoio">' + C.quando(u) + "</span>" : "") + "</div>" +
      (u ? '<p class="k-tema-s">' + (u.tema ? esc(u.tema) : "Sessão " + real.length) + "</p>" +
        (u.humor_antes != null || u.humor_depois != null ? '<div class="k-humor"><span>chegou</span>' + hc(u.humor_antes) + '<span class="seta">→</span>' + hc(u.humor_depois, true) + "<span>saiu</span></div>" : "") +
        (u.tarefa ? '<p class="k-tarefa"><small>Tarefa</small>' + esc(u.tarefa) + "</p>" : "") +
        '<div class="k-linha-pe">' + (C.f.notas[u.id] ? pill("so", "🔒 Nota privada · só você vê") : "") + '<button class="t-btn sec mini" type="button" data-sessao="' + u.id + '">Abrir a sessão</button></div>'
        : '<p class="k-apoio" style="margin:0">Nenhuma sessão registrada ainda.</p>') + "</section></div>";
  };

  /* ---------- Linha do tempo ---------- */
  ABA2.linha = function (f, c, sub) {
    sub = sub === "sessoes" || sub === "testes" || sub === "evolucao" ? sub : "";
    f.innerHTML = sub2(c.id, "linha", sub, [["", "Tudo"], ["evolucao", "Evolução"], ["sessoes", "Sessões"], ["testes", "Mapas"]]) + '<div id="fSub"></div>';
    const box = f.querySelector("#fSub");
    if (sub === "evolucao") { C.evolucaoOpcoes("ficha", {}); box.innerHTML = C.evolucaoHtml(c.id); return; }
    if (sub) { ABA[sub](box, c); return; }
    const id = c.id, ses = C.d.sessoes.filter(function (s) { return s.perfil_id === id && s.situacao !== "cancelada"; });
    let n = 0; const numero = {}; ses.forEach(function (s) { if (s.situacao === "realizada") numero[s.id] = ++n; });
    const ev = [], fut = [];
    const item = function (cls, icone, b, small, extra) { return '<div class="k-lt ' + cls + '">' + C.ic(icone) + '<div><span class="k-lt-t"><b>' + b + "</b><small>" + small + "</small></span>" + (extra || "") + "</div></div>"; };
    ses.forEach(function (s) {
      if (s.situacao === "agendada" && !C.passou(s)) { fut.push({ d: s.data + (s.hora || ""), h: item("ses", "agenda", "Sessão agendada", C.quando(s), '<div class="k-linha-pe"><button class="t-btn sec mini" type="button" data-sessao="' + s.id + '">Remarcar</button></div>') }); return; }
      const pend = s.situacao === "agendada", falt = s.situacao === "faltou";
      const hum = s.humor_antes != null || s.humor_depois != null ? "humor " + (s.humor_antes == null ? "–" : s.humor_antes) + " → " + (s.humor_depois == null ? "–" : s.humor_depois) : "";
      ev.push({ d: s.data + (s.hora || ""), h: item(pend || falt ? "falta" : "ses", pend ? "registro" : "sessao", pend ? "Sessão sem registro" : falt ? "Faltou à sessão" : "Sessão " + numero[s.id] + (s.tema ? " · " + esc(s.tema) : ""),
        [C.quando(s), hum, s.tarefa ? "tarefa: " + esc(s.tarefa) : ""].filter(Boolean).join(" · "),
        '<div class="k-linha-pe">' + (C.f.notas[s.id] ? pill("so", "🔒 Nota privada") : "") + C.botaoGravacao(s.id) + C.botaoTranscricao(s.id) + (s.valor && s.situacao === "realizada" ? pill(s.pago ? "ok" : "at", brl(s.valor) + (s.pago ? " pago" : " a receber")) : "") +
        '<button class="t-btn mini' + (pend ? "" : " sec") + '" type="button" data-sessao="' + s.id + '">' + (pend ? "Registrar" : "Abrir") + "</button></div>") });
    });
    C.d.testes.filter(function (t) { return t.perfil_id === id && t.status !== "cancelado"; }).forEach(function (t) {
      const T = C.TESTE[t.teste] || ["🗺️", t.teste];
      if (t.status === "feito") ev.push({ d: String(t.feito_em || t.disponivel_em), h: item("teste", "testes", "Fez o " + esc(T[1]), "em " + C.data(t.feito_em || t.disponivel_em), '<div class="k-linha-pe">' + (t.mostrar_resultado ? pill("info", "👁 resultado liberado") : pill("so", "🔒 resultado só com você")) + '<a class="t-btn sec mini" href="#/clientes/' + id + '/linha/testes">Ver</a></div>') });
      else (t.disponivel_em > C.hoje ? fut : ev).push(t.disponivel_em > C.hoje ? { d: t.disponivel_em, h: item("teste", "testes", esc(T[1]) + " agendado", "disponível a partir de " + C.data(t.disponivel_em) + " · código " + esc(t.codigo)) } : { d: t.disponivel_em, h: item("teste", "testes", esc(T[1]) + " liberado", "desde " + C.data(t.disponivel_em) + " · ainda não fez · código " + esc(t.codigo)) });
    });
    C.f.resultados.forEach(function (r) { ev.push({ d: r.data, h: item("teste", "teste", "Resultado: " + esc(r.teste), C.data(r.data) + (r.pontuacao != null ? " · pontuação " + esc(r.pontuacao) : "") + (r.observacao ? " · " + esc(r.observacao) : "")) }); });
    C.f.travas.forEach(function (r) { const d = r.dados || {}; ev.push({ d: r.criado_em, h: item("teste", "testes", "Respondeu o seu Teste de Travas", C.data(r.criado_em) + (d.travaMaisForte ? " · trava mais forte: " + esc(d.travaMaisForte) : "")) }); });
    if (C.f.anam) ev.push({ d: C.f.anam.atualizado_em, h: item("anam", "anamnese", C.f.anam.atualizado_por === id ? "Respondeu a anamnese" : "Anamnese atualizada", "em " + C.data(C.f.anam.atualizado_em), '<div class="k-linha-pe"><a class="t-btn sec mini" href="#/clientes/' + id + '/sobre/anamnese">Ler</a></div>') });
    C.d.acoes.filter(function (a) { return a.perfil_id === id && a.status === "feito" && a.concluida_em; }).forEach(function (a) { ev.push({ d: a.concluida_em, h: item("acao-ok", "acao", "Ação feita: " + esc(a.titulo), "em " + C.data(a.concluida_em)) }); });
    const porDia = {}; C.f.aval.forEach(function (v) { (porDia[v.data] = porDia[v.data] || []).push(v); });
    Object.keys(porDia).forEach(function (d) { const l = porDia[d]; ev.push({ d: d, h: item("anam", "registro", l.length === 1 ? "Nota de área" : "Notas em " + l.length + " áreas", C.data(d) + " · " + l.map(function (v) { const a = C.f.areas.find(function (x) { return x.id === v.area_id; }); return (a ? esc(a.nome) : "área") + " " + v.nota; }).join(", ")) }); });
    const atrasadas = C.d.acoes.filter(function (a) { return a.perfil_id === id && C.atrasada(a); });
    ev.sort(function (a, b) { return String(a.d) < String(b.d) ? 1 : -1; });
    let h = "";
    if (atrasadas.length) h += '<div class="k-lt-mes">Agora</div>' + atrasadas.map(function (a) { return item("lt-acao", "acao", "Ação atrasada: " + esc(a.titulo), "o prazo era " + C.data(a.prazo), '<div class="k-linha-pe"><a class="t-btn sec mini" href="#/clientes/' + id + '/plano">Ver no plano</a></div>'); }).join("");
    if (fut.length) h += '<div class="k-lt-mes">Próximas</div>' + fut.sort(function (a, b) { return String(a.d) < String(b.d) ? -1 : 1; }).map(function (e) { return e.h; }).join("");
    let mes = "";
    ev.forEach(function (e) { const m = String(e.d).slice(0, 7); if (m !== mes) { mes = m; h += '<div class="k-lt-mes">' + MES_NOME[Number(m.slice(5, 7)) - 1] + " de " + m.slice(0, 4) + "</div>"; } h += e.h; });
    box.innerHTML = h ? '<section class="t-cartao"><div class="k-lts">' + h + "</div></section>" : '<div class="t-vazio"><b>Nada por aqui ainda</b>As sessões, os mapas, a anamnese e as ações aparecem aqui, na ordem em que acontecem.</div>';
  };

  /* ---------- Plano: áreas da vida + ações em quadro ---------- */
  const COLS = [["a_fazer", "A fazer"], ["em_andamento", "Fazendo"], ["feito", "Feito"]];
  ABA2.plano = function (f, c) {
    const id = c.id, ex = C.f.areas.map(function (a) { return a.nome.toLowerCase(); });
    const livres = SUGESTOES.filter(function (s) { return ex.indexOf(s.toLowerCase()) === -1; });
    const acs = C.d.acoes.filter(function (a) { return a.perfil_id === id && a.status !== "cancelado"; });
    const feitas = acs.filter(function (a) { return a.status === "feito"; }).length;
    const areas = C.f.areas.length ? C.f.areas.map(function (a) {
      const nt = ultima(a.id), n0 = primeira(a.id);
      return '<div class="k-ar"><span class="k-ar-n"><b>' + esc(a.nome) + "</b>" + (a.meta ? "<small>" + esc(a.meta) + "</small>" : "") + "</span>" +
        '<span class="k-ar-b" title="' + (n0 !== null ? "Início " + n0 + " · agora " + nt : "Sem nota") + '"><i class="ag" style="width:' + ((nt || 0) * 10) + '%"></i>' + (n0 !== null && n0 !== nt ? '<i class="ini" style="left:' + (n0 * 10) + '%"></i>' : "") + "</span>" +
        '<span class="k-ar-v">' + (nt === null ? '<span class="k-apoio">–</span>' : "<b>" + nt + "</b>") + (nt !== null && n0 !== null && nt !== n0 ? '<small class="' + (nt > n0 ? "sobe" : "desce") + '">' + (nt > n0 ? "▲" : "▼") + Math.abs(nt - n0) + "</small>" : "") + "</span>" +
        '<span class="k-ar-acs"><button class="t-btn mini sec" type="button" data-nota-area="' + a.id + '">Dar nota</button><button class="k-ic-btn" type="button" data-ed-area="' + a.id + '" aria-label="Editar a área ' + esc(a.nome) + '">' + C.ic("registro") + "</button></span></div>";
    }).join("") : '<div class="t-vazio" style="margin-bottom:10px"><b>Nenhuma área ainda</b>Escolha nas sugestões abaixo as áreas que ' + esc(C.primeiro(c.nome)) + " quer trabalhar.</div>";
    const cartao = function (a) {
      const area = C.f.areas.find(function (x) { return x.id === a.area_id; }), i = COLS.findIndex(function (x) { return x[0] === a.status; });
      const info = [area ? esc(area.nome) : "", a.prazo ? (C.atrasada(a) ? "atrasada desde " + C.dataCurta(a.prazo) : (a.status === "feito" ? "" : "até " + C.dataCurta(a.prazo))) : "", a.status === "feito" && a.concluida_em ? "feita em " + C.dataCurta(a.concluida_em) : "", a.responsavel ? esc(a.responsavel) : ""].filter(Boolean).join(" · ");
      return '<div class="k-kc' + (C.atrasada(a) ? " erro" : "") + (a.status === "feito" ? " ok" : "") + '" draggable="true" data-kc="' + a.id + '">' +
        '<div class="k-kc-top"><button type="button" class="t-caixa' + (a.status === "feito" ? " ok" : "") + '" data-acao-ok="' + a.id + '" aria-label="' + (a.status === "feito" ? "Desmarcar" : "Marcar como feita") + '">' + (a.status === "feito" ? "✓" : "") + "</button><b>" + esc(a.titulo) + "</b></div>" +
        (info ? "<small>" + info + "</small>" : "") + (a.comentario_cliente ? '<small class="k-com">“' + esc(a.comentario_cliente) + "”</small>" : "") +
        '<div class="k-kc-pe">' + (i > 0 ? '<button type="button" data-mover="' + a.id + '" data-para="' + COLS[i - 1][0] + '" aria-label="Mover para ' + COLS[i - 1][1] + '">‹</button>' : "<span></span>") +
        '<button type="button" data-acao-ed="' + a.id + '">Editar</button>' + (i > -1 && i < 2 ? '<button type="button" data-mover="' + a.id + '" data-para="' + COLS[i + 1][0] + '" aria-label="Mover para ' + COLS[i + 1][1] + '">›</button>' : "<span></span>") + "</div></div>";
    };
    const kan = COLS.map(function (col) {
      let l = acs.filter(function (a) { return a.status === col[0]; });
      if (col[0] === "feito") l = l.sort(function (a, b) { return String(a.concluida_em || "") < String(b.concluida_em || "") ? 1 : -1; });
      else l = l.sort(function (a, b) { return (a.prazo || "9999") < (b.prazo || "9999") ? -1 : 1; });
      const mostrar = col[0] === "feito" ? l.slice(0, 8) : l;
      return '<div class="k-col" data-col="' + col[0] + '"><h4>' + col[1] + " <em>" + l.length + "</em></h4>" + mostrar.map(cartao).join("") + (l.length > mostrar.length ? '<p class="k-apoio" style="margin:4px 2px">e mais ' + (l.length - mostrar.length) + "</p>" : "") + (l.length ? "" : '<p class="k-col-vazia">' + (col[0] === "feito" ? "Nada feito ainda" : "Nada aqui") + "</p>") + "</div>";
    }).join("");
    f.innerHTML =
      '<section class="t-cartao"><div class="k-bh"><h3>Áreas da vida</h3>' + seloSecao("areas") + '<button class="t-btn mini" type="button" data-nova-area>+ Área</button></div>' +
      '<div class="k-areas">' + areas + "</div>" +
      (C.f.areas.length ? '<p class="k-apoio k-ar-leg"><i class="ag"></i>agora <i class="ini"></i>no início</p>' : "") +
      (livres.length ? '<details class="k-sug"' + (C.f.areas.length ? "" : " open") + '><summary>Sugestões de áreas</summary><div class="k-filtros">' + livres.map(function (s) { return '<button type="button" class="k-chip" data-sug="' + esc(s) + '">+ ' + esc(s) + "</button>"; }).join("") + "</div></details>" : "") + "</section>" +
      '<section class="t-cartao" style="margin-top:14px"><div class="k-bh"><h3>Ações</h3><span class="k-apoio">' + feitas + " de " + acs.length + ' feitas</span><button class="t-btn mini" type="button" data-nova-acao="">+ Ação</button></div>' +
      '<div class="k-kan">' + kan + '</div><p class="k-apoio" style="margin:10px 2px 0">Arraste um cartão para outra coluna, ou use ‹ ›. A tarefa de cada sessão também pode entrar aqui sozinha.</p></section>';
    f.onclick = async function (e) {
      const sug = e.target.closest("[data-sug]"); if (sug) return criarArea(id, sug.dataset.sug, "");
      if (e.target.closest("[data-nova-area]")) return janelaArea(id, null);
      const ea = e.target.closest("[data-ed-area]"); if (ea) return janelaArea(id, C.f.areas.find(function (x) { return x.id === ea.dataset.edArea; }));
      const na = e.target.closest("[data-nota-area]"); if (na) return janelaNota(id, C.f.areas.find(function (x) { return x.id === na.dataset.notaArea; }));
      const nac = e.target.closest("[data-nova-acao]"); if (nac) return janelaAcao(id, null, nac.dataset.novaAcao || null);
      const mv = e.target.closest("[data-mover]"); if (mv) { mv.disabled = true; return mover(mv.dataset.mover, mv.dataset.para); }
    };
    /* arrastar e soltar (computador) */
    let arr = null;
    f.ondragstart = function (e) { const k = e.target.closest && e.target.closest("[data-kc]"); if (!k) return; arr = k.dataset.kc; k.classList.add("arrastando"); try { e.dataTransfer.setData("text/plain", arr); e.dataTransfer.effectAllowed = "move"; } catch (x) {} };
    f.ondragend = function () { arr = null; f.querySelectorAll(".arrastando,.alvo").forEach(function (x) { x.classList.remove("arrastando", "alvo"); }); };
    f.ondragover = function (e) { const col = e.target.closest && e.target.closest("[data-col]"); if (!col || !arr) return; e.preventDefault(); f.querySelectorAll(".k-col.alvo").forEach(function (x) { if (x !== col) x.classList.remove("alvo"); }); col.classList.add("alvo"); };
    f.ondrop = function (e) { const col = e.target.closest && e.target.closest("[data-col]"); if (!col || !arr) return; e.preventDefault(); const a = arr; arr = null; mover(a, col.dataset.col); };
  };
  async function mover(aid, para) {
    const a = C.d.acoes.find(function (x) { return x.id === aid; }); if (!a || a.status === para) { C.atualizar(); return; }
    const r = await supa().from("acoes").update({ status: para, concluida_em: para === "feito" ? (a.concluida_em || C.hoje) : null }).eq("id", aid);
    if (r.error) { C.toast("Não consegui mover a ação.", true); C.atualizar(); return; }
    C.toast(para === "feito" ? "Ação concluída." : "Ação em “" + COLS.find(function (x) { return x[0] === para; })[1] + "”."); C.atualizar();
  }

  /* ---------- Sobre: cadastro, anamnese e financeiro ---------- */
  ABA2.sobre = function (f, c, sub) {
    sub = ["cadastro", "anamnese", "financeiro"].indexOf(sub) > -1 ? sub : "cadastro";
    f.innerHTML = '<nav class="k-chips2">' + [["cadastro", "Cadastro"], ["anamnese", "Anamnese" + (C.anamneseNova(c.id) ? '<span class="ponto" aria-label="nova"></span>' : "")], ["financeiro", "Financeiro 🔒"]].map(function (i) { return '<a href="#/clientes/' + c.id + "/sobre/" + i[0] + '"' + (i[0] === sub ? ' aria-current="true"' : "") + ">" + i[1] + "</a>"; }).join("") + "</nav>" + '<div id="fSub"></div>';
    ABA[sub](f.querySelector("#fSub"), c);
  };

  /* ---------- puxar um mapa que a pessoa já fez (pelo link, pelo código ou antes de ser cliente) ---------- */
  C.puxarMapa = async function (pid) {
    const c = C.d.porId[pid]; if (!c) return;
    const pri = esc(C.primeiro(c.nome));
    const j = C.janela({ titulo: "Puxar mapa já feito", selo: C.primeiro(c.nome), corpo: '<div class="t-campo"><label for="pmBusca">Procurar pelo nome de quem respondeu</label><input id="pmBusca" type="search" autocomplete="off"></div><div data-lista><p class="k-mini">Procurando…</p></div>', botoes: [{ txt: "Fechar", cls: "sec" }] });
    const r = await supa().rpc("mapas_feitos", { p_perfil: pid }), box = j.q("[data-lista]"); if (!box) return;
    if (r.error) { box.innerHTML = '<div class="t-aviso erro">Não consegui abrir os mapas agora. Feche e tente de novo.</div>'; return; }
    const l = (r.data || []).sort(function (a, b) { return a.em < b.em ? 1 : -1; }), limpo = function (t) { return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
    const linha = function (x) { const T = C.TESTE[x.mapa] || ["🗺️", x.mapa]; return '<div class="k-linha"><span class="t-foto"><b style="font-size:18px">' + T[0] + '</b></span><span class="k-meio"><b>' + esc(T[1]) + "</b><small>" + esc(x.nome) + " · " + C.data(x.em) + '</small></span><span class="k-fim">' + (x.ja ? '<span class="t-selo ok">Já está na ficha</span>' : '<button class="t-btn mini" type="button" data-pm="' + esc(x.id) + '">Puxar</button>') + "</span></div>"; };
    const pinta = function () {
      const q = limpo(j.q("#pmBusca").value.trim()), dele = l.filter(function (x) { return x.dele; }), acha = q ? l.filter(function (x) { return limpo(x.nome).indexOf(q) > -1; }).slice(0, 40) : [];
      box.innerHTML = q ? (acha.length ? '<div class="k-lista">' + acha.map(linha).join("") + "</div>" : '<div class="t-vazio"><b>Ninguém com esse nome</b>Confira como a pessoa escreveu ao responder.</div>') :
        dele.length ? '<div class="k-grupo-t">Feitos com o e-mail de ' + pri + '</div><div class="k-lista">' + dele.map(linha).join("") + "</div>" : '<div class="t-vazio"><b>Nenhum mapa com o e-mail de ' + pri + "</b>Se a pessoa usou outro e-mail, procure pelo nome acima.</div>";
    };
    pinta(); j.q("#pmBusca").addEventListener("input", pinta);
    box.addEventListener("click", async function (e) {
      const b = e.target.closest("[data-pm]"); if (!b) return;
      const x = l.find(function (y) { return y.id === b.dataset.pm; }); b.disabled = true;
      if (!x.dele && !(await C.confirmar("Este mapa é de " + pri + "?", "Quem respondeu foi <b>" + esc(x.nome) + "</b>, com outro e-mail. Puxe só se for a mesma pessoa.", "Sim, puxar"))) { b.disabled = false; return; }
      const g = await supa().rpc("mapa_puxar", { p_perfil: pid, p_mapa: x.mapa, p_resposta: x.id });
      if (g.error || !g.data || !g.data.ok) { b.disabled = false; C.toast("Não consegui puxar o mapa. Tente de novo.", true); return; }
      x.ja = true; pinta(); C.toast("O resultado está na ficha. Só você vê, até liberar."); C.atualizar();
    });
  };
  document.addEventListener("click", async function (e) {
    const p = e.target.closest("[data-puxar-mapa]"); if (p) { C.puxarMapa(p.dataset.puxarMapa); return; }
    const v = e.target.closest("[data-resultado-ver]"); if (!v) return;
    const on = !v.classList.contains("on"); v.disabled = true;
    const r = await supa().from("testes_resultados").update({ visivel_cliente: on }).eq("id", v.dataset.resultadoVer);
    C.toast(r.error ? "Não consegui mudar. Tente de novo." : on ? "Resultado liberado para o cliente." : "Agora só você vê.", !!r.error); C.atualizar();
  });

  /* ---------- resultado de mapa lançado à mão (um mapa feito fora do site, em papel ou em outro sistema) ---------- */
  const lerNumero = function (t) { t = String(t == null ? "" : t).trim().replace(",", "."); return t === "" || !/^-?\d+(\.\d+)?$/.test(t) ? NaN : Number(t); };
  C.lancarResultado = function (pid) {
    const c = C.d.porId[pid]; if (!c) return;
    const antes = (C.f && C.f.id === pid ? C.f.resultados : []) || [];
    const nomes = []; antes.slice().reverse().forEach(function (r) { if (r.teste && nomes.indexOf(r.teste) === -1) nomes.push(r.teste); });
    Object.keys(C.TESTE).forEach(function (k) { if (nomes.indexOf(C.TESTE[k][1]) === -1) nomes.push(C.TESTE[k][1]); });
    const linhaDim = function (n, v) { return '<div class="kr-dim" style="display:flex;gap:8px;margin-bottom:8px"><input aria-label="Nome da dimensão" placeholder="Ex.: Medo de errar" maxlength="60" value="' + esc(n || "") + '" style="flex:2;min-width:0"><input aria-label="Nota" inputmode="decimal" placeholder="Nota" maxlength="8" value="' + esc(v || "") + '" style="flex:1;min-width:0"></div>'; };
    /* ao repetir o mesmo mapa, os nomes das dimensões já vêm preenchidos */
    const dimsDe = function (nome) { const r = antes.slice().reverse().find(function (x) { return x.teste === nome && Array.isArray(x.dimensoes) && x.dimensoes.length; }); return r ? r.dimensoes.map(function (d) { return linhaDim(d.nome, ""); }).join("") : linhaDim("", ""); };
    const ini = antes.length ? antes[antes.length - 1].teste : "";
    const j = C.janela({ titulo: "Lançar resultado", selo: C.primeiro(c.nome), corpo:
      '<p class="k-mini" style="margin:0 0 10px">Para um mapa feito fora do site, em papel ou em outro sistema. Os mapas agendados aqui guardam o resultado sozinhos.</p>' +
      /* quem vê: o mesmo que vale para a parte Mapas da ficha (a regra é do banco; aqui só fica à vista antes de salvar) */
      (C.f && C.f.id === pid && verSecao("testes")
        ? '<div class="t-aviso atencao" id="krVe" style="margin:0 0 14px">👁 ' + esc(C.primeiro(c.nome)) + " vê este resultado na área dela, com as dimensões e a observação, porque a parte Mapas está liberada. Para mudar, abra “O que o cliente vê”, na ficha.</div>"
        : '<p class="k-mini" id="krVe" style="margin:0 0 14px">🔒 Só você vê: a parte Mapas não está liberada para ' + esc(C.primeiro(c.nome)) + ".</p>") +
      '<div class="t-campo"><label for="krNome">Mapa</label><input id="krNome" maxlength="80" list="krLista" placeholder="Ex.: Teste de Travas Mentais" value="' + esc(ini) + '"><datalist id="krLista">' + nomes.map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + "</datalist></div>" +
      '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px"><div class="t-campo"><label for="krData">Data</label><input id="krData" type="date" value="' + C.hoje + '" max="' + C.hoje + '"></div>' +
      '<div class="t-campo"><label for="krPont">Pontuação geral</label><input id="krPont" inputmode="decimal" maxlength="10" placeholder="Ex.: 62"></div></div>' +
      '<label class="k-check" style="margin-bottom:14px">' + C.chave("menor", !!(antes.length && antes[antes.length - 1].menor_melhor), "Quanto menor a pontuação, melhor") + "<span>Neste mapa, quanto menor a pontuação, melhor</span></label>" +
      '<div class="t-campo"><span class="t-rot">Dimensões (opcional)</span><div id="krDims">' + dimsDe(ini) + '</div><button class="t-btn sec mini" type="button" id="krMais">+ Adicionar dimensão</button><div class="ajuda">Cada parte do mapa com a sua nota. Ao repetir o mesmo mapa, os nomes já vêm preenchidos.</div></div>' +
      '<div class="t-campo" style="margin-bottom:0"><label for="krObs">Observação</label><textarea id="krObs" rows="2" maxlength="600"></textarea></div>',
      botoes: [{ txt: "Salvar resultado", acao: async function (j) {
        const nome = j.q("#krNome").value.trim();
        if (nome.length < 2) { C.toast("Escreva o nome do mapa.", true); j.q("#krNome").focus(); return; }
        const data = j.q("#krData").value; if (!data) { C.toast("Escolha a data.", true); return; }
        const dims = []; let ruim = false;
        j.el.querySelectorAll("#krDims .kr-dim").forEach(function (l) {
          const i = l.querySelectorAll("input"), n = i[0].value.trim(), v = i[1].value.trim();
          if (!n && !v) return;
          const num = lerNumero(v); if (!n || isNaN(num)) { ruim = true; return; }
          dims.push({ nome: n, nota: num });
        });
        if (ruim) { C.toast("Cada dimensão precisa de nome e nota.", true); return; }
        const pt = j.q("#krPont").value.trim(), pont = pt ? lerNumero(pt) : null;
        if (pont !== null && isNaN(pont)) { C.toast("A pontuação geral precisa ser um número.", true); return; }
        if (pont === null && !dims.length) { C.toast("Preencha a pontuação geral ou pelo menos uma dimensão.", true); return; }
        const r = await supa().from("testes_resultados").insert({ perfil_id: pid, teste: nome, data: data, pontuacao: pont, menor_melhor: C.lerChave(j.el, "menor"), dimensoes: dims, observacao: j.q("#krObs").value.trim() || null });
        if (r.error) { C.toast("Não consegui salvar o resultado.", true); return; }
        j.fechar(); C.toast("Resultado salvo."); C.atualizar();
      } }, { txt: "Cancelar", cls: "sec" }] });
    j.el.addEventListener("click", function (e) { if (e.target.closest("#krMais")) { j.q("#krDims").insertAdjacentHTML("beforeend", linhaDim("", "")); const l = j.el.querySelectorAll("#krDims .kr-dim"); l[l.length - 1].querySelector("input").focus(); } });
    j.q("#krNome").addEventListener("change", function () { const vazias = Array.prototype.every.call(j.el.querySelectorAll("#krDims input"), function (i) { return !i.value.trim(); }); if (vazias) j.q("#krDims").innerHTML = dimsDe(this.value.trim()); });
  };
  document.addEventListener("click", async function (e) {
    const n = e.target.closest("[data-resultado-novo]");
    if (n) { C.lancarResultado(n.dataset.resultadoNovo); return; }
    const a = e.target.closest("[data-resultado-apagar]"); if (!a) return;
    if (!(await C.confirmar("Apagar este resultado?", "Ele sai da ficha e da linha do tempo. Não dá para desfazer.", "Apagar", true))) return;
    const r = await supa().from("testes_resultados").delete().eq("id", a.dataset.resultadoApagar);
    if (r.error) { C.toast("Não consegui apagar o resultado.", true); return; }
    C.toast("Resultado apagado."); C.atualizar();
  });

  /* partes da ficha que a tela da sessão (casa-sessao.js) também usa: os mesmos dados, gráficos e janelas */
  C.fichaPartes = { carregar: carregarFicha, roda: roda, linhas: linhas, leg: leg, htmlAcao: htmlAcao, janelaAcao: janelaAcao, janelaNota: janelaNota, notasDe: notasDe, ultima: ultima, primeira: primeira, num1: num1 };
})(window.Casa);
