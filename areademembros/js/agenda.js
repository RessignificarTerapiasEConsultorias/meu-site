/* Agenda própria: reuniões e sessões, compromissos, pagamentos e prazos das ações, num calendário só.
   Reunião com cliente é gravada uma vez (terapia_sessoes) e aparece para os dois. Compromisso é só de quem criou.
   O cliente pede reunião e quem atende confirma; quando quem atende marca, já vale, e o cliente pode confirmar a presença. */
(async function () {
  "use strict";
  const A = AG, esc = A.esc, raiz = A.$("#agenda");
  if (!(await A.entrar())) return;
  const TIPOS = { reuniao: "Reuniões", compromisso: "Compromissos", pagamento: "Pagamentos", acao: "Ações" };
  const fora = {}; try { (JSON.parse(localStorage.getItem("agFora") || "[]")).forEach(function (t) { if (TIPOS[t]) fora[t] = 1; }); } catch (e) {}
  const cel = function () { return matchMedia("(max-width:760px)").matches; };
  let vista = cel() ? "mes" : "semana", ref = A.hoje(), sel = A.hoje(), itens = [], pedido = 0, rolou = false;
  try { const v = localStorage.getItem("agVista"); if (/^(dia|semana|mes|lista)$/.test(v)) vista = v; } catch (e) {}

  const seg = function (iso) { return A.soma(iso, -((A.d(iso).getUTCDay() + 6) % 7)); };
  function periodo() {
    if (vista === "dia") return [ref, ref];
    if (vista === "semana") return [seg(ref), A.soma(seg(ref), 6)];
    if (vista === "lista") return [ref, A.soma(ref, 30)];
    const p = seg(ref.slice(0, 8) + "01"); return [p, A.soma(p, 41)];
  }
  function tempo(ini, fim) {
    const a = Fuso.relogio(ini, A.fuso), b = Fuso.relogio(fim, A.fuso);
    return { dia: a.data, ini: A.min(a.hora), ate: b.data, fim: A.min(b.hora) };
  }
  function montar(r) {
    const l = [];
    r.sessoes.forEach(function (s) {
      const n = s.terapia ? "Sessão" : "Reunião", o = { tipo: "reuniao", id: s.id, d: s, titulo: s.minha ? n + " com " + s.com : n + " · " + s.com, feito: s.situacao === "realizada", apagado: s.situacao === "faltou" };
      if (s.inicio) Object.assign(o, tempo(new Date(s.inicio), new Date(Date.parse(s.inicio) + s.duracao_min * 6e4))); else Object.assign(o, { dia: s.dia, ate: s.dia, tudo: true });
      l.push(o);
    });
    (r.pedidos || []).forEach(function (p) {
      l.push(Object.assign({ tipo: "reuniao", pedido: true, id: p.id, d: p, titulo: p.minha ? "Pedido de reunião com " + p.com : A.primeiro(p.com) + " pediu reunião" }, tempo(new Date(p.inicio), new Date(Date.parse(p.inicio) + p.duracao_min * 6e4))));
    });
    r.compromissos.forEach(function (c) {
      const o = { tipo: "compromisso", id: c.id, d: c, titulo: c.titulo };
      if (c.inicio) Object.assign(o, tempo(new Date(c.inicio), new Date(c.fim))); else Object.assign(o, { dia: c.dia, ate: c.ate, tudo: true });
      l.push(o);
    });
    r.pagamentos.forEach(function (p) { l.push({ tipo: "pagamento", id: p.id, d: p, dia: p.dia, ate: p.dia, tudo: true, feito: p.pago, atraso: !p.pago && p.dia < A.hoje(), titulo: (p.minha ? "Pagamento" : A.primeiro(p.com)) + " · " + A.dinheiro(p.valor, p.moeda) }); });
    r.acoes.forEach(function (a) {
      const minha = a.minha ? a.de_quem === "cliente" || A.atende : a.de_quem === "profissional";
      l.push({ tipo: "acao", id: a.id, d: a, dia: a.dia, ate: a.dia, tudo: true, feito: a.status === "feito", atraso: a.status !== "feito" && a.dia < A.hoje(), meu: minha, titulo: a.titulo });
    });
    return l;
  }
  async function carregar() {
    const n = ++pedido, p = periodo(), r = await supa().rpc("agenda_lista", { p_de: p[0], p_ate: p[1] });
    if (n !== pedido) return;
    if (r.error || !r.data || !r.data.ok) { raiz.innerHTML = '<div class="cartao"><p>Não consegui abrir a agenda agora.</p><button type="button" class="btn auto" onclick="location.reload()">Tentar de novo</button></div>'; return; }
    const primeira = !A.prof; A.contexto(r.data); itens = montar(r.data);
    if (primeira && A.atende) { await A.carregarClientes(); acompanhar(); }
    desenhar();
  }

  const doDia = function (dia) { return itens.filter(function (i) { return !fora[i.tipo] && i.dia <= dia && i.ate >= dia && !(i.ate === dia && i.dia < dia && !i.tudo && i.fim === 0); }).sort(function (a, b) { return (a.tudo ? -1 : a.dia < dia ? 0 : a.ini) - (b.tudo ? -1 : b.dia < dia ? 0 : b.ini); }); };
  const chave = function (i) { return ' data-i="' + itens.indexOf(i) + '"'; };
  const classe = function (i) { return " t-" + i.tipo + (i.feito ? " feito" : "") + (i.atraso ? " atraso" : "") + (i.apagado ? " faltou" : "") + (i.pedido ? " pedido" : ""); };
  /* feriado e data comemorativa */
  const datas = function (d) { return DatasBR.do(d); };
  const feriado = function (d) { return datas(d).some(function (x) { return x.tipo === "feriado"; }); };
  const rotulo = function (d) { const l = datas(d); return l.length ? '<span class="ag-data ' + l[0].tipo + '" title="' + esc(l.map(function (x) { return x.nome; }).join(" · ")) + '">' + esc(l[0].nome) + (l[0].tipo === "feriado" ? "<small>Feriado nacional</small>" : "") + "</span>" : ""; };
  const datasDe = function (d) { return datas(d).map(function (x) { return '<p class="ag-data-l ' + x.tipo + '"><b>' + esc(x.nome) + "</b><span>" + DatasBR.tipo[x.tipo] + "</span></p>"; }).join(""); };
  const acoesDia = function (d) { return '<div class="ag-criar"><button type="button" class="btn auto" data-cria="reuniao" data-d="' + d + '">' + nomeReuniao() + '</button><button type="button" class="btn auto contorno" data-cria="acao" data-d="' + d + '">Criar uma ação para esse dia</button></div>'; };
  const nomeReuniao = function () { return A.atende ? "Marcar uma reunião" : A.pedeReuniao() ? "Pedir reunião com " + esc(A.prof) : "Marcar compromisso"; };
  const sinal = function (i) { return i.tipo === "acao" || i.tipo === "pagamento" ? '<i class="ag-sinal" aria-hidden="true">' + (i.feito ? "✓" : i.tipo === "pagamento" ? "$" : "") + "</i>" : ""; };
  const chip = function (i) { return '<button type="button" class="ag-chip' + classe(i) + '"' + chave(i) + ">" + sinal(i) + (i.tudo ? "" : "<b>" + A.hm(i.ini) + "</b> ") + "<span>" + esc(i.titulo) + "</span></button>"; };

  function linha(i) {
    const s = i.tipo === "reuniao" ? (i.pedido ? "Esperando " + (i.d.minha ? i.d.com : "você") + " confirmar" : i.apagado ? "Faltou" : i.feito ? "Realizada" : i.d.duracao_min + " minutos" + (i.d.confirmou ? " · confirmada" : i.d.confirmou === false && i.ini != null && Date.parse(i.d.inicio) > Date.now() ? " · " + (i.d.minha ? "falta você confirmar" : "ainda não confirmou") : "")) : i.tipo === "pagamento" ? (i.feito ? "Pago" : i.atraso ? "Venceu " + A.quando(i.dia) : "Vence nesse dia") + (i.d.descricao ? " · " + i.d.descricao : "") :
      i.tipo === "acao" ? (i.feito ? "Concluída" : i.atraso ? "Prazo passou " + A.quando(i.dia) : "Prazo") + " · " + quemFaz(i) : i.d.link ? "Com link" : "Só na sua agenda";
    return '<button type="button" class="ag-linha' + classe(i) + '"' + chave(i) + '><span class="ag-l-h">' + (i.tudo ? sinal(i) || "Dia todo" : A.hm(i.ini)) + '</span><span class="ag-l-t"><b>' + esc(i.titulo) + "</b><small>" + esc(s) + "</small></span></button>";
  }
  function quemFaz(i) { return i.meu ? "com você" : i.d.minha ? "com " + A.prof : "com " + (i.d.responsavel || A.primeiro(i.d.com)) + (A.atende && i.d.com && i.d.responsavel && A.primeiro(i.d.com) !== A.primeiro(i.d.responsavel) ? " (" + A.primeiro(i.d.com) + ")" : ""); }

  function mes() {
    const p = periodo(), m = ref.slice(0, 7), hoje = A.hoje(); let h = '<div class="ag-mes"><div class="ag-sem">' + ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map(function (d) { return "<span>" + d + "</span>"; }).join("") + '</div><div class="ag-grade">';
    const semanas = A.soma(p[0], 35).slice(0, 7) === m ? 6 : 5;
    for (let k = 0; k < semanas * 7; k++) {
      const d = A.soma(p[0], k), l = doDia(d), cabe = datas(d).length ? 3 : 4, max = cel() ? 0 : l.length > cabe ? cabe - 1 : cabe;
      h += '<div class="ag-dia' + (d.slice(0, 7) !== m ? " fora" : "") + (d === hoje ? " hoje" : "") + (feriado(d) ? " feriado" : "") + (d === sel && cel() ? " sel" : "") + '" data-dia="' + d + '"><button type="button" class="ag-num" data-abre="' + d + '" aria-label="' + A.longo(d) + ", " + l.length + (l.length === 1 ? " item" : " itens") + (datas(d)[0] ? ", " + esc(datas(d)[0].nome) : "") + '">' + +d.slice(8) + "</button>" + (cel() ? (datas(d).length ? '<i class="ag-marca ' + datas(d)[0].tipo + '"></i>' : "") : rotulo(d)) +
        (cel() ? '<span class="ag-pontos">' + l.slice(0, 4).map(function (i) { return '<i class="' + classe(i).trim() + '"></i>'; }).join("") + "</span>" : l.slice(0, max).map(chip).join("") + (l.length > max ? '<button type="button" class="ag-mais" data-abre="' + d + '">mais ' + (l.length - max) + "</button>" : "")) + "</div>";
    }
    h += "</div></div>";
    if (cel()) h += diaLista(sel, true);
    return h;
  }
  function diaLista(d, criar) { const l = doDia(d); return '<section class="ag-bloco"><h2>' + A.longo(d) + "</h2>" + datasDe(d) + (l.length ? l.map(linha).join("") : '<p class="ag-vazio">Nada marcado nesse dia.</p>') + (criar ? acoesDia(d) : "") + "</section>"; }
  function lista() {
    const p = periodo(); let h = "";
    for (let d = p[0]; d <= p[1]; d = A.soma(d, 1)) if (doDia(d).length) h += diaLista(d);
    return h || '<div class="ag-bloco"><p class="ag-vazio">Nada marcado nos próximos 30 dias.</p></div>';
  }
  const PX = 52;
  function horas() {
    const p = periodo(), dias = []; for (let d = p[0]; d <= p[1]; d = A.soma(d, 1)) dias.push(d);
    const hoje = A.hoje(); let topo = "<span></span>", cima = '<span class="ag-h-rot">dia</span>', corpo = '<div class="ag-regua">' + Array.from({ length: 23 }, function (_, i) { return '<span style="top:' + (i + 1) * PX + 'px">' + (i + 1) + "h</span>"; }).join("") + "</div>";
    dias.forEach(function (d) {
      const l = doDia(d), c = l.filter(function (i) { return !i.tudo; }).map(function (i) { return { i: i, a: i.dia < d ? 0 : i.ini, b: i.ate > d ? 1440 : i.fim }; });
      topo += '<button type="button" class="ag-cab' + (d === hoje ? " hoje" : "") + (feriado(d) ? " feriado" : "") + '" data-abre="' + d + '"><small>' + A.fmt(d, { weekday: "short" }).replace(".", "") + "</small><b>" + +d.slice(8) + "</b></button>";
      cima += '<div class="ag-cima">' + rotulo(d) + l.filter(function (i) { return i.tudo; }).map(chip).join("") + "</div>";
      /* os que se cruzam dividem a largura */
      let grupo = [], ate = -1; const fecha = function () { const n = Math.max.apply(null, [0].concat(grupo.map(function (x) { return x.col; }))) + 1; grupo.forEach(function (x) { x.n = n; }); grupo = []; };
      c.forEach(function (x) { x.b = Math.max(x.b, x.a + 25); if (x.a >= ate) fecha(); x.col = 0; while (grupo.some(function (g) { return g.col === x.col && g.b > x.a; })) x.col++; grupo.push(x); ate = Math.max(ate, x.b); }); fecha();
      corpo += '<div class="ag-col' + (d === hoje ? " hoje" : "") + '" data-col="' + d + '">' + c.map(function (x) { return '<button type="button" class="ag-ev' + classe(x.i) + (x.b - x.a < 45 ? " baixo" : "") + '"' + chave(x.i) + ' style="top:' + x.a * PX / 60 + "px;height:" + ((x.b - x.a) * PX / 60 - 2) + "px;left:" + 100 * x.col / x.n + "%;width:calc(" + 100 / x.n + '% - 3px)"><b>' + esc(x.i.titulo) + "</b><small>" + A.hm(x.i.ini) + " às " + A.hm(x.i.fim) + "</small></button>"; }).join("") +
        (d === hoje ? '<i class="ag-agora" style="top:' + A.min(A.agora().hora) * PX / 60 + 'px"></i>' : "") + "</div>";
    });
    return '<div class="ag-horas" style="--n:' + dias.length + '"><div class="ag-rola"><div class="ag-fixo"><div class="ag-l1">' + topo + '</div><div class="ag-l1 ag-l2">' + cima + '</div></div><div class="ag-corpo" style="height:' + 24 * PX + 'px">' + corpo + "</div></div></div>";
  }
  function titulo() {
    const p = periodo();
    if (vista === "dia") return A.longo(ref);
    if (vista === "lista") return "Próximos 30 dias";
    if (vista === "mes") return A.fmt(ref, { month: "long", year: "numeric" });
    const a = p[0], b = p[1]; return +a.slice(8) + (a.slice(0, 7) === b.slice(0, 7) ? "" : " de " + A.fmt(a, { month: "short" }).toLowerCase().replace(".", "")) + " a " + +b.slice(8) + " de " + A.fmt(b, { month: "long", year: "numeric" }).toLowerCase();
  }
  function desenhar() {
    const antes = A.$(".ag-rola", raiz), topo = antes ? antes.scrollTop : null;
    raiz.innerHTML = '<div class="ag-topo"><h1>Agenda</h1><div class="ag-topo-b"><button type="button" class="btn auto contorno" data-sinc>Google Agenda</button><a class="btn auto contorno" href="plano-de-acao.html">Plano de ação</a><button type="button" class="btn auto" data-novo>+ Marcar</button></div></div>' +
      '<div class="ag-barra"><div class="ag-nav"><button type="button" class="ag-b" data-hoje>Hoje</button><button type="button" class="ag-b seta" data-vai="-1" aria-label="Anterior">‹</button><button type="button" class="ag-b seta" data-vai="1" aria-label="Próximo">›</button><h2 aria-live="polite">' + titulo() + "</h2></div>" +
      '<div class="ag-vistas" role="group" aria-label="Ver por">' + [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"], ["lista", "Lista"]].map(function (v) { return '<button type="button" data-vista="' + v[0] + '" aria-pressed="' + (v[0] === vista) + '">' + v[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="ag-filtros" role="group" aria-label="O que mostrar">' + Object.keys(TIPOS).map(function (t) { return '<button type="button" class="t-' + t + '" data-filtro="' + t + '" aria-pressed="' + !fora[t] + '"><i></i>' + TIPOS[t] + "</button>"; }).join("") + "</div>" + trazer() +
      (vista === "mes" ? mes() : vista === "lista" ? lista() : horas());
    const r = A.$(".ag-rola", raiz); if (r) { r.scrollTop = topo != null && rolou ? topo : 7 * PX - 14; rolou = true; }
  }
  /* Agenda Google. Quem tem a conta ligada na Clínica: as reuniões vão e os compromissos vêm sozinhos, enquanto a sincronização estiver ligada.
     Quem não tem: assina a agenda pelo endereço secreto dela (só leitura no Google). */
  let google = null, trouxe = false; try { trouxe = localStorage.getItem("agTrouxe") === "1"; } catch (e) {}
  function trazer() { return google && google.enviar && !trouxe ? '<div class="ag-traz"><p><b>Traga o que já está na sua Agenda Google</b><span>Os compromissos dos últimos 3 meses e dos próximos 12 vêm para cá. Nada muda no Google.</span></p><button type="button" class="btn auto" data-traz>Trazer agora</button></div>' : ""; }
  async function doGoogle(acao, mais) { const r = await supa().functions.invoke("clinica-agenda", { body: Object.assign({ acao: acao }, mais || {}) }); return r.error ? { ok: false } : r.data || { ok: false }; }
  async function acompanhar() {
    const g = await doGoogle("estado"); google = g.ok && g.conectada ? { email: g.email || "", enviar: g.enviar !== false } : null; desenhar();
    if (!google || !google.enviar || !trouxe) return;
    try { if (Date.now() - Number(localStorage.getItem("agVeio") || 0) < 6e5) return; localStorage.setItem("agVeio", String(Date.now())); } catch (e) {}
    const r = await doGoogle("importar"); if (r.ok && (r.novos || r.mudaram)) carregar();
  }
  const BASE_ICS = (typeof SUPABASE_URL === "string" ? SUPABASE_URL : "") + "/functions/v1/agenda-ics/";
  async function janelaGoogle() {
    if (google) {
      const j = A.janela("Google Agenda", '<label class="ag-liga"><span><b>Sincronizar com o Google Agenda</b><small>' + esc(google.email) + '</small></span><input type="checkbox" role="switch" id="gL"' + (google.enviar ? " checked" : "") + "></label>" +
        '<p class="ag-nota" id="gN"></p>', '<button type="button" class="btn auto" data-fecha>Pronto</button>');
      const diz = function () { A.$("#gN", j).textContent = google.enviar ? "As suas reuniões entram no Google, e o que você marca no Google aparece aqui." : "Desligada: nada novo vai para o Google nem vem de lá. O que já está nos dois lados fica como está. A gravação no Drive continua funcionando."; }; diz();
      A.$("#gL", j).onchange = async function () {
        const on = this.checked; this.disabled = true; const r = await doGoogle("enviar", { valor: on }); this.disabled = false;
        if (!r.ok) { this.checked = !on; return aviso("O Google não respondeu agora. Tente de novo.", true); }
        google.enviar = on; diz(); aviso(on ? "Sincronização ligada." : "Sincronização desligada."); desenhar(); if (on && trouxe) { const i = await doGoogle("importar"); if (i.ok) carregar(); }
      };
      return;
    }
    const r = await supa().rpc("agenda_assinatura", { p_ligar: null }); if (r.error || !r.data || !r.data.ok) return aviso("Não consegui abrir agora. Tente de novo.", true);
    pintarAssinatura(r.data.chave);
  }
  function pintarAssinatura(chave) {
    const url = chave ? BASE_ICS + chave + ".ics" : "", web = url.replace(/^https?:/, "webcal:"), ios = /iPhone|iPad|iPod/.test(navigator.userAgent), and = /Android/i.test(navigator.userAgent);
    const j = A.janela("Google Agenda", '<label class="ag-liga"><span><b>Ver esta agenda no Google Agenda</b><small>É opcional. Aqui ela funciona igual, ligada ou não.</small></span><input type="checkbox" role="switch" id="gL"' + (chave ? " checked" : "") + "></label>" +
      (chave ? '<p class="ag-nota">' + (and ? "O Google só deixa adicionar pelo computador. Entre na sua agenda por lá e toque neste mesmo botão, ou copie o endereço." : ios ? "Toque em adicionar e confirme no iPhone." : "Toque em adicionar e confirme na página do Google.") + '</p><div class="ag-criar">' +
        (and ? "" : '<a class="btn auto" ' + (ios ? "" : 'target="_blank" rel="noopener" ') + 'href="' + esc(ios ? web : "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(web)) + '">' + (ios ? "Adicionar ao calendário do iPhone" : "Adicionar ao Google Agenda") + "</a>") +
        '<button type="button" class="btn auto contorno" id="gC">Copiar o endereço</button></div><p class="ag-nota">O Google atualiza sozinho algumas vezes por dia: uma reunião marcada agora pode demorar algumas horas para aparecer lá. O endereço é só seu: não passe para outras pessoas.</p>'
        : '<p class="ag-nota">Ligada, as suas reuniões, compromissos, pagamentos e ações aparecem também no seu Google Agenda. Desligada, fica tudo só aqui.</p>') +
      (A.atende ? '<p class="ag-nota">Quer que o que você marca no Google também venha para cá? <a href="minha-clinica.html#/ajustes/agenda">Conecte a sua conta na Clínica</a>.</p>' : ""), '<button type="button" class="btn auto' + (chave ? " contorno" : "") + '" data-fecha>Pronto</button>');
    A.$("#gL", j).onchange = async function () {
      const on = this.checked; this.disabled = true; const r = await supa().rpc("agenda_assinatura", { p_ligar: on });
      if (r.error || !r.data || !r.data.ok) { this.disabled = false; this.checked = !on; return aviso("Não consegui. Tente de novo.", true); }
      pintarAssinatura(r.data.chave); aviso(on ? "Ligada. Falta adicionar no Google." : "Desligada. O endereço antigo deixou de funcionar.");
    };
    const c = A.$("#gC", j); if (c) c.onclick = async function () { try { await navigator.clipboard.writeText(url); aviso("Endereço copiado."); } catch (e) { aviso("Não consegui copiar neste aparelho.", true); } };
  }
  function ir(v, d) { if (v) vista = v; if (d) { ref = d; sel = d; } rolou = false; try { localStorage.setItem("agVista", vista); } catch (e) {} desenhar(); carregar(); }

  /* ---------- o dia: um toque mostra, dois toques criam ---------- */
  function janelaDia(d) {
    const l = doDia(d);
    A.janela(A.longo(d), datasDe(d) + (l.length ? l.map(linha).join("") : '<p class="ag-vazio">Nada marcado nesse dia.</p>') + acoesDia(d), vista === "dia" ? "" : '<button type="button" class="btn auto contorno" data-ver="' + d + '">Ver as horas do dia</button>');
  }
  function janelaCriar(d, min) {
    const j = A.janela(A.longo(d), datasDe(d) + '<div class="ag-duas"><button type="button" data-cria="acao" data-d="' + d + '"><b>Criar uma ação para esse dia</b><small>' + (A.atende ? "Para você ou para um cliente, com prazo" : "Entra no seu plano de ação") + '</small></button><button type="button" data-cria="reuniao" data-d="' + d + '"><b>' + nomeReuniao() + "</b><small>" + (A.atende ? "Já vale na hora, com a sala pronta" : A.pedeReuniao() ? esc(A.prof) + " recebe o pedido e confirma" : "Só na sua agenda") + "</small></button></div>", '<button type="button" class="ag-b" data-cria="comp" data-d="' + d + '">Compromisso só meu</button>');
    if (min != null) j.querySelectorAll("[data-cria]").forEach(function (b) { b.dataset.min = min; });
  }
  let toque = { k: "", t: 0, id: 0 };
  /* f1 = um toque, f2 = dois toques seguidos no mesmo dia */
  function toques(k, f1, f2, ja) {
    const n = Date.now();
    if (toque.k === k && n - toque.t < 400) { clearTimeout(toque.id); toque = { k: "", t: 0, id: 0 }; return f2(); }
    clearTimeout(toque.id); toque = { k: k, t: n, id: ja ? 0 : setTimeout(f1, 320) }; if (ja) f1();
  }

  /* ---------- detalhe ---------- */
  const area = function (d) { const n = esc(A.primeiro(d.com)); return A.atende && d.perfil_id && d.perfil_id !== A.eu.id ? '<p class="ag-ir"><a href="minha-clinica.html#/clientes/' + esc(d.perfil_id) + '">Área de ' + n + ' →</a><a href="plano-de-acao.html?p=' + esc(d.perfil_id) + '">Ações de ' + n + " →</a></p>" : ""; };
  /* o que já ocupa esse horário */
  const ocupado = function (d, a, b, menos) { return itens.find(function (i) { return i !== menos && !i.tudo && !i.apagado && !i.pedido && i.dia === d && (i.tipo === "reuniao" || i.tipo === "compromisso") && i.ini < b && (i.ate > d ? 1440 : i.fim) > a; }); };
  async function pedir(nome, args, msg) { const r = await supa().rpc(nome, args); if (r.error || !r.data || !r.data.ok) { aviso(r.data && r.data.erro === "passou" ? "Esse horário já passou." : r.data && r.data.erro === "muitos" ? "Você já tem 5 pedidos esperando resposta." : "Não consegui. Tente de novo.", true); return false; } A.fechar(); aviso(msg); carregar(); AgendaAvisos.atualizar(); return true; }
  function detalhe(i) {
    const d = i.d, L = function (r, t) { return t ? '<p class="ag-d"><span>' + r + "</span><b>" + t + "</b></p>" : ""; };
    const quando = A.longo(i.dia) + (i.tudo ? (i.ate > i.dia ? " até " + A.longo(i.ate).toLowerCase() : "") : ", das " + A.hm(i.ini) + " às " + A.hm(i.fim));
    let c = L(i.tipo === "acao" ? "Prazo" : i.tipo === "pagamento" ? "Vencimento" : "Quando", quando), b = "", j;
    if (i.pedido) {
      c += L(d.minha ? "Com" : "Quem pediu", esc(d.com)) + L("Assunto", esc(d.assunto)) + L("Situação", "Esperando " + (d.minha ? esc(d.com) + " confirmar" : "você confirmar"));
      if (!d.minha) { const bate = ocupado(i.dia, i.ini, i.fim, i); if (bate) c += '<p class="ag-nota alerta">Nesse horário você já tem: ' + esc(bate.titulo) + "</p>"; }
      b = d.minha ? '<button type="button" class="btn auto perigo" id="pC">Cancelar o pedido</button>' : '<button type="button" class="btn auto contorno" id="pN">Recusar</button><button type="button" class="btn auto" id="pS">Aceitar</button>';
      if (!d.minha) c += area(d);
    } else if (i.tipo === "reuniao") {
      c += L("Com", esc(d.com)) + L("Situação", { agendada: "Marcada", realizada: "Realizada", faltou: "Faltou" }[d.situacao]);
      const vem = d.situacao === "agendada" && (!d.inicio || Date.parse(d.inicio) + d.duracao_min * 6e4 > Date.now());
      if (vem && d.confirmou != null) c += L("Presença", d.confirmou ? '<i class="ag-sim">✓ ' + (d.minha ? "Você confirmou" : "Confirmou") + "</i>" : d.minha ? "Falta você confirmar" : "Ainda não confirmou");
      if (d.minha) {
        if (vem) c += '<p class="ag-nota">' + (d.link ? "A chamada já está aberta." : d.tem_link ? "O botão de entrar abre 15 minutos antes." : esc(d.com) + " envia o endereço da chamada perto do horário.") + "</p>";
        b = (vem && d.confirmou === false ? '<button type="button" class="btn auto' + (d.link ? " contorno" : "") + '" id="dC">Confirmar</button>' : "") + (d.link ? '<a class="btn auto" href="' + esc(d.link) + '" target="_blank" rel="noopener">Entrar na reunião</a>' : vem && d.tem_link ? '<button type="button" class="btn auto contorno" disabled>Entrar na reunião</button>' : "");
      } else {
        c += area(d);
        b = (d.situacao === "agendada" ? '<button type="button" class="btn auto perigo" id="dX">Desmarcar</button><button type="button" class="btn auto contorno" id="dR">Mudar horário</button>' : "") + '<a class="btn auto" href="minha-clinica.html#/sessao/' + esc(d.id) + '">' + (d.situacao === "agendada" ? "Entrar na sala" : "Abrir a sessão") + "</a>";
      }
    } else if (i.tipo === "pagamento") {
      c += L("De", d.minha ? "" : esc(d.com)) + L("Referente a", esc(d.descricao)) + L("Valor", A.dinheiro(d.valor, d.moeda)) + L("Situação", d.pago ? "Pago" : i.atraso ? "Em atraso" : "A vencer");
      if (d.link && /^https:\/\//.test(d.link)) b = '<a class="btn auto" href="' + esc(d.link) + '" target="_blank" rel="noopener">Pagar</a>';
    } else if (i.tipo === "acao") {
      c += L("Quem faz", i.meu ? "Você" : d.minha ? esc(A.prof) : esc(d.responsavel || d.com)) + (d.minha ? "" : L("Plano de", esc(d.com)) + area(d)) + L("Como fazer", esc(d.plano).replace(/\n/g, "<br>"));
      const mexe = !d.minha || i.meu;
      b = (!A.atende && d.criei ? '<button type="button" class="btn auto perigo" id="dA">Excluir</button>' : "") + (A.atende ? '<button type="button" class="btn auto contorno" id="dE">Editar</button>' : "") + (mexe ? '<button type="button" class="btn auto" id="dS">' + (i.feito ? "Reabrir" : "Marcar como feita") + "</button>" : "");
    } else {
      c += L("Anotação", esc(d.detalhes).replace(/\n/g, "<br>")) + '<p class="ag-nota">Só você vê este compromisso.</p>';
      b = '<button type="button" class="btn auto perigo" id="dX">Excluir</button><button type="button" class="btn auto contorno" id="dE">Editar</button>' + (d.link && /^https:\/\//.test(d.link) ? '<a class="btn auto" href="' + esc(d.link) + '" target="_blank" rel="noopener">Abrir o link</a>' : "");
    }
    j = A.janela(i.titulo, c, b);
    const on = function (s, f) { const e = A.$(s, j); if (e) e.onclick = f; };
    on("#dC", function () { pedir("agenda_confirmar", { p_sessao: d.id }, "Confirmada. " + d.com + " recebe o aviso."); });
    on("#dA", function () { pedir("agenda_acao_excluir", { p_id: d.id }, "Ação excluída."); });
    on("#pC", function () { pedir("agenda_pedido_cancelar", { p_id: d.id }, "Pedido cancelado."); });
    on("#pS", function () { const x = A.clientes.find(function (k) { return k.id === d.perfil_id; }); pedir("agenda_pedido_responder", { p_id: d.id, p_aceitar: true, p_recado: null, p_valor: x && x.valor != null ? x.valor : null }, "Marcada nas duas agendas, com a sala pronta."); });
    on("#pN", function () {
      const n = A.janela("Recusar o pedido", '<label class="ag-c"><span>Recado para ' + esc(A.primeiro(d.com)) + ' (opcional)</span><textarea id="pR" rows="3" maxlength="300" placeholder="Ex.: pode ser na quinta, às 10h?"></textarea></label>', '<button type="button" class="btn auto" id="pOk">Recusar e avisar</button>');
      A.$("#pOk", n).onclick = function () { pedir("agenda_pedido_responder", { p_id: d.id, p_aceitar: false, p_recado: A.$("#pR", n).value.trim() || null, p_valor: null }, "Pedido recusado."); };
    });
    on("#dE", function () { if (i.tipo === "acao") A.janelaAcao(Object.assign({}, d, { prazo: d.dia }), null, null, carregar); else marcar({ comp: d, i: i }); });
    on("#dR", function () { marcar({ ses: d, i: i }); });
    on("#dS", async function () { if (await A.mudarStatus(d.id, i.feito ? "a_fazer" : "feito")) { A.fechar(); carregar(); } });
    on("#dX", async function () {
      if (this.dataset.certo !== "1") { this.dataset.certo = "1"; this.textContent = i.tipo === "reuniao" ? "Toque de novo para desmarcar" : "Toque de novo para excluir"; return; }
      const r = i.tipo === "reuniao" ? await supa().from("terapia_sessoes").update({ situacao: "cancelada" }).eq("id", d.id) : d.google ? await supa().from("agenda_compromissos").update({ removido: true }).eq("id", d.id) : await supa().from("agenda_compromissos").delete().eq("id", d.id);
      if (r.error) return aviso("Não consegui. Tente de novo.", true);
      A.fechar(); aviso(i.tipo === "reuniao" ? "Desmarcada nas duas agendas." : "Compromisso excluído."); carregar();
    });
  }

  /* ---------- marcar ---------- */
  function marcar(o) {
    o = o || {}; const ed = o.i, c = o.comp, s = o.ses; const pede = A.pedeReuniao() && !A.atende; let tipo = c ? "comp" : s ? "reuniao" : o.tipo || (A.atende || pede ? "reuniao" : "comp");
    const rel = A.agora(), dia = ed ? ed.dia : o.dia || (sel >= rel.data ? sel : rel.data), ini = ed && !ed.tudo ? ed.ini : o.min != null ? o.min : Math.min(Math.ceil((A.min(rel.hora) + 1) / 30) * 30, 1380);
    const dur = ed && !ed.tudo ? Math.max(5, A.dias(ed.dia, ed.ate) * 1440 + ed.fim - ed.ini) : 60;
    const j = A.janela(c ? "Editar compromisso" : s ? "Mudar horário" : "Marcar na agenda",
      (ed || !(A.atende || pede) ? "" : '<div class="ag-vistas ag-tipo" role="group" aria-label="O que marcar"><button type="button" data-t="reuniao">Reunião</button><button type="button" data-t="comp">Só meu</button><button type="button" data-t="acao">Ação com prazo</button></div>') +
      '<label class="ag-c" data-so="reuniao"><span>Com quem</span>' + (s ? "<b>" + esc(s.com) + "</b>" : pede ? "<b>" + esc(A.prof) + "</b>" : A.selCliente("mP")) + "</label>" +
      '<label class="ag-c" data-pede><span>Assunto (opcional)</span><input id="mA" maxlength="300" placeholder="O que você quer conversar"></label>' +
      '<label class="ag-c" data-so="comp"><span>Título</span><input id="mT" maxlength="200" value="' + esc(c && c.titulo) + '" placeholder="Ex.: Gravar aula, dentista"></label>' +
      '<label class="ag-chk" data-so="comp"><input type="checkbox" id="mD"' + (ed && ed.tudo ? " checked" : "") + "> Dia todo</label>" +
      '<div class="ag-3"><label class="ag-c"><span>Data</span><input type="date" id="mDia" value="' + dia + '"></label><label class="ag-c" data-h><span>Início</span><input type="time" id="mH" value="' + A.hm(ini) + '"></label><label class="ag-c" data-h><span>Duração</span><select id="mM">' + [15, 30, 45, 50, 60, 90, 120, 180, 240].concat([dur]).filter(function (v, k, l) { return l.indexOf(v) === k; }).sort(function (a, b) { return a - b; }).map(function (m) { return '<option value="' + m + '">' + (m < 60 ? m + " min" : Math.floor(m / 60) + "h" + (m % 60 ? A.hm(m).slice(3) : "")) + "</option>"; }).join("") + "</select></label></div>" +
      '<label class="ag-c" data-ate><span>Até o dia</span><input type="date" id="mAte" value="' + (ed ? ed.ate : dia) + '"></label>' +
      (ed ? "" : '<label class="ag-c" data-rep><span>Repetir</span><select id="mR"><option value="1">Não repete</option><option value="4">Toda semana, 4 vezes</option><option value="8">Toda semana, 8 vezes</option><option value="12">Toda semana, 12 vezes</option><option value="q4">A cada 15 dias, 4 vezes</option></select></label>') +
      '<label class="ag-c" data-so="comp"><span>Link (opcional)</span><input type="url" id="mL" value="' + esc(c && c.link) + '" placeholder="https://"></label>' +
      '<label class="ag-c" data-so="comp"><span>Anotação (opcional)</span><textarea id="mO" rows="2" maxlength="4000">' + esc(c && c.detalhes) + '</textarea></label><p class="ag-nota" id="mN"></p><p class="ag-nota alerta" id="mC" hidden></p>',
      '<button type="button" class="btn auto" id="mOk">' + (ed ? "Salvar" : "Marcar") + "</button>");
    const $ = function (q) { return A.$(q, j); }; $("#mM").value = String(dur);
    const pedindo = function () { return tipo === "reuniao" && !s && (pede || ($("#mP") && $("#mP").value === "pedir")); };
    const pinta = function () {
      const tudo = tipo === "comp" && $("#mD").checked, ped = pedindo();
      $("[data-pede]").hidden = !ped; if ($("[data-rep]")) $("[data-rep]").hidden = ped; $("#mOk").textContent = ed ? "Salvar" : ped ? "Pedir reunião" : "Marcar";
      j.querySelectorAll("[data-so]").forEach(function (e) { e.hidden = e.dataset.so !== tipo; }); j.querySelectorAll("[data-h]").forEach(function (e) { e.hidden = tudo; }); $("[data-ate]").hidden = !tudo;
      j.querySelectorAll("[data-t]").forEach(function (e) { e.setAttribute("aria-pressed", e.dataset.t === tipo); });
      const n = $("#mP") && $("#mP").value ? A.primeiro(A.nome($("#mP").value)) : s ? A.primeiro(s.com) : "";
      $("#mN").textContent = ped ? A.prof + " recebe o pedido. Assim que a reunião for aceita, você vê o aviso aqui e ela entra na agenda." : tipo === "comp" ? "Fica só na sua agenda." : "Você marca uma vez: aparece na sua agenda e na de " + (n || "quem você escolher") + ", com a sala de vídeo pronta.";
      const d = $("#mDia").value, a = A.min($("#mH").value || "0:0"), b = a + +$("#mM").value;
      const bate = tudo || !d ? null : ocupado(d, a, b, ed);
      const passou = d && (d < A.hoje() || (d === A.hoje() && !tudo && a < A.min(A.agora().hora) - 5));
      $("#mC").hidden = !bate && !passou; const fer = d && datas(d).find(function (x) { return x.tipo === "feriado"; }); if (fer) $("#mC").hidden = false;
      $("#mC").textContent = (fer ? "Feriado nacional: " + fer.nome + ". " : "") + (passou ? "Esse horário já passou. " : "") + (bate ? "Nesse horário você já tem: " + bate.titulo + ", às " + A.hm(bate.ini) + "." : "");
    };
    j.onchange = pinta; pinta();
    j.querySelectorAll("[data-t]").forEach(function (e) { e.onclick = function () { if (e.dataset.t === "acao") return A.janelaAcao(null, $("#mP") && $("#mP").value !== "pedir" ? $("#mP").value : "", $("#mDia").value, carregar); tipo = e.dataset.t; pinta(); }; });
    $("#mOk").onclick = async function () {
      const d = $("#mDia").value, h = $("#mH").value, m = +$("#mM").value, tudo = tipo === "comp" && $("#mD").checked;
      if (!d) return aviso("Escolha a data.", true);
      if (!tudo && !h) return aviso("Escolha a hora.", true);
      if (pedindo()) { this.disabled = true; const foi = await pedir("agenda_pedir", { p_data: d, p_hora: h, p_min: m, p_fuso: A.fuso, p_assunto: $("#mA").value.trim() || null }, "Pedido enviado. " + A.prof + " vai confirmar."); this.disabled = false; if (foi) { sel = d; if (d < periodo()[0] || d > periodo()[1]) { ref = d; carregar(); } } return; }
      const rep = $("#mR") ? $("#mR").value : "1", passo = rep === "q4" ? 14 : 7, vezes = rep === "q4" ? 4 : +rep, datas = Array.from({ length: vezes }, function (_, k) { return A.soma(d, k * passo); }); let r;
      if (tipo === "reuniao") {
        const p = s ? s.perfil_id : $("#mP").value; if (!p) return aviso("Escolha com quem é.", true);
        const reg = { hora: h, duracao_min: m, fuso: A.fuso }; this.disabled = true;
        const cli = A.clientes.find(function (x) { return x.id === p; });
        r = s ? await supa().from("terapia_sessoes").update(Object.assign({ data: d }, reg)).eq("id", s.id) : await supa().from("terapia_sessoes").insert(datas.map(function (x) { return Object.assign({ perfil_id: p, data: x, situacao: "agendada", valor: cli && cli.valor != null ? cli.valor : null }, reg); }));
      } else {
        const t = $("#mT").value.trim(), lk = $("#mL").value.trim(), ate = $("#mAte").value || d;
        if (!t) return aviso("Escreva o título.", true);
        if (lk && !/^https:\/\/\S+$/.test(lk)) return aviso("O link precisa começar com https://", true);
        if (tudo && ate < d) return aviso("O último dia vem antes do primeiro.", true);
        const linha = function (x) { const i = tudo ? null : Fuso.instante(x, h, A.fuso); return { titulo: t, detalhes: $("#mO").value.trim() || null, link: lk || null, inicio: i ? i.toISOString() : null, fim: i ? new Date(i.getTime() + m * 6e4).toISOString() : null, dia: tudo ? x : null, ate: tudo ? A.soma(ate, A.dias(d, x)) : null }; };
        this.disabled = true;
        r = c ? await supa().from("agenda_compromissos").update(Object.assign(linha(d), c.google ? { editado: true } : {})).eq("id", c.id) : await supa().from("agenda_compromissos").insert(datas.map(linha));
      }
      this.disabled = false;
      if (r.error) return aviso("Não consegui salvar. Tente de novo.", true);
      A.fechar(); aviso(tipo === "comp" ? "Está na sua agenda." : "Marcado nas duas agendas."); sel = d; if (d < periodo()[0] || d > periodo()[1]) ref = d; carregar();
    };
  }

  /* o que existe tanto na página quanto na janela do dia */
  function noDia(e) {
    let x = e.target.closest("[data-i]"); if (x) { detalhe(itens[+x.dataset.i]); return true; }
    if ((x = e.target.closest("[data-ver]"))) { A.fechar(); ir("dia", x.dataset.ver); return true; }
    if (!(x = e.target.closest("[data-cria]"))) return false;
    const d = x.dataset.d, min = x.dataset.min;
    if (x.dataset.cria === "acao") A.janelaAcao(null, "", d, carregar); else marcar({ dia: d, min: min ? +min : null, tipo: x.dataset.cria === "comp" ? "comp" : null });
    return true;
  }
  A.$("#agDlg").addEventListener("click", noDia);
  raiz.addEventListener("click", async function (e) {
    const q = function (s) { return e.target.closest(s); }; let x;
    if (noDia(e)) return;
    if (q("[data-sinc]")) return janelaGoogle();
    if (q("[data-novo]")) return marcar({ dia: vista === "dia" ? ref : null });
    if ((x = q("[data-traz]"))) {
      x.disabled = true; x.textContent = "Trazendo..."; const r = await doGoogle("importar");
      if (!r.ok) { x.disabled = false; x.textContent = "Trazer agora"; return aviso("O Google não respondeu agora. Tente de novo em instantes.", true); }
      trouxe = true; try { localStorage.setItem("agTrouxe", "1"); } catch (er) {} aviso(r.novos ? r.novos + (r.novos === 1 ? " compromisso veio" : " compromissos vieram") + " do Google." : "Já estava tudo aqui."); return carregar();
    }
    if (q("[data-hoje]")) return ir(null, A.hoje());
    if ((x = q("[data-vista]"))) return ir(x.dataset.vista, vista === "mes" && sel.slice(0, 7) === ref.slice(0, 7) ? sel : null);
    if ((x = q("[data-filtro]"))) { const t = x.dataset.filtro; if (fora[t]) delete fora[t]; else fora[t] = 1; try { localStorage.setItem("agFora", JSON.stringify(Object.keys(fora))); } catch (er) {} return desenhar(); }
    if ((x = q("[data-vai]"))) {
      const n = +x.dataset.vai;
      if (vista === "mes") { const d = A.d(ref.slice(0, 8) + "01"); d.setUTCMonth(d.getUTCMonth() + n); const p = A.iso(d); return ir(null, p.slice(0, 7) === A.hoje().slice(0, 7) ? A.hoje() : p); }
      return ir(null, A.soma(ref, n * (vista === "dia" ? 1 : vista === "semana" ? 7 : 30)));
    }
    if (vista === "mes" && cel() && (x = q("[data-dia]"))) { const d = x.dataset.dia; return toques(d, function () { sel = d; if (sel.slice(0, 7) !== ref.slice(0, 7)) return ir(null, sel); desenhar(); }, function () { janelaCriar(d); }, true); }
    if ((x = q("[data-abre]")) || (x = q("[data-dia]"))) { const d = x.dataset.abre || x.dataset.dia; return toques(d, function () { janelaDia(d); }, function () { janelaCriar(d); }); }
    if ((x = q("[data-col]"))) { const m = Math.floor((e.clientY - x.getBoundingClientRect().top) / PX * 2) * 30, d = x.dataset.col, min = Math.max(0, Math.min(1410, m)); return toques(d, function () { marcar({ dia: d, min: min }); }, function () { janelaCriar(d, min); }); }
  });
  let largo = cel(); addEventListener("resize", function () { if (cel() !== largo) { largo = cel(); desenhar(); } });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && !A.$("#agDlg").open) carregar(); });
  AgendaAvisos.montar(A.$("#agAvisos"), { depois: carregar, fuso: function () { return A.fuso; } });
  carregar();
})();
