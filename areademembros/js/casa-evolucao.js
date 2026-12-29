/* Clínica: a evolução sessão a sessão. Como a pessoa chegou e como saiu de cada sessão, desde o início, com filtro de período.
   Aparece na ficha (Linha do tempo › Evolução) e na tela da sessão (aba Histórico). As notas são as que quem atende marcou.
   Também traz a aba "Ao vivo" (a conversa virando texto e a IA preenchendo) e a aba "Histórico" da tela da sessão. */
(function (C) {
  "use strict";
  const esc = C.esc, P = function () { return C.fichaPartes; };
  const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const filtros = {};   /* id do cliente -> { tipo, mes, de, ate, ordem } */
  const F0 = function (pid) { return filtros[pid] || (filtros[pid] = { tipo: "tudo", mes: "", de: "", ate: "", ordem: "inicio" }); };
  const mesTxt = function (m) { return MES[Number(m.slice(5, 7)) - 1] + " de " + m.slice(0, 4); };
  const dif = function (a, b) { return a == null || b == null ? null : Number(b) - Number(a); };
  const selo = function (d) { return d == null ? "" : '<em class="k-ss-d ' + (d > 0 ? "sobe" : d < 0 ? "desce" : "igual") + '">' + (d > 0 ? "▲ " + d : d < 0 ? "▼ " + Math.abs(d) : "igual") + "</em>"; };

  function periodo(f) {
    if (f.tipo === "mes" && f.mes) return { de: f.mes + "-01", ate: f.mes + "-31", nome: mesTxt(f.mes) };
    if (f.tipo === "3m") return { de: C.somaDias(C.hoje, -90), ate: "9999", nome: "últimos 3 meses" };
    if (f.tipo === "ano") return { de: C.hoje.slice(0, 4) + "-01-01", ate: C.hoje.slice(0, 4) + "-12-31", nome: "ano de " + C.hoje.slice(0, 4) };
    if (f.tipo === "datas" && (f.de || f.ate)) return { de: f.de || "0000", ate: f.ate || "9999", nome: (f.de ? "de " + C.data(f.de) : "") + (f.ate ? (f.de ? " " : "") + "até " + C.data(f.ate) : "") };
    return { de: "0000", ate: "9999", nome: "desde o início" };
  }
  /* as sessões feitas, com o número de cada uma e o que mudou desde a anterior. O número conta desde a primeira, mesmo com filtro */
  function lista(pid) {
    let ant = null;
    return C.d.sessoes.filter(function (s) { return s.perfil_id === pid && s.situacao === "realizada"; }).sort(function (a, b) { return (a.data + (a.hora || "")) < (b.data + (b.hora || "")) ? -1 : 1; }).map(function (s, i) {
      const x = { s: s, n: i + 1, volta: ant && ant.humor_depois != null && s.humor_antes != null ? ant.humor_depois : null }; ant = s; return x;
    });
  }
  const noPeriodo = function (pid) { const p = periodo(F0(pid)); return lista(pid).filter(function (x) { return x.s.data >= p.de && x.s.data <= p.ate; }); };

  /* o que vai para a tela da pessoa: nada privado */
  C.evolucaoParaTela = function (pid) {
    const l = noPeriodo(pid); if (!l.length) return null;
    return { periodo: periodo(F0(pid)).nome, sessoes: l.map(function (x) { return { n: x.n, data: x.s.data, tema: x.s.tema || "", antes: x.s.humor_antes, depois: x.s.humor_depois }; }) };
  };

  function resumo(l) {
    const ch = l.filter(function (x) { return x.s.humor_antes != null; }), sa = l.filter(function (x) { return x.s.humor_depois != null; });
    const df = l.map(function (x) { return dif(x.s.humor_antes, x.s.humor_depois); }).filter(function (d) { return d != null; });
    const med = df.length ? df.reduce(function (a, b) { return a + b; }, 0) / df.length : null;
    const par = function (t, q, k) { if (!q.length) return '<div class="ks-kpi"><small>' + t + "</small><b>–</b><span>sem nota</span></div>"; const a = q[0].s[k], b = q[q.length - 1].s[k], d = b - a; return '<div class="ks-kpi"><small>' + t + "</small><b>" + (q.length > 1 ? "<i>" + a + " →</i> " : "") + b + "</b>" + (q.length > 1 ? '<span class="' + (d > 0 ? "sobe" : d < 0 ? "desce" : "") + '">' + (d > 0 ? "▲ " + d : d < 0 ? "▼ " + Math.abs(d) : "igual") + ": sessão " + q[0].n + " à " + q[q.length - 1].n + "</span>" : "<span>uma sessão com nota</span>") + "</div>"; };
    return '<div class="ks-kpis">' + par("Como chega", ch, "humor_antes") + par("Como sai", sa, "humor_depois") +
      '<div class="ks-kpi"><small>Em cada sessão</small><b>' + (med == null ? "–" : (med > 0 ? "+" : "") + P().num1(med)) + "</b><span>" + (med == null ? "sem nota" : "da chegada à saída, em média") + "</span></div></div>";
  }
  function trilho(s) {
    const a = s.humor_antes, b = s.humor_depois; if (a == null && b == null) return '<p class="k-ss-sem">Sem nota de chegada e de saída.</p>';
    const seg = a != null && b != null && a !== b ? '<i class="' + (b > a ? "sobe" : "desce") + '" style="left:' + Math.min(a, b) * 10 + "%;width:" + Math.abs(b - a) * 10 + '%"></i>' : "";
    return '<div class="k-ss-n"><span>chegou <b>' + (a == null ? "–" : a) + "</b></span><span>saiu <b class=\"o\">" + (b == null ? "–" : b) + "</b></span>" + selo(dif(a, b)) + "</div>" +
      '<div class="k-ss-t" aria-hidden="true">' + seg + (a != null ? '<u style="left:' + a * 10 + '%"></u>' : "") + (b != null ? '<u class="o" style="left:' + b * 10 + '%"></u>' : "") + "</div>";
  }
  function tarefaTxt(pid, t) {
    const a = C.d.acoes.find(function (x) { return x.perfil_id === pid && String(x.titulo).trim().toLowerCase() === String(t).trim().toLowerCase(); });
    return a ? (a.status === "feito" ? '<em class="k-ss-ok">feita</em>' : C.atrasada(a) ? '<em class="k-ss-at">passou do prazo</em>' : a.status === "cancelado" ? "" : '<em class="k-ss-pe">pendente</em>') : "";
  }
  /* o = { notas: { id da sessão: texto privado } | null, transc: mostrar o botão da transcrição, sessao: está na tela da sessão } */
  C.evolucaoHtml = function (pid, o) {
    o = o || {}; const f = F0(pid), tudo = lista(pid), pri = esc(C.primeiro(C.nome(pid)));
    if (!tudo.length) return '<section class="k-sas t-cartao" data-evo="' + pid + '"' + (o.sessao ? " data-evo-ks" : "") + '><div class="ks-bh"><h3>Sessão a sessão</h3></div><p class="ks-apoio" style="margin:0">A evolução começa quando a primeira sessão for registrada, com a nota de como ' + pri + " chegou e de como saiu.</p></section>";
    const l = noPeriodo(pid), meses = []; tudo.forEach(function (x) { const m = x.s.data.slice(0, 7); if (meses.indexOf(m) < 0) meses.unshift(m); });
    const chip = function (k, t) { return '<button type="button" class="k-chip" data-evo-f="' + k + '" aria-pressed="' + (f.tipo === k) + '">' + t + "</button>"; };
    const comNota = l.filter(function (x) { return x.s.humor_antes != null || x.s.humor_depois != null; });
    const ord = f.ordem === "inicio" ? l : l.slice().reverse(); let mes = "";
    const itens = ord.map(function (x) {
      const s = x.s, m = s.data.slice(0, 7), cab = m !== mes ? '<h4 class="k-ss-mes">' + mesTxt(m) + "</h4>" : ""; mes = m;
      const nota = o.notas && o.notas[s.id];
      return cab + '<article class="k-ss"><span class="k-ss-num">' + x.n + '</span><div class="k-ss-c"><p class="k-ss-cab"><b>' + esc(s.tema || "Sessão " + x.n) + "</b><small>" + C.data(s.data) + (s.hora ? " às " + C.hora(s.hora) : "") + "</small></p>" + trilho(s) +
        (x.volta != null ? '<p class="k-ss-volta">Tinha saído da sessão ' + (x.n - 1) + " com " + x.volta + " e voltou com " + s.humor_antes + ".</p>" : "") +
        (s.tarefa ? '<p class="k-ss-tar"><small>Tarefa</small> ' + esc(s.tarefa) + " " + tarefaTxt(pid, s.tarefa) + "</p>" : "") +
        (s.resumo_cliente ? '<details class="ks-mais"><summary>Resumo da sessão</summary><p>' + esc(s.resumo_cliente) + "</p></details>" : "") +
        (nota ? '<details class="ks-mais ks-privado"><summary>🔒 As suas notas privadas</summary><p>' + esc(nota) + "</p></details>" : "") +
        '<div class="k-ss-pe-b">' + (o.semBotoes ? "" : C.botaoTranscricao(s.id)) + '<button class="t-btn sec mini" type="button" data-sessao="' + s.id + '">Abrir</button></div></div></article>';
    }).join("");
    return '<section class="k-sas t-cartao" data-evo="' + pid + '"' + (o.sessao ? " data-evo-ks" : "") + '><div class="ks-bh"><h3>Sessão a sessão</h3><span class="ks-apoio">' + l.length + (l.length === tudo.length ? "" : " de " + tudo.length) + (tudo.length === 1 ? " sessão" : " sessões") + "</span></div>" +
      '<div class="k-ss-f">' + chip("tudo", "Desde o início") + chip("3m", "3 meses") + chip("ano", "Este ano") +
        '<select data-evo-mes aria-label="Escolher o mês"><option value="">Por mês</option>' + meses.map(function (m) { return '<option value="' + m + '"' + (f.tipo === "mes" && f.mes === m ? " selected" : "") + ">" + mesTxt(m) + "</option>"; }).join("") + "</select>" + chip("datas", "Por data") +
        '<button type="button" class="ks-link" data-evo-ordem>' + (f.ordem === "inicio" ? "Ver as mais novas primeiro" : "Ver do início") + "</button></div>" +
      (f.tipo === "datas" ? '<div class="k-ss-datas"><label>De <input type="date" data-evo-de value="' + esc(f.de) + '"></label><label>até <input type="date" data-evo-ate value="' + esc(f.ate) + '"></label></div>' : "") +
      (l.length ? resumo(l) + (comNota.length >= 2 ? '<div class="k-ss-g">' + P().leg("Chega", "Sai") + Diagonal.sessoes(l.slice(-12).map(function (x) { return { n: x.n, data: x.s.data, antes: x.s.humor_antes, depois: x.s.humor_depois }; }), o.sessao || innerWidth < 700 ? { w: 460, h: 250, f: 13 } : { w: 1000, h: 280, f: 14 }) + (l.length > 12 ? '<p class="k-mini">O gráfico mostra as 12 mais recentes.</p>' : "") + "</div>" : "") + '<div class="k-sss">' + itens + "</div>"
        : '<p class="ks-apoio" style="margin:12px 0 0">Nenhuma sessão feita neste período. Escolha outro mês ou toque em Desde o início.</p>') + "</section>";
  };
  const opcoes = {};   /* o jeito como cada lugar pediu para desenhar */
  /* as ações somadas no tempo, para o gráfico na diagonal */
  C.somaAcoes = function (acs) { const d = function (v) { return String(v || "").slice(0, 10); }; return Diagonal.somar(acs.map(function (a) { const f = a.status === "feito" ? d(a.concluida_em) || C.hoje : "", c = d(a.criado_em) || f || C.hoje; return { criada: f && f < c ? f : c, feita: f }; }), C.hoje); };
  C.evolucaoOpcoes = function (k, o) { opcoes[k] = o; };
  function redesenhar(e) { const pid = e.dataset.evo, k = e.hasAttribute("data-evo-ks") ? "ks" : "ficha"; e.outerHTML = C.evolucaoHtml(pid, opcoes[k]); if (C.aoFiltrarEvolucao) C.aoFiltrarEvolucao(); }
  document.addEventListener("click", function (ev) {
    const b = ev.target.closest("[data-evo-f],[data-evo-ordem]"), e = b && b.closest("[data-evo]"); if (!e) return;
    const f = F0(e.dataset.evo), k = b.dataset.evoF; if (k) f.tipo = k; else f.ordem = f.ordem === "inicio" ? "fim" : "inicio";
    const ks = e.hasAttribute("data-evo-ks"); redesenhar(e);
    const n = document.querySelector((ks ? "[data-evo-ks]" : "[data-evo]") + (k ? ' [data-evo-f="' + k + '"]' : " [data-evo-ordem]")); if (n) n.focus({ preventScroll: true });
  });
  document.addEventListener("change", function (ev) {
    const t = ev.target, e = t.closest && t.closest("[data-evo]"); if (!e || !t.matches("[data-evo-mes],[data-evo-de],[data-evo-ate]")) return;
    const f = F0(e.dataset.evo);
    if (t.matches("[data-evo-mes]")) { f.tipo = t.value ? "mes" : "tudo"; f.mes = t.value; } else if (t.matches("[data-evo-de]")) f.de = t.value; else f.ate = t.value;
    redesenhar(e);
  });

  /* ---------- a anamnese, só para ler ---------- */
  C.anamneseLer = function (pid) {
    const a = C.f && C.f.id === pid ? C.f.anam : null, d = (a && a.dados) || {}, mod = C.modelo(), rot = {}; C.MODELO_PADRAO.concat(mod).forEach(function (m) { rot[m.k] = m.p; });
    const ks = mod.map(function (m) { return m.k; }).concat(Object.keys(d)).filter(function (k, i, l) { return l.indexOf(k) === i && String(d[k] || "").trim(); });
    return '<section class="t-cartao ks-bloco"><div class="ks-bh"><h3>Anamnese</h3><a class="ks-link" href="#/clientes/' + pid + '/sobre/anamnese">Abrir na ficha</a></div>' +
      (ks.length ? ks.map(function (k) { return '<div class="k-perg"><b>' + esc(rot[k] || k) + '</b><p style="white-space:pre-line">' + esc(d[k]) + "</p></div>"; }).join("") + '<p class="k-mini">Última mudança em ' + C.data(a.atualizado_em) + ".</p>" : '<p class="ks-apoio" style="margin:0">Ainda não há respostas na anamnese.</p>') + "</section>";
  };

  /* ---------- aba "Ao vivo": o miolo que muda sozinho ---------- */
  const hm = function (d) { return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  /* sala: { auto, estado } da tela da sessão, ou null quando a chamada não é pela sala do site */
  /* pelo celular: só o áudio, e o texto sai depois, no computador */
  C.textoCelular = function (au, gente) { return !au.gravar ? (au.transcrever ? "Para ter o texto depois, ligue também Gravar o áudio." : "") : au.texto === "esperando" ? "Esperando a autorização." : !gente ? "Começa quando a pessoa entrar e autorizar. Deixe esta tela aberta." : "Deixe esta tela aberta até o fim." + (au.texto === "depois" ? " O texto sai depois, no computador." : ""); };
  C.vivoEstado = function (v, sala) {
    const au = sala && sala.auto, on = au && au.texto === "ligada"; let cls = "", t, m = "";
    if (v.erro) { cls = "erro"; t = v.erro; }
    else if (v.total && v.abrindo) t = v.fase;
    else if (v.espera) t = "Este computador não dá conta de transcrever junto com o vídeo. O texto sai quando a chamada acabar.";
    else if (on) { cls = "on"; t = v.total ? "Ouvindo e escrevendo" : "Ouvindo. O texto aparece alguns segundos depois da fala."; if (v.falta > 1) m = "Faltam " + v.falta + " trechos."; }
    else if (v.falta) { cls = "on"; t = v.fase; }
    else if (sala && sala.celular) t = "Pelo celular, a conversa vira texto depois, quando você abrir a Clínica no computador.";
    else if (!sala) t = "O texto ao vivo funciona com a chamada pela sala de vídeo do site.";
    else if (au && au.nota) t = au.nota;
    else if (au && au.texto === "esperando") t = "Esperando a autorização para transcrever.";
    else if (au && au.transcrever) t = "Começa quando a pessoa entrar e autorizar.";
    else if (au) t = "A transcrição está desligada nesta sessão.";
    else t = "Abra a sala de vídeo e entre nela para começar.";
    return '<span class="ks-luz ' + cls + '"></span><span><b>' + esc(t) + "</b>" + (m ? "<small>" + m + "</small>" : "") + "</span>" +
      (au && !au.transcrever && !v.falta && !sala.celular ? '<button type="button" class="t-btn mini" data-ks-ligar-texto>Ligar a transcrição</button>' : "");
  };
  C.vivoTexto = function (v) {
    return v.linhas.length ? v.linhas.slice(-80).map(function (x) { const m = /^\[([^\]]*)\] (Terapeuta|Cliente \(([^)]*)\)): ([\s\S]*)$/.exec(x); return m ? '<p class="' + (m[2] === "Terapeuta" ? "eu" : "") + '"><b>' + (m[2] === "Terapeuta" ? "Você" : esc(C.primeiro(m[3]) || "Cliente")) + "</b> <small>" + m[1] + "</small><br>" + esc(m[4]) + "</p>" : "<p>" + esc(x) + "</p>"; }).join("") : '<p class="ks-apoio">A conversa aparece aqui enquanto vocês falam.</p>';
  };
  C.vivoIa = function (v) {
    const g = v.rascunho, mod = {}; C.modelo().forEach(function (m) { mod[m.k] = m.p; });
    const an = ((g && g.anamnese) || []).filter(function (x) { return mod[x.k] && x.texto; });
    return '<p class="ks-apoio ks-vivo-ia">' + (v.semIa ? esc(v.semIa) : v.lendo ? "✨ A IA está lendo a conversa…" : v.hora ? "✨ Preenchido pela IA às " + hm(v.hora) + ". Ela relê a cada 4 minutos." + (v.iaErro ? " " + esc(v.iaErro) : "") : v.iaErro ? esc(v.iaErro) : "✨ A IA começa a preencher depois do primeiro minuto de conversa.") +
      (!v.semIa && !v.lendo && v.linhas.length && v.novo ? ' <button type="button" class="ks-link" data-ks-ia-agora>Atualizar agora</button>' : "") + "</p>" +
      (g && g.notas ? '<div class="ks-vivo-n"><small>🔒 Anotações da sessão, só para você</small><p>' + esc(g.notas) + "</p></div>" : "") +
      (an.length ? '<div class="ks-vivo-n"><small>🔒 O que a conversa respondeu da anamnese</small>' + an.map(function (x) { return "<p><b>" + esc(mod[x.k]) + "</b><br>" + esc(x.texto) + "</p>"; }).join("") + "</div>" : "");
  };
})(window.Casa);
