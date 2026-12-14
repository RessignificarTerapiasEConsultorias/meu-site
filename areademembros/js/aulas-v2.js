/* Aulas da mentoria · versão nova (Plano B do mapa-aulas.html), no visual Noite da Ressignificar.
   Mesmo endereço (aulas.html) e o mesmo jeito de pôr vídeo (Drive, YouTube ou Vimeo, sem mostrar o link) e capa vertical.
   Liberada para toda a turma em 04/12/2026 (PARA_TODOS = true). Aula sem vídeo aparece como "em breve".
   ?v1=1 abre a tela de antes. */
(function () {
  "use strict";
  var PARA_TODOS = true;

  var IC = {
    inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    dinheiro: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18"/><circle cx="16.5" cy="15" r="1.3"/><path d="M6 6l9-3 2 3"/>',
    ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    voltar: '<path d="M9 14l-5-5 5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    olho: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    modulo: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    plantao: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/>',
    material: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    tarefa: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 12.5l2 2 4-4"/>',
    comece: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    conectar: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    captar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    fechar: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    reter: '<path d="M3 17l5-5 4 3 8-8"/><path d="M15 7h5v5"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    turma: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>'
  };
  var ICS = ["comece", "conectar", "captar", "fechar", "reter", "dinheiro"];
  function ic(n) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || IC.modulo) + "</svg>"; }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }

  function usar(eu) {
    var q = new URLSearchParams(location.search);
    if (q.get("v1") === "1") return false;
    return PARA_TODOS || eu.papel === "master";
  }

  var eu, master, equipe, modulos = [], aulas = [], prog = {}, tarefas = {}, tarefasTurma = [], capaCache = {}, tema = "noite";

  /* ================= dados ================= */
  async function carregar() {
    var r = await Promise.all([
      supa().from("aulas_modulos").select("id,titulo,subtitulo,gancho,descricao,tarefa,capa_caminho,abre_em,tipo,ordem,ativo,criado_em").order("ordem", { ascending: true }),
      supa().from("aulas").select("id,modulo_id,titulo,gancho,descricao,drive_id,video_tipo,video_ref,formato,duracao_min,pdf_caminho,pdf_nome,capa_caminho,ordem,ativo,criado_em").order("ordem", { ascending: true }),
      supa().from("aulas_progresso").select("aula_id,segundos,percentual,metodo,concluida,ultima_vez").eq("perfil_id", eu.id),
      supa().from("aulas_tarefas").select("id,modulo_id,texto,resposta,enviado_em,respondido_em").eq("perfil_id", eu.id),
      master ? supa().rpc("aulas_tarefas_lista") : Promise.resolve({ data: [] })
    ]);
    if (r[0].error || r[1].error) toast("Não foi possível carregar as aulas. Atualize a página.", true);
    modulos = (r[0].data || []).slice().sort(function (a, b) { return a.ordem - b.ordem || (a.criado_em < b.criado_em ? -1 : 1); });
    aulas = r[1].data || [];
    prog = {}; (r[2].data || []).forEach(function (p) { prog[p.aula_id] = p; });
    tarefas = {}; (r[3].data || []).forEach(function (t) { tarefas[t.modulo_id] = t; });
    tarefasTurma = Array.isArray(r[4].data) ? r[4].data : [];
  }
  function numerados() { return modulos.filter(function (m) { return m.tipo !== "gravacoes"; }); }
  function gravacoes() { return modulos.find(function (m) { return m.tipo === "gravacoes"; }); }
  function numero(m) { return numerados().indexOf(m) + 1; }
  function mod(id) { return modulos.find(function (m) { return m.id === id; }); }
  function aulasDe(id) { return aulas.filter(function (a) { return a.modulo_id === id; }).sort(function (a, b) { return a.ordem - b.ordem || (a.criado_em < b.criado_em ? -1 : 1); }); }
  function hoje() { return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); }
  function aberto(m) { return !m.abre_em || m.abre_em <= hoje(); }
  function liberado(m) { return equipe || aberto(m); }
  function temVideo(a) { var t = a.video_tipo || "drive"; return t === "drive" ? !!(a.drive_id && /^[A-Za-z0-9_-]{10,100}$/.test(a.drive_id)) : !!a.video_ref; }
  function feita(a) { var p = prog[a.id]; return !!(p && (p.concluida || (p.metodo === "real" && p.percentual >= 90))); }
  function frac(a) {
    var p = prog[a.id]; if (!p) return 0; if (feita(a)) return 1;
    if (p.metodo === "real") return Math.min(1, (p.percentual || 0) / 100);
    if (a.duracao_min > 0) return Math.min(1, (p.segundos || 0) / (a.duracao_min * 60));
    return 0;
  }
  function pctMod(m) { var l = aulasDe(m.id); return l.length ? l.filter(feita).length / l.length : 0; }
  function cursoAulas() { var out = []; numerados().filter(liberado).forEach(function (m) { out = out.concat(aulasDe(m.id)); }); return out; }
  function progressoCurso() {
    var l = cursoAulas(), f = l.filter(feita).length;
    var min = l.reduce(function (s, a) { return s + (a.duracao_min > 0 ? frac(a) * a.duracao_min : 0); }, 0);
    return { feitas: f, total: l.length, p: l.length ? f / l.length : 0, min: min };
  }
  /* a próxima aula: a última que a pessoa abriu, se não terminou; senão, a seguinte não concluída */
  function proxima() {
    var l = cursoAulas().filter(temVideo), ult = null;
    l.forEach(function (a) { var p = prog[a.id]; if (p && p.ultima_vez && (!ult || p.ultima_vez > prog[ult.id].ultima_vez)) ult = a; });
    if (ult && !feita(ult)) return ult;
    if (ult) { var d = l.slice(l.indexOf(ult) + 1).find(function (a) { return !feita(a); }); if (d) return d; }
    return l.find(function (a) { return !feita(a); }) || null;
  }
  function seguinte(a) {
    var m = mod(a.modulo_id), l = aulasDe(m.id), i = l.indexOf(a);
    if (l[i + 1]) return l[i + 1];
    if (m.tipo === "gravacoes") return null;
    var ns = numerados(), j = ns.indexOf(m);
    for (var k = j + 1; k < ns.length; k++) { if (!liberado(ns[k])) return null; var la = aulasDe(ns[k].id); if (la.length) return la[0]; }
    return null;
  }
  function rotMod(m) { return m.tipo === "gravacoes" ? "Plantões e gravações" : "Módulo " + numero(m) + " · " + m.titulo; }
  function dataBR(d) { if (!d) return ""; var p = String(d).slice(0, 10).split("-"); return p[2] + "/" + p[1]; }
  function dataHoraBR(ts) { if (!ts) return ""; var d = new Date(ts); return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " às " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); }
  function diasDesde(ts) { return ts ? Math.floor((Date.now() - new Date(ts).getTime()) / 864e5) : null; }
  function primeiroNome() { return String(eu.nome_exibicao || eu.nome || "").trim().split(/\s+/)[0] || ""; }
  function plural(n, s, p) { return n + " " + (n === 1 ? s : p); }

  /* ================= capas (estáticas em img/aulas/ ou enviadas, com link assinado) ================= */
  function capaEstatica(c) { return /^(img\/|https?:\/\/|\/)/.test(c || ""); }
  function urlCapa(c) {
    if (!c) return Promise.resolve("");
    if (capaEstatica(c)) return Promise.resolve(c);
    if (capaCache[c]) return Promise.resolve(capaCache[c]);
    return supa().storage.from("aulas").createSignedUrl(c, 3600).then(function (r) { return r.data && r.data.signedUrl ? (capaCache[c] = r.data.signedUrl) : ""; }).catch(function () { return ""; });
  }
  function capaImg(c) {
    if (!c) return '<span class="av-sem">' + ic("play") + "</span>";
    return '<img class="av-capa" alt="" loading="lazy" data-capa="' + esc(c) + '"' + (capaEstatica(c) ? ' src="' + esc(c) + '"' : capaCache[c] ? ' src="' + esc(capaCache[c]) + '"' : "") + ">";
  }
  function miniImg(c) { return c ? '<img alt="" loading="lazy" data-capa="' + esc(c) + '"' + (capaEstatica(c) ? ' src="' + esc(c) + '"' : "") + ">" : '<span class="av-sem">' + ic("play") + "</span>"; }
  function preencherCapas(raiz) {
    raiz.querySelectorAll("img[data-capa]:not([src])").forEach(function (img) { urlCapa(img.dataset.capa).then(function (u) { if (u) img.src = u; }); });
    raiz.querySelectorAll("[data-capa-bg]").forEach(function (el) { urlCapa(el.dataset.capaBg).then(function (u) { if (u) el.style.setProperty("--capa", 'url("' + u.replace(/"/g, "%22") + '")'); }); });
  }

  /* ================= peças ================= */
  function anel(p, tam, esp, trilho) {
    var r = (tam - esp) / 2, C = 2 * Math.PI * r, c = tam / 2;
    return '<svg viewBox="0 0 ' + tam + " " + tam + '" aria-hidden="true"><circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + (trilho || "rgba(255,255,255,.2)") + '" stroke-width="' + esp + '"/>' +
      (p > 0 ? '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="url(#avOuro)" stroke-width="' + esp + '" stroke-linecap="round" stroke-dasharray="' + (C * Math.min(1, p)).toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(-90 ' + c + " " + c + ')"/>' : "") + "</svg>";
  }
  function temaHtml() { return '<div class="t-tema" role="group" aria-label="Tema"><span data-tema="dia" class="' + (tema === "dia" ? "at" : "") + '">☀<i> Dia</i></span><span data-tema="noite" class="' + (tema === "noite" ? "at" : "") + '">☾<i> Noite</i></span></div>'; }
  function posterModulo(m) {
    var n = numero(m), l = aulasDe(m.id), p = pctMod(m), fechado = !aberto(m) && !equipe, feitas = l.filter(feita).length;
    var pills = (!m.ativo ? '<span class="av-pill ras">rascunho</span>' : "") + (m.abre_em && !aberto(m) ? '<span class="av-pill">abre ' + dataBR(m.abre_em) + "</span>" : "");
    return '<a class="av-poster mod' + (fechado ? " fechado" : "") + '" href="#m=' + m.id + '">' + capaImg(m.capa_caminho) +
      '<span class="av-topo">' + pills + "</span>" +
      (fechado ? '<span class="av-cadeado">' + ic("cadeado") + "</span>" : (l.length ? '<span class="av-anel">' + anel(p, 46, 5) + "<b>" + Math.round(p * 100) + "%</b></span>" : "")) +
      '<span class="av-txt"><span class="av-num">' + (m.tipo === "gravacoes" ? "Ao vivo" : "Módulo " + n) + '</span><b class="av-t">' + esc(m.titulo) + "</b>" +
      (m.subtitulo ? '<i class="av-sub">' + esc(m.subtitulo) + "</i>" : "") + (m.gancho ? '<span class="av-g">' + esc(m.gancho) + "</span>" : "") +
      '<span class="av-meta">' + (fechado ? "Abre em " + dataBR(m.abre_em) : plural(l.length, "aula", "aulas") + (feitas ? " · " + feitas + " concluída" + (feitas > 1 ? "s" : "") : "")) + "</span></span></a>";
  }
  function posterAula(a, i, m, extra) {
    var f = feita(a), fr = frac(a), num = m.tipo === "gravacoes" ? "Gravação" : "Aula " + (i + 1);
    var meta = a.duracao_min ? Math.round(a.duracao_min) + " min" : (!temVideo(a) && equipe ? "sem vídeo ainda" : "");
    return '<a class="av-poster' + (f ? " feita" : "") + (extra || "") + '" href="#a=' + a.id + '">' + capaImg(a.capa_caminho || m.capa_caminho) +
      '<span class="av-topo"><span class="av-pill ouro">' + num + "</span>" + (!a.ativo ? '<span class="av-pill ras">rascunho</span>' : "") + (a.ativo && !temVideo(a) ? '<span class="av-pill">em breve</span>' : "") + "</span>" +
      (f ? '<span class="av-feita" title="Concluída">' + ic("check") + "</span>" : "") +
      '<span class="av-txt"><b class="av-t">' + esc(a.titulo) + "</b>" + (a.gancho ? '<span class="av-g">' + esc(a.gancho) + "</span>" : "") + (meta ? '<span class="av-meta">' + meta + "</span>" : "") + "</span>" +
      (fr > 0 && !f ? '<span class="av-barra"><i style="width:' + Math.round(fr * 100) + '%"></i></span>' : "") + "</a>";
  }

  /* ================= moldura ================= */
  function montarMoldura() {
    var raiz = document.createElement("div"); raiz.id = "av";
    raiz.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="avOuro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3DC9C"/><stop offset="1" stop-color="#B88E35"/></linearGradient></defs></svg>' +
      '<div class="t-app"><aside class="t-menu" id="avMenu" aria-label="Menu das aulas"></aside><div><header class="t-topo"><span id="avTopo">Minhas aulas</span><span id="avTopoTema"></span></header><main class="t-corpo" id="avCorpo" tabindex="-1"></main></div></div>' +
      '<nav class="t-barra" id="avBarra" aria-label="Navegação"></nav>' +
      '<div class="t-veu" id="avVeu" hidden><div class="t-janela" role="dialog" aria-modal="true" id="avJanela"></div></div>' +
      '<div class="t-toast" id="avToast" role="status" aria-live="polite" hidden></div>';
    document.body.appendChild(raiz);
    $("avVeu").addEventListener("click", function (e) { if (e.target.id === "avVeu" || e.target.closest("[data-fechar]")) fecharJanela(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("avVeu").hidden) fecharJanela(); });
    document.addEventListener("click", function (e) {
      var x = e.target.closest(".t-tema [data-tema]"); if (!x) return;
      tema = x.dataset.tema === "dia" ? "dia" : "noite"; TeraCores.salvarTema(tema); TeraCores.aplicar(null, tema);
      document.querySelectorAll(".t-tema [data-tema]").forEach(function (y) { y.classList.toggle("at", y.dataset.tema === tema); });
    });
    $("avBarra").addEventListener("click", function (e) { if (e.target.closest("[data-mais]")) { e.preventDefault(); abrirMais(); } });
    $("avCorpo").addEventListener("click", cliqueCorpo);
  }
  var toastTimer = null;
  function toast(msg, erro) {
    var t = $("avToast"); if (!t) { aviso(msg, erro); return; }
    t.textContent = msg; t.hidden = false; t.style.background = erro ? "#B3261E" : "";
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, erro ? 6000 : 3000);
  }
  function abrirJanela(titulo, corpo, pe) {
    $("avJanela").innerHTML = '<div class="t-jcab"><h2>' + esc(titulo) + '</h2><button class="x" type="button" data-fechar aria-label="Fechar">✕</button></div><div class="t-jcorpo">' + corpo + "</div>" + (pe ? '<div class="t-jpe">' + pe + "</div>" : "");
    $("avVeu").hidden = false; document.body.style.overflow = "hidden";
    var f = $("avJanela").querySelector("input,textarea,select"); if (f) setTimeout(function () { f.focus(); }, 30);
    preencherCapas($("avJanela"));
    return $("avJanela");
  }
  function fecharJanela() { $("avVeu").hidden = true; $("avJanela").innerHTML = ""; document.body.style.overflow = ""; }
  function voltarHref() { return (typeof PAINEL_DO_PAPEL !== "undefined" && PAINEL_DO_PAPEL[eu.papel]) || "index.html"; }
  function pendentes() { return tarefasTurma.filter(function (t) { return !t.resposta; }).length; }

  function menuHtml(at) {
    var c = progressoCurso(), h = '<div class="t-marca"><span class="av-10x"><img src="img/logo.png" alt=""></span>Minhas aulas</div>';
    h += '<a class="t-item' + (at === "inicio" ? " at" : "") + '" href="#inicio"><span class="i">' + ic("inicio") + "</span><span>Início</span>" + (c.total ? '<em class="o">' + Math.round(c.p * 100) + "%</em>" : "") + "</a>";
    h += '<div class="t-grupo">Módulos</div>';
    numerados().forEach(function (m) {
      var n = numero(m), l = aulasDe(m.id), p = pctMod(m), fech = !aberto(m) && !equipe;
      var fim = fech ? "<em>" + dataBR(m.abre_em) + "</em>" : (l.length && p === 1 ? '<em class="ok">✓</em>' : (l.length && p > 0 ? '<em class="o">' + Math.round(p * 100) + "%</em>" : ""));
      h += '<a class="t-item' + (at === "m" + m.id ? " at" : "") + (fech ? " fechado" : "") + '" href="#m=' + m.id + '"><span class="i">' + ic(ICS[n - 1] || "modulo") + "</span><span>" + n + " · " + esc(m.titulo) + "</span>" + fim + "</a>";
    });
    h += '<div class="t-grupo">Mais</div>';
    var g = gravacoes();
    if (g) h += '<a class="t-item' + (at === "m" + g.id ? " at" : "") + '" href="#m=' + g.id + '"><span class="i">' + ic("plantao") + "</span><span>Plantões e gravações</span>" + (aulasDe(g.id).length ? '<em class="o">' + aulasDe(g.id).length + "</em>" : "") + "</a>";
    h += '<a class="t-item' + (at === "materiais" ? " at" : "") + '" href="#materiais"><span class="i">' + ic("material") + "</span><span>Materiais</span></a>";
    if (master) h += '<a class="t-item' + (at === "gerenciar" ? " at" : "") + '" href="#gerenciar"><span class="i">' + ic("ajustes") + "</span><span>Gerenciar</span>" + (pendentes() ? '<em class="o">' + pendentes() + "</em>" : "") + "</a>";
    h += '<div class="av-rodape"><a class="t-item" href="' + voltarHref() + '"><span class="i">' + ic("voltar") + "</span><span>Voltar ao painel</span></a>" + temaHtml() + "</div>";
    return h;
  }
  function barraHtml(at) {
    var prox = proxima(), g = gravacoes();
    function it(k, href, i, t) { return '<a class="' + (at === k ? "at" : "") + '" href="' + href + '"><span class="i">' + ic(i) + "</span>" + t + "</a>"; }
    return it("inicio", "#inicio", "inicio", "Início") + it("modulos", "#modulos", "modulo", "Módulos") +
      '<a class="av-play" href="' + (prox ? "#a=" + prox.id : "#inicio") + '"><b>' + ic("play") + "</b>Continuar</a>" +
      it("gravacoes", g ? "#m=" + g.id : "#inicio", "plantao", "Gravações") + '<a href="#" data-mais><span class="i">' + ic("menu") + "</span>Mais</a>";
  }
  function abrirMais() {
    var h = '<div class="av-mais">';
    h += '<a class="t-item" href="#materiais" data-fechar><span class="i">' + ic("material") + "</span><span>Materiais</span></a>";
    if (master) h += '<a class="t-item" href="#gerenciar" data-fechar><span class="i">' + ic("ajustes") + "</span><span>Gerenciar</span>" + (pendentes() ? '<em class="o">' + pendentes() + "</em>" : "") + "</a>";
    h += '<a class="t-item" href="' + voltarHref() + '"><span class="i">' + ic("voltar") + "</span><span>Voltar ao painel</span></a>";
    h += '<div style="margin:12px 4px 0">' + temaHtml() + "</div></div>";
    abrirJanela("Mais", h);
  }
  function topo(t) { $("avTopo").textContent = t; }
  function corpo(h) { var c = $("avCorpo"); c.innerHTML = h; preencherCapas(c); }

  /* ================= rotas ================= */
  function rota() {
    pararProgresso();
    if (!$("avVeu").hidden) fecharJanela();
    var h = decodeURIComponent(location.hash.slice(1)), i = h.indexOf("="), k = i > -1 ? h.slice(0, i) : h, v = i > -1 ? h.slice(i + 1) : "";
    var at = "inicio", bar = "inicio", m, a;
    if (k === "m" && (m = mod(v))) { telaModulo(m); at = "m" + m.id; bar = m.tipo === "gravacoes" ? "gravacoes" : "modulos"; }
    else if (k === "a" && (a = aulas.find(function (x) { return x.id === v; }))) { telaAula(a); at = "m" + a.modulo_id; bar = mod(a.modulo_id).tipo === "gravacoes" ? "gravacoes" : "modulos"; }
    else if (k === "modulos") { telaModulos(); at = "inicio"; bar = "modulos"; }
    else if (k === "materiais") { telaMateriais(); at = "materiais"; bar = ""; }
    else if (k === "gerenciar" && master) { telaGerenciar(v || "modulos"); at = "gerenciar"; bar = ""; }
    else telaInicio();
    $("avMenu").innerHTML = menuHtml(at);
    $("avBarra").innerHTML = barraHtml(bar);
    $("avTopoTema").innerHTML = temaHtml();
    if (k !== "gerenciar" || !v) window.scrollTo(0, 0);
  }
  function redesenhar() { var y = window.scrollY; rota(); window.scrollTo(0, y); }

  /* ================= telas da aluna ================= */
  function avisoProva() {
    if (PARA_TODOS || !master) return "";
    return '<div class="av-prova">' + ic("olho") + '<span><b>Prova visual: só você vê esta versão.</b> A turma continua vendo a tela de hoje até você dizer “pode liberar”.</span><a class="av-link" href="?v1=1">Ver como está hoje →</a></div>';
  }
  function frase(p) {
    if (p === 0) return "Comece pelo módulo 1: em poucos minutos você já usa o sistema.";
    if (p < 0.5) return "Bom ritmo. Uma aula por dia e você chega ao fim antes do que imagina.";
    if (p < 1) return "Falta pouco. Siga até o fim.";
    return "Você concluiu o método inteiro. Parabéns!";
  }
  function continuarHtml(a) {
    var m = mod(a.modulo_id), l = aulasDe(m.id), i = l.indexOf(a), fr = frac(a), c = a.capa_caminho || m.capa_caminho;
    return '<section class="av-cont" data-capa-bg="' + esc(c || "") + '"><a class="av-mini" href="#a=' + a.id + '" aria-label="' + esc(a.titulo) + '">' + miniImg(c) + "</a><div>" +
      '<span class="k-sobre">' + (fr > 0 ? "Continue de onde parou" : "Sua próxima aula") + '</span><span class="av-onde">' + esc(rotMod(m)) + " · Aula " + (i + 1) + " de " + l.length + "</span>" +
      "<h2>" + esc(a.titulo) + "</h2>" + (a.gancho ? '<p class="av-gancho">' + esc(a.gancho) + "</p>" : "") +
      (fr > 0 ? '<div class="k-prog"><i style="width:' + Math.round(fr * 100) + '%"></i></div>' : "") +
      '<a class="t-btn" href="#a=' + a.id + '">' + ic("play") + " " + (fr > 0 ? "Continuar" : "Assistir agora") + "</a></div></section>";
  }
  function telaInicio() {
    topo("Minhas aulas");
    var c = progressoCurso(), prox = proxima(), ns = numerados();
    var modsFeitos = ns.filter(function (m) { var l = aulasDe(m.id); return l.length && l.every(feita); }).length;
    var comTarefa = ns.filter(function (m) { return m.tarefa && liberado(m); }), entregues = comTarefa.filter(function (m) { return tarefas[m.id]; }).length;
    var h = avisoProva();
    h += '<header class="av-cab"><div><span class="k-sobre">Método Gestão Ressignificar Terapeuta · Turma fundadora</span><h1>Olá' + (primeiroNome() ? ", " + esc(primeiroNome()) : "") + "</h1><p>" +
      (c.total ? "Você concluiu <b>" + c.feitas + " de " + c.total + "</b> aulas. " + frase(c.p) : "As aulas aparecem aqui assim que forem publicadas.") + "</p></div>" +
      '<div class="av-anel-g">' + anel(c.p, 118, 11, "var(--t-linha)") + "<div><b>" + Math.round(c.p * 100) + "%</b><small>do curso</small></div></div></header>";
    if (prox) h += continuarHtml(prox);
    else if (c.total && c.feitas >= c.total) h += '<section class="av-cont"><span class="av-mini"><span class="av-sem">' + ic("check") + '</span></span><div><span class="k-sobre">Tudo concluído</span><h2>Você assistiu a todas as aulas abertas.</h2><p class="av-apoio">Quando um módulo novo abrir, ele aparece aqui.</p></div></section>';
    else if (c.total) h += '<section class="av-cont"><span class="av-mini"><span class="av-sem">' + ic("plantao") + '</span></span><div><span class="k-sobre">Em breve</span><h2>Você está em dia com as aulas que já estão no ar.</h2><p class="av-apoio">As próximas aparecem aqui assim que o vídeo entrar. Enquanto isso, faça a tarefa do módulo.</p></div></section>';
    h += '<div class="t-kpis"><div class="t-kpi"><small>Aulas concluídas</small><b>' + c.feitas + "</b><span class=\"av-apoio\">de " + c.total + "</span></div>" +
      '<div class="t-kpi"><small>Minutos assistidos</small><b>' + Math.round(c.min) + '</b><span class="av-apoio">pelo tempo de cada vídeo</span></div>' +
      '<div class="t-kpi"><small>Módulos concluídos</small><b>' + modsFeitos + '</b><span class="av-apoio">de ' + ns.length + "</span></div>" +
      '<div class="t-kpi"><small>Tarefas entregues</small><b>' + entregues + '</b><span class="av-apoio">de ' + comTarefa.length + "</span></div></div>";
    h += '<div class="t-secao"><h2>Módulos do método</h2><span class="av-apoio">Toque em um módulo para ver as aulas</span></div><div class="av-posters mods">' + ns.map(posterModulo).join("") + "</div>";
    var g = gravacoes();
    if (g && (aulasDe(g.id).length || equipe)) {
      var lg = aulasDe(g.id);
      h += '<div class="t-secao"><h2>Plantões e gravações</h2><a class="av-link" href="#m=' + g.id + '">Ver todas →</a></div>' +
        (lg.length ? '<div class="av-posters">' + lg.slice().reverse().slice(0, 6).map(function (a) { return posterAula(a, lg.indexOf(a), g); }).join("") + "</div>" : '<p class="av-apoio">As gravações dos plantões de quinta aparecem aqui.</p>');
    }
    corpo(h);
  }
  function telaModulos() {
    topo("Módulos");
    corpo('<header class="av-cab"><div><span class="k-sobre">Método Gestão Ressignificar Terapeuta</span><h1>Módulos</h1><p>' + plural(numerados().length, "módulo", "módulos") + ", na ordem do método.</p></div></header>" +
      '<div class="av-posters mods">' + numerados().map(posterModulo).join("") + "</div>");
  }
  function tarefaHtml(m) {
    var t = tarefas[m.id], h = '<p class="av-enunciado">' + esc(m.tarefa) + "</p>";
    if (t && t.resposta) {
      h += '<span class="k-sobre">Você enviou em ' + dataHoraBR(t.enviado_em) + '</span><div class="av-entregue">' + esc(t.texto) + '</div><div class="av-retorno"><b>Retorno do Mauricio</b>' + esc(t.resposta) + "</div>";
    } else {
      if (t) h += '<p><span class="t-selo atencao">Enviada em ' + dataBR(t.enviado_em) + " · aguardando o retorno do Mauricio</span></p>";
      h += '<textarea data-tarefa-txt="' + m.id + '" maxlength="4000" placeholder="Escreva aqui ou cole um link" aria-label="Sua entrega">' + (t ? esc(t.texto) : "") + "</textarea>" +
        '<div class="av-acoes"><button class="t-btn mini" type="button" data-tarefa-enviar="' + m.id + '">' + (t ? "Atualizar a minha entrega" : "Enviar a tarefa") + '</button><span class="av-apoio">Sem nota e sem prova: o Mauricio responde aqui.</span></div>';
    }
    return h;
  }
  function materiaisHtml(l, vazio) {
    var com = l.filter(function (a) { return a.pdf_caminho; });
    if (!com.length) return '<p class="av-apoio">' + (vazio || "Os PDFs de apoio das aulas aparecem aqui.") + "</p>";
    return com.map(function (a) {
      return '<div class="av-mat"><span class="ico">' + ic("material") + "</span><div><b>" + esc(a.pdf_nome || "material.pdf") + "</b><small>" + esc(a.titulo) + '</small></div><button class="t-btn sec mini" type="button" data-pdf="' + a.id + '">Baixar</button></div>';
    }).join("");
  }
  function telaModulo(m) {
    var l = aulasDe(m.id), p = pctMod(m), feitas = l.filter(feita).length, lib = liberado(m), prox = l.find(function (a) { return !feita(a); }) || l[0];
    topo(m.tipo === "gravacoes" ? "Gravações" : "Módulo " + numero(m));
    var h = '<a class="av-voltar" href="#inicio">← Minhas aulas</a>';
    h += '<section class="av-mhero" data-capa-bg="' + esc(m.capa_caminho || "") + '"><div class="av-mhero-capa"><span class="av-mini">' + miniImg(m.capa_caminho) + "</span></div><div>" +
      '<span class="k-sobre">' + (m.tipo === "gravacoes" ? "Ao vivo" : "Módulo " + numero(m)) + " · " + plural(l.length, "aula", "aulas") + (!m.ativo ? " · rascunho" : "") + (m.abre_em ? " · abre " + dataBR(m.abre_em) : "") + "</span>" +
      "<h1>" + esc(m.titulo) + "</h1>" + (m.subtitulo ? '<p class="av-sub">' + esc(m.subtitulo) + "</p>" : "") +
      (m.gancho ? '<p class="av-gancho">' + esc(m.gancho) + "</p>" : "") + (m.descricao ? '<p class="av-desc">' + esc(m.descricao) + "</p>" : "");
    if (!lib) h += '<div class="av-trava">' + ic("cadeado") + " Este módulo abre em <b>" + dataBR(m.abre_em) + "</b>. Enquanto isso, siga nos módulos abertos.</div>";
    else h += '<div class="av-mhero-pe">' + (l.length ? '<span class="av-anel-m">' + anel(p, 58, 6) + "<b>" + Math.round(p * 100) + "%</b></span><span>" + feitas + " de " + l.length + " concluídas</span>" : "") +
      (prox ? '<a class="t-btn" href="#a=' + prox.id + '">' + ic("play") + " " + (feitas ? (feitas === l.length ? "Rever" : "Continuar") : "Começar") + "</a>" : "") +
      (master ? '<button class="t-btn sec mini" type="button" data-editar-mod="' + m.id + '">Editar módulo</button>' : "") + "</div>";
    h += "</div></section>";
    if (lib) {
      h += '<div class="t-secao"><h2>' + (m.tipo === "gravacoes" ? "Gravações" : "Aulas") + "</h2>" + (master ? '<button class="t-btn sec mini" type="button" data-nova-aula="' + m.id + '">' + ic("mais") + " Nova aula</button>" : "") + "</div>" +
        (l.length ? '<div class="av-posters">' + l.map(function (a, i) { return posterAula(a, i, m); }).join("") + "</div>" : '<p class="av-vazio">Nenhuma aula publicada ainda.</p>');
      h += '<div class="t-grade2">' + (m.tarefa ? '<section class="t-cartao av-tarefa"><h3>Tarefa do módulo</h3>' + tarefaHtml(m) + "</section>" : "") +
        '<section class="t-cartao"><h3>Materiais do módulo</h3>' + materiaisHtml(l) + "</section></div>";
    }
    corpo(h);
  }
  function telaMateriais() {
    topo("Materiais");
    var h = '<header class="av-cab"><div><span class="k-sobre">Método Gestão Ressignificar Terapeuta</span><h1>Materiais</h1><p>Todos os PDFs de apoio, por módulo.</p></div></header>', algum = false;
    modulos.filter(liberado).forEach(function (m) {
      var l = aulasDe(m.id).filter(function (a) { return a.pdf_caminho; }); if (!l.length) return; algum = true;
      h += '<section class="t-cartao" style="margin-bottom:14px"><h3>' + esc(rotMod(m)) + "</h3>" + materiaisHtml(l) + "</section>";
    });
    if (!algum) h += '<section class="t-cartao"><p class="av-vazio">Ainda não há materiais. Quando uma aula tiver PDF de apoio, ele aparece aqui.</p></section>';
    corpo(h);
  }
  function telaAula(a) {
    var m = mod(a.modulo_id), l = aulasDe(m.id), i = l.indexOf(a), feitas = l.filter(feita).length;
    topo(m.tipo === "gravacoes" ? "Gravação" : "Aula " + (i + 1) + " de " + l.length);
    var h = '<nav class="av-trilha" aria-label="Onde você está"><a href="#inicio">Minhas aulas</a>›<a href="#m=' + m.id + '">' + esc(rotMod(m)) + "</a>›<span>" + (m.tipo === "gravacoes" ? "Gravação" : "Aula " + (i + 1) + " de " + l.length) + "</span></nav>";
    h += '<div class="av-aula"><div><div id="avPlayer"></div>' +
      "<h1>" + esc(a.titulo) + (!a.ativo ? ' <span class="t-selo neutro" style="vertical-align:middle">rascunho</span>' : "") + "</h1>" + (a.gancho ? '<p class="av-gancho">' + esc(a.gancho) + "</p>" : "") +
      '<div class="av-acoes" id="avAcoes"></div>' +
      '<div class="t-abas" role="tablist"><button class="t-aba at" type="button" data-aba="sobre">Sobre a aula</button><button class="t-aba" type="button" data-aba="material">Material</button>' +
      (m.tarefa ? '<button class="t-aba" type="button" data-aba="tarefa">Tarefa do módulo</button>' : "") + "</div>" +
      '<section class="t-cartao av-abas-corpo" id="avAbaCorpo"></section></div>' +
      '<aside class="av-lado"><h3>' + esc(m.titulo) + '</h3><span class="av-apoio">' + feitas + " de " + l.length + " concluídas</span>" +
      l.map(function (x, j) {
        return '<a class="av-li' + (x.id === a.id ? " at" : "") + '" href="#a=' + x.id + '"><span class="av-mini">' + miniImg(x.capa_caminho || m.capa_caminho) + "</span><span><b>" + esc(x.titulo) + "</b><small>" +
          (m.tipo === "gravacoes" ? "Gravação" : "Aula " + (j + 1)) + (x.duracao_min ? " · " + Math.round(x.duracao_min) + " min" : "") + "</small></span>" +
          '<span class="st' + (feita(x) ? " ok" : "") + '">' + (feita(x) ? ic("check") : j + 1) + "</span></a>";
      }).join("") + "</aside></div>";
    corpo(h);
    montarPlayer(a, m);
    desenharAcoes(a);
    mostrarAba(a, m, "sobre");
  }
  function desenharAcoes(a) {
    var prox = seguinte(a), f = feita(a);
    var podeConcluir = equipe || temVideo(a);
    $("avAcoes").innerHTML = (f ? '<span class="t-selo ok">' + ic("check") + ' Aula concluída</span><button class="av-desfazer" type="button" data-desconcluir="' + a.id + '">desmarcar</button>'
      : podeConcluir ? '<button class="t-btn" type="button" data-concluir="' + a.id + '">' + ic("check") + " Concluí esta aula</button>" : "") +
      (prox ? '<a class="t-btn sec" href="#a=' + prox.id + '">Próxima aula →</a>' : "") +
      (master ? '<button class="t-btn sec mini" type="button" data-editar-aula="' + a.id + '">Editar aula</button>' : "");
  }
  function mostrarAba(a, m, qual) {
    document.querySelectorAll("#avCorpo .t-aba").forEach(function (b) { b.classList.toggle("at", b.dataset.aba === qual); });
    var h = "";
    if (qual === "sobre") h = (a.descricao ? "<p>" + esc(a.descricao) + "</p>" : '<p class="av-apoio">O Mauricio ainda não escreveu o resumo desta aula.</p>') +
      (a.duracao_min ? '<p class="av-apoio">Duração: ' + Math.round(a.duracao_min) + " min</p>" : "");
    else if (qual === "material") h = materiaisHtml([a], "Esta aula não tem material de apoio.");
    else if (qual === "tarefa") h = tarefaHtml(m);
    $("avAbaCorpo").innerHTML = h;
    $("avAbaCorpo").dataset.aula = a.id;
  }

  /* ---------- player (o mesmo da tela de antes: Drive, YouTube ou Vimeo, sem mostrar o link) ---------- */
  var progressoTimer = null, progressoAcumulado = 0, ytPlayer = null, apiYouTube = null, apiVimeo = null;
  function pararProgresso() {
    if (progressoTimer) { clearInterval(progressoTimer); progressoTimer = null; }
    if (ytPlayer) { try { ytPlayer.destroy(); } catch (e) {} ytPlayer = null; }
  }
  function registrar(aulaId, seg, pctv, metodo) {
    supa().rpc("aulas_progresso_registrar", { p_aula: aulaId, p_segundos: Math.round(seg) || 0, p_percentual: pctv, p_metodo: metodo }).then(function () {
      var p = prog[aulaId] || (prog[aulaId] = { aula_id: aulaId, segundos: 0, percentual: null, metodo: metodo, concluida: false });
      p.segundos = Math.max(p.segundos || 0, Math.round(seg) || 0); p.metodo = metodo; p.ultima_vez = new Date().toISOString();
      if (metodo === "real") p.percentual = Math.max(p.percentual || 0, pctv || 0);
    }).catch(function () {});
  }
  function carregarYouTube() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (apiYouTube) return apiYouTube;
    apiYouTube = new Promise(function (ok) { window.onYouTubeIframeAPIReady = ok; var s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(s); });
    return apiYouTube;
  }
  function carregarVimeo() {
    if (window.Vimeo && window.Vimeo.Player) return Promise.resolve();
    if (apiVimeo) return apiVimeo;
    apiVimeo = new Promise(function (ok) { var s = document.createElement("script"); s.src = "https://player.vimeo.com/api/player.js"; s.onload = ok; document.head.appendChild(s); });
    return apiVimeo;
  }
  function montarPlayer(a, m) {
    var box = $("avPlayer"), tipo = a.video_tipo || "drive";
    if (!temVideo(a)) {
      var c = a.capa_caminho || m.capa_caminho;
      box.innerHTML = '<div class="av-sem-video" data-capa-bg="' + esc(c || "") + '">' + ic("plantao") + "<b>" + (equipe ? "Esta aula ainda não tem vídeo" : "O vídeo desta aula chega em breve") + "</b><small>" +
        (master ? "Coloque o link do Drive, do YouTube ou do Vimeo em “Editar aula”. A capa e o gancho já aparecem para a turma quando você publicar." : "Ele aparece aqui assim que entrar no ar. Enquanto isso, leia o resumo e veja a tarefa do módulo.") + "</small>" +
        (master ? '<button class="t-btn mini" type="button" data-editar-aula="' + a.id + '">Colocar o vídeo</button>' : "") + "</div>";
      preencherCapas(box); return;
    }
    var caixa = document.createElement("div"); caixa.className = "av-player" + (a.formato === "vertical" ? " vertical" : "");
    var f = document.createElement("iframe");
    f.title = a.titulo; f.referrerPolicy = "no-referrer"; f.allowFullscreen = true;
    if (tipo === "drive") {
      f.src = "https://drive.google.com/file/d/" + a.drive_id + "/preview"; f.allow = "autoplay; fullscreen";
      f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox");
    } else if (tipo === "youtube") {
      f.src = "https://www.youtube.com/embed/" + a.video_ref + "?enablejsapi=1&rel=0&modestbranding=1"; f.allow = "autoplay; encrypted-media; fullscreen";
    } else {
      f.src = "https://player.vimeo.com/video/" + a.video_ref + "?title=0&byline=0&portrait=0"; f.allow = "autoplay; fullscreen; picture-in-picture";
    }
    var bloqueio = document.createElement("div"); bloqueio.className = "av-bloqueio"; bloqueio.setAttribute("aria-hidden", "true");
    caixa.appendChild(f); caixa.appendChild(bloqueio);
    caixa.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    box.innerHTML = ""; box.appendChild(caixa);
    if (tipo === "drive") {
      progressoAcumulado = (prog[a.id] && prog[a.id].segundos) || 0;
      progressoTimer = setInterval(function () { if (document.visibilityState === "visible" && document.hasFocus()) { progressoAcumulado += 5; registrar(a.id, progressoAcumulado, null, "aproximado"); } }, 5000);
    } else if (tipo === "youtube") {
      carregarYouTube().then(function () {
        if (!document.body.contains(f)) return;
        ytPlayer = new YT.Player(f, { events: { onReady: function () {
          progressoTimer = setInterval(function () { try { var d = ytPlayer.getDuration(), t = ytPlayer.getCurrentTime(); if (d > 0) registrar(a.id, t, Math.min(100, t / d * 100), "real"); } catch (e) {} }, 5000);
        }, onStateChange: function (ev) { if (ev.data === YT.PlayerState.ENDED) { try { registrar(a.id, ytPlayer.getDuration(), 100, "real"); } catch (e) {} } } } });
      });
    } else {
      carregarVimeo().then(function () {
        if (!document.body.contains(f)) return;
        var vp = new Vimeo.Player(f), ult = 0;
        vp.on("timeupdate", function (d) { var t = Date.now(); if (t - ult < 5000) return; ult = t; registrar(a.id, d.seconds, Math.min(100, d.percent * 100), "real"); });
        vp.on("ended", function () { registrar(a.id, 0, 100, "real"); });
      });
    }
  }

  /* ---------- ações da aluna ---------- */
  async function concluir(id, sim) {
    var a = aulas.find(function (x) { return x.id === id; }); if (!a) return;
    var r = await supa().rpc("aulas_concluir", { p_aula: id, p_concluida: sim });
    if (r.error || !r.data || !r.data.ok) { toast("Não foi possível marcar agora. Tente de novo.", true); return; }
    var p = prog[id] || (prog[id] = { aula_id: id, segundos: 0, percentual: null, metodo: "aproximado" });
    p.concluida = sim; p.ultima_vez = new Date().toISOString();
    if (!sim) { if (p.metodo === "real" && p.percentual >= 90) p.percentual = 89; redesenhar(); return; }
    var m = mod(a.modulo_id), fimMod = aulasDe(m.id).every(feita), prox = seguinte(a);
    toast(fimMod && m.tipo !== "gravacoes" ? "Módulo concluído! Parabéns." : "Aula concluída ✓");
    if (prox) setTimeout(function () { location.hash = "#a=" + prox.id; }, 650);
    else redesenhar();
  }
  async function enviarTarefa(mid, botao) {
    var ta = document.querySelector('[data-tarefa-txt="' + mid + '"]'), txt = ta ? ta.value.trim() : "";
    if (!txt) { toast("Escreva a sua entrega antes de enviar.", true); return; }
    botao.disabled = true;
    try {
      var r = await supa().rpc("aulas_tarefa_enviar", { p_modulo: mid, p_texto: txt });
      if (r.error || !r.data || !r.data.ok) throw new Error(r.data && r.data.erro === "ja_respondida" ? "Esta tarefa já tem o retorno do Mauricio." : "Não foi possível enviar agora.");
      tarefas[mid] = Object.assign(tarefas[mid] || {}, { modulo_id: mid, texto: txt, enviado_em: new Date().toISOString() });
      if (master) { var rl = await supa().rpc("aulas_tarefas_lista"); tarefasTurma = Array.isArray(rl.data) ? rl.data : tarefasTurma; }
      toast("Tarefa enviada. O Mauricio responde por aqui."); redesenhar();
    } catch (e) { toast(e.message, true); botao.disabled = false; }
  }
  async function baixarPdf(id, botao) {
    var a = aulas.find(function (x) { return x.id === id; }); if (!a || !a.pdf_caminho) return;
    botao.disabled = true;
    try {
      var r = await supa().storage.from("aulas").createSignedUrl(a.pdf_caminho, 120, { download: a.pdf_nome || "material.pdf" });
      if (r.error || !r.data) throw new Error("Não foi possível abrir o material agora.");
      window.open(r.data.signedUrl, "_blank", "noopener");
    } catch (e) { toast(e.message, true); } finally { botao.disabled = false; }
  }
  function cliqueCorpo(e) {
    var b;
    if ((b = e.target.closest("[data-concluir]"))) { b.disabled = true; concluir(b.dataset.concluir, true); return; }
    if ((b = e.target.closest("[data-desconcluir]"))) { concluir(b.dataset.desconcluir, false); return; }
    if ((b = e.target.closest("[data-tarefa-enviar]"))) { enviarTarefa(b.dataset.tarefaEnviar, b); return; }
    if ((b = e.target.closest("[data-pdf]"))) { baixarPdf(b.dataset.pdf, b); return; }
    if ((b = e.target.closest(".t-aba[data-aba]")) && $("avAbaCorpo")) { var a = aulas.find(function (x) { return x.id === $("avAbaCorpo").dataset.aula; }); if (a) mostrarAba(a, mod(a.modulo_id), b.dataset.aba); return; }
    if (!master) return;
    if ((b = e.target.closest("[data-editar-mod]"))) { formModulo(mod(b.dataset.editarMod)); return; }
    if ((b = e.target.closest("[data-novo-mod]"))) { formModulo(null); return; }
    if ((b = e.target.closest("[data-editar-aula]"))) { var x = aulas.find(function (y) { return y.id === b.dataset.editarAula; }); formAula(x, x.modulo_id); return; }
    if ((b = e.target.closest("[data-nova-aula]"))) { formAula(null, b.dataset.novaAula); return; }
    if ((b = e.target.closest("[data-mover]"))) { var pr = b.dataset.mover.split(":"); mover(pr[0], pr[1], +pr[2]); return; }
    if ((b = e.target.closest("[data-excluir-mod]"))) { excluirModulo(mod(b.dataset.excluirMod)); return; }
    if ((b = e.target.closest("[data-excluir-aula]"))) { excluirAula(aulas.find(function (y) { return y.id === b.dataset.excluirAula; })); return; }
    if ((b = e.target.closest("[data-responder]"))) { responder(b.dataset.responder, b); return; }
  }

  /* ================= gerenciar (só o master) ================= */
  function telaGerenciar(sub) {
    topo("Gerenciar");
    var pend = pendentes();
    var h = '<header class="av-cab"><div><span class="k-sobre">Só você vê</span><h1>Gerenciar aulas</h1><p>Módulos e aulas, quem está na turma e as tarefas para responder.</p></div></header>' +
      '<div class="t-abas" role="tablist"><a class="t-aba' + (sub === "modulos" ? " at" : "") + '" href="#gerenciar=modulos">Módulos e aulas</a><a class="t-aba' + (sub === "turma" ? " at" : "") + '" href="#gerenciar=turma">Turma</a>' +
      '<a class="t-aba' + (sub === "tarefas" ? " at" : "") + '" href="#gerenciar=tarefas">Tarefas' + (pend ? " (" + pend + ")" : "") + "</a></div>" +
      '<section class="t-cartao av-abas-corpo" id="avGer"><p class="av-vazio">Carregando...</p></section>';
    corpo(h);
    if (sub === "turma") gerTurma(); else if (sub === "tarefas") gerTarefas(); else gerModulos();
  }
  function rotTipo(a) { return { drive: "Drive", youtube: "YouTube", vimeo: "Vimeo" }[a.video_tipo || "drive"]; }
  function gerModulos() {
    var h = '<div class="av-acoes" style="margin:0 0 14px"><button class="t-btn mini" type="button" data-novo-mod>' + ic("mais") + ' Novo módulo</button><span class="av-apoio">O que está em rascunho só você vê. As capas são sempre na vertical (2:3).</span></div>';
    modulos.forEach(function (m, i) {
      var l = aulasDe(m.id), sem = l.filter(function (a) { return !temVideo(a); }).length;
      h += '<div class="av-gm"><span class="av-mini">' + miniImg(m.capa_caminho) + "</span><div><h3>" + (m.tipo === "gravacoes" ? "" : numero(m) + " · ") + esc(m.titulo) + "</h3>" +
        '<span class="av-apoio">' + (m.ativo ? '<span class="t-selo ok">publicado</span>' : '<span class="t-selo neutro">rascunho</span>') + (m.abre_em ? ' <span class="t-selo ve">abre ' + dataBR(m.abre_em) + "</span>" : "") +
        " " + plural(l.length, "aula", "aulas") + (sem ? " · " + sem + " sem vídeo" : "") + (m.tarefa ? " · com tarefa" : "") + "</span>" +
        (m.gancho ? '<span class="av-apoio"><i>“' + esc(m.gancho) + "”</i></span>" : "") +
        '<div class="av-gbts"><button class="t-btn sec mini icone" type="button" data-mover="aulas_modulos:' + m.id + ':-1" aria-label="Subir módulo"' + (i === 0 ? " disabled" : "") + ">↑</button>" +
        '<button class="t-btn sec mini icone" type="button" data-mover="aulas_modulos:' + m.id + ':1" aria-label="Descer módulo"' + (i === modulos.length - 1 ? " disabled" : "") + ">↓</button>" +
        '<a class="t-btn sec mini" href="#m=' + m.id + '">Ver</a><button class="t-btn sec mini" type="button" data-editar-mod="' + m.id + '">Editar módulo</button>' +
        '<button class="t-btn mini" type="button" data-nova-aula="' + m.id + '">' + ic("mais") + ' Aula</button><button class="t-btn perigo mini" type="button" data-excluir-mod="' + m.id + '">Excluir</button></div></div>' +
        '<div class="av-gaulas">' + l.map(function (a, j) {
          return '<div class="av-ga"><span class="av-mini">' + miniImg(a.capa_caminho || m.capa_caminho) + "</span><div><b>" + (j + 1) + ". " + esc(a.titulo) + '</b><span class="av-apoio">' + (a.ativo ? "publicada" : "rascunho") + " · " +
            (temVideo(a) ? "vídeo no " + rotTipo(a) + (a.formato === "vertical" ? " (vertical)" : "") : "sem vídeo") + " · " + (a.pdf_caminho ? "com PDF" : "sem PDF") + "</span></div>" +
            '<div class="av-gbts"><button class="t-btn sec mini icone" type="button" data-mover="aulas:' + a.id + ':-1" aria-label="Subir aula"' + (j === 0 ? " disabled" : "") + ">↑</button>" +
            '<button class="t-btn sec mini icone" type="button" data-mover="aulas:' + a.id + ':1" aria-label="Descer aula"' + (j === l.length - 1 ? " disabled" : "") + ">↓</button>" +
            '<a class="t-btn sec mini" href="#a=' + a.id + '">Ver</a><button class="t-btn sec mini" type="button" data-editar-aula="' + a.id + '">Editar</button><button class="t-btn perigo mini" type="button" data-excluir-aula="' + a.id + '">Excluir</button></div></div>';
        }).join("") + "</div></div>";
    });
    if (!modulos.length) h += '<p class="av-vazio">Nenhum módulo ainda. Toque em “Novo módulo”.</p>';
    $("avGer").innerHTML = h; preencherCapas($("avGer"));
  }
  async function mover(tabela, id, d) {
    var lista = tabela === "aulas_modulos" ? modulos : (function () { var a = aulas.find(function (x) { return x.id === id; }); return aulasDe(a.modulo_id); })();
    var i = lista.findIndex(function (x) { return x.id === id; }), j = i + d; if (i < 0 || j < 0 || j >= lista.length) return;
    var nova = lista.slice(); nova[i] = lista[j]; nova[j] = lista[i];
    try {
      for (var k = 0; k < nova.length; k++) if (nova[k].ordem !== k + 1) { var r = await supa().from(tabela).update({ ordem: k + 1 }).eq("id", nova[k].id); if (r.error) throw r.error; }
      await carregar(); redesenhar();
    } catch (e) { toast("Não foi possível mudar a ordem.", true); }
  }
  function campo(id, rot, html, ajuda) { return '<div class="t-campo"><label for="' + id + '">' + rot + "</label>" + html + (ajuda ? "<small>" + ajuda + "</small>" : "") + "</div>"; }
  function formModulo(m) {
    var c = m && m.capa_caminho;
    var h = campo("fmTit", "Título", '<input id="fmTit" maxlength="120" value="' + esc(m ? m.titulo : "") + '">') +
      campo("fmSub", 'Subtítulo <span class="av-apoio">(opcional)</span>', '<input id="fmSub" maxlength="140" value="' + esc(m ? m.subtitulo || "" : "") + '" placeholder="Ex.: Escutar antes de vender">') +
      campo("fmGan", 'Gancho <span class="av-apoio">(a frase forte da capa)</span>', '<input id="fmGan" maxlength="240" value="' + esc(m ? m.gancho || "" : "") + '" placeholder="Ex.: Quem se sente escutada não pergunta o preço primeiro.">') +
      campo("fmDesc", 'Descrição <span class="av-apoio">(opcional)</span>', '<textarea id="fmDesc" maxlength="2000">' + esc(m ? m.descricao || "" : "") + "</textarea>") +
      campo("fmTar", 'Tarefa do módulo <span class="av-apoio">(opcional)</span>', '<textarea id="fmTar" maxlength="1000" placeholder="O que a aluna faz e envia no fim do módulo">' + esc(m ? m.tarefa || "" : "") + "</textarea>", "A aluna envia aqui mesmo e você responde em Gerenciar › Tarefas.") +
      campo("fmCapa", 'Capa vertical <span class="av-apoio">(opcional, até 5 MB)</span>', '<input id="fmCapa" type="file" accept="image/*">' + (c ? '<img class="av-capa-prev" id="fmCapaPrev" alt="" data-capa="' + esc(c) + '"' + (capaEstatica(c) ? ' src="' + esc(c) + '"' : "") + ">" : '<img class="av-capa-prev" id="fmCapaPrev" alt="" hidden>'), "Imagem em pé (2:3). O título e o gancho aparecem por cima, escritos pelo site.") +
      '<div class="t-linha2">' + campo("fmAbre", 'Abre em <span class="av-apoio">(opcional)</span>', '<input id="fmAbre" type="date" value="' + esc(m && m.abre_em ? m.abre_em : "") + '">', "Vazio: abre junto com a publicação.") +
      campo("fmTipo", "Tipo", '<select id="fmTipo"><option value="modulo">Módulo do método</option><option value="gravacoes"' + (m && m.tipo === "gravacoes" ? " selected" : "") + ">Plantões e gravações</option></select>") + "</div>" +
      '<label class="av-chk"><input type="checkbox" id="fmAtivo"' + (!m || m.ativo ? " checked" : "") + "> Publicado (a turma vê)</label>";
    abrirJanela(m ? "Editar módulo" : "Novo módulo", h, '<button class="t-btn" type="button" id="fmSalvar">Salvar</button><button class="t-btn sec" type="button" data-fechar>Cancelar</button>');
    previewArquivo("fmCapa", "fmCapaPrev");
    $("fmSalvar").addEventListener("click", function () { salvarModulo(m, this); });
  }
  function previewArquivo(inp, img) {
    $(inp).addEventListener("change", function () { var f = this.files[0]; if (f && /^image\//.test(f.type)) { $(img).src = URL.createObjectURL(f); $(img).hidden = false; } });
  }
  async function subirCapa(arq, pasta) {
    var nome = arq.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80), caminho = "capas/" + pasta + "/" + Date.now() + "-" + nome;
    var up = await supa().storage.from("aulas").upload(caminho, arq, { contentType: arq.type, upsert: false });
    if (up.error) throw up.error;
    return caminho;
  }
  async function removerArquivo(c) { if (c && !capaEstatica(c)) { try { await supa().storage.from("aulas").remove([c]); } catch (e) {} } }
  async function salvarModulo(m, botao) {
    var titulo = $("fmTit").value.trim(); if (!titulo) { toast("Escreva o título do módulo.", true); return; }
    var arq = $("fmCapa").files[0];
    if (arq && (!/^image\//.test(arq.type) || arq.size > 5 * 1024 * 1024)) { toast("A capa precisa ser uma imagem de até 5 MB.", true); return; }
    var dados = { titulo: titulo, subtitulo: $("fmSub").value.trim() || null, gancho: $("fmGan").value.trim() || null, descricao: $("fmDesc").value.trim() || null,
      tarefa: $("fmTar").value.trim() || null, abre_em: $("fmAbre").value || null, tipo: $("fmTipo").value, ativo: $("fmAtivo").checked };
    botao.disabled = true;
    try {
      var id = m ? m.id : null, r;
      if (m) { r = await supa().from("aulas_modulos").update(dados).eq("id", id); if (r.error) throw r.error; }
      else { r = await supa().from("aulas_modulos").insert(Object.assign({ ordem: modulos.length + 1 }, dados)).select("id").single(); if (r.error) throw r.error; id = r.data.id; }
      if (arq) {
        var cam = await subirCapa(arq, "mod-" + id);
        var r2 = await supa().from("aulas_modulos").update({ capa_caminho: cam }).eq("id", id); if (r2.error) throw r2.error;
        if (m) await removerArquivo(m.capa_caminho);
      }
      fecharJanela(); toast("Módulo salvo."); await carregar(); redesenhar();
    } catch (e) { toast("Não foi possível salvar o módulo. Tente de novo.", true); botao.disabled = false; }
  }
  async function excluirModulo(m) {
    var l = aulasDe(m.id);
    if (!confirm("Excluir o módulo \"" + m.titulo + "\" e " + plural(l.length, "aula", "aulas") + " dele? Isso não tem volta.")) return;
    var r = await supa().from("aulas_modulos").delete().eq("id", m.id);
    if (r.error) { toast("Não foi possível excluir.", true); return; }
    await removerArquivo(m.capa_caminho);
    for (var i = 0; i < l.length; i++) { await removerArquivo(l[i].pdf_caminho); await removerArquivo(l[i].capa_caminho); }
    toast("Módulo excluído."); await carregar(); location.hash = "#gerenciar=modulos"; redesenhar();
  }
  function extrairVideoId(tipo, t) {
    t = (t || "").trim(); if (!t) return null;
    var m;
    if (tipo === "drive") { m = t.match(/\/d\/([A-Za-z0-9_-]{10,100})/) || t.match(/[?&]id=([A-Za-z0-9_-]{10,100})/) || (/^[A-Za-z0-9_-]{10,100}$/.test(t) ? [null, t] : null); return m ? m[1] : undefined; }
    if (tipo === "youtube") { m = t.match(/[?&]v=([A-Za-z0-9_-]{11})/) || t.match(/youtu\.be\/([A-Za-z0-9_-]{11})/) || t.match(/\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})/) || (/^[A-Za-z0-9_-]{11}$/.test(t) ? [null, t] : null); return m ? m[1] : undefined; }
    if (tipo === "vimeo") { m = t.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/) || (/^\d{6,12}$/.test(t) ? [null, t] : null); return m ? m[1] : undefined; }
    return undefined;
  }
  var ROT_VIDEO = { drive: ["Link do vídeo no Google Drive", "Cole o link de compartilhamento. O site guarda só o código do arquivo e nunca mostra o link à turma.", "https://drive.google.com/file/d/.../view"],
    youtube: ["Link ou código do vídeo no YouTube", "De preferência “não listado”. Vale link de vídeo normal ou de Shorts.", "https://www.youtube.com/watch?v=..."],
    vimeo: ["Link ou código do vídeo no Vimeo", "Cole o link do vídeo ou só o número.", "https://vimeo.com/..."] };
  function formAula(a, moduloId) {
    var tipo = a ? a.video_tipo || "drive" : "drive", link = a ? (tipo === "drive" ? (a.drive_id ? "https://drive.google.com/file/d/" + a.drive_id + "/view" : "") : a.video_ref || "") : "";
    var c = a && a.capa_caminho;
    var h = campo("faMod", "Módulo", '<select id="faMod">' + modulos.map(function (m) { return '<option value="' + m.id + '"' + (m.id === moduloId ? " selected" : "") + ">" + esc(rotMod(m)) + "</option>"; }).join("") + "</select>") +
      campo("faTit", "Título da aula", '<input id="faTit" maxlength="140" value="' + esc(a ? a.titulo : "") + '">') +
      campo("faGan", 'Gancho <span class="av-apoio">(a frase forte da capa)</span>', '<input id="faGan" maxlength="240" value="' + esc(a ? a.gancho || "" : "") + '">') +
      campo("faDesc", 'Resumo da aula <span class="av-apoio">(opcional)</span>', '<textarea id="faDesc" maxlength="4000">' + esc(a ? a.descricao || "" : "") + "</textarea>") +
      '<div class="t-linha2">' + campo("faTipo", "Onde está o vídeo", '<select id="faTipo"><option value="drive">Google Drive</option><option value="youtube"' + (tipo === "youtube" ? " selected" : "") + '>YouTube (não listado)</option><option value="vimeo"' + (tipo === "vimeo" ? " selected" : "") + ">Vimeo</option></select>") +
      campo("faFormato", "Formato do vídeo", '<select id="faFormato"><option value="horizontal">Deitado (16:9)</option><option value="vertical"' + (a && a.formato === "vertical" ? " selected" : "") + ">Em pé (9:16, celular)</option></select>") + "</div>" +
      '<div class="t-campo"><label for="faLink" id="faLinkRot"></label><input id="faLink" maxlength="400" value="' + esc(link) + '"><small id="faLinkAjuda"></small></div>' +
      campo("faDur", 'Duração em minutos <span class="av-apoio">(opcional)</span>', '<input id="faDur" type="number" min="1" max="600" value="' + esc(a && a.duracao_min ? a.duracao_min : "") + '" placeholder="Ex.: 15">', "Usada para medir quanto do curso cada pessoa assistiu.") +
      campo("faCapa", 'Capa vertical <span class="av-apoio">(opcional, até 5 MB)</span>', '<input id="faCapa" type="file" accept="image/*">' + (c ? '<img class="av-capa-prev" id="faCapaPrev" alt="" data-capa="' + esc(c) + '"' + (capaEstatica(c) ? ' src="' + esc(c) + '"' : "") + ">" : '<img class="av-capa-prev" id="faCapaPrev" alt="" hidden>'), "Sem capa, a aula usa a capa do módulo.") +
      campo("faPdf", 'PDF de apoio <span class="av-apoio">(opcional, até 20 MB)</span>', '<input id="faPdf" type="file" accept="application/pdf">', a && a.pdf_caminho ? "PDF atual: " + esc(a.pdf_nome || "material.pdf") + ". Escolha outro para trocar." : "") +
      (a && a.pdf_caminho ? '<label class="av-chk" style="margin-bottom:12px"><input type="checkbox" id="faPdfRem"> Remover o PDF atual</label>' : "") +
      '<label class="av-chk"><input type="checkbox" id="faAtivo"' + (!a || a.ativo ? " checked" : "") + "> Publicada (a turma vê)</label>";
    abrirJanela(a ? "Editar aula" : "Nova aula", h, '<button class="t-btn" type="button" id="faSalvar">Salvar aula</button><button class="t-btn sec" type="button" data-fechar>Cancelar</button>');
    function rot() { var t = ROT_VIDEO[$("faTipo").value]; $("faLinkRot").textContent = t[0]; $("faLinkAjuda").textContent = t[1]; $("faLink").placeholder = t[2]; }
    rot(); $("faTipo").addEventListener("change", rot);
    previewArquivo("faCapa", "faCapaPrev");
    $("faSalvar").addEventListener("click", function () { salvarAula(a, this); });
  }
  async function salvarAula(a, botao) {
    var titulo = $("faTit").value.trim(); if (!titulo) { toast("Escreva o título da aula.", true); return; }
    var tipo = $("faTipo").value, vid = extrairVideoId(tipo, $("faLink").value);
    if (vid === undefined) { toast("Esse link de vídeo não parece ser do " + { drive: "Google Drive", youtube: "YouTube", vimeo: "Vimeo" }[tipo] + ".", true); return; }
    var capa = $("faCapa").files[0], pdf = $("faPdf").files[0];
    if (capa && (!/^image\//.test(capa.type) || capa.size > 5 * 1024 * 1024)) { toast("A capa precisa ser uma imagem de até 5 MB.", true); return; }
    if (pdf && (pdf.type !== "application/pdf" || pdf.size > 20 * 1024 * 1024)) { toast("O PDF precisa ser um arquivo .pdf de até 20 MB.", true); return; }
    var modId = $("faMod").value;
    var dados = { modulo_id: modId, titulo: titulo, gancho: $("faGan").value.trim() || null, descricao: $("faDesc").value.trim() || null, video_tipo: tipo, formato: $("faFormato").value,
      drive_id: tipo === "drive" ? vid : null, video_ref: tipo !== "drive" ? vid : null, duracao_min: $("faDur").value ? Math.max(1, Math.min(600, +$("faDur").value)) : null, ativo: $("faAtivo").checked };
    botao.disabled = true;
    try {
      var id = a ? a.id : null, r;
      if (a && a.modulo_id !== modId) dados.ordem = aulasDe(modId).length + 1;
      if (a) { r = await supa().from("aulas").update(dados).eq("id", id); if (r.error) throw r.error; }
      else { r = await supa().from("aulas").insert(Object.assign({ ordem: aulasDe(modId).length + 1 }, dados)).select("id").single(); if (r.error) throw r.error; id = r.data.id; }
      if (capa) {
        var cam = await subirCapa(capa, id);
        var r2 = await supa().from("aulas").update({ capa_caminho: cam }).eq("id", id); if (r2.error) throw r2.error;
        if (a) await removerArquivo(a.capa_caminho);
      }
      if (pdf) {
        var caminho = id + "/" + Date.now() + "-" + pdf.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80);
        var up = await supa().storage.from("aulas").upload(caminho, pdf, { contentType: "application/pdf", upsert: false }); if (up.error) throw up.error;
        var r3 = await supa().from("aulas").update({ pdf_caminho: caminho, pdf_nome: pdf.name.slice(0, 200) }).eq("id", id); if (r3.error) throw r3.error;
        if (a) await removerArquivo(a.pdf_caminho);
      } else if (a && a.pdf_caminho && $("faPdfRem") && $("faPdfRem").checked) {
        var r4 = await supa().from("aulas").update({ pdf_caminho: null, pdf_nome: null }).eq("id", id); if (r4.error) throw r4.error;
        await removerArquivo(a.pdf_caminho);
      }
      fecharJanela(); toast("Aula salva."); await carregar(); redesenhar();
    } catch (e) { toast("Não foi possível salvar a aula. Tente de novo.", true); botao.disabled = false; }
  }
  async function excluirAula(a) {
    if (!a || !confirm("Excluir a aula \"" + a.titulo + "\"? Isso não tem volta.")) return;
    var r = await supa().from("aulas").delete().eq("id", a.id);
    if (r.error) { toast("Não foi possível excluir.", true); return; }
    await removerArquivo(a.pdf_caminho); await removerArquivo(a.capa_caminho);
    toast("Aula excluída."); await carregar();
    if (location.hash.indexOf(a.id) > -1) location.hash = "#m=" + a.modulo_id; else redesenhar();
  }

  /* ---------- turma ---------- */
  function zap(tel) { var d = String(tel || "").replace(/\D/g, ""); if (d.length === 10 || d.length === 11) d = "55" + d; return d.length >= 12 ? d : ""; }
  async function gerTurma() {
    var r = await Promise.all([supa().rpc("aulas_turma"), supa().rpc("aulas_acesso_lista")]);
    var turma = Array.isArray(r[0].data) ? r[0].data : [], todos = Array.isArray(r[1].data) ? r[1].data : [];
    var h = '<h3 style="margin-bottom:4px">Quem está na turma</h3><p class="av-apoio" style="margin:0 0 10px">Progresso conta só as aulas publicadas dos módulos. Quem não entra há 7 dias ou mais ganha o botão de WhatsApp com a mensagem pronta: você confere e envia.</p>';
    if (!turma.length) h += '<p class="av-vazio">Ninguém com acesso ainda.</p>';
    else h += '<div class="av-tabw"><table class="av-tab"><thead><tr><th>Pessoa</th><th>Progresso</th><th>Última vez</th><th>Tarefas</th><th></th></tr></thead><tbody>' + turma.map(function (t) {
      var p = t.total ? t.concluidas / t.total : 0, d = diasDesde(t.ultima_vez || t.desde), tel = zap(t.telefone), nome = String(t.nome || "").split(" ")[0];
      var msg = "Oi, " + nome + "! Aqui é o Mauricio. Vi que faz alguns dias que você não entra nas aulas do Método Gestão Ressignificar Terapeuta. Quer ajuda para continuar de onde parou?";
      return "<tr><td><b>" + esc(t.nome) + '</b></td><td><div class="k-prog"><i style="width:' + Math.round(p * 100) + '%"></i></div><span class="av-apoio">' + t.concluidas + " de " + t.total + "</span></td>" +
        "<td>" + (t.ultima_vez ? (d === 0 ? "hoje" : d === 1 ? "ontem" : "há " + d + " dias") : '<span class="av-apoio">ainda não entrou</span>') + "</td><td>" + t.tarefas + "</td>" +
        "<td>" + (d >= 7 && tel ? '<a class="t-btn zap mini" target="_blank" rel="noopener" href="https://wa.me/' + tel + "?text=" + encodeURIComponent(msg) + '">WhatsApp</a>' : "") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    h += '<h3 style="margin:22px 0 4px">Quem recebe as aulas</h3><p class="av-apoio" style="margin:0 0 10px">Quem compra o Método Gestão Ressignificar Terapeuta recebe sozinho. Aqui você inclui à mão quem pagou por fora.</p>' +
      '<div class="t-campo"><input id="acBusca2" type="search" placeholder="Buscar por nome" aria-label="Buscar por nome"></div><div id="acLista2"></div>';
    $("avGer").innerHTML = h;
    function desenhar() {
      var f = ($("acBusca2").value || "").toLowerCase().trim(), l = todos.filter(function (c) { return !f || String(c.nome).toLowerCase().indexOf(f) > -1; });
      $("acLista2").innerHTML = l.length ? l.slice(0, 60).map(function (c) { return '<label class="av-chk" style="padding:8px 0;border-bottom:1px dashed var(--t-linha)"><input type="checkbox" data-acesso="' + c.id + '"' + (c.tem_aulas ? " checked" : "") + "> " + esc(c.nome) + (c.tem_mentoria ? ' <span class="t-selo ve">Mentoria</span>' : "") + "</label>"; }).join("") +
        (l.length > 60 ? '<p class="av-apoio">Mostrando 60 de ' + l.length + ". Busque pelo nome.</p>" : "") : '<p class="av-vazio">Ninguém encontrado.</p>';
    }
    desenhar();
    $("acBusca2").addEventListener("input", desenhar);
    $("acLista2").addEventListener("change", async function (e) {
      var ck = e.target.closest("[data-acesso]"); if (!ck) return;
      var c = todos.find(function (x) { return x.id === ck.dataset.acesso; });
      try {
        var rr = await supa().rpc("aulas_acesso_definir", { p_perfil: c.id, p_incluir: ck.checked });
        if (rr.error || !rr.data || !rr.data.ok) throw new Error();
        c.tem_aulas = ck.checked; toast(String(c.nome).split(" ")[0] + (ck.checked ? " recebeu as aulas." : " deixou de ver as aulas."));
      } catch (er) { ck.checked = !ck.checked; toast("Não foi possível salvar.", true); }
    });
  }
  /* ---------- tarefas para responder ---------- */
  async function gerTarefas() {
    var r = await supa().rpc("aulas_tarefas_lista"); tarefasTurma = Array.isArray(r.data) ? r.data : [];
    var h = '<p class="av-apoio" style="margin:0 0 12px">Primeiro as que esperam o seu retorno. A aluna vê a resposta na própria tela do módulo.</p>';
    if (!tarefasTurma.length) h += '<p class="av-vazio">Nenhuma tarefa enviada ainda.</p>';
    h += tarefasTurma.map(function (t) {
      return '<div class="av-tr"><div><b>' + esc(t.nome) + "</b> · " + esc(t.modulo) + ' <span class="av-apoio">enviada ' + dataHoraBR(t.enviado_em) + "</span> " + (t.resposta ? '<span class="t-selo ok">respondida</span>' : '<span class="t-selo atencao">esperando você</span>') + "</div>" +
        '<div class="av-entregue">' + esc(t.texto) + '</div><textarea data-resp="' + t.id + '" maxlength="4000" placeholder="O seu retorno para ela" aria-label="Retorno">' + esc(t.resposta || "") + "</textarea>" +
        '<div><button class="t-btn mini" type="button" data-responder="' + t.id + '">' + (t.resposta ? "Salvar retorno" : "Enviar retorno") + "</button></div></div>";
    }).join("");
    $("avGer").innerHTML = h;
    $("avMenu").innerHTML = menuHtml("gerenciar");
  }
  async function responder(id, botao) {
    var txt = (document.querySelector('[data-resp="' + id + '"]') || {}).value || "";
    if (!txt.trim()) { toast("Escreva o retorno antes de enviar.", true); return; }
    botao.disabled = true;
    var r = await supa().rpc("aulas_tarefa_responder", { p_tarefa: id, p_resposta: txt });
    if (r.error || !r.data || !r.data.ok) { toast("Não foi possível salvar o retorno.", true); botao.disabled = false; return; }
    toast("Retorno salvo. Ela vê na tela do módulo.");
    var mine = tarefasTurma.find(function (t) { return t.id === id; });
    if (mine && tarefas[mine.modulo_id] && mine.perfil_id === eu.id) tarefas[mine.modulo_id].resposta = txt;
    gerTarefas();
  }

  /* ================= partida ================= */
  async function iniciar(perfil) {
    eu = perfil; master = eu.papel === "master"; equipe = eu.papel !== "cliente";
    var velho = document.querySelector('link[href*="css/estilo.css"]'); if (velho) velho.disabled = true;
    var painel = $("painel"); if (painel) painel.hidden = true;
    tema = TeraCores.temaSalvo("noite"); TeraCores.aplicar(null, tema);
    document.documentElement.classList.add("av");
    montarMoldura();
    var tem = equipe;
    if (!equipe) { var r = await supa().from("aulas_acesso").select("perfil_id").eq("perfil_id", eu.id).maybeSingle(); tem = !!(r && r.data); }
    if (!tem) {
      $("avMenu").innerHTML = menuHtml("inicio");
      corpo('<section class="t-cartao" style="max-width:560px"><h2>Aulas ainda não liberadas</h2><p class="av-apoio">As aulas ainda não foram liberadas para o seu acesso. Fale com o Mauricio.</p><a class="t-btn sec" href="' + voltarHref() + '">← Voltar ao painel</a></section>');
      return;
    }
    await carregar();
    window.addEventListener("hashchange", rota);
    rota();
  }

  window.AulasV2 = { usar: usar, iniciar: iniciar };
})();
