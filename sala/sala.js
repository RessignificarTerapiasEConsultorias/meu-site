/* Sala de sessão: videochamada dentro do site, pela Daily.
   Quem recebe o link entra sem login: escreve o nome, confere câmera e microfone e entra.
   Quem atende abre o MESMO endereço já logado na área: entra como dono da sala, vê o link para mandar e pode encerrar.
   O endereço é igual para os dois de propósito: copiar a barra do navegador e mandar nunca entrega poder de dono.
   A gravação fica em gravacao.js: só quem atende começa, e só depois do sim de quem está na sala. A chave da Daily fica no servidor (função "sala"); esta página só recebe a entrada da sala. */
(function () {
  "use strict";
  const DAILY_JS = "https://cdn.jsdelivr.net/npm/@daily-co/daily-js@0.95.0/dist/daily.js";
  const SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const codigo = (new URLSearchParams(location.search).get("c") || "").trim();
  /* Dentro da tela da sessão da Clínica (um quadro do próprio site): a tela de fora mostra o link e encerra a sessão;
     aqui fica só a chamada, e as duas conversam por mensagens do mesmo site. */
  const DENTRO = new URLSearchParams(location.search).get("dentro") === "1" && window.parent !== window;
  if (DENTRO) document.documentElement.classList.add("sl-dentro");
  const LINK = location.origin + location.pathname + "?c=" + encodeURIComponent(codigo);
  const AREA = "/areademembros/minha-clinica.html";   /* a Terapia de quem atende fica na Minha Clínica */
  const IC = {
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    micOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9V6a3 3 0 0 1 6 0v5m-1.5 2.6A3 3 0 0 1 9 11M5 11a7 7 0 0 0 11.5 5.4M19 11a7 7 0 0 1-.6 2.8M12 18v3M4 4l16 16"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3"/></svg>',
    camOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 6h6.5A2.5 2.5 0 0 1 16 8.5v2l5-3v9l-3.2-1.9M16 16.5A2.5 2.5 0 0 1 13.5 18h-8A2.5 2.5 0 0 1 3 15.5v-7c0-.7.3-1.3.7-1.8M4 4l16 16"/></svg>',
    virar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9a8 8 0 0 1 14.5-3M20 15a8 8 0 0 1-14.5 3M18 2v4h-4M6 22v-4h4"/></svg>',
    tela: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M12 13V8m-2.5 2.5L12 8l2.5 2.5"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/></svg>',
    ajustes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h10M20 18h0"/><circle cx="16" cy="6" r="2.2"/><circle cx="10" cy="12" r="2.2"/><circle cx="17" cy="18" r="2.2"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>',
    ruido: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4M7 7v10M11 4v16M15 8v8"/><path d="M19 5l.6 1.600 1.600.6-1.600.6L19 9.400l-.6-1.600-1.600-.6 1.600-.6z"/></svg>',
    sair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13.500c5.500-4.700 12.500-4.700 18 0l-1.800 2.700-4-1.500v-2.400a9 9 0 0 0-6.400 0v2.400l-4 1.500z"/></svg>'
  };

  let painelAberto = true, tinhaGente = false, sozinhoDesde = 0;
  const SOZINHO_MIN = { convidado: 30, anfitriao: 120 };   /* a chamada é cobrada por minuto de cada pessoa: ninguém fica horas numa sala vazia por esquecimento */
  let call = null, info = null, anfitriao = false, emChamada = false, entrouEm = 0, relogio = null, trava = null, motivoSaida = "", movel = /Android|iPhone|iPad/i.test(navigator.userAgent),   /* sabido desde o começo: no celular a sala grava só o áudio */
     podeTela = false, somTravado = false;
  const quadros = new Map(), sons = new Map();

  /* gravação: o botão, o pedido de autorização e o envio ao Drive moram em gravacao.js */
  let daSessao = null;   /* a sessão da ficha do cliente, quando a sala abre dentro da Minha Clínica: { id, cliente, numero } */
  const grava = window.SalaGravacao ? window.SalaGravacao({
    call: function () { return emChamada ? call : null; }, anfitriao: function () { return anfitriao; }, faixa: function (p, t) { return faixa(p, t); },
    script: function (s) { return carregarScript(s); }, movel: function () { return movel; }, pode: function () { return anfitriao && (!DENTRO || !!daSessao); }, dentro: DENTRO,
    sessao: function () { return daSessao; }, rpc: rpcSessao, drive: function (c) { return funcao(c, "clinica-drive"); }, avisar: function () { avisarPai(); },
    /* a fala em trechos vai só para a tela da sessão, na mesma aba */
    trecho: function (t) { if (DENTRO && daSessao) try { window.parent.postMessage({ origem: "sala", codigo: codigo, sessao: daSessao.id, trecho: t }, location.origin, [t.som.buffer]); } catch (e) {} }
  }) : null;

  /* reunião avulsa: não há ficha. A autorização vale só para esta reunião e o vídeo é anotado nela */
  function rpcSessao(n, a) {
    if (daSessao && daSessao.avulsa && a && a.p_sessao) {
      if (/_autorizados$/.test(n)) return Promise.resolve([]);
      if (/_desautorizar$/.test(n)) return Promise.resolve({ ok: true });
      if (n === "gravacao_guardar") { const b = Object.assign({ p_reuniao: a.p_sessao }, a); delete b.p_sessao; return rpc("reuniao_gravacao_guardar", b); }
    }
    return rpc(n, a);
  }

  /* ---------- telas ---------- */
  function mostrar(tela) {
    $("sala").dataset.estado = tela;
    document.querySelectorAll("[data-tela]").forEach(function (s) { s.hidden = s.dataset.tela !== tela; });
    avisarPai();
  }
  /* conta à tela de fora em que pé a chamada está (só quando mudou) */
  let ultimoAviso = "";
  function avisarPai() {
    if (!DENTRO) return;
    let gente = 0;
    try { if (call && emChamada) gente = Object.keys(call.participants()).filter(function (k) { return k !== "local"; }).length; } catch (e) {}
    const m = { origem: "sala", codigo: codigo, estado: $("sala").dataset.estado, anfitriao: anfitriao, gente: gente, gravacao: grava ? grava.ocupada() : "", temSessao: !!daSessao, celular: movel, pesado: emChamada && cpuAlta, auto: grava && daSessao ? grava.situacao() : null, motivo: motivoSaida, modo: document.documentElement.classList.contains("sl-canto") ? "mini" : "cheio" };
    const marca = JSON.stringify(m); if (marca === ultimoAviso) return; ultimoAviso = marca;
    try { window.parent.postMessage(m, location.origin); } catch (e) {}
  }
  /* cedo demais: a sala da sessão abre 15 minutos antes, e a página entra sozinha quando der a hora */
  function cedo(iso) {
    const i = new Date(iso); if (isNaN(i)) return fim("indisponivel");
    const dia = i.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }), hora = i.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    fim("cedo", "Está marcada para " + (i.toDateString() === new Date().toDateString() ? "hoje" : dia) + ", às " + hora + ". Você entra a partir de 15 minutos antes. Pode deixar esta página aberta: ela abre sozinha.");
    const vigia = setInterval(function () { if (Date.now() >= i.getTime() - 15 * 60000 + 2000) { clearInterval(vigia); location.reload(); } }, 5000);
  }
  function fim(motivo, texto) {
    const dono = anfitriao || temLogin();
    const T = {
      terminou: ["Este link já terminou", dono ? "Crie uma sala nova na sua área e mande o link novo." : "Peça um link novo a quem atende você."],
      cedo: ["A sala ainda não abriu", texto || "Ela abre 15 minutos antes do horário."],
      invalido: ["Este link não é de uma sala", "Confira se o endereço foi copiado inteiro."],
      indisponivel: ["A sala não abriu agora", texto || "Tente de novo em instantes."],
      rede: ["Sem conexão", "Confira a internet e tente de novo."],
      calma: ["Muitas tentativas", "Espere um minuto e tente de novo."],
      navegador: ["Este navegador não faz videochamada", "Abra o link no Chrome ou no Safari. Se você abriu por dentro de um aplicativo, toque nos três pontinhos e escolha abrir no navegador."]
    }[motivo] || ["A sala não abriu agora", texto || "Tente de novo em instantes."];
    $("fimTitulo").textContent = T[0]; $("fimTexto").textContent = T[1];
    $("fimAcoes").innerHTML = (motivo === "indisponivel" || motivo === "rede" || motivo === "calma" ? '<button class="sl-btn" type="button" data-de-novo>Tentar de novo</button>' : "") +
      (dono && !DENTRO && motivo !== "navegador" ? '<a class="sl-btn sec" href="' + AREA + '">Voltar para a Clínica</a>' : "");
    mostrar("fim");
  }
  function aviso(id, texto, classe) { const e = $(id); e.textContent = texto || ""; e.hidden = !texto; e.className = "sl-aviso" + (classe ? " " + classe : ""); }

  /* ---------- conversa com o servidor ---------- */
  function temLogin() { try { for (let i = 0; i < sessionStorage.length; i++) if (/^sb-.+-auth-token$/.test(sessionStorage.key(i))) return true; } catch (e) {} return false; }
  function carregarScript(src) { return new Promise(function (ok, falha) { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { falha(new Error("não carregou")); }; document.head.appendChild(s); }); }
  let sb = null;
  /* quem atende já está logado nesta aba: a função o reconhece pelo login. Convidado vai sem login. */
  async function credencial() {
    if (!temLogin()) return SUPABASE_ANON_KEY;
    try {
      if (!sb) {
        if (!window.supabase) await carregarScript(SUPABASE_JS);
        sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
      }
      const s = await sb.auth.getSession();
      return (s.data && s.data.session && s.data.session.access_token) || SUPABASE_ANON_KEY;
    } catch (e) { return SUPABASE_ANON_KEY; }
  }
  /* banco, com o login de quem atende */
  async function rpc(nome, args) {
    const tk = await credencial();
    const r = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + nome, { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + tk }, body: JSON.stringify(args || {}) });
    if (!r.ok) throw new Error("O site não respondeu agora.");
    return r.json();
  }
  async function funcao(corpo, nome) {
    const tk = await credencial();
    let r;
    try { r = await fetch(SUPABASE_URL + "/functions/v1/" + (nome || "sala"), { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + tk }, body: JSON.stringify(corpo) }); }
    catch (e) { return { erro: "Sem conexão. Confira a internet e tente de novo.", motivo: "rede" }; }
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!j || typeof j !== "object") j = {};
    if (!r.ok && !j.erro) j.erro = "A sala não respondeu agora.";
    return j;
  }

  /* ---------- link de quem atende ---------- */
  function painelLink(comEncerrar) {
    const msg = "Oi! Para a nossa sessão por vídeo, toque neste link e permita a câmera e o microfone: " + LINK;
    return '<div class="sl-link"><b>Link para mandar</b><input readonly value="' + esc(LINK) + '" aria-label="Link da sala" data-link>' +
      '<div class="sl-linha"><button class="sl-btn" type="button" data-copiar>Copiar link</button>' +
      '<a class="sl-btn zap" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '">Mandar pelo WhatsApp</a>' +
      (comEncerrar ? '<button class="sl-btn perigo" type="button" data-encerrar>Encerrar a sala</button>' : "") + "</div>" +
      '<span class="sl-mini" data-link-nota>A pessoa entra sem login. O link vale ' + validadeTexto() + ".</span></div>";
  }
  function validadeTexto() {
    if (!info || !info.expira_em) return "enquanto a sala estiver aberta";
    const d = new Date(info.expira_em), hoje = new Date(), amanha = new Date(Date.now() + 864e5);
    const dia = d.toDateString() === hoje.toDateString() ? "hoje" : d.toDateString() === amanha.toDateString() ? "amanhã" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return "até " + dia + ", " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  async function copiar(botao) {
    const diz = function (t) { const o = botao.textContent; botao.textContent = t; setTimeout(function () { botao.textContent = o === "Copiado" ? "Copiar link" : o; }, 1800); };
    try { await navigator.clipboard.writeText(LINK); diz("Copiado"); }
    catch (e) {
      const campo = botao.closest(".sl-link").querySelector("[data-link]"); campo.focus(); campo.select();
      try { diz(document.execCommand("copy") ? "Copiado" : "Selecionei: copie"); } catch (e2) { diz("Selecionei: copie"); }
    }
  }

  /* ---------- imagem e som ---------- */
  function faixa(p, tipo) {
    const t = p && p.tracks && p.tracks[tipo];
    if (!t || t.state === "off" || t.state === "blocked") return null;
    if (!p.local && t.state !== "playable" && t.state !== "interrupted" && t.state !== "loading") return null;
    return t.persistentTrack || t.track || null;
  }
  function ligar(el, track) {
    if ((el._track || null) === (track || null)) return;
    el._track = track || null;
    el.srcObject = track ? new MediaStream([track]) : null;
    if (track) { const p = el.play(); if (p && p.catch) p.catch(function (e) { if (el.tagName === "AUDIO" && e && e.name === "NotAllowedError") { somTravado = true; pintarFaixa(); } }); }
  }
  /* celular em pé visto num quadro deitado (ou o contrário): mostra a imagem inteira em vez de cortar a pessoa */
  function encaixar(el) {
    const v = el.querySelector("video"), r = el.getBoundingClientRect();
    if (!v || !v.videoWidth || !r.width || !r.height) return;
    el.classList.toggle("inteira", (v.videoWidth >= v.videoHeight) !== (r.width >= r.height));
  }
  window.addEventListener("resize", function () { quadros.forEach(encaixar); });
  const iniciais = function (n) { const p = String(n || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); };

  /* ---------- volume de cada pessoa ----------
     Só muda o que se ouve neste aparelho. Até 100% é o volume do próprio tocador; acima disso o som passa por um reforço com
     limitador, para não estourar. Equilibrar: aproxima quem está baixo de quem está mais alto (nunca abaixa ninguém).
     Só no computador: no celular o volume é o do aparelho. O ajuste vale pelo nome, para continuar quando a pessoa cai e volta. */
  const VMAX = 3, volumes = new Map(), reforcos = new Map(), ouvidos = new Map();
  let ctxVol = null, equilibra = false, volAberto = "";
  const chaveVol = function (p) { return String(p.user_name || p.session_id).trim().toLowerCase(); };
  function volumeDe(p) {
    const m = volumes.get(chaveVol(p)); if (m != null) return m;
    if (!equilibra) return 1;
    let maior = 0; ouvidos.forEach(function (o) { if (o.n >= 10) maior = Math.max(maior, o.media); });
    const o = ouvidos.get(p.session_id); return o && o.n >= 10 && maior ? Math.min(2.5, Math.max(1, Math.round(maior / o.media * 10) / 10)) : 1;
  }
  function soltarReforco(id) { const r = reforcos.get(id); if (!r) return; reforcos.delete(id); try { r.origem.disconnect(); r.ganho.disconnect(); r.limite.disconnect(); } catch (e) {} }
  function sairPor(id) { if (ctxVol && ctxVol.setSinkId) try { const r = ctxVol.setSinkId(id === "default" ? "" : id || ""); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  function aplicarVolume(id, a, v) {
    if (movel) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (v > 1 && AC && a._track) {
      try {
        if (!ctxVol) { ctxVol = new AC(); sairPor(atuais.som); ctxVol.onstatechange = volumesTodos; }
        if (ctxVol.state === "running") {
          let r = reforcos.get(id);
          if (r && r.track !== a._track) { soltarReforco(id); r = null; }
          if (!r) {
            r = { track: a._track, origem: ctxVol.createMediaStreamSource(new MediaStream([a._track])), ganho: ctxVol.createGain(), limite: ctxVol.createDynamicsCompressor() };
            r.limite.threshold.value = -6; r.limite.knee.value = 4; r.limite.ratio.value = 16; r.limite.attack.value = .003; r.limite.release.value = .2;
            r.origem.connect(r.ganho); r.ganho.connect(r.limite); r.limite.connect(ctxVol.destination); reforcos.set(id, r);
          }
          r.ganho.gain.setTargetAtTime(v, ctxVol.currentTime, .15); a.muted = true; return;
        }
        const p = ctxVol.resume(); if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
    soltarReforco(id); a.muted = false; a.volume = Math.max(0, Math.min(1, v));   /* sem reforço, no mínimo toca normal */
  }
  function volumesTodos() {
    if (!call || !emChamada || movel) return; const ps = call.participants();
    Object.keys(ps).forEach(function (k) {
      if (k === "local") return; const p = ps[k], id = p.session_id + ":audio", a = sons.get(id), v = volumeDe(p); if (a) aplicarVolume(id, a, v);
      const q = quadros.get(p.session_id), cx = q && q.querySelector(".sl-vol"); if (!cx) return;
      const pc = Math.round(v * 100), aberto = volAberto === p.session_id, nome = p.user_name || "Convidado", bt = cx.querySelector("button");
      cx.hidden = !a; cx.classList.toggle("aberto", aberto); cx.classList.toggle("mexido", pc !== 100); bt.setAttribute("aria-expanded", String(aberto)); bt.setAttribute("aria-label", "Volume de " + nome + ": " + pc + "%");
      bt.querySelector("span").textContent = pc === 100 ? "" : pc + "%"; cx.querySelector(".sl-vol-cx").hidden = !aberto;
      const r = cx.querySelector("input[type=range]"); r.setAttribute("aria-label", "Volume de " + nome); if (r.value !== String(pc)) r.value = pc;
      cx.querySelector("output").textContent = pc + "%"; cx.querySelector("input[type=checkbox]").checked = equilibra;
    });
  }
  /* mede só quando a pessoa está falando: trechos perto do pico recente dela */
  function ouvirNiveis(ev) {
    const l = (ev && ev.participantsAudioLevel) || {}; if (!equilibra) return;
    Object.keys(l).forEach(function (id) {
      const x = Number(l[id]) || 0, o = ouvidos.get(id) || { pico: 0, media: 0, n: 0 };
      o.pico = Math.max(x, o.pico * .995); if (o.pico >= .02 && x >= o.pico * .4) { o.media = o.n ? o.media * .93 + x * .07 : x; o.n++; } ouvidos.set(id, o);
    });
    if (!ouvirNiveis.em || Date.now() - ouvirNiveis.em > 1500) { ouvirNiveis.em = Date.now(); volumesTodos(); }
  }
  function equilibrar(on) {
    equilibra = on; ouvidos.clear(); if (on) volumes.clear();
    try { const r = on ? call.startRemoteParticipantsAudioLevelObserver(200) : call.stopRemoteParticipantsAudioLevelObserver(); if (r && r.catch) r.catch(function () {}); } catch (e) {}
    volumesTodos();
  }
  const donoVol = function (el) { const c = el.closest(".sl-vol"); return c && call ? call.participants()[c.dataset.de] : null; };
  document.addEventListener("input", function (e) { if (!e.target.closest || !e.target.closest(".sl-vol") || e.target.type !== "range") return; const p = donoVol(e.target); if (p) { volumes.set(chaveVol(p), Number(e.target.value) / 100); volumesTodos(); } });
  document.addEventListener("change", function (e) { if (e.target.closest && e.target.closest(".sl-vol") && e.target.type === "checkbox") equilibrar(e.target.checked); });

  function pintarPrevia() {
    if (!call) return;
    const eu = call.participants().local, v = faixa(eu, "video"), semCam = !v;
    ligar($("previa"), v);
    const bloq = eu && eu.tracks && eu.tracks.video && eu.tracks.video.state === "blocked";
    $("previaMsg").hidden = !semCam;
    $("previaMsg").textContent = bloq ? "O navegador bloqueou a câmera. Toque no cadeado ao lado do endereço, permita a câmera e o microfone e atualize a página." : "Câmera desligada";
    botoes();
  }
  function pintar() {
    if (!call) return;
    if (!emChamada) return pintarPrevia();
    const ps = call.participants(), eu = ps.local, remotos = Object.keys(ps).filter(function (k) { return k !== "local"; }).map(function (k) { return ps[k]; });
    const vEu = faixa(eu, "video"); ligar($("eu"), vEu); $("euSemCam").hidden = !!vEu;
    /* quadros: a tela de alguém (se houver) e a câmera de cada pessoa */
    const querem = [];
    remotos.forEach(function (p) {
      const tela = faixa(p, "screenVideo");
      if (tela) querem.push({ id: p.session_id + ":tela", p: p, track: tela, tela: true });
      querem.push({ id: p.session_id, p: p, track: faixa(p, "video"), tela: false });
    });
    querem.sort(function (a, b) { return (b.tela ? 1 : 0) - (a.tela ? 1 : 0); });
    const grade = $("grade"), vivos = {};
    querem.forEach(function (q) {
      vivos[q.id] = 1;
      let el = quadros.get(q.id);
      if (!el) {
        el = document.createElement("div"); el.className = "sl-quadro" + (q.tela ? " tela" : "");
        el.innerHTML = '<span class="sl-iniciais"></span><video playsinline autoplay muted></video><span class="sl-rotulo"></span>' + (q.tela || movel ? "" : '<div class="sl-vol" data-de="' + esc(q.id) + '" hidden><button type="button" data-vol title="Volume desta pessoa para você" aria-expanded="false">' + IC.vol + '<span></span></button><div class="sl-vol-cx" hidden><div><input type="range" min="0" max="' + VMAX * 100 + '" step="10" value="100"><output>100%</output></div><p>Muda só o que você ouve.</p><button type="button" data-vol-normal>Voltar ao normal</button><label><input type="checkbox"> Equilibrar o volume de todos</label></div></div>');
        const vd = el.querySelector("video"); vd.addEventListener("loadedmetadata", function () { encaixar(el); }); vd.addEventListener("resize", function () { encaixar(el); });
        quadros.set(q.id, el);
      }
      if (el.parentNode !== grade || el !== grade.children[querem.indexOf(q)]) grade.insertBefore(el, grade.children[querem.indexOf(q)] || null);
      const nome = q.p.user_name || "Convidado", semSom = !q.tela && !faixa(q.p, "audio");
      el.querySelector(".sl-iniciais").textContent = iniciais(nome); el.querySelector(".sl-iniciais").hidden = !!q.track;
      el.querySelector("video").hidden = !q.track; ligar(el.querySelector("video"), q.track);
      const rot = (q.tela ? "Tela de " + nome : nome), marca = rot + "|" + semSom;
      if (el._rot !== marca) { el._rot = marca; el.querySelector(".sl-rotulo").innerHTML = (semSom ? IC.micOff : "") + "<span>" + esc(rot) + "</span>"; }
    });
    quadros.forEach(function (el, id) { if (!vivos[id]) { ligar(el.querySelector("video"), null); el.remove(); quadros.delete(id); } });
    grade.dataset.n = String(Math.min(4, querem.length)); grade.style.gridTemplateColumns = querem.length > 4 ? "repeat(3,minmax(0,1fr))" : "";
    /* som de cada pessoa (o seu próprio nunca toca para você) */
    const somVivo = {};
    remotos.forEach(function (p) {
      ["audio", "screenAudio"].forEach(function (tipo) {
        const t = faixa(p, tipo), id = p.session_id + ":" + tipo; if (!t) return;
        somVivo[id] = 1;
        let a = sons.get(id); if (!a) { a = document.createElement("audio"); a.autoplay = true; a.setAttribute("playsinline", ""); $("audios").appendChild(a); sons.set(id, a); if (podeSom && atuais.som) { try { const ps = a.setSinkId(atuais.som); if (ps && ps.catch) ps.catch(function () {}); } catch (e) {} } }
        ligar(a, t);
      });
    });
    sons.forEach(function (a, id) { if (!somVivo[id]) { soltarReforco(id); ligar(a, null); a.remove(); sons.delete(id); } });
    volumesTodos();
    quadros.forEach(encaixar);
    /* quem atende: o link fica à vista enquanto espera e recolhe quando alguém entra (o botão Sala abre de novo) */
    if (anfitriao && !DENTRO) {
      const temGente = remotos.length > 0;
      if (temGente !== tinhaGente) { tinhaGente = temGente; painelAberto = !temGente; }
      $("painelHost").hidden = !painelAberto; $("cSala").classList.toggle("ativo", painelAberto); $("cSala").setAttribute("aria-expanded", String(painelAberto));
    }
    /* espera */
    const so = remotos.length === 0;
    if (!so) sozinhoDesde = 0; else if (!sozinhoDesde) sozinhoDesde = Date.now();
    $("espera").hidden = !so;
    if (so) {
      $("esperaTexto").textContent = anfitriao ? "Esperando a pessoa entrar" : "Esperando " + ((info && info.com) || "quem atende você") + " entrar";
      $("esperaNota").textContent = anfitriao ? "Ela entra pelo link que você mandou." : "Pode deixar esta tela aberta.";
    }
    botoes(); pintarFaixa(); avisarPai(); if (grava) grava.gente();
  }
  let redeRuim = false, reconectando = false;
  /* imagem mais leve: o som vem primeiro. No normal, manda a imagem em tamanho médio; quando a internet oscila ou o computador
     fica sobrecarregado, manda e recebe a imagem pequena. Volta ao normal depois de um tempo sem problema. */
  const CALMA = 40000, redeDe = new Map();
  let economia = false, cpuAlta = false, voltaEm = 0;
  function qualidade(baixa) {
    const e = movel ? { low: { maxBitrate: 150000, maxFramerate: 15, scaleResolutionDownBy: 2 }, medium: { maxBitrate: 500000, maxFramerate: 20, scaleResolutionDownBy: 1 } }
      : { low: { maxBitrate: 150000, maxFramerate: 15, scaleResolutionDownBy: 4 }, medium: { maxBitrate: 600000, maxFramerate: 24, scaleResolutionDownBy: 2 } };
    return { video: { encodings: e, maxQuality: baixa ? "low" : "medium" } };
  }
  function ajustar() {
    if (!call || !emChamada) return;
    const pesa = redeRuim || cpuAlta; clearTimeout(voltaEm);
    if (pesa !== economia) { if (pesa) aplicarQualidade(true); else voltaEm = setTimeout(function () { aplicarQualidade(false); }, CALMA); }
    pintarFaixa(); avisarPai();
  }
  function aplicarQualidade(baixa) {
    if (!call || !emChamada) return; economia = baixa;
    try { Promise.resolve(call.updateSendSettings(qualidade(baixa))).catch(function () {}); } catch (e) {}
    try { Promise.resolve(call.updateReceiveSettings({ base: { video: { layer: baixa ? 0 : 2 } } })).catch(function () {}); } catch (e) {}
    pintarFaixa();
  }
  function redeRuimDeQuem() {
    if (!call || !emChamada) return ""; const ps = call.participants();
    return Object.keys(ps).filter(function (k) { return k !== "local" && redeDe.get(ps[k].session_id || k); }).map(function (k) { return String(ps[k].user_name || "outra pessoa").split(" ")[0]; })[0] || "";
  }
  function contarRede() { try { call.sendAppMessage({ sala: "rede", ruim: redeRuim }, "*"); } catch (e) {} }
  function pintarFaixa() {
    const f = $("faixa"); let h = "";
    if (reconectando) h = "Reconectando…";
    else if (somTravado) h = 'O som está parado. <button type="button" data-som>Tocar o som</button>';
    else if (call && emChamada && call.participants().local && faixa(call.participants().local, "screenVideo")) h = 'Você está mostrando a sua tela. <button type="button" data-parar-tela>Parar</button>';
    else if (ruidoAviso) h = esc(ruidoAviso);
    else if (redeRuim) h = "Sua internet está fraca. Diminuí a imagem para o som não falhar.";
    else if (cpuAlta) h = "Este aparelho está sobrecarregado. Diminuí a imagem. Se puder, feche outros programas.";
    else if (pausaDeQuem()) h = esc(pausaDeQuem());
    else { const n = redeRuimDeQuem(); if (n) h = "A internet de " + esc(n) + " está fraca."; }
    if (f._h !== h) { f._h = h; f.innerHTML = h; }
    f.hidden = !h;
  }
  function botoes() {
    if (!call) return;
    const eu = call.participants().local, mudo = !faixa(eu, "audio"), semCam = !faixa(eu, "video");
    document.querySelectorAll("[data-mic]").forEach(function (b) { b.setAttribute("aria-pressed", String(mudo)); b.setAttribute("aria-label", mudo ? "Ligar o microfone" : "Desligar o microfone"); b.querySelector("i").innerHTML = mudo ? IC.micOff : IC.mic; });
    document.querySelectorAll("[data-cam]").forEach(function (b) { b.setAttribute("aria-pressed", String(semCam)); b.setAttribute("aria-label", semCam ? "Ligar a câmera" : "Desligar a câmera"); b.querySelector("i").innerHTML = semCam ? IC.camOff : IC.cam; });
    const mostrando = !!faixa(eu, "screenVideo"); const bt = $("cTela"); if (bt) { bt.classList.toggle("ativo", mostrando); bt.querySelector("span").textContent = mostrando ? "Parar tela" : "Mostrar tela"; }
  }

  /* ---------- ajustes: escolher a câmera, o microfone e onde o som sai ---------- */
  /* A escolha fica guardada neste aparelho, pelo identificador e pelo nome da câmera: o identificador costuma ser o mesmo
     a cada visita, mas há navegadores (e a janela anônima) que trocam ele; aí vale o nome. */
  const TIPO = { cam: "videoinput", mic: "audioinput", som: "audiooutput" }, GUARDA = { cam: "sala_cam", mic: "sala_mic", som: "sala_som" };
  const podeSom = typeof HTMLMediaElement !== "undefined" && typeof HTMLMediaElement.prototype.setSinkId === "function";
  let aparelhos = [];
  const escolha = { cam: null, mic: null, som: null }, atuais = { cam: "", mic: "", som: "" };
  function lerEscolha() {
    Object.keys(GUARDA).forEach(function (k) {
      escolha[k] = null;
      try { const j = JSON.parse(localStorage.getItem(GUARDA[k]) || "null"); if (j && typeof j.id === "string" && j.id) escolha[k] = { id: j.id, nome: String(j.nome || "") }; } catch (e) {}
    });
  }
  function guardarEscolha(k, id) {
    const d = aparelhos.find(function (x) { return x && x.kind === TIPO[k] && x.deviceId === id; });
    escolha[k] = id ? { id: id, nome: String((d && d.label) || "") } : null;
    try { if (id) localStorage.setItem(GUARDA[k], JSON.stringify(escolha[k])); else localStorage.removeItem(GUARDA[k]); } catch (e) {}
  }
  /* o aparelho guardado, como ele se chama agora neste navegador ("" se não está mais ligado) */
  function guardadoDe(k) {
    const g = escolha[k]; if (!g) return "";
    if (existe(k, g.id)) return g.id;
    const iguais = g.nome ? listaDe(k).filter(function (d) { return d.label === g.nome; }) : [];
    return iguais.length === 1 ? iguais[0].deviceId : "";
  }
  const atalho = function (id) { return id === "default" || id === "communications"; };
  /* os aparelhos de um tipo. O sistema repete o aparelho padrão com os nomes "padrão" e "comunicações": saem da lista quando há os de verdade */
  function listaDe(k) {
    const l = aparelhos.filter(function (d) { return d && d.kind === TIPO[k] && d.deviceId; });
    const reais = l.filter(function (d) { return !atalho(d.deviceId); });
    return reais.length ? reais : l;
  }
  const existe = function (k, id) { return !!id && aparelhos.some(function (d) { return d && d.kind === TIPO[k] && d.deviceId === id; }); };
  /* "padrão" aponta para um aparelho de verdade: acha qual, para marcar o certo na lista */
  function realDe(k, id) {
    if (!atalho(id)) return id || "";
    const a = aparelhos.find(function (d) { return d && d.kind === TIPO[k] && d.deviceId === id; });
    const reais = aparelhos.filter(function (d) { return d && d.kind === TIPO[k] && d.deviceId && !atalho(d.deviceId); });
    const r = a && ((a.groupId && reais.find(function (d) { return d.groupId === a.groupId; })) || (a.label && reais.find(function (d) { return d.label && a.label.slice(-d.label.length) === d.label; })));   /* "Padrão - Microfone X" é o "Microfone X" */
    return r ? r.deviceId : id;
  }
  function nomesDe(l, k) {
    const base = { cam: "Câmera", mic: "Microfone", som: "Saída de som" }[k], vistos = {};
    return l.map(function (d, i) {
      let n = String(d.label || "").replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "").replace(/\s+/g, " ").trim();   /* tira o código do fabricante do fim */
      if (k === "cam" && (/facing front/i.test(n) || (!n && d.facing === "user"))) n = "Câmera da frente";
      else if (k === "cam" && (/facing back/i.test(n) || (!n && d.facing === "environment"))) n = "Câmera de trás";
      if (!n) n = base + " " + (i + 1);
      vistos[n] = (vistos[n] || 0) + 1;
      return vistos[n] > 1 ? n + " " + vistos[n] : n;
    });
  }
  function lerAtuaisDe(d) {
    if (!d) return;
    if (d.camera && d.camera.deviceId) atuais.cam = d.camera.deviceId;
    if (d.mic && d.mic.deviceId) atuais.mic = d.mic.deviceId;
  }
  async function atualizarAparelhos() {
    if (!call) return;
    try { const r = await call.enumerateDevices(); aparelhos = (r && r.devices) || []; } catch (e) { aparelhos = []; }
    try { lerAtuaisDe(await call.getInputDevices()); } catch (e) {}
    /* o botão só aparece quando há o que escolher. No celular, durante a chamada, o Virar já troca a câmera */
    const tem = listaDe("cam").length > 1 || listaDe("mic").length > 1 || (podeSom && listaDe("som").length > 1);
    document.querySelectorAll("[data-ajustes]").forEach(function (b) { b.hidden = !tem || (b.id === "cAjustes" && movel); });
    if (!$("aparelhos").hidden) pintarAparelhos();
  }
  function pintarAparelhos() {
    [["cam", "apCam", "apCamCx"], ["mic", "apMic", "apMicCx"], ["som", "apSom", "apSomCx"]].forEach(function (x) {
      const k = x[0], sel = $(x[1]), l = listaDe(k), at = realDe(k, atuais[k]), nomes = nomesDe(l, k), marcado = l.some(function (d) { return d.deviceId === at; });
      $(x[2]).hidden = !l.length || (k === "som" && !podeSom);
      const h = (marcado ? "" : '<option value="" selected disabled>Padrão do sistema</option>') +
        l.map(function (d, i) { return '<option value="' + esc(d.deviceId) + '"' + (d.deviceId === at ? " selected" : "") + ">" + esc(nomes[i]) + "</option>"; }).join("");
      if (sel._h !== h) { sel._h = h; sel.innerHTML = h; }
      sel.value = marcado ? at : "";   /* se a troca não deu certo, a lista volta a marcar o que está em uso */
      sel.disabled = l.length < 2 && marcado;
    });
    const semCam = call && call.participants().local && !faixa(call.participants().local, "video");
    $("apNota").textContent = semCam ? "A sua câmera está desligada. Ligue no botão Câmera para ver a imagem." : "A escolha fica guardada neste aparelho para as próximas chamadas.";
  }
  async function aplicarSom(id) {
    atuais.som = id || ""; if (id) sairPor(id);
    if (!podeSom || !id) return;
    for (const a of Array.from(sons.values())) { try { await a.setSinkId(id); } catch (e) {} }
  }
  async function trocarAparelho(k, id) {
    if (!call || !id) return;
    aviso("apAviso", "");
    try {
      if (k === "som") await aplicarSom(id);
      else {
        const d = await call.setInputDevicesAsync(k === "cam" ? { videoDeviceId: id } : { audioDeviceId: id });
        const ficou = d && (k === "cam" ? d.camera : d.mic);
        if (!ficou || ficou.deviceId !== id) {   /* a Daily não conseguiu abrir o aparelho pedido e ficou com o que estava */
          lerAtuaisDe(d); pintarAparelhos();
          return void aviso("apAviso", k === "cam" ? "Não consegui usar esta câmera. Veja se outro programa está usando ela e tente de novo." : "Não consegui usar este microfone. Veja se outro programa está usando ele e tente de novo.");
        }
        atuais[k] = id;
        if (!emChamada && /câmera ou o microfone/.test($("antesAviso").textContent)) aviso("antesAviso", "");   /* o aviso de câmera com problema deixa de valer */
      }
      guardarEscolha(k, id);
    } catch (e) { aviso("apAviso", "Não consegui trocar agora. Tente de novo."); }
    pintarAparelhos(); pintar();
  }
  /* a escolha guardada que não deu para conferir antes de o navegador liberar a câmera: confere agora */
  async function aplicarGuardados() {
    for (const k of ["cam", "mic"]) {
      const id = guardadoDe(k);
      if (id && realDe(k, atuais[k]) !== id) {
        try { const d = await call.setInputDevicesAsync(k === "cam" ? { videoDeviceId: id } : { audioDeviceId: id }); lerAtuaisDe(d); } catch (e) {}
      }
    }
    atuais.som = guardadoDe("som");
  }
  let apVoltar = null;
  function abrirAparelhos(botao) {
    if (!call) return;
    apVoltar = botao || null; aviso("apAviso", ""); $("aparelhos").hidden = false; pintarAparelhos();
    atualizarAparelhos();
    try { if (emChamada && typeof call.startLocalAudioLevelObserver === "function") call.startLocalAudioLevelObserver(150); } catch (e) {}
    const s = ["apCam", "apMic", "apSom"].map($).find(function (x) { return !x.disabled && !x.closest(".sl-campo").hidden; });
    try { (s || $("aparelhos").querySelector("[data-ap-fechar]")).focus(); } catch (e) {}
  }
  function fecharAparelhos() {
    if ($("aparelhos").hidden) return;
    $("aparelhos").hidden = true;
    try { if (call && emChamada && typeof call.stopLocalAudioLevelObserver === "function") call.stopLocalAudioLevelObserver(); } catch (e) {}
    try { if (apVoltar && document.body.contains(apVoltar)) apVoltar.focus(); } catch (e) {}
  }

  /* ---------- a chamada ---------- */
  function eventos() {
    ["participant-joined", "participant-updated", "participant-left", "track-started", "track-stopped", "started-camera", "joined-meeting", "local-screen-share-started", "local-screen-share-stopped"].forEach(function (n) { call.on(n, pintar); });
    call.on("started-camera", atualizarAparelhos); call.on("available-devices-updated", atualizarAparelhos);   /* ligou ou tirou uma câmera, um fone */
    call.on("selected-devices-updated", function (ev) { lerAtuaisDe(ev && ev.devices); if (!$("aparelhos").hidden) pintarAparelhos(); });
    call.on("camera-error", function (ev) {
      const t = ev && ev.error && ev.error.type;
      const txt = t === "permissions" ? "O navegador bloqueou a câmera ou o microfone. Toque no cadeado ao lado do endereço, permita os dois e atualize a página."
        : t === "not-found" ? "Não encontrei câmera ou microfone neste aparelho. Dá para entrar e só ouvir."
        : t === "cam-in-use" || t === "mic-in-use" || t === "cam-mic-in-use" ? "A câmera ou o microfone está em uso por outro programa. Feche o outro programa e atualize a página" + (listaDe("cam").length > 1 ? ", ou escolha outra câmera em Ajustes." : ".")
        : "Não consegui ligar a câmera ou o microfone. Atualize a página e permita os dois.";
      if (emChamada) { const f = $("faixa"); f._h = ""; f.textContent = txt; f.hidden = false; } else aviso("antesAviso", txt);
      pintar(); atualizarAparelhos();
    });
    call.on("local-audio-level", function (ev) { const w = Math.min(100, Math.round((ev && ev.audioLevel || 0) * 300)) + "%"; $("nivel").style.width = w; $("apNivel").style.width = w; });
    call.on("network-connection", function (ev) { if (!ev) return; if (ev.event === "interrupted") reconectando = true; else if (ev.event === "connected") reconectando = false; pintarFaixa(); });
    call.on("network-quality-change", function (ev) { const q = ev && (ev.networkState || ev.threshold); const antes = redeRuim; redeRuim = q === "low" || q === "bad" || q === "very-low"; if (antes !== redeRuim) contarRede(); ajustar(); });
    call.on("cpu-load-change", function (ev) { cpuAlta = !!ev && ev.cpuLoadState === "high"; ajustar(); if (cpuAlta && ruido) trocarRuido(false, "Este aparelho ficou sobrecarregado: desliguei o filtro de ruído."); });
    call.on("remote-participants-audio-level", ouvirNiveis);
    call.on("nonfatal-error", function (ev) { if (ev && ev.type === "audio-processor-error") ruidoFalhou(); });
    call.on("participant-joined", function (ev) { if (redeRuim) contarRede(); if (ev && ev.participant) foraDe.delete(ev.participant.user_name); pintarFaixa(); });
    call.on("participant-left", function (ev) { const p = ev && ev.participant; if (p && pausaDe.get(p.session_id)) { pausaDe.delete(p.session_id); foraDe.set(p.user_name, Date.now()); } pintarFaixa(); });
    call.on("track-stopped", function (ev) { const p = ev && ev.participant; if (p && p.local && emChamada) religar(2000); });
    call.on("error", function (ev) {
      const t = ev && ev.error && ev.error.type, dito = String((ev && ev.errorMsg) || (ev && ev.error && ev.error.msg) || "").slice(0, 120);
      try { console.log("sala: a Daily encerrou com erro:", t || "(sem tipo)", dito); } catch (e) {}
      motivoSaida = /payment-method/i.test(dito) ? "pagamento" : t === "ejected" ? "ejetado" : t === "exp-room" || t === "exp-token" ? "venceu" : t === "no-room" ? "terminou" : t === "meeting-full" ? "cheia" : t === "not-allowed" ? "recusada" : t === "end-of-life" ? "antiga" : "conexao";
      if (emChamada) return;
      $("entrar").disabled = false; $("entrar").textContent = "Entrar na sala";
      if (motivoSaida === "terminou" || motivoSaida === "venceu") return fim("terminou");
      /* quem atende vê o motivo de verdade (é ele quem resolve); o convidado vê só o que fazer */
      aviso("antesAviso", motivoSaida === "pagamento" ? (anfitriao ? "A Daily recusou a entrada: a conta está sem forma de pagamento. No painel da Daily, abra Billing e cadastre um cartão." : "A sala ainda não está disponível. Avise quem convidou você.")
        : motivoSaida === "cheia" ? "Não consegui entrar na sala. Ela está cheia."
        : "Não consegui entrar na sala. Tente de novo." + (anfitriao && dito && motivoSaida === "conexao" ? " Motivo informado pela Daily: " + dito + "." : ""));
    });
    call.on("app-message", function (ev) { const d = ev && ev.data; if (d && d.sala === "rede") { redeDe.set(ev.fromId, d.ruim === true); pintarFaixa(); return; } if (d && d.sala === "pausa") { if (d.on === true) pausaDe.set(ev.fromId, 1); else pausaDe.delete(ev.fromId); pintarFaixa(); return; } if (grava) grava.mensagem(ev); });
    call.on("left-meeting", function () { if (emChamada) saiu(); });
  }
  async function prepararChamada() {
    try { if (!(window.Daily || window.DailyIframe)) await carregarScript(DAILY_JS); } catch (e) { aviso("antesAviso", "Não consegui carregar a chamada. Confira a internet e atualize a página."); return; }
    const D = window.Daily || window.DailyIframe;
    if (!D || typeof D.createCallObject !== "function") { aviso("antesAviso", "Não consegui carregar a chamada. Atualize a página."); return; }
    let sup = { supported: true };
    try { if (typeof D.supportedBrowser === "function") sup = D.supportedBrowser() || sup; } catch (e) {}
    if (sup.supported === false) return fim("navegador");
    movel = !!sup.mobile || /Android|iPhone|iPad/i.test(navigator.userAgent); podeTela = !!sup.supportsScreenShare && !movel; ruidoPode = !!sup.supportsAudioProcessing; ruido = false; pintarRuido();
    $("cVirar").hidden = !movel; $("cTela").hidden = !(podeTela && anfitriao);
    try { call = D.createCallObject({ subscribeToTracksAutomatically: true, sendSettings: Object.assign(qualidade(false), { screenVideo: "motion-and-detail-balanced" }) }); } catch (e) { aviso("antesAviso", "Não consegui abrir a chamada. Atualize a página."); return; }
    eventos();
    /* se a pessoa ainda não respondeu ao pedido do navegador, explica o que fazer */
    const lembrete = setTimeout(function () { if (!$("antesAviso").textContent) aviso("antesAviso", "O navegador está pedindo para usar a câmera e o microfone. Toque em Permitir.", "info"); }, 1800);
    /* se a pessoa já escolheu câmera e microfone neste aparelho, abre direto neles (quando ainda existem) */
    lerEscolha();
    const abrir = {};
    try { const r0 = await Promise.race([call.enumerateDevices(), new Promise(function (r) { setTimeout(function () { r(null); }, 2500); })]); aparelhos = (r0 && r0.devices) || []; } catch (e) {}
    if (guardadoDe("cam")) abrir.videoSource = guardadoDe("cam");
    if (guardadoDe("mic")) abrir.audioSource = guardadoDe("mic");
    try { await (voltando ? ateQue(call.startCamera(abrir), 12000) : call.startCamera(abrir)); } catch (e) { /* o aviso vem pelo evento camera-error */ }
    clearTimeout(lembrete); if (/Toque em Permitir\.$/.test($("antesAviso").textContent)) aviso("antesAviso", "");
    try { if (typeof call.startLocalAudioLevelObserver === "function") call.startLocalAudioLevelObserver(150); } catch (e) {}
    $("entrar").disabled = false;
    pintar();
    try { await atualizarAparelhos(); await aplicarGuardados(); await atualizarAparelhos(); } catch (e) {}
    pintar();
  }
  async function entrar(auto) {
    auto = auto === true;
    const b = $("entrar"), nome = anfitriao ? "" : $("nome").value.replace(/\s+/g, " ").trim();
    aviso("antesAviso", "");
    if (!anfitriao && nome.length < 2) { aviso("antesAviso", "Escreva o seu nome para entrar."); $("nome").focus(); return; }
    if (!call) { aviso("antesAviso", "A chamada ainda está carregando. Espere um instante e toque de novo."); return; }
    b.disabled = true; b.textContent = "Entrando…";
    const r = await funcao({ acao: "entrar", codigo: codigo, nome: nome });
    if (!r.ok) {
      b.disabled = false; b.textContent = "Entrar na sala";
      if (r.motivo === "cedo") return cedo(r.inicio);
      if (r.motivo === "terminou" || r.motivo === "invalido") return fim(r.motivo);
      aviso("antesAviso", r.erro || "Não consegui abrir a entrada da sala. Tente de novo."); return;
    }
    if (r.expira_em) info.expira_em = r.expira_em;
    try { if (!anfitriao) localStorage.setItem("sala_nome", nome); } catch (e) {}
    motivoSaida = "";
    try { await call.join({ url: r.url, token: r.token }); }
    catch (e) { if ($("sala").dataset.estado === "antes") { b.disabled = false; b.textContent = "Entrar na sala"; if (!$("antesAviso").textContent) aviso("antesAviso", "Não consegui entrar na sala. Tente de novo."); } return; }
    economia = false; redeRuim = false; cpuAlta = false; redeDe.clear(); foraDe.clear(); emPausa = false; religaN = 0;
    if (!auto) { quer.ruido = false; try { quer.mic = call.localAudio() !== false; quer.cam = call.localVideo() !== false; } catch (e) {} }
    lembrar(true);
    emChamada = true; entrouEm = Date.now(); sozinhoDesde = 0;
    try { if (typeof call.stopLocalAudioLevelObserver === "function") call.stopLocalAudioLevelObserver(); } catch (e) {}
    ligar($("previa"), null);
    const comPainel = anfitriao && !DENTRO;
    $("painelHost").hidden = !comPainel; $("cSala").hidden = !comPainel; painelAberto = true; tinhaGente = false; if (comPainel) $("painelHost").innerHTML = painelLink(true);
    $("slTitulo").textContent = anfitriao ? "Sua sala" : (info && info.com ? "Sessão com " + info.com : "Sala de sessão");
    mostrar("chamada"); travarTela(); contar(); pintar();
  }
  function contar() {
    const t = $("slTempo"); t.hidden = false; clearInterval(relogio);
    const volta = function () {
      if (emChamada && sozinhoDesde && Date.now() - sozinhoDesde > (anfitriao ? SOZINHO_MIN.anfitriao : SOZINHO_MIN.convidado) * 60000) { sozinhoDesde = 0; motivoSaida = "sozinho"; try { call.leave(); } catch (e) { saiu(); } return; }
      const s = Math.max(0, Math.floor((Date.now() - entrouEm) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), z = function (n) { return String(n).padStart(2, "0"); }; t.textContent = (h ? h + ":" : "") + z(m) + ":" + z(s % 60);
    };
    volta(); relogio = setInterval(volta, 1000);
  }
  /* a tela não apaga durante a chamada (onde o aparelho deixa) */
  async function travarTela() { try { if (navigator.wakeLock && document.visibilityState === "visible") trava = await navigator.wakeLock.request("screen"); } catch (e) {} }
  document.addEventListener("visibilitychange", function () { if (emChamada && document.visibilityState === "visible") travarTela(); });

  /* ---------- reduzir ruído ----------
     Filtro da Daily no microfone de quem liga: tira ventilador, rua, teclado. Pesa no processador e é cobrado por minuto de uso:
     começa sempre desligado, e a sala desliga sozinha se o aparelho não der conta. */
  let ruido = false, ruidoMexendo = false, ruidoPode = false, ruidoAviso = "", ruidoTempo = 0;
  function pintarRuido() { const b = $("cRuido"); b.hidden = !ruidoPode; b.disabled = ruidoMexendo; b.classList.toggle("ativo", ruido); b.setAttribute("aria-pressed", String(ruido)); b.querySelector("span").textContent = movel ? "Ruído" : ruidoMexendo ? "Um instante" : ruido ? "Ruído reduzido" : "Reduzir ruído"; b.setAttribute("aria-label", ruido ? "Desligar o filtro de ruído" : "Reduzir o ruído do meu microfone"); }
  function avisarRuido(t) { ruidoAviso = t; clearTimeout(ruidoTempo); ruidoTempo = setTimeout(function () { ruidoAviso = ""; pintarFaixa(); }, 9000); pintarFaixa(); }
  async function trocarRuido(on, aviso) {
    if (!call || !ruidoPode || ruidoMexendo) return;
    ruidoMexendo = true; pintarRuido(); let certo = true;
    try { await call.updateInputSettings({ audio: { processor: { type: on ? "noise-cancellation" : "none" } } }); } catch (e) { certo = false; }
    ruidoMexendo = false; ruido = on && certo; quer.ruido = ruido; pintarRuido();
    if (on && !certo) avisarRuido("Não consegui ligar o filtro de ruído neste aparelho. O seu microfone continua como estava."); else if (aviso) avisarRuido(aviso);
  }
  /* quando o filtro falha, a Daily desliga o microfone: liga de novo, sem o filtro */
  function ruidoFalhou() {
    ruido = false; quer.ruido = false; pintarRuido();
    if (quer.mic && call) try { call.setLocalAudio(true); } catch (e) {}
    avisarRuido("O filtro de ruído pesou neste aparelho e foi desligado. O seu microfone continua ligado.");
  }

  /* ---------- pausa e volta sozinha ----------
     Atendeu uma ligação ou abriu outro aplicativo: o celular tira a câmera e o microfone da página e pode derrubar a chamada.
     Quem ficou vê que a pessoa está em pausa. Quando ela volta para esta tela, a sala entra de novo sem perguntar nada. */
  const VOLTA_MS = 15 * 60000, CHAVE_VOLTA = "sala_volta", quer = { mic: true, cam: true, ruido: false }, pausaDe = new Map(), foraDe = new Map();
  let voltando = false, voltaAte = 0, voltaTempo = 0, tentando = false, vezes = 0, destruindo = null, religa = 0, religaN = 0, emPausa = false;
  function lembrar(on) { try { if (on) sessionStorage.setItem(CHAVE_VOLTA, JSON.stringify({ c: codigo, em: Date.now(), mic: quer.mic, cam: quer.cam })); else sessionStorage.removeItem(CHAVE_VOLTA); } catch (e) {} }
  function lembrado() { try { const v = JSON.parse(sessionStorage.getItem(CHAVE_VOLTA) || "null"); return v && v.c === codigo && Date.now() - v.em < VOLTA_MS ? v : null; } catch (e) { return null; } }
  const ateQue = function (p, ms) { return Promise.race([Promise.resolve(p), new Promise(function (r) { setTimeout(r, ms); })]); };   /* a volta não fica presa esperando a câmera */
  function comecarVolta() {
    voltando = true; vezes = 0; voltaAte = Date.now() + VOLTA_MS; lembrar(true);
    $("saiuTitulo").textContent = "A chamada foi interrompida"; $("saiuTexto").textContent = "Estou voltando para a sala. Se você atendeu uma ligação, termine com calma: a volta é automática quando esta tela estiver aberta.";
    $("saiuAcoes").innerHTML = '<button class="sl-btn" type="button" data-voltar>Voltar agora</button><button class="sl-btn sec" type="button" data-nao-voltar>Não voltar</button>';
    mostrar("saiu"); marcarVolta(1200);
  }
  function marcarVolta(ms) { clearTimeout(voltaTempo); if (voltando) voltaTempo = setTimeout(tentarVolta, ms); }
  function pararVolta() { voltando = false; clearTimeout(voltaTempo); lembrar(false); }
  async function tentarVolta() {
    if (!voltando || tentando) return;
    if (document.visibilityState !== "visible" || navigator.onLine === false) return;   /* quando a tela ou a internet voltar, tenta na hora */
    if (Date.now() > voltaAte) { pararVolta(); motivoSaida = "conexao"; return telaSaiu(); }
    tentando = true; vezes++;
    try { await ateQue(destruindo, 5000); if (call) { const c = call; call = null; await ateQue(c.destroy(), 5000); } await prepararChamada(); if (call && voltando) { aplicarQuer(); await entrar(true); } } catch (e) {}
    tentando = false;
    if (emChamada) { voltando = false; if (quer.ruido) trocarRuido(true); if (equilibra) equilibrar(true); return religar(3000); }
    if ($("sala").dataset.estado === "fim") return pararVolta();   /* a sala foi encerrada enquanto isso */
    if (voltando) { if ($("sala").dataset.estado !== "saiu") mostrar("saiu"); marcarVolta(Math.min(15000, 2000 * vezes)); }
  }
  /* quem estava com o microfone ou a câmera desligados volta do mesmo jeito */
  function aplicarQuer() { try { if (!quer.mic) call.setLocalAudio(false); if (!quer.cam) call.setLocalVideo(false); } catch (e) {} }
  const parou = function (tipo) { const p = call && call.participants().local, t = p && p.tracks && p.tracks[tipo], f = t && (t.persistentTrack || t.track); return !t || t.state === "blocked" && !(t.blocked && t.blocked.byPermissions) || !(t.state === "blocked") && (!f || f.readyState === "ended" || f.muted); };
  /* a ligação terminou e a chamada continua de pé: pega de volta o microfone e a câmera que o celular tirou */
  function religar(ms) { clearTimeout(religa); religa = setTimeout(function () {
    if (!emChamada || !call || document.visibilityState !== "visible") return;
    const m = quer.mic && parou("audio"), v = quer.cam && parou("video");
    if (!m && !v) { religaN = 0; return pausar(false); }
    if (++religaN > 60) return;
    try { if (m) { call.setLocalAudio(false, { forceDiscardTrack: true }); call.setLocalAudio(true); } if (v) { call.setLocalVideo(false); call.setLocalVideo(true); } } catch (e) {}
    religar(4000);
  }, ms); }
  function pausar(on) { if (emPausa === on) return; emPausa = on; if (emChamada && call) try { call.sendAppMessage({ sala: "pausa", on: on }, "*"); } catch (e) {} }
  const primeiroNome = function (n) { return String(n || "A outra pessoa").split(" ")[0]; };
  function pausaDeQuem() {
    if (!call || !emChamada) return ""; const ps = call.participants();
    foraDe.forEach(function (em, n) { if (Date.now() - em > VOLTA_MS) foraDe.delete(n); });
    const k = Object.keys(ps).find(function (k) { return k !== "local" && pausaDe.get(ps[k].session_id); });
    if (k) return primeiroNome(ps[k].user_name) + " está em pausa: atendeu uma ligação ou abriu outro aplicativo.";
    const n = foraDe.keys().next().value; return n ? primeiroNome(n) + " caiu ao sair da tela. A volta é automática quando abrir a sala de novo." : "";
  }
  document.addEventListener("visibilitychange", function () {
    if (grava && document.visibilityState === "visible") grava.acordar();
    if (document.visibilityState === "visible") { if (voltando) marcarVolta(300); else if (emChamada) religar(1500); }
    else if (emChamada) { lembrar(true); if (movel) pausar(true); }
  });
  window.addEventListener("online", function () { if (voltando) marcarVolta(500); });
  window.addEventListener("pageshow", function (e) { if (e.persisted && voltando) marcarVolta(300); });

  function saiu() {
    if (grava) grava.saiu();   /* antes de soltar as imagens e os sons: fecha a gravação e termina o envio */
    emChamada = false; clearInterval(relogio); clearTimeout(voltaEm); clearTimeout(religa); emPausa = false; pausaDe.clear(); $("slTempo").hidden = true; $("aparelhos").hidden = true;
    try { if (trava) trava.release(); } catch (e) {} trava = null;
    quadros.forEach(function (el) { ligar(el.querySelector("video"), null); el.remove(); }); quadros.clear();
    sons.forEach(function (a) { ligar(a, null); a.remove(); }); sons.clear(); ligar($("eu"), null);
    try { if (call && typeof call.destroy === "function") destruindo = Promise.resolve(call.destroy()).catch(function () {}); } catch (e) {} call = null;
    if (motivoSaida === "" || motivoSaida === "conexao") return comecarVolta();   /* não foi a pessoa que saiu: volta sozinha */
    lembrar(false); telaSaiu();
  }
  function telaSaiu() {
    const T = {
      encerrou: ["Sala encerrada", "O link deixou de funcionar. Para outra sessão, crie uma sala nova."],
      ejetado: ["A sessão foi encerrada", anfitriao ? "A sala foi fechada." : "Quem atende você fechou a sala."],
      venceu: ["O tempo desta sala terminou", anfitriao ? "Crie uma sala nova na sua área." : "Peça um link novo a quem atende você."],
      terminou: ["Este link já terminou", anfitriao ? "Crie uma sala nova na sua área." : "Peça um link novo a quem atende você."],
      conexao: ["A conexão caiu", "Confira a internet e entre de novo."],
      antiga: ["Esta página está desatualizada", "Atualize a página para entrar de novo."],
      pagamento: ["A sala não está disponível", anfitriao ? "A conta da Daily está sem forma de pagamento. No painel da Daily, abra Billing e cadastre um cartão." : "Avise quem convidou você."],
      sozinho: ["A chamada foi fechada", "Passou muito tempo sem mais ninguém na sala. Se ainda for usar, é só entrar de novo."]
    }[motivoSaida] || ["Você saiu da sala", "Se foi sem querer, é só entrar de novo."];
    const volta = motivoSaida === "" || motivoSaida === "saiu" || motivoSaida === "conexao" || motivoSaida === "antiga" || motivoSaida === "sozinho";
    /* quem atende saiu sem encerrar: a sala continua aberta e o link continua valendo. Lembra de encerrar. */
    const aberta = anfitriao && volta;
    $("saiuTitulo").textContent = T[0]; $("saiuTexto").textContent = T[1] + (aberta ? (DENTRO ? " A sala continua aberta. Para fechar, encerre a sessão no painel ao lado." : " A sala continua aberta e o link ainda funciona. Se a sessão acabou, encerre a sala.") : "");
    $("saiuAcoes").innerHTML = (volta ? '<button class="sl-btn" type="button" data-de-novo>Entrar de novo</button>' : "") + (aberta && !DENTRO ? '<button class="sl-btn perigo" type="button" data-encerrar-depois>Encerrar a sala</button>' : "") + (anfitriao && !DENTRO ? '<a class="sl-btn sec" href="' + AREA + '">Voltar para a Clínica</a>' : "");
    mostrar("saiu");
  }
  async function sair() { if (!call) return; motivoSaida = "saiu"; try { await call.leave(); } catch (e) { saiu(); } }
  async function encerrar(botao) {
    if (!botao._certeza) { botao._certeza = true; const o = botao.textContent; botao.textContent = "Confirmar: encerrar para todos"; setTimeout(function () { botao._certeza = false; botao.textContent = o; }, 5000); return; }
    botao.disabled = true; botao.textContent = "Encerrando…"; motivoSaida = "encerrou";
    try { const ps = call.participants(); Object.keys(ps).forEach(function (k) { if (k !== "local") call.updateParticipant(k, { eject: true }); }); } catch (e) {}
    const r = await funcao({ acao: "encerrar", codigo: codigo });
    if (!r.ok) { motivoSaida = ""; botao.disabled = false; botao.textContent = "Encerrar a sala"; const f = $("faixa"); f._h = ""; f.textContent = r.erro || "Não consegui encerrar a sala. Tente de novo."; f.hidden = false; return; }
    try { await call.leave(); } catch (e) { saiu(); }
  }

  /* a tela da sessão mandou encerrar: tira as pessoas, apaga a sala e sai (a confirmação já foi feita lá) */
  async function encerrarDeFora() {
    if (!anfitriao) return;
    pararVolta(); motivoSaida = "encerrou";
    try { if (call && emChamada) { const ps = call.participants(); Object.keys(ps).forEach(function (k) { if (k !== "local") call.updateParticipant(k, { eject: true }); }); } } catch (e) {}
    await funcao({ acao: "encerrar", codigo: codigo });
    if (call && emChamada) { try { await call.leave(); } catch (e) { saiu(); } return; }
    $("saiuTitulo").textContent = "Sala encerrada"; $("saiuTexto").textContent = "O link deixou de funcionar."; $("saiuAcoes").innerHTML = "";
    mostrar("saiu");
  }
  if (DENTRO) window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || e.source !== window.parent || !e.data || e.data.para !== "sala") return;
    if (e.data.acao === "modo") { const quer = e.data.modo === "mini"; if (document.documentElement.classList.contains("sl-canto") !== quer) { document.documentElement.classList.toggle("sl-canto", quer); quadros.forEach(encaixar); } avisarPai(); }
    else if (e.data.acao === "sessao") { const x = e.data.sessao || {}; daSessao = /^[0-9a-f-]{36}$/i.test(x.id || "") ? { id: x.id, cliente: String(x.cliente || "").slice(0, 80), numero: Number(x.numero) || 0, avulsa: !!x.avulsa } : null; if (grava && daSessao) grava.auto({ gravar: !!x.gravar, transcrever: !!x.transcrever, tipo: x.tipo }); avisarPai(); if (grava && emChamada) grava.gente(); }
    else if (e.data.acao === "titulo") { if (daSessao) daSessao.cliente = String(e.data.titulo || "").slice(0, 80); }
    else if (e.data.acao === "auto") { if (grava) grava.auto(e.data); avisarPai(); }
    else if (e.data.acao === "ritmo") { if (grava) grava.ritmo(e.data.curto); }
    else if (e.data.acao === "texto-agora") { if (grava) grava.descarregar(); }
    else if (e.data.acao === "encerrar") encerrarDeFora();
    else if (e.data.acao === "sair") sair();
  });

  /* ---------- cliques ---------- */
  document.addEventListener("click", function (e) {
    if (volAberto && !e.target.closest(".sl-vol")) { volAberto = ""; volumesTodos(); }
    const b = e.target.closest("button,a"); if (!b) return;
    if (b.hasAttribute("data-vol")) { const d = b.parentNode.dataset.de; volAberto = volAberto === d ? "" : d; return void volumesTodos(); }
    if (b.hasAttribute("data-vol-normal")) { const p = donoVol(b); if (p) { volumes.set(chaveVol(p), 1); volumesTodos(); } return; }
    if (b.hasAttribute("data-copiar")) return void copiar(b);
    if (b.hasAttribute("data-voltar")) { vezes = 0; return void marcarVolta(0); }
    if (b.hasAttribute("data-nao-voltar")) { pararVolta(); motivoSaida = "saiu"; if (call) { try { call.destroy(); } catch (e2) {} call = null; } return void telaSaiu(); }
    if (b.hasAttribute("data-de-novo")) return void location.reload();
    if (b.hasAttribute("data-encerrar")) return void encerrar(b);
    if (b.hasAttribute("data-encerrar-depois")) {   /* quem atende já saiu da chamada e encerra a sala pela tela de saída */
      b.disabled = true; b.textContent = "Encerrando…";
      return void funcao({ acao: "encerrar", codigo: codigo }).then(function (r) {
        if (!r.ok) { b.disabled = false; b.textContent = "Encerrar a sala"; $("saiuTexto").textContent = r.erro || "Não consegui encerrar a sala. Tente de novo."; return; }
        $("saiuTitulo").textContent = "Sala encerrada"; $("saiuTexto").textContent = "O link deixou de funcionar. Para outra sessão, crie uma sala nova.";
        $("saiuAcoes").innerHTML = '<a class="sl-btn" href="' + AREA + '">Voltar para a Clínica</a>';
      });
    }
    if (b.hasAttribute("data-som")) { somTravado = false; sons.forEach(function (a) { const p = a.play(); if (p && p.catch) p.catch(function () {}); }); return void pintarFaixa(); }
    if (b.hasAttribute("data-parar-tela")) { try { call.stopScreenShare(); } catch (e2) {} return; }
    if (b.hasAttribute("data-ap-fechar")) return void fecharAparelhos();
    if (!call) return;
    if (b.hasAttribute("data-ajustes")) return void abrirAparelhos(b);
    if (b.hasAttribute("data-mic")) { try { quer.mic = !call.localAudio(); call.setLocalAudio(!call.localAudio()); } catch (e2) {} return; }
    if (b.hasAttribute("data-cam")) { try { quer.cam = !call.localVideo(); call.setLocalVideo(!call.localVideo()); } catch (e2) {} return; }
    if (b.id === "cRuido") return void trocarRuido(!ruido);
    if (b.id === "cVirar") { try { call.cycleCamera({ preferDifferentFacingMode: true }); } catch (e2) {} return; }
    if (b.id === "cTela") { try { if (faixa(call.participants().local, "screenVideo")) call.stopScreenShare(); else call.startScreenShare(); } catch (e2) {} return; }
    if (b.id === "cSala") { painelAberto = !painelAberto; return void pintar(); }
    if (b.id === "cSair") return void sair();
  });
  [["cam", "apCam"], ["mic", "apMic"], ["som", "apSom"]].forEach(function (x) { $(x[1]).addEventListener("change", function () { trocarAparelho(x[0], this.value); }); });
  $("aparelhos").addEventListener("click", function (e) { if (e.target === this) fecharAparelhos(); });   /* toque fora da janela fecha */
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { fecharAparelhos(); if (volAberto) { volAberto = ""; volumesTodos(); } } });
  $("entrar").addEventListener("click", entrar);
  $("nome").addEventListener("keydown", function (e) { if (e.key === "Enter") entrar(); });
  window.addEventListener("pagehide", function () { try { if (call && emChamada) call.leave(); } catch (e) {} });

  /* ---------- começar ---------- */
  (async function () {
    document.querySelectorAll("[data-mic] i").forEach(function (i) { i.innerHTML = IC.mic; }); document.querySelectorAll("[data-cam] i").forEach(function (i) { i.innerHTML = IC.cam; });
    $("cVirar").querySelector("i").innerHTML = IC.virar; $("cTela").querySelector("i").innerHTML = IC.tela; $("cSala").querySelector("i").innerHTML = IC.link; $("cSair").querySelector("i").innerHTML = IC.sair; $("cRuido").querySelector("i").innerHTML = IC.ruido;
    document.querySelectorAll("[data-ajustes] i").forEach(function (i) { i.innerHTML = IC.ajustes; });
    if (!/^[A-Za-z0-9]{16,40}$/.test(codigo)) return fim("invalido");
    if (typeof SUPABASE_URL !== "string") return fim("indisponivel");
    const r = await funcao({ acao: "ver", codigo: codigo });
    if (r.motivo === "cedo") return cedo(r.inicio);
    if (!r.ok) return fim(r.motivo || "indisponivel", r.motivo === "indisponivel" ? "" : r.erro);
    info = r; anfitriao = !!r.anfitriao;
    $("antesTitulo").textContent = anfitriao ? "A sua sala está pronta" : (r.com ? "Sessão com " + r.com : "Sala de sessão");
    $("antesTexto").textContent = anfitriao ? (DENTRO ? "Confira a câmera e o microfone e entre. O link para mandar fica logo abaixo do vídeo." : "Mande o link para a pessoa e entre. Ela entra sem login, pelo celular ou pelo computador.") : "Confira a câmera e o microfone e toque em entrar.";
    $("campoNome").hidden = anfitriao;
    if (!anfitriao) { try { $("nome").value = localStorage.getItem("sala_nome") || ""; } catch (e) {} }
    $("painelLinkAntes").hidden = !anfitriao || DENTRO; if (anfitriao && !DENTRO) $("painelLinkAntes").innerHTML = painelLink(false);
    $("slTitulo").textContent = anfitriao ? "Sua sala" : (r.com ? "Sessão com " + r.com : "Sala de sessão");
    document.title = $("slTitulo").textContent + " | Ressignificar";
    if (/FBAN|FBAV|Instagram|Line\//i.test(navigator.userAgent)) aviso("antesAviso", "Se a câmera não abrir aqui, toque nos três pontinhos e escolha abrir no navegador.", "info");
    /* a página recarregou no meio da chamada (o celular fecha páginas que ficam atrás de outro aplicativo): entra direto */
    const v = lembrado();
    if (v && (anfitriao || $("nome").value.trim().length > 1)) { quer.mic = v.mic !== false; quer.cam = v.cam !== false; return comecarVolta(); }
    mostrar("antes");
    prepararChamada();
  })();
})();
