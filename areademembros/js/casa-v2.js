/* Minha Clínica · versão nova (mapa-terapia-2). Só vale com C.v2 ligado (todas as terapeutas; ?v1=1 volta à anterior).
   Aqui: menu com ícones, barra do celular com o "+ Sessão", O meu dia, Clientes em cartões e a Agenda (semana, dia e mês).
   A ficha com 4 abas fica em casa-ficha.js (usa as peças de lá). */
(function (C) {
  const esc = C.esc, brl = C.brl;
  C.telas2 = {};

  /* ---------- ícones de linha (os mesmos do mapa e da DRE) ---------- */
  const IC = {
    inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clientes: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>',
    testes: '<path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 0 0 5.9 21h12.2a1.6 1.6 0 0 0 1.4-2.5L14 9V3"/><path d="M7.5 15h9"/>',
    dinheiro: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18"/><circle cx="16.5" cy="15" r="1.3"/><path d="M6 6l9-3 2 3"/>',
    dre: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    guia: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    voltar: '<path d="M9 14l-5-5 5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    olho: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    sessao: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    acao: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12.5l3 3 5-6"/>',
    anamnese: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10h7M8.5 14h7M8.5 18h4"/>',
    registro: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    conta: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.2 4.2-6.5 8-6.5s7 2.3 8 6.5"/>',
    sair: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
    teste: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="M9 13h6M9 17h4"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  C.ic = function (n, cls) { return '<svg class="ic' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || "") + "</svg>"; };
  const ic = C.ic;
  const DSEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const min = C.minutos;
  const hhmm = function (m) { return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const dsem = function (iso) { return DSEM[new Date(iso + "T12:00:00").getDay()]; };
  const segunda = function (iso) { const d = new Date(iso + "T12:00:00").getDay(); return C.somaDias(iso, d === 0 ? -6 : 1 - d); };
  const plural = function (n, um, varios) { return n + " " + (n === 1 ? um : varios); };
  const quando = function (s) {   /* "hoje às 15:00", "amanhã às 9:00", "qui 10/12 às 15:00" */
    const d = s.data === C.hoje ? "hoje" : s.data === C.somaDias(C.hoje, 1) ? "amanhã" : dsem(s.data) + " " + C.dataCurta(s.data);
    return d + (s.hora ? " às " + C.hora(s.hora) : "");
  };
  C.quando = quando;
  const btnSessao = function (pid, cls) { return '<button class="t-btn' + (cls ? " " + cls : "") + '" type="button" data-mais-sessao="' + (pid || "") + '">' + ic("mais") + "Sessão</button>"; };
  C.btnSessao = btnSessao;

  /* ---------- gráficos pequenos ---------- */
  C.anel = function (p, rotulo) {
    const r = 15.5, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p || 0));
    return '<svg class="k-anel" viewBox="0 0 36 36" role="img" aria-label="' + esc(rotulo || Math.round(v * 100) + "%") + '"><circle cx="18" cy="18" r="' + r + '" fill="none" stroke="var(--t-linha)" stroke-width="3.6"/>' +
      (v > 0 ? '<circle cx="18" cy="18" r="' + r + '" fill="none" stroke="var(--t-ouro-bruto)" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="' + (c * v).toFixed(1) + " " + c.toFixed(1) + '" transform="rotate(-90 18 18)"/>' : "") +
      '<text x="18" y="21.4" text-anchor="middle" font-size="9.6" font-weight="700" fill="var(--t-titulo)" font-family="Karla,sans-serif">' + Math.round(v * 100) + "%</text></svg>";
  };
  /* foto ou iniciais dentro de um anel (anel = % de ações feitas) */
  C.anelAv = function (nome, p, cls, rotulo) {
    const r = 46, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p || 0));
    return '<span class="k-anel-av' + (cls ? " " + cls : "") + '" title="' + esc(rotulo || "") + '"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="' + r + '" fill="none" stroke="var(--t-linha)" stroke-width="5"/>' +
      (v > 0 ? '<circle cx="50" cy="50" r="' + r + '" fill="none" stroke="var(--t-ouro-bruto)" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + (c * v).toFixed(1) + " " + c.toFixed(1) + '" transform="rotate(-90 50 50)"/>' : "") +
      "</svg><span>" + esc(C.iniciais(nome)) + "</span></span>";
  };
  /* linha fininha (humor, recebido por mês). maximo: 10 para humor; sem ele, o maior valor */
  C.faisca = function (vals, maximo, rotulo) {
    if (!vals || vals.length < 2) return "";
    const W = 120, H = 30, mx = maximo || Math.max.apply(null, vals) || 1;
    const pts = vals.map(function (v, i) { return [(i * (W - 4) / (vals.length - 1) + 2).toFixed(1), (H - 3 - (v / mx) * (H - 8)).toFixed(1)]; });
    const l = pts.map(function (p) { return p.join(","); }).join(" ");
    return '<svg class="k-faisca" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(rotulo || "") + '">' +
      '<polygon points="2,' + H + " " + l + " " + (W - 2) + "," + H + '" fill="var(--t-ouro-fundo)"/>' +
      '<polyline points="' + l + '" fill="none" stroke="var(--t-ouro-bruto)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
  };
  /* barras das últimas semanas: realizadas (dourado) + faltas (vermelho) */
  function barrasSemanas(sem) {
    const W = 320, H = 150, n = sem.length, base = H - 22, mx = Math.max(4, Math.max.apply(null, sem.map(function (s) { return s.real + s.falta; })));
    const bw = (W - 20) / n * 0.56;
    let g = "";
    [0, 0.5, 1].forEach(function (f) { const y = base - f * (base - 14); g += '<line x1="10" x2="' + (W - 10) + '" y1="' + y + '" y2="' + y + '" stroke="var(--t-linha)" stroke-dasharray="' + (f ? "3 4" : "0") + '"/>'; });
    sem.forEach(function (s, i) {
      const x = 10 + (i + 0.5) * (W - 20) / n - bw / 2, hr = (s.real / mx) * (base - 14), hf = (s.falta / mx) * (base - 14);
      if (s.real) g += '<rect x="' + x.toFixed(1) + '" y="' + (base - hr).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hr.toFixed(1) + '" rx="4" fill="' + (s.atual ? "var(--t-ouro-bruto)" : "color-mix(in srgb,var(--t-ouro-bruto) 62%,transparent)") + '"/>';
      if (s.falta) g += '<rect x="' + x.toFixed(1) + '" y="' + (base - hr - hf - (s.real ? 2 : 0)).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hf.toFixed(1) + '" rx="4" fill="var(--t-erro)" opacity=".75"/>';
      if (s.real + s.falta) g += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (base - hr - hf - 6).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="var(--t-titulo)" font-family="Karla,sans-serif">' + (s.real + s.falta) + "</text>";
      g += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10.5" fill="' + (s.atual ? "var(--t-ouro)" : "var(--t-suave)") + '" font-weight="' + (s.atual ? 700 : 400) + '" font-family="Karla,sans-serif">' + s.rot + "</text>";
    });
    return '<svg class="k-barras" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Sessões por semana nas últimas ' + n + ' semanas">' + g + "</svg>";
  }

  /* ---------- horários de atendimento (Ajustes) e horários livres ---------- */
  function expediente() {
    const aj = C.d.ajustes || {}, dur = Number(aj.duracao_min) || 50;
    const ini = min(aj.inicio), fim = min(aj.fim);
    return { ini: ini == null ? 8 * 60 : ini, fim: fim == null ? 20 * 60 : fim, dur: dur, passo: dur <= 60 ? 60 : Math.ceil(dur / 30) * 30, dias: Array.isArray(aj.dias) ? aj.dias : [1, 2, 3, 4, 5], definido: ini != null && fim != null };
  }
  C.expediente = expediente;
  const doDia = function (dia) { return C.d.sessoes.filter(function (s) { return s.data === dia && s.situacao !== "cancelada"; }).sort(function (a, b) { return String(a.hora || "") < String(b.hora || "") ? -1 : 1; }); };
  /* os compromissos da Agenda Google, quando conectada (casa-agenda-google.js) */
  const doGoogle = function (dia) { return C.ocupadoGoogle ? C.ocupadoGoogle(dia) : []; };
  /* horários livres de um dia (só do agora em diante, só nos dias de atendimento) */
  function livres(dia) {
    const E = expediente();
    if (dia < C.hoje || E.dias.indexOf(new Date(dia + "T12:00:00").getDay()) === -1) return [];
    const ocup = doDia(dia).filter(function (s) { return s.hora; }).map(function (s) { const a = min(s.hora); return [a, a + (Number(s.duracao_min) || E.dur)]; }).concat(doGoogle(dia).map(function (o) { return [o.ini, o.fim]; }));
    const desde = dia === C.hoje ? C.agoraMin() : -1, l = [];
    for (let t = E.ini; t + E.dur <= E.fim; t += E.passo) {
      if (t < desde) continue;
      if (!ocup.some(function (o) { return o[0] < t + E.passo && o[1] > t; })) l.push(t);
    }
    return l;
  }
  /* livres juntos em janelas: 16:00–20:00 */
  function janelas(dia) {
    const E = expediente(), l = livres(dia), w = [];
    l.forEach(function (t) { const u = w[w.length - 1]; if (u && u.fim === t) u.fim = t + E.passo; else w.push({ ini: t, fim: t + E.passo }); });
    w.forEach(function (x) { x.fim = Math.min(x.fim, E.fim); });
    return w;
  }
  /* capacidade da semana: horários ocupados de quantos existem */
  function capacidade(seg) {
    const E = expediente(); let cap = 0, ocup = 0;
    for (let i = 0; i < 7; i++) {
      const d = C.somaDias(seg, i);
      if (E.dias.indexOf(new Date(d + "T12:00:00").getDay()) > -1) cap += Math.floor((E.fim - E.ini) / E.passo);
      ocup += doDia(d).length;
    }
    return { cap: cap, ocup: ocup };
  }

  /* ---------- a linha de um dia (O meu dia e Agenda · Dia) ---------- */
  C.linhaDia = function (dia) {
    const hj = dia === C.hoje, agora = C.agoraMin();
    const itens = doDia(dia).map(function (s) { const t = min(s.hora); return { t: t == null ? -1 : t, s: s }; });
    janelas(dia).forEach(function (w) { itens.push({ t: w.ini, w: w }); });
    doGoogle(dia).forEach(function (o) { itens.push({ t: o.ini, g: o }); });
    itens.sort(function (a, b) { return a.t - b.t || (a.w ? 1 : -1); });
    if (!itens.length) return "";
    const prox = hj ? itens.find(function (i) { return i.s && i.s.situacao === "agendada" && i.t > agora; }) : null;
    let h = '<div class="k-dia2">', posto = !hj;
    const marca = function () { posto = true; return '<div class="k-agora" aria-label="Agora"><span>' + hhmm(agora) + "</span></div>"; };
    itens.forEach(function (i) {
      if (!posto && i.t > agora) h += marca();
      if (i.w) {
        h += '<div class="k-h livre"><time>' + hhmm(i.w.ini) + '</time><button type="button" class="k-livre" data-agendar data-dia="' + dia + '" data-hora="' + hhmm(i.w.ini) + '">Livre até ' + hhmm(i.w.fim) + " · <b>+ agendar</b></button></div>";
        return;
      }
      if (i.g) { h += '<div class="k-h goo"><time>' + (i.g.inteiro ? "dia" : hhmm(i.g.ini)) + '</time><div class="k-goo"><b>' + esc(i.g.titulo) + "</b><small>" + (i.g.inteiro ? "o dia todo" : "até " + (i.g.fim === 1440 ? "o fim do dia" : hhmm(i.g.fim))) + " · Agenda Google</small></div></div>"; return; }
      const s = i.s, c = C.d.porId[s.perfil_id] || {}, n = s.situacao === "realizada" ? C.numSessao(s) : null;
      const pend = s.situacao === "agendada" && C.passou(s);
      const naHora = !!(C.podeIniciar && C.podeIniciar(s));   /* de 30 minutos antes até o fim do horário: abre a tela da sessão (casa-sessao.js) */
      const est = s.situacao === "realizada" ? "ok" : s.situacao === "faltou" ? "falta" : naHora ? "prox" : pend ? "erro" : (prox && prox.s === s ? "prox" : "");
      let dir;
      if (s.situacao === "realizada") dir = '<button type="button" class="k-pill ok" data-sessao="' + s.id + '">' + ic("ok") + "Realizada</button>";
      else if (s.situacao === "faltou") dir = '<button type="button" class="k-pill erro" data-sessao="' + s.id + '">Faltou</button>';
      else if (naHora) dir = '<button type="button" class="t-btn mini" data-iniciar-sessao="' + s.id + '">' + (pend ? "Abrir sessão" : "Iniciar") + "</button>";
      else if (pend) dir = '<button type="button" class="t-btn mini" data-sessao="' + s.id + '">Registrar</button>';
      else {
        const falta = hj && i.t >= 0 ? i.t - agora : null;
        dir = '<button type="button" class="k-pill o" data-sessao="' + s.id + '">' + (falta != null && falta <= 180 ? "em " + (falta < 60 ? falta + " min" : Math.floor(falta / 60) + "h" + (falta % 60 ? String(falta % 60).padStart(2, "0") : "")) : "Agendada") + "</button>";
      }
      h += '<div class="k-h ' + est + '"><time>' + (s.hora ? C.hora(s.hora) : "—") + '</time><div class="k-ses' + (est === "prox" ? " dest" : "") + '">' +
        '<a href="#/clientes/' + s.perfil_id + '" class="k-ses-q">' + C.anelAv(c.nome, 0, "p") + "<span><b>" + esc(c.nome || "—") + "</b><small>" +
        [n ? "Sessão " + n : (naHora && pend ? "Acontecendo agora" : pend ? "Sem registro" : ""), s.tema ? esc(s.tema) : "", (Number(s.duracao_min) || expediente().dur) + " min", s.situacao === "agendada" && C.notaFuso ? C.notaFuso(s) : ""].filter(Boolean).join(" · ") + "</small></span></a>" + dir + "</div></div>";
    });
    if (!posto && hj) h += marca();
    return h + "</div>";
  };

  /* ---------- menu (computador), barra e "Mais" (celular) ---------- */
  const n = function (v, o) { return v ? '<span class="t-n' + (o ? " o" : "") + '">' + v + "</span>" : ""; };
  function ativa() { const h = (location.hash || "#/inicio").replace(/^#\/?/, "").split("/"), t = h[0] || "inicio"; return t === "financeiro" && h[1] === "dre" ? "dre" : t; }
  function item(at, href, chave, txt, cont) { return '<a class="t-item' + (at === chave ? " at" : "") + '" href="' + href + '"><span class="i">' + ic(chave === "financeiro" ? "dinheiro" : chave) + "</span>" + txt + (cont || "") + "</a>"; }
  function rodape2(at) {
    const slug = C.pagina && C.pagina.slug, t = TeraCores.temaSalvo("noite");
    return '<div class="k-menu-rodape">' + item(at, "#/ajustes", "ajustes", "Ajustes") +
      '<button type="button" data-guia>' + ic("guia") + "Orientação guiada</button>" +
      (slug ? '<a href="/teste/?t=' + encodeURIComponent(slug) + '#admin">' + ic("teste") + "Área do mapa</a>" : "") +
      '<a href="' + C.voltar + '">' + ic("voltar") + 'Voltar ao painel</a><a href="conta.html">' + ic("conta") + 'Minha conta</a><button type="button" data-sair-casa>' + ic("sair") + "Sair</button>" +
      '<span class="t-tema" role="group" aria-label="Tema"><span data-tema="dia" class="' + (t === "dia" ? "at" : "") + '">☀<i> Dia</i></span><span data-tema="noite" class="' + (t === "noite" ? "at" : "") + '">☾<i> Noite</i></span></span></div>';
  }
  C.desenharMenu2 = function () {
    const k = C.k, at = ativa(), d = C.pagina && C.pagina.dados || {};
    C.$("menu").innerHTML = '<div class="t-marca">' + C.foto(d.nome || C.eu.nome, d.foto_url || d.foto, "") + "<span>Minha Clínica</span></div>" +
      '<button class="t-busca" type="button" data-buscar>' + ic("busca") + "Buscar cliente <kbd>Ctrl K</kbd></button>" +
      '<div class="t-grupo">Início</div>' + item(at, "#/inicio", "inicio", "O meu dia", n(k.atencao, true)) +
      '<div class="t-grupo">Atender</div>' + item(at, "#/agenda", "agenda", "Agenda", n(k.semRegistro)) + item(at, "#/clientes", "clientes", "Clientes", n(k.anamneses + k.clientesAtraso)) + item(at, "#/testes", "testes", "Mapas", n(k.testesProntos, true)) +
      '<div class="t-grupo">Dinheiro</div>' + item(at, "#/financeiro/a-receber", "financeiro", "Financeiro", n(k.aReceber7)) + item(at, "#/financeiro/dre", "dre", "DRE") +
      rodape2(at);
    const f = C.$("menu").querySelector(".t-marca .t-foto"); if (f) f.style.cssText = "width:36px;height:36px;padding:2px";
    const maisAt = ["testes", "financeiro", "dre", "ajustes"].indexOf(at) > -1;
    C.$("barra").innerHTML =
      '<a class="' + (at === "inicio" ? "at" : "") + '" href="#/inicio"><span class="i">' + ic("inicio") + "</span>Início" + n(k.atencao, true) + "</a>" +
      '<a class="' + (at === "agenda" ? "at" : "") + '" href="#/agenda"><span class="i">' + ic("agenda") + "</span>Agenda" + n(k.semRegistro) + "</a>" +
      '<button type="button" class="k-barra-mais" data-mais-sessao aria-label="Nova sessão: agendar ou registrar"><b>' + ic("mais") + "</b>Sessão</button>" +
      '<a class="' + (at === "clientes" ? "at" : "") + '" href="#/clientes"><span class="i">' + ic("clientes") + "</span>Clientes" + n(k.anamneses + k.clientesAtraso) + "</a>" +
      '<a href="#" data-mais class="' + (maisAt ? "at" : "") + '"><span class="i">' + ic("menu") + "</span>Mais" + n(k.aReceber7 + k.testesProntos) + "</a>";
    C.$("maisCorpo").innerHTML = '<div class="t-grupo">Atender</div>' + item(at, "#/testes", "testes", "Mapas", n(k.testesProntos, true)) +
      '<div class="t-grupo">Dinheiro</div>' + item(at, "#/financeiro/a-receber", "financeiro", "Financeiro", n(k.aReceber7)) + item(at, "#/financeiro/dre", "dre", "DRE") + rodape2(at);
    TeraCores.ligarBotaoTema(C.paleta);
  };

  /* ---------- "+ Sessão": o botão de tudo ---------- */
  C.maisSessao = function (pid) {
    /* sessão de hoje que já começou e ainda não foi registrada: abre para registrar. Senão, agendar. */
    const s = C.d.sessoes.filter(function (x) { return x.situacao === "agendada" && x.data === C.hoje && (!pid || x.perfil_id === pid) && C.passou(x); }).pop();
    if (s) return C.registrarSessao(s);
    if (pid) { const p = C.d.sessoes.filter(function (x) { return x.situacao === "agendada" && x.perfil_id === pid && C.passou(x); }).pop(); if (p) return C.registrarSessao(p); }
    C.agendarSessao(pid || "");
  };
  document.addEventListener("click", function (e) {
    const b = e.target.closest("[data-mais-sessao]");
    if (b && C.v2) { e.preventDefault(); C.maisSessao(b.dataset.maisSessao || ""); }
  });
  /* nas telas que vêm da versão de hoje (Mapas, Financeiro, Ajustes): o "+ Sessão" no topo */
  C.depois2 = function (tela, corpo) {
    if (["testes", "financeiro", "ajustes"].indexOf(tela) === -1) return;
    const cab = corpo.querySelector(".k-cab"); if (!cab || cab.querySelector("[data-mais-sessao]")) return;
    let dir = cab.querySelector(":scope > .k-dir");
    if (!dir) { dir = document.createElement("div"); dir.className = "k-dir"; cab.appendChild(dir); }
    dir.insertAdjacentHTML("beforeend", btnSessao());
  };

  /* ================= O MEU DIA ================= */
  C.telas2.inicio = function (corpo) {
    const d = C.d, k = C.k, h = new Date().getHours(), agora = C.agoraMin();
    const nome = C.primeiro((C.pagina && C.pagina.dados && C.pagina.dados.nome) || C.eu.nome);
    const hoje = doDia(C.hoje);
    const proxHoje = hoje.find(function (s) { return s.situacao === "agendada" && s.hora && min(s.hora) > agora; });
    const prox = proxHoje || d.sessoes.find(function (s) { return s.situacao === "agendada" && s.data > C.hoje; });
    let proxTxt = "";
    if (prox) { const c = C.d.porId[prox.perfil_id] || {}, f = proxHoje ? min(prox.hora) - agora : null; proxTxt = "Próxima: <b>" + quando(prox) + " · " + esc(C.primeiro(c.nome)) + "</b>" + (f != null ? " (em " + (f < 60 ? f + " min" : Math.floor(f / 60) + "h" + (f % 60 ? String(f % 60).padStart(2, "0") : "")) + ")" : ""); }
    else proxTxt = "Nenhuma sessão agendada nos próximos dias.";

    /* números */
    const seg = segunda(C.hoje), cap = capacidade(seg);
    const aRec = d.sessoes.filter(C.aReceber), aRecTot = aRec.reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
    const mesTot = function (ym) { return d.sessoes.filter(function (s) { return s.pago && String(s.pago_em || s.data).slice(0, 7) === ym; }).reduce(function (t, s) { return t + Number(s.valor || 0); }, 0); };
    const meses = []; for (let i = 5; i >= 0; i--) { const x = new Date(Number(C.hoje.slice(0, 4)), Number(C.hoje.slice(5, 7)) - 1 - i, 15); meses.push(x.toISOString().slice(0, 7)); }
    const vals = meses.map(mesTot), mesAtual = Number(C.hoje.slice(5, 7)) - 1, mesAnt = (mesAtual + 11) % 12;
    const pontos = hoje.map(function (s) { const cls = s.situacao === "realizada" ? "ok" : s.situacao === "faltou" ? "erro" : C.passou(s) ? "erro" : "ag"; return '<span class="' + cls + '">' + (C.hora(s.hora) || "—") + "</span>"; }).join("");
    const kpis = '<div class="t-kpis k-kpis2">' +
      '<div class="t-kpi"><small>Hoje</small><b>' + plural(hoje.length, "sessão", "sessões") + '</b><div class="k-pontos">' + (pontos || '<span class="k-apoio">dia livre</span>') + "</div></div>" +
      '<div class="t-kpi"><small>Esta semana</small><div class="k-k-anel"><span><b>' + cap.ocup + "</b>" + (cap.cap ? '<span class="k-apoio">de ' + cap.cap + " horários</span>" : '<span class="k-apoio">sessões</span>') + "</span>" + (cap.cap ? C.anel(cap.ocup / cap.cap, cap.ocup + " de " + cap.cap + " horários ocupados") : "") + "</div></div>" +
      '<div class="t-kpi"><small>A receber</small><b>' + brl(aRecTot) + "</b>" + (aRec.length ? '<a class="k-link" href="#/financeiro/a-receber">' + plural(aRec.length, "sessão", "sessões") + " · cobrar →</a>" : '<span class="k-apoio">tudo recebido</span>') + "</div>" +
      '<div class="t-kpi"><small>Recebido em ' + MESES[mesAtual] + "</small><b>" + brl(vals[5]) + '</b><span class="k-apoio">' + MESES[mesAnt] + ": " + brl(vals[4]) + "</span>" + C.faisca(vals, 0, "Recebido nos últimos 6 meses") + "</div></div>";

    /* pede a sua atenção */
    const al = [];
    const linhaAl = function (tipo, icone, b, small, dir, attr) { return (attr.indexOf("href") === 0 ? "<a " : '<button type="button" ') + 'class="k-al ' + tipo + '" ' + attr + ">" + ic(icone) + "<span><b>" + b + "</b><small>" + small + "</small></span><em>" + dir + "</em>" + (attr.indexOf("href") === 0 ? "</a>" : "</button>"); };
    d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data < C.hoje; }).slice().reverse().forEach(function (s) {
      al.push(linhaAl("erro", "registro", "Sessão sem registro · " + esc(C.primeiro(C.nome(s.perfil_id))), quando(s) + (s.tema ? " · " + esc(s.tema) : ""), "Registrar →", 'data-sessao="' + s.id + '"'));
    });
    if (C.alertasGoogle) C.alertasGoogle().forEach(function (a) { al.push(linhaAl("at", "agenda", a.b, a.small, "Resolver →", a.attr)); });
    const atr = {}; d.acoes.filter(C.atrasada).forEach(function (a) { (atr[a.perfil_id] = atr[a.perfil_id] || []).push(a); });
    Object.keys(atr).forEach(function (pid) { const l = atr[pid]; al.push(linhaAl("erro", "acao", esc(C.primeiro(C.nome(pid))) + " · " + plural(l.length, "ação atrasada", "ações atrasadas"), "“" + esc(l[0].titulo) + "”" + (l.length > 1 ? " e mais " + (l.length - 1) : ""), "Ver o plano →", 'href="#/clientes/' + pid + '/plano"')); });
    d.clientes.filter(function (c) { return C.anamneseNova(c.id); }).forEach(function (c) { const a = d.anamneses[c.id]; al.push(linhaAl("at", "anamnese", esc(C.primeiro(c.nome)) + " respondeu a anamnese", a ? "em " + C.data(a.atualizado_em) : "", "Ler →", 'href="#/clientes/' + c.id + '/sobre/anamnese"')); });
    const quinze = C.somaDias(C.hoje, -14);
    d.testes.filter(function (t) { return t.status === "feito" && !t.mostrar_resultado && String(t.feito_em || "").slice(0, 10) >= quinze; }).forEach(function (t) { const T = C.TESTE[t.teste] || ["", t.teste]; al.push(linhaAl("info", "testes", esc(C.primeiro(C.nome(t.perfil_id))) + " terminou o " + esc(T[1]), "em " + C.data(t.feito_em) + " · o resultado está só com você", "Ver →", 'href="#/clientes/' + t.perfil_id + '/linha/testes"')); });
    const velhas = aRec.filter(function (s) { return s.data <= C.somaDias(C.hoje, -7); });
    if (velhas.length) { const cl = {}; velhas.forEach(function (s) { cl[s.perfil_id] = 1; }); al.push(linhaAl("at", "dinheiro", brl(velhas.reduce(function (t, s) { return t + Number(s.valor || 0); }, 0)) + " a receber há mais de 7 dias", plural(velhas.length, "sessão", "sessões") + " de " + plural(Object.keys(cl).length, "cliente", "clientes"), "Cobrar →", 'href="#/financeiro/a-receber"')); }
    const MAXAL = 7;

    /* últimas 8 semanas */
    const sem = []; for (let i = 7; i >= 0; i--) { const ini = C.somaDias(seg, -7 * i), fim = C.somaDias(ini, 6); const l = d.sessoes.filter(function (s) { return s.data >= ini && s.data <= fim; }); sem.push({ rot: C.dataCurta(ini), atual: i === 0, real: l.filter(function (s) { return s.situacao === "realizada"; }).length, falta: l.filter(function (s) { return s.situacao === "faltou"; }).length }); }
    const nSem = sem.reduce(function (t, s) { return t + s.real; }, 0);

    /* próximos 7 dias */
    const E = expediente(); let px = "";
    for (let i = 1; i <= 7; i++) {
      const dia = C.somaDias(C.hoje, i), l = doDia(dia), trab = E.dias.indexOf(new Date(dia + "T12:00:00").getDay()) > -1;
      if (!l.length && !trab) continue;
      px += '<div class="k-px"><a class="k-dbox" href="#/agenda/dia/' + dia + '"><small>' + (i === 1 ? "amanhã" : dsem(dia)) + "</small><b>" + Number(dia.slice(8)) + '</b></a><div class="k-pxl">' +
        (l.length ? l.map(function (s) { return '<button type="button" data-sessao="' + s.id + '"><b>' + (C.hora(s.hora) || "—") + "</b>" + esc(C.primeiro(C.nome(s.perfil_id))) + "</button>"; }).join("") : "") +
        (trab ? '<button type="button" class="livre" data-agendar data-dia="' + dia + '">+ agendar</button>' : "") + "</div></div>";
    }

    const linha = C.linhaDia(C.hoje);
    const naHora = C.sessaoDeAgora ? C.sessaoDeAgora() : null;
    corpo.innerHTML =
      '<div class="k-cab k-cab2"><div><span class="k-sobre">' + esc(C.diaLongo(C.hoje)) + "</span><h1>" + (h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite") + ", " + esc(nome) + "</h1><p>" + proxTxt + '</p></div><div class="k-dir">' + (C.botaoVideo ? C.botaoVideo() : "") +
      (naHora ? '<button class="t-btn" type="button" data-iniciar-sessao="' + naHora.id + '">' + ic("sessao") + "Iniciar sessão · " + esc(C.primeiro(C.nome(naHora.perfil_id))) + "</button>" + btnSessao("", "sec") : btnSessao()) + "</div></div>" + '<div id="kAudios" hidden></div>' +
      kpis + (d.clientes.length ? "" : '<section class="t-cartao" style="margin-bottom:14px"><h3>Comece por aqui</h3><p style="margin:6px 0 12px;color:var(--t-suave)">Cadastre o seu primeiro cliente ou traga quem já respondeu o seu mapa.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="t-btn" type="button" data-novo-cliente>+ Novo cliente</button><a class="t-btn sec" href="#/testes/trazer">Trazer quem fez o mapa</a></div></section>') +
      '<div class="t-grade2">' +
      '<section class="t-cartao k-hoje"><div class="k-bh"><h3>Hoje</h3><span class="k-apoio">' + (hoje.length ? plural(hoje.filter(function (s) { return s.situacao === "realizada"; }).length, "feita", "feitas") + " de " + hoje.length : "") + '</span><a class="k-link" href="#/agenda/dia/' + C.hoje + '">Agenda →</a></div>' +
      (linha || '<div class="t-vazio"><b>Nenhuma sessão hoje</b>' + (E.dias.indexOf(new Date().getDay()) > -1 ? "Toque em “+ Sessão” para marcar." : "Hoje não é dia de atendimento.") + "</div>") + "</section>" +
      '<section class="t-cartao"><div class="k-bh"><h3>Pede a sua atenção</h3>' + (al.length ? '<span class="k-cont">' + al.length + "</span>" : "") + "</div>" +
      (al.length ? al.slice(0, MAXAL).join("") + (al.length > MAXAL ? '<p class="k-apoio" style="margin:6px 2px 0">e mais ' + (al.length - MAXAL) + ". Resolva estes primeiro.</p>" : "") : '<div class="k-tudo">' + ic("ok") + "<span><b>Tudo em dia</b>Nenhuma sessão sem registro, anamnese nova, ação atrasada ou cobrança parada.</span></div>") + "</section></div>" +
      '<div class="t-grade2 k-igual">' +
      '<section class="t-cartao"><div class="k-bh"><h3>Últimas 8 semanas</h3><span class="k-leg"><i class="o"></i>realizadas<i class="e"></i>faltas</span></div>' + (nSem || sem.some(function (s) { return s.falta; }) ? barrasSemanas(sem) : '<p class="k-apoio" style="margin:0">O gráfico aparece quando você registrar as primeiras sessões.</p>') + "</section>" +
      '<section class="t-cartao"><div class="k-bh"><h3>Próximos 7 dias</h3><a class="k-link" href="#/agenda/semana/' + C.somaDias(C.hoje, 1) + '">Semana →</a></div>' + (px || '<p class="k-apoio" style="margin:0">Nada agendado nos próximos dias.</p>') + "</section></div>";
    if (C.pintarAudios) C.pintarAudios();
  };

  /* ================= CLIENTES ================= */
  C.filtro = C.filtro || { q: "", sit: "ativo" };
  const lerVista = function () { try { return localStorage.getItem("casa_clientes_vista") || "cartoes"; } catch (e) { return "cartoes"; } };
  const salvarVista = function (v) { try { localStorage.setItem("casa_clientes_vista", v); } catch (e) {} };
  function infoCliente(c) {
    const d = C.d;
    const acs = d.acoes.filter(function (a) { return a.perfil_id === c.id && a.status !== "cancelado"; }), feitas = acs.filter(function (a) { return a.status === "feito"; }).length;
    const ses = d.sessoes.filter(function (s) { return s.perfil_id === c.id; });
    const real = ses.filter(function (s) { return s.situacao === "realizada"; });
    const semReg = ses.filter(function (s) { return s.situacao === "agendada" && s.data < C.hoje; }).length;
    const atr = acs.filter(C.atrasada).length;
    const aRec = ses.filter(C.aReceber).reduce(function (t, s) { return t + Number(s.valor || 0); }, 0);
    const pronto = d.testes.some(function (t) { return t.perfil_id === c.id && t.status === "feito" && !t.mostrar_resultado; });
    return { acs: acs.length, feitas: feitas, p: acs.length ? feitas / acs.length : 0, real: real, prox: C.proxima(c.id), semReg: semReg, atr: atr, aRec: aRec, pronto: pronto, anam: C.anamneseNova(c.id),
      humor: real.filter(function (s) { return s.humor_depois != null; }).slice(-8).map(function (s) { return Number(s.humor_depois); }) };
  }
  function chips(c, x) {
    const l = [];
    if (x.atr) l.push('<span class="k-pill erro">' + plural(x.atr, "ação atrasada", "ações atrasadas") + "</span>");
    if (x.semReg) l.push('<span class="k-pill erro">' + plural(x.semReg, "sessão sem registro", "sessões sem registro") + "</span>");
    if (x.anam) l.push('<span class="k-pill info">anamnese nova</span>');
    if (x.pronto) l.push('<span class="k-pill info">mapa pronto</span>');
    if (x.aRec) l.push('<span class="k-pill at">' + brl(x.aRec) + " a receber</span>");
    if (c.situacao !== "ativo") l.push('<span class="k-pill">' + C.SITUACAO[c.situacao][0] + "</span>");
    if (!l.length) l.push('<span class="k-pill ok">' + ic("ok") + "tudo em dia</span>");
    return l.join("");
  }
  C.telas2.clientes = function (corpo, id, aba, sub) {
    if (id) return C.ficha(corpo, id, aba, sub);
    const d = C.d, f = C.filtro;
    const atencao = function (c) { const x = infoCliente(c); return x.anam || x.atr || x.semReg || x.pronto; };
    const cont = { ativo: 0, pausado: 0, encerrado: 0, atencao: 0, todos: d.clientes.length };
    d.clientes.forEach(function (c) { cont[c.situacao] = (cont[c.situacao] || 0) + 1; if (atencao(c)) cont.atencao++; });
    let vista = lerVista();
    corpo.innerHTML =
      '<div class="k-cab"><div><h1>Clientes</h1><p>' + plural(cont.ativo, "em atendimento", "em atendimento") + " · " + d.clientes.length + ' no total</p></div><div class="k-dir"><button class="t-btn sec" type="button" data-novo-cliente>+ Novo cliente</button>' + btnSessao() + "</div></div>" +
      '<div class="k-filtros"><label class="k-campo-busca">' + ic("busca") + '<input type="search" id="cBusca" placeholder="Buscar por nome, e-mail ou WhatsApp" value="' + esc(f.q) + '" aria-label="Buscar cliente"></label>' +
      [["ativo", "Em atendimento"], ["atencao", "Pedem atenção"], ["pausado", "Pausados"], ["encerrado", "Encerrados"], ["todos", "Todos"]].map(function (o) { return '<button type="button" class="k-chip" data-sit="' + o[0] + '" aria-pressed="' + (f.sit === o[0]) + '">' + o[1] + (cont[o[0]] ? " <em>" + cont[o[0]] + "</em>" : "") + "</button>"; }).join("") +
      '<span class="k-seg" role="group" aria-label="Mostrar como"><button type="button" data-vista="cartoes" aria-pressed="' + (vista === "cartoes") + '">Cartões</button><button type="button" data-vista="lista" aria-pressed="' + (vista === "lista") + '">Lista</button></span></div>' +
      '<div id="cLista"></div>' +
      '<p class="k-sigilo2">🔒 ' + (C.ehMaster ? "Só você vê os seus clientes de terapia. A equipe de suporte não vê nada daqui." : "Só você vê os seus clientes. Ninguém mais, nem o Mauricio nem a equipe de suporte.") + " O anel em volta das iniciais é o quanto das ações combinadas já foi feito; a linha é o humor ao sair das últimas sessões.</p>";
    function desenhar() {
      const q = f.q.trim().toLowerCase(), dq = q.replace(/\D/g, "");
      const l = d.clientes.filter(function (c) {
        if (f.sit === "atencao" ? !atencao(c) : (f.sit !== "todos" && c.situacao !== f.sit)) return false;
        return !q || String(c.nome).toLowerCase().indexOf(q) > -1 || String(c.email || "").toLowerCase().indexOf(q) > -1 || (dq.length > 3 && String(c.telefone || "").replace(/\D/g, "").indexOf(dq) > -1);
      });
      const box = corpo.querySelector("#cLista");
      if (!l.length) { box.className = ""; box.innerHTML = '<div class="t-vazio"><b>' + (d.clientes.length ? "Ninguém nesta lista" : "Nenhum cliente ainda") + "</b>" + (d.clientes.length ? "Troque o filtro ou a busca." : "Use “Novo cliente” ou traga quem respondeu o seu mapa, em Mapas.") + "</div>"; return; }
      if (vista === "lista") {
        box.className = "k-lista";
        box.innerHTML = l.map(function (c) {
          const x = infoCliente(c);
          const info = [x.prox ? "Próxima: " + quando(x.prox) : "", x.real.length ? "Sessão " + x.real.length : "Ainda sem sessão"].filter(Boolean).join(" · ");
          return '<a class="k-linha" href="#/clientes/' + c.id + '">' + C.anelAv(c.nome, x.p, "p", x.feitas + " de " + x.acs + " ações feitas") + '<span class="k-meio"><b>' + esc(c.nome) + "</b><small>" + info + '</small></span><span class="k-fim">' + chips(c, x) + "</span></a>";
        }).join("");
        return;
      }
      box.className = "k-cards";
      box.innerHTML = l.map(function (c) {
        const x = infoCliente(c), u = x.humor[x.humor.length - 1];
        return '<a class="k-cc" href="#/clientes/' + c.id + '"><div class="k-cc-top">' + C.anelAv(c.nome, x.p, "", x.feitas + " de " + x.acs + " ações feitas") +
          "<span><b>" + esc(c.nome) + "</b><small>" + (x.real.length ? "Sessão " + x.real.length : "Ainda sem sessão") + (x.prox ? " · próxima " + quando(x.prox) : "") + "</small></span></div>" +
          '<div class="k-cc-mid"><small>' + (x.acs ? x.feitas + " de " + x.acs + " ações" : "Sem ações ainda") + "<br>humor ao sair</small>" + (x.humor.length >= 2 ? C.faisca(x.humor, 10, "Humor ao sair das últimas sessões") + "<b>" + u + "</b>" : '<i class="k-apoio">ainda sem humor</i>') + "</div>" +
          '<div class="k-cc-pe">' + chips(c, x) + "</div></a>";
      }).join("");
    }
    corpo.querySelector("#cBusca").addEventListener("input", function (e) { f.q = e.target.value; desenhar(); });
    corpo.querySelector(".k-filtros").addEventListener("click", function (e) {
      const b = e.target.closest("[data-sit]");
      if (b) { f.sit = b.dataset.sit; corpo.querySelectorAll("[data-sit]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); desenhar(); return; }
      const v = e.target.closest("[data-vista]");
      if (v) { vista = v.dataset.vista; salvarVista(vista); corpo.querySelectorAll("[data-vista]").forEach(function (x) { x.setAttribute("aria-pressed", x === v); }); desenhar(); }
    });
    desenhar();
  };

  /* ================= AGENDA ================= */
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  C.telas2.agenda = function (corpo, modo, ref) {
    if (/^\d{4}-\d{2}$/.test(modo || "")) { ref = modo; modo = "mes"; }
    if (["semana", "dia", "mes"].indexOf(modo) === -1) modo = window.innerWidth <= 700 ? "dia" : "semana";
    if (modo !== "mes") { ref = ISO.test(ref || "") ? ref : (C.agRef || C.hoje); C.agRef = ref; }
    const refDia = C.agRef || C.hoje;
    const seg = segunda(modo === "mes" ? refDia : ref), capS = capacidade(segunda(C.hoje));
    const nHoje = doDia(C.hoje).length;
    const nav = function (k) { return k === "mes" ? "#/agenda/" + (modo === "mes" && ref ? ref : refDia.slice(0, 7)) : "#/agenda/" + k + "/" + (modo === "mes" ? (ref && ref !== C.hoje.slice(0, 7) ? ref + "-01" : C.hoje) : ref); };
    corpo.innerHTML =
      '<div class="k-cab"><div><h1>Agenda</h1><p>' + plural(nHoje, "sessão hoje", "sessões hoje") + " · " + plural(capS.ocup, "nesta semana", "nesta semana") + '</p></div><div class="k-dir">' +
      '<span class="k-seg" role="group" aria-label="Ver por">' + [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"]].map(function (o) { return '<a href="' + nav(o[0]) + '" aria-current="' + (o[0] === modo) + '">' + o[1] + "</a>"; }).join("") + "</span>" + btnSessao() + "</div></div>" +
      '<div id="aCorpo"></div>';
    const box = corpo.querySelector("#aCorpo");
    if (modo === "mes") {
      C.telas.agenda(box, ref);
      const cab = box.querySelector(".k-cab"); if (cab) cab.remove();
      return;
    }
    if (modo === "semana") return semana(box, ref, seg);
    return umDia(box, ref, seg);
  };
  function navCab(ant, hoje, prox, titulo) {
    return '<div class="k-nav"><a class="t-btn sec redondo mini" href="' + ant + '" aria-label="Anterior">‹</a><a class="t-btn sec mini" href="' + hoje + '">Hoje</a><a class="t-btn sec redondo mini" href="' + prox + '" aria-label="Próximo">›</a><h2>' + titulo + "</h2></div>";
  }
  function semana(box, ref, seg) {
    const E = expediente(), PPH = 54, agora = C.agoraMin();
    let dias = []; for (let i = 0; i < 7; i++) dias.push(C.somaDias(seg, i));
    dias = dias.filter(function (d, i) { const w = (i + 1) % 7; return (w >= 1 && w <= 5) || E.dias.indexOf(w) > -1 || doDia(d).length; });
    let h0 = E.ini, h1 = E.fim;
    dias.forEach(function (d) { doDia(d).forEach(function (s) { const t = min(s.hora); if (t == null) return; h0 = Math.min(h0, t); h1 = Math.max(h1, t + (Number(s.duracao_min) || E.dur)); }); });
    h0 = Math.floor(h0 / 60) * 60; h1 = Math.ceil(h1 / 60) * 60;
    const alt = (h1 - h0) / 60 * PPH, y = function (t) { return (t - h0) / 60 * PPH; };
    const fimSem = C.somaDias(seg, 6), m1 = Number(seg.slice(5, 7)) - 1, m2 = Number(fimSem.slice(5, 7)) - 1;
    const titulo = Number(seg.slice(8)) + (m1 !== m2 ? " de " + MESES[m1] : "") + " a " + Number(fimSem.slice(8)) + " de " + MESES[m2] + " de " + fimSem.slice(0, 4);
    let horas = ""; for (let t = h0; t <= h1; t += 60) horas += '<span style="top:' + y(t) + 'px">' + hhmm(t) + "</span>";
    const cols = dias.map(function (d) {
      const hj = d === C.hoje, w = new Date(d + "T12:00:00").getDay(), trab = E.dias.indexOf(w) > -1;
      let h = "";
      livres(d).forEach(function (t) { h += '<button type="button" class="k-b livre" data-agendar data-dia="' + d + '" data-hora="' + hhmm(t) + '" style="top:' + y(t) + "px;height:" + (E.dur / 60 * PPH - 3) + 'px" aria-label="Agendar ' + dsem(d) + " " + C.dataCurta(d) + " às " + hhmm(t) + '"><span>+ ' + hhmm(t) + "</span></button>"; });
      doGoogle(d).forEach(function (o) { const a = Math.max(h0, o.ini), b = Math.min(h1, o.fim); if (b > a) h += '<div class="k-b goo" style="top:' + y(a) + "px;height:" + Math.max(20, (b - a) / 60 * PPH - 3) + 'px" title="' + esc(o.titulo) + ' · Agenda Google"><b>' + esc(o.titulo) + "</b></div>"; });
      doDia(d).forEach(function (s) {
        const t = min(s.hora); if (t == null) return;
        const c = C.d.porId[s.perfil_id] || {}, dur = Number(s.duracao_min) || E.dur;
        const cls = s.situacao === "realizada" ? "real" : s.situacao === "faltou" ? "falta" : C.passou(s) ? "sem" : "ag";
        h += '<button type="button" class="k-b ' + cls + '" data-sessao="' + s.id + '" style="top:' + y(t) + "px;height:" + Math.max(24, dur / 60 * PPH - 3) + 'px" title="' + esc(c.nome || "") + " · " + C.hora(s.hora) + (cls === "sem" ? " · sem registro" : "") + '"><b>' + C.hora(s.hora) + " " + esc(C.primeiro(c.nome)) + "</b>" + (dur >= 40 ? "<small>" + (cls === "real" ? "realizada" : cls === "falta" ? "faltou" : cls === "sem" ? "sem registro" : s.tema ? esc(s.tema) : dur + " min") + "</small>" : "") + "</button>";
      });
      if (hj && agora >= h0 && agora <= h1) h += '<i class="k-agora-l" style="top:' + y(agora) + 'px"></i>';
      return '<div class="k-sem-col' + (hj ? " hj" : "") + (trab ? "" : " folga") + '">' + h + "</div>";
    }).join("");
    const cab = dias.map(function (d) { return '<a class="k-dh' + (d === C.hoje ? " hj" : "") + '" href="#/agenda/dia/' + d + '">' + dsem(d) + "<b>" + Number(d.slice(8)) + "</b></a>"; }).join("");
    box.innerHTML = navCab("#/agenda/semana/" + C.somaDias(seg, -7), "#/agenda/semana/" + C.hoje, "#/agenda/semana/" + C.somaDias(seg, 7), titulo) +
      '<section class="t-cartao k-sem-cartao"><div class="k-sem-caixa"><div class="k-sem" style="--cols:' + dias.length + '">' +
      '<div class="k-sem-cab"><span></span>' + cab + "</div>" +
      '<div class="k-sem-corpo" style="height:' + alt + "px;--pph:" + PPH + 'px"><div class="k-sem-horas">' + horas + "</div>" + cols + "</div></div></div>" +
      '<div class="k-leg2"><span><i class="real"></i>Realizada</span><span><i class="ag"></i>Agendada</span><span><i class="sem"></i>Sem registro</span><span><i class="falta"></i>Faltou</span><span><i class="livre"></i>Livre: toque para agendar</span>' + (C.agendaG && C.agendaG.conectada ? '<span><i class="goo"></i>Agenda Google</span>' : "") + '</div></section>' +
      (E.definido ? "" : '<p class="k-apoio" style="margin:10px 2px 0">Os horários livres seguem o seu expediente. Ajuste em <a href="#/ajustes/valores">Ajustes</a>.</p>');
    const hj = box.querySelector(".k-agora-l"), cx = box.querySelector(".k-sem-caixa");
    if (hj && cx && cx.scrollWidth > cx.clientWidth) { const col = hj.parentElement; cx.scrollLeft = Math.max(0, col.offsetLeft - 60); }
  }
  function umDia(box, dia, seg) {
    const E = expediente();
    let tira = "";
    for (let i = 0; i < 7; i++) {
      const d = C.somaDias(seg, i), l = doDia(d), trab = E.dias.indexOf(new Date(d + "T12:00:00").getDay()) > -1;
      tira += '<a class="k-td' + (d === dia ? " at" : "") + (d === C.hoje ? " hj" : "") + (trab ? "" : " folga") + '" href="#/agenda/dia/' + d + '">' + dsem(d) + "<b>" + Number(d.slice(8)) + '</b><span class="k-td-p">' + l.slice(0, 4).map(function (s) { return '<i class="' + (s.situacao === "realizada" ? "ok" : s.situacao === "faltou" ? "erro" : C.passou(s) ? "erro" : "ag") + '"></i>'; }).join("") + "</span></a>";
    }
    const l = C.linhaDia(dia), trab = E.dias.indexOf(new Date(dia + "T12:00:00").getDay()) > -1;
    box.innerHTML = navCab("#/agenda/dia/" + C.somaDias(dia, -1), "#/agenda/dia/" + C.hoje, "#/agenda/dia/" + C.somaDias(dia, 1), esc(C.diaLongo(dia))) +
      '<nav class="k-tira" aria-label="Dias da semana">' + tira + "</nav>" +
      '<section class="t-cartao k-dia-cartao">' + (l || '<div class="t-vazio"><b>' + (dia < C.hoje ? "Nenhuma sessão neste dia" : trab ? "Dia livre" : "Dia sem atendimento") + "</b>" + (dia < C.hoje ? "" : '<button class="t-btn mini" type="button" style="margin-top:10px" data-agendar data-dia="' + dia + '">+ Agendar neste dia</button>') + "</div>") + "</section>";
  }
})(window.Casa);
