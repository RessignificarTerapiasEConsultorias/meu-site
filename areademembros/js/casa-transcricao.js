/* Minha Clínica: a transcrição da sessão.
   Os trechos de fala chegam da sala (sala/ouvido.js) e viram texto aqui, neste computador (js/transcrever.js). O áudio não é enviado nem guardado.
   Transcreve durante a chamada, guarda a cada trecho e, de tempos em tempos, a IA já escreve o rascunho dos campos.
   Só espera a chamada acabar se o computador não der conta. Cada mudança avisa a tela pelo evento "casa-transcricao".
   Só o texto vai para o banco, e só quem atendeu lê. O servidor (função "sessao-resumo") escreve o rascunho de tema, resumo e tarefa. */
(function (C) {
  "use strict";
  const esc = C.esc, LENTO = 27000, LENTO_CPU = 45000, TRAVOU = 120000, IA_PRIMEIRA = 75000, IA_CADA = 240000, IA_TEXTO = 700, JS = "js/transcrever.js?v=20261227b";
  const por = new Map();            /* id da sessão -> { sid, fila, falas, base, autoriz, chamada, urgente, total, feitos, erro } */
  const banco = {};                 /* o que já está guardado: id -> linha, sem o texto */
  const avulsas = new Set();        /* reuniões sem ficha: o mesmo caminho, guardado em outro lugar */
  let motor = null, abrindo = null, pesado = false, rodando = false, aoBaixar = null, dorme = 0, baixado = null, temGpu = false, ultimo = 1e9, aliviar = false, lentos = 0;
  const z = function (n) { return String(n).padStart(2, "0"); };
  const rel = function (s) { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600); return (h ? h + ":" : "") + z(Math.floor(s % 3600 / 60)) + ":" + z(s % 60); };
  const pausa = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  /* frases que esta IA costuma inventar quando não há fala */
  const INVENTA = /^(legendas? (pela|por|da) .*|.*amara\.org.*|obrigad[oa] por assistir.*|inscreva-se no canal.*|e a[ií],? pessoal\W*|\W*)$/i;

  const avisar = function (sid) { try { document.dispatchEvent(new CustomEvent("casa-transcricao", { detail: { sid: sid || "" } })); } catch (e) {} pilula(); };
  /* fora da tela da sessão: uma faixa pequena mostra que a conversa ainda está virando texto */
  function pilula() {
    const t = Array.from(por.values()).find(function (x) { return !x.chamada && (x.fila.length || x.urgente) && (location.hash || "").indexOf("#/sessao/" + x.sid) !== 0; });
    let e = document.getElementById("kTextoPil");
    if (!t) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement("div"); e.id = "kTextoPil"; e.className = "k-texto-pil"; e.setAttribute("role", "status"); (document.getElementById("casa") || document.body).appendChild(e); }
    e.innerHTML = progresso(t, true);
  }
  function fase(t) {
    if (t.erro && !rodando) return t.erro;
    if (t.fila.length && !motor) return baixado != null && baixado < 0.98 ? "Baixando a IA de transcrição: " + Math.round(baixado * 100) + "%. Só na primeira vez." : "Abrindo a IA de transcrição…";
    if (t.fila.length) return "Passando a conversa para texto: " + t.feitos + " de " + t.total + (t.total === 1 ? " trecho." : " trechos.");
    return "A IA está lendo a conversa e escrevendo o rascunho…";
  }
  const barra = function (t) { return '<i class="ks-barra"><u style="width:' + Math.round(t.total ? Math.max(4, t.feitos / t.total * 100) : 4) + '%"></u></i>'; };
  const progresso = function (t, curto) { return '<span class="ks-prog-t"><b>' + esc(fase(t)) + "</b>" + barra(t) + "<small>" + (curto ? "Não feche esta página." : "Não feche esta página. Eu aviso quando o rascunho estiver pronto para revisar.") + "</small></span>"; };

  /* ---------- o motor, um para toda a página ---------- */
  function script() { return window.Transcrever ? Promise.resolve() : new Promise(function (ok, no) { const s = document.createElement("script"); s.src = JS; s.onload = ok; s.onerror = function () { no(new Error("sem internet")); }; document.head.appendChild(s); }); }
  const escolhida = function () { try { return localStorage.getItem("transcricao_versao") || localStorage.getItem("transcricao_lenta") || ""; } catch (e) { return ""; } };
  function ligar() {
    clearTimeout(dorme); if (motor) return Promise.resolve(motor); if (abrindo) return abrindo;
    abrindo = (async function () {
      await script(); const ap = await Transcrever.aparelho(); temGpu = !!ap.gpu; pesado = !ap.gpu && (navigator.hardwareConcurrency || 4) < 4;
      const lista = ap.gpu && escolhida() !== "leve" ? ["melhor", "leve"] : ["leve"]; let erro = null;
      for (let i = 0; i < lista.length; i++) {
        const m = new Transcrever.Motor(Transcrever.plano(lista[i], ap), function (x) { baixado = x; if (aoBaixar) aoBaixar(x); avisar(); });
        try { await m.preparar(); m.versao = lista[i]; motor = m; avisar(); return m; } catch (e) { erro = e; m.parar(); }
      }
      throw erro;
    })();
    const fim = function () { abrindo = null; }; abrindo.then(fim, fim); return abrindo;
  }
  function descansar(ms) { clearTimeout(dorme); dorme = setTimeout(function () { if (Array.from(por.values()).some(function (t) { return t.chamada; })) return descansar(ms); if (motor && !rodando) { motor.parar(); motor = null; } }, ms || 90000); }   /* devolve a memória do computador */

  /* ---------- a fila ---------- */
  function nova(sid) {
    let t = por.get(sid); if (t) return t;
    t = { sid: sid, fila: [], falas: [], base: "", autoriz: [], chamada: true, urgente: false, total: 0, feitos: 0, erro: "", salvo: 0, seg0: 0, desde: 0, mudou: 0, pronta: null, salvoEm: 0, inicio: performance.now(), iaEm: 0, iaLen: 0, ia: null, rascunho: null, semIa: "" };
    /* a página recarregou no meio: continua o texto que já estava guardado */
    t.pronta = Promise.resolve(avulsas.has(sid) ? supa().from("reunioes_avulsas").select("texto,segundos,autorizacoes").eq("id", sid).maybeSingle() : supa().from("terapia_transcricoes").select("texto,segundos,autorizacoes").eq("sessao_id", sid).maybeSingle()).then(function (r) { if (r.data && r.data.texto) { t.base = r.data.texto; t.seg0 = Number(r.data.segundos) || 0; } }, function () {});
    por.set(sid, t); return t;
  }
  const podeAgora = function (t) { return t.fila.length && (t.urgente || !t.chamada || !pesado); };
  async function tocar() {
    if (rodando) return; rodando = true;
    try {
      for (;;) {
        const t = Array.from(por.values()).find(podeAgora); if (!t) break;
        await t.pronta;
        let m; try { m = await ligar(); } catch (e) { por.forEach(function (x) { x.erro = "A IA de transcrição não abriu neste computador."; avisar(x.sid); }); break; }
        if (!podeAgora(t)) continue;   /* descobriu agora que é pesado: espera a chamada acabar */
        const x = t.fila[0], som = new Float32Array(x.som.length); for (let i = 0; i < som.length; i++) som[i] = x.som[i] / 32768;
        const a = performance.now(); let r = null;
        let vigia = 0;
        try { r = await Promise.race([m.frases(som), new Promise(function (_, no) { vigia = setTimeout(function () { no(new Error("demorou")); }, TRAVOU); })]); clearTimeout(vigia); } catch (e) {
          clearTimeout(vigia);
          motor = null; m.parar(); x.vezes = (x.vezes || 0) + 1; if (x.vezes < 2) continue;
          t.erro = "Um trecho da conversa não virou texto.";
        }
        t.fila.shift(); t.feitos++;
        if (r) juntar(t, x, r);
        ultimo = performance.now() - a;
        /* demorou mais do que a própria fala, duas vezes seguidas: troca para a versão mais leve e continua. Só para se nem a leve der conta */
        const demorou = !r || ultimo > Math.max(8000, x.som.length / 16000 * 800); lentos = demorou ? lentos + 1 : 0;
        if (t.chamada && !t.urgente && lentos >= 2) {
          if (temGpu && escolhida() !== "leve") { try { localStorage.setItem("transcricao_lenta", "leve"); } catch (e) {} lentos = 0; if (escolhida() === "leve" && motor) { motor.parar(); motor = null; baixado = null; } }
          else if (ultimo > (temGpu ? LENTO : LENTO_CPU)) pesado = true;
        }
        avisar(t.sid);
        if (!t.fila.length || performance.now() - t.salvoEm > 15000) { t.salvoEm = performance.now(); if (!t.inteira && await guardar(t, false)) rascunhar(t); }
        /* durante a chamada, descansa entre um trecho e outro: a imagem e o som usam o mesmo computador. O que atrasar vira texto depois */
        const ate = performance.now() + Math.min(15000, ultimo * (aliviar ? 1.5 : 0.3));
        while (t.chamada && !t.urgente && performance.now() < ate) await pausa(100);
      }
    } finally { rodando = false; }
    if (motor) descansar();
  }
  /* o segundo de cada frase, contado no trecho sem silêncio, volta para a hora em que foi dita */
  function juntar(t, x, r) {
    const l = r.frases && r.frases.length ? r.frases : [{ de: 0, texto: r.texto }]; let ant = "";
    l.forEach(function (f) {
      const tx = String(f.texto || "").trim(); if (!tx || INVENTA.test(tx) || tx === ant) return; ant = tx;
      const n = f.de * 16000 + 1600; let p = x.pecas[0]; x.pecas.forEach(function (q) { if (q.de <= n) p = q; });
      t.falas.push({ em: p.em + Math.max(0, f.de - p.de / 16000), quem: x.quem, nome: x.nome, texto: tx }); t.mudou++;
    });
  }
  function texto(t) {
    const l = t.falas.slice().sort(function (a, b) { return a.em - b.em; }), out = []; let u = null;
    l.forEach(function (f) {
      if (u && u.quem === f.quem && u.nome === f.nome && f.em - u.fim < 25) { u.texto += " " + f.texto; u.fim = f.em; return; }
      u = { quem: f.quem, nome: f.nome, em: f.em, fim: f.em, texto: f.texto }; out.push(u);
    });
    const novo = out.map(function (f) { return "[" + rel(t.seg0 + f.em - t.desde) + "] " + (f.quem === "T" ? "Terapeuta" : "Cliente (" + String(f.nome || "").replace(/[\[\]()\n]/g, " ").trim() + ")") + ": " + f.texto; }).join("\n");
    return t.base && novo ? t.base + "\n" + novo : t.base || novo;
  }
  async function guardar(t, completa) {
    const tx = texto(t); if (!t.mudou && !(completa && tx)) return !!tx;
    const ult = t.falas.reduce(function (m, f) { return Math.max(m, f.em); }, t.desde), aut = t.autoriz.length ? t.autoriz : null;
    if (!aut) return !!tx;   /* nada novo nesta página: o que está no banco já basta */
    for (let i = 0; i < 3; i++) {
      if (i) await pausa(1500 * i);
      try { const q = avulsas.has(t.sid) ? ["reuniao_texto_guardar", { p_reuniao: t.sid }] : ["transcricao_guardar", { p_sessao: t.sid }], r = await supa().rpc(q[0], Object.assign(q[1], { p_texto: tx, p_segundos: Math.round(t.seg0 + Math.max(0, ult - t.desde)), p_completa: !!completa, p_autorizacoes: aut })); if (r.data && r.data.ok) { t.mudou = 0; banco[t.sid] = Object.assign({ usada: false, sugestao: null }, banco[t.sid], { sessao_id: t.sid }); return true; } } catch (e) {}
    }
    t.erro = "Não consegui guardar a transcrição. Confira a internet."; return false;
  }

  /* durante a chamada: a IA relê a conversa de tempos em tempos e atualiza o rascunho dos campos */
  function rascunhar(t, agora) {
    if (t.ia || t.semIa || t.urgente || !t.chamada) return t.ia || null;
    const n = texto(t).length, p = performance.now(), espera = t.iaEm ? p - t.iaEm : p - t.inicio;
    if (n < 200 || (agora ? n === t.iaLen : n - t.iaLen < IA_TEXTO || espera < (t.iaEm ? IA_CADA : IA_PRIMEIRA))) return null;
    t.iaEm = p; avisar(t.sid);
    t.ia = pedirResumo(t.sid).then(function (r) {
      t.ia = null;
      if (r.ok) { t.rascunho = r.sugestao; t.iaLen = n; t.iaHora = new Date(); t.iaErro = ""; } else { t.iaErro = r.erro; if (r.parar) t.semIa = r.erro; }
      avisar(t.sid); return r;
    });
    avisar(t.sid); return t.ia;
  }

  /* espera virar texto tudo o que já chegou */
  async function terminar(t, dizer) {
    t.urgente = true; t.erro = ""; avisar(t.sid);
    const conta = function () { if (dizer) dizer(fase(t), t.total ? t.feitos / t.total : 0); };
    conta(); await t.pronta; tocar();
    while (t.fila.length && !(t.erro && !rodando)) { conta(); if (!rodando) tocar(); await pausa(300); }
    const ok = !t.fila.length && await guardar(t, true);
    if (t.ia) await t.ia;   /* um rascunho pedido durante a chamada não pode chegar depois do final */
    if (!ok) { t.urgente = false; avisar(t.sid); }
    return ok;
  }
  /* as últimas falas chegam quando a sala fecha */
  async function saiuDaChamada(sid) { const t = por.get(sid); for (let i = 0; t && t.chamada && i < 40; i++) await pausa(250); await pausa(300); if (t) t.chamada = false; }
  async function pedirResumo(sid) {
    try {
      const ss = (await supa().auth.getSession()).data.session;
      const r = await fetch(SUPABASE_URL + "/functions/v1/sessao-resumo", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + (ss ? ss.access_token : "") }, body: JSON.stringify(avulsas.has(sid) ? { reuniao_id: sid } : { sessao_id: sid, perguntas: C.modelo().map(function (m) { return { k: m.k, p: m.p }; }) }) });
      const j = await r.json().catch(function () { return {}; });
      if (j && j.ok && j.sugestao) { banco[sid] = Object.assign({ sessao_id: sid }, banco[sid], { sugestao: j.sugestao, usada: false }); return { ok: true, sugestao: j.sugestao }; }
      return { ok: false, parar: r.status === 403 || r.status === 429 || r.status === 503, erro: (j && j.erro) || "A IA não respondeu agora. A transcrição está guardada." };
    } catch (e) { return { ok: false, erro: "Sem conexão com a IA. A transcrição está guardada." }; }
  }

  C.transcricao = {
    avulsa: function (sid) { avulsas.add(sid); },
    inteira: function (sid) { por.delete(sid); nova(sid).inteira = true; },   /* áudio gravado: só guarda quando o texto estiver completo, para não ficar pela metade */
    /* a reunião avulsa acabou: espera as últimas falas, termina o texto e pede o resumo */
    final: function (sid) { const eu = this; return saiuDaChamada(sid).then(function () { return eu.resumir(sid); }); },
    esquecer: function (sid) { por.delete(sid); delete banco[sid]; },
    receber: function (sid, x) {
      if (!x || !(x.som instanceof Int16Array) || !Array.isArray(x.pecas) || !x.pecas.length) return;
      const t = nova(sid); if (!t.desde) t.desde = x.pecas[0].em; else t.desde = t.falas.length ? t.desde : Math.min(t.desde, x.pecas[0].em);
      if (Array.isArray(x.autorizacoes) && x.autorizacoes.length) t.autoriz = x.autorizacoes;
      t.fila.push(x); t.total++; t.resumo = null; avisar(sid); tocar();
    },
    chamada: function (sid, on) { const t = por.get(sid); if (t && t.chamada !== on) { t.chamada = on; tocar(); } },
    aliviar: function (on) { aliviar = !!on; },   /* a sala avisou que o computador está sobrecarregado */
    aquecer: function () { ligar().then(function () { descansar(900000); }, function () {}); },
    tem: function (sid) { const t = por.get(sid); return !!(t && t.total) || !!banco[sid]; },
    /* o que a aba "Ao vivo" mostra */
    vivo: function (sid) {
      const t = por.get(sid), b = banco[sid]; if (!t) return { total: 0, feitos: 0, falta: 0, linhas: [], rascunho: b && !b.usada ? b.sugestao || null : null };
      return { total: t.total, feitos: t.feitos, falta: t.fila.length, linhas: texto(t).split("\n").filter(Boolean), rascunho: t.rascunho, lendo: !!t.ia, hora: t.iaHora || null, iaErro: t.iaErro || "", semIa: t.semIa, erro: t.erro, abrindo: !motor, fase: fase(t), espera: pesado && t.chamada && !t.urgente, novo: texto(t).length > t.iaLen };
    },
    atualizarAgora: function (sid) { const t = por.get(sid); return t ? rascunhar(t, true) : null; },
    /* com placa de vídeo e sem fila, a sala manda trechos curtos: o texto aparece mais perto da fala */
    curto: function (sid) { const t = por.get(sid); return temGpu && !!motor && ultimo < 4000 && !(t && t.fila.length > 3); },
    /* o que já estava escrito pela metade quando a sessão foi salva: a revisão troca pelo texto final */
    parcial: function (sid, v) { try { if (v) sessionStorage.setItem("casa_sessao_ia_" + sid, JSON.stringify(v)); else return JSON.parse(sessionStorage.getItem("casa_sessao_ia_" + sid) || "null") || {}; } catch (e) {} return {}; },
    ocupada: function () { return Array.from(por.values()).some(function (t) { return t.fila.length || t.mudou; }); },
    ler: async function (sid) { if (banco[sid] !== undefined) return; banco[sid] = null; try { const r = await supa().from("terapia_transcricoes").select("sessao_id,usada,sugestao,atualizado_em").eq("sessao_id", sid).maybeSingle(); if (r.data && !banco[sid]) banco[sid] = r.data; } catch (e) {} },
    /* devolve { ok, sugestao } ou { ok: false, erro }. Chamar de novo sem conversa nova não gasta outra vez */
    resumir: function (sid, dizer) {
      const t = por.get(sid);
      if (!t || !t.total) { const b = banco[sid]; if (b && b.sugestao && (b.usada || !(Date.parse(b.atualizado_em) > Date.parse(b.sugestao.em) + 5000))) return Promise.resolve({ ok: true, sugestao: b.sugestao }); if (dizer) dizer("A IA está lendo a conversa…"); return pedirResumo(sid); }
      if (t.resumo) { if (dizer) dizer("A IA está lendo a conversa…"); return t.resumo; }
      const p = t.resumo = (async function () {
        if (!(await terminar(t, dizer))) return { ok: false, erro: t.erro || "Não encontrei fala para transcrever." };
        if (dizer) dizer("A IA está lendo a conversa e escrevendo o rascunho…", 1);
        if (t.rascunho && t.iaLen === texto(t).length) return { ok: true, sugestao: t.rascunho };
        return pedirResumo(sid);
      })();
      const fim = function () { t.urgente = false; avisar(sid); };
      p.then(function (r) { if (!r.ok && t.resumo === p) t.resumo = null; fim(); }, function () { t.resumo = null; fim(); });
      return p;
    },
    /* salvou antes de a IA terminar: ela continua, e o rascunho espera a revisão */
    depois: function (sid) { const eu = this; saiuDaChamada(sid).then(function () { return eu.resumir(sid); }).then(function (r) { C.toast(r.ok ? "A IA escreveu o rascunho da sessão. Falta você revisar." : r.erro, !r.ok); if (C.f) C.f.velho = true; C.mesmaTela = true; C.render(); }); },
    /* os campos já foram escritos à mão: só guarda o texto */
    fechar: function (sid) { const t = por.get(sid); if (t && t.total) saiuDaChamada(sid).then(function () { return terminar(t); }).then(function () { t.urgente = false; avisar(sid); if (C.f) C.f.velho = true; }); this.revisada(sid); },
    revisada: function (sid) { if (banco[sid]) banco[sid].usada = true; supa().from("terapia_transcricoes").update({ usada: true }).eq("sessao_id", sid).then(function () {}, function () {}); },
    avisoFim: function (sid) {
      const t = por.get(sid), b = banco[sid];
      if (t && (t.fila.length || t.urgente)) return '<div class="t-aviso info ks-ia" style="margin-top:14px" data-ia-fim="' + sid + '">✨ ' + progresso(t) + "</div>";
      if (b && b.sugestao && !b.usada) return '<div class="t-aviso info ks-ia" style="margin-top:14px">✨ <span>A IA escreveu tema, resumo e tarefa. O cliente só vê depois que você revisar.</span> <button class="t-btn mini" type="button" data-revisar="' + sid + '">Revisar</button></div>';
      return b ? '<p class="ks-apoio" style="margin:10px 0 0"><button type="button" class="ks-link" data-transcricao="' + sid + '">' + (b.sugestao ? "Ler a transcrição" : "Ler a transcrição e escrever o resumo com a IA") + "</button></p>" : "";
    }
  };

  /* ---------- na ficha ---------- */
  C.botaoTranscricao = function (sid) {
    const t = C.f && C.f.transc && C.f.transc[sid]; if (!t) return C.botaoAudio && ((C.f && C.f.grav && C.f.grav[sid]) || []).some(C.audioServe) ? C.botaoAudio(sid) : "";   /* não tem prazo: fica até quem atendeu apagar */
    return '<button class="t-btn sec mini" type="button" data-transcricao="' + sid + '">Transcrição</button>' + (t.sugestao && !t.usada ? '<button class="t-btn mini" type="button" data-revisar="' + sid + '">✨ Revisar</button>' : "");
  };
  C.verTranscricao = async function (sid) {
    const s = C.d.sessoes.find(function (x) { return x.id === sid; }); if (!s) return;
    const r = await supa().from("terapia_transcricoes").select("texto,segundos,completa,autorizacoes,sugestao,usada,criado_em").eq("sessao_id", sid).maybeSingle();
    if (r.error || !r.data) return C.toast("Não encontrei a transcrição.", true);
    const t = r.data, n = C.numSessao(s), quem = (t.autorizacoes || []).map(function (a) { return a.nome + " em " + a.quando; }).join("; "), g = t.sugestao;
    C.janela({ titulo: "Transcrição " + n, selo: C.primeiro(C.nome(s.perfil_id)), semFoco: true, corpo:
      (t.completa ? "" : '<div class="t-aviso atencao" style="margin-bottom:12px">Esta transcrição está incompleta: a página fechou antes de terminar.</div>') +
      (g ? '<h3 style="margin:0 0 6px">Resumo da IA</h3><p style="margin:0 0 6px"><b>' + esc(g.tema) + '</b></p><p style="margin:0 0 14px">' + esc(g.resumo) + (g.tarefa ? "<br><b>Tarefa:</b> " + esc(g.tarefa) : "") + (g.notas ? "<br><b>Anotações:</b> " + esc(g.notas) : "") + (g.anamnese || []).map(function (x) { const m = C.modelo().find(function (y) { return y.k === x.k; }); return "<br><b>" + esc(m ? m.p : x.k) + "</b> " + esc(x.texto); }).join("") + "</p>" : "") +
      '<h3 style="margin:0 0 6px">Conversa</h3><div class="ks-transc" tabindex="0">' + esc(t.texto) + "</div>" +
      '<p class="k-mini" style="margin:10px 0 0">🔒 Só você vê. Feita por um programa: pode ter palavras trocadas. Fica guardada até você apagar. Autorização: ' + esc(quem || "sem registro") + ".</p>",
      botoes: [{ txt: g ? "Revisar o registro" : "Escrever o resumo com a IA", acao: async function (j) { if (!g) { const x = await C.transcricao.resumir(sid); if (!x.ok) return C.toast(x.erro, true); } j.fechar(); C.revisarSessao(sid); } },
        { txt: "Copiar", cls: "sec", acao: async function () { try { await navigator.clipboard.writeText(t.texto); C.toast("Copiado."); } catch (e) { C.toast("Não consegui copiar.", true); } } },
        { txt: "Apagar", cls: "sec", acao: async function (j) {
          if (!(await C.confirmar("Apagar a transcrição?", "O texto desta conversa será apagado do site. O registro da sessão e o vídeo continuam. Não dá para desfazer.", "Apagar", true))) return;
          const d = await supa().from("terapia_transcricoes").delete().eq("sessao_id", sid); if (d.error) return C.toast("Não consegui apagar.", true);
          banco[sid] = null; por.delete(sid); j.fechar(); C.toast("Transcrição apagada."); if (C.f) C.f.velho = true; C.atualizar();
        } }] });
  };
  /* ---------- o que mais a IA tirou da conversa: anotações privadas e anamnese ----------
     Os campos aparecem já escritos e entram junto com o Salvar. Resposta que já existia não é apagada: o novo entra embaixo, com a data. */
  C.iaExtras = async function (jan, onde, pid, g, ed) {
    const cx = jan.q(onde), itens = g.anamnese || []; if (!cx || !g.notas && !itens.length) return 0;
    const a = itens.length ? await supa().from("terapia_anamnese").select("dados").eq("perfil_id", pid).maybeSingle() : { data: null };
    if (!jan.el.isConnected) return 0;
    const dados = (a.data && a.data.dados) || {}, mod = {}, pri = esc(C.primeiro(C.nome(pid))); C.modelo().forEach(function (m) { mod[m.k] = m.p; });
    const l = a.error ? [] : itens.filter(function (x) { return mod[x.k] && x.texto; }), val = function (k, v) { return esc(ed && ed[k] != null ? ed[k] : v); };
    cx.innerHTML = (g.notas ? '<div class="t-campo"><label for="iaNotas">✨ Anotações da sessão <span class="t-selo so">🔒 Só você vê</span></label><textarea id="iaNotas" data-ia="notas" maxlength="4000" rows="5">' + val("notas", g.notas) + '</textarea><div class="ajuda">Entram embaixo das suas notas privadas.</div></div>' : "") +
      (l.length ? '<div class="ks-ia-an"><h3>✨ Anamnese de ' + pri + '</h3><p class="k-mini">' + (l.length === 1 ? "A conversa respondeu uma pergunta." : "A conversa respondeu " + l.length + " perguntas.") + " Apague o que não quiser guardar." + " Se a anamnese estiver liberada, " + pri + " também lê." + "</p>" +
        l.map(function (x) { const v = String(dados[x.k] || "").trim(); return '<div class="t-campo"><label for="ia_' + esc(x.k) + '">' + esc(mod[x.k]) + "</label>" + (v ? '<div class="ajuda" style="margin:0 0 6px">Já estava, e continua: “' + esc(v.length > 160 ? v.slice(0, 160) + "…" : v) + "”</div>" : "") + '<textarea id="ia_' + esc(x.k) + '" data-ia="' + esc(x.k) + '" data-ia-an maxlength="1500" rows="2">' + val(x.k, x.texto) + "</textarea></div>"; }).join("") + "</div>" : "");
    return l.length + (g.notas ? 1 : 0);
  };
  C.iaNotas = function (jan) { const n = jan.q("#iaNotas"); return n ? n.value.trim() : ""; };
  /* lê a anamnese de novo antes de gravar: a pessoa pode ter respondido enquanto isso. Devolve false só se não conseguiu guardar */
  C.iaSalvarAnamnese = async function (jan, pid, data) {
    const l = Array.from(jan.el.querySelectorAll("[data-ia-an]")).map(function (t) { return [t.dataset.ia, t.value.trim()]; }).filter(function (x) { return x[1]; }); if (!l.length) return true;
    const a = await supa().from("terapia_anamnese").select("dados").eq("perfil_id", pid).maybeSingle(); if (a.error) return false;
    const nova = C.anamneseNova(pid), nd = Object.assign({}, a.data && a.data.dados), agora = new Date().toISOString();
    l.forEach(function (x) { const v = String(nd[x[0]] || "").trim(); if (v.indexOf(x[1]) === -1) nd[x[0]] = v ? v + "\n[" + C.data(data) + "] " + x[1] : x[1]; });
    const r = await supa().from("terapia_anamnese").upsert({ perfil_id: pid, dados: nd, atualizado_em: agora, atualizado_por: C.eu.id }, { onConflict: "perfil_id" }); if (r.error) return false;
    if (!nova) await supa().from("terapia_fichas").upsert({ perfil_id: pid, anamnese_lida_em: agora }, { onConflict: "perfil_id" });
    return true;
  };
  /* o rascunho da IA ao lado do que já está no registro. Nada muda até salvar */
  C.revisarSessao = async function (sid) {
    const s = C.d.sessoes.find(function (x) { return x.id === sid; }); if (!s) return;
    const r = await supa().from("terapia_transcricoes").select("sugestao,usada").eq("sessao_id", sid).maybeSingle(), g = r.data && r.data.sugestao;
    if (!g) return C.toast("Ainda não há rascunho da IA para esta sessão.", true);
    const meio = C.transcricao.parcial(sid), pega = function (k, v, n) { return !v || meio[k] && v === meio[k] ? n || v : v; };   /* o que foi salvo pela metade dá lugar ao final */
    const pri = C.primeiro(C.nome(s.perfil_id)), ve = '<span class="t-selo ve">👁 O cliente pode ver</span>';
    const jan = C.janela({ titulo: "Revisar a sessão " + C.numSessao(s), selo: pri, semFoco: true, corpo:
      '<div class="t-aviso info ks-ia">✨ <span>A IA escreveu o que estava vazio. <b>Leia e corrija antes de salvar.</b></span></div>' +
      '<div class="t-campo"><label for="vTema">Tema da sessão</label><input id="vTema" maxlength="160" value="' + esc(pega("tema", s.tema, g.tema)) + '"></div>' +
      '<div class="t-campo"><label for="vResumo">Resumo para o cliente ' + ve + '</label><textarea id="vResumo" maxlength="4000" rows="6">' + esc(pega("resumo", s.resumo_cliente, g.resumo)) + "</textarea></div>" +
      '<div class="t-campo"><label for="vTarefa">Tarefa até a próxima sessão ' + ve + '</label><input id="vTarefa" maxlength="400" value="' + esc(s.tarefa || g.tarefa) + '">' +
        '<label class="k-check k-check-p">' + C.chave("vAcao", true, "Também vira ação no plano") + "<span>Também vira ação no plano de " + esc(pri) + "</span></label></div><div id=\"iaMais\"></div>",
      botoes: [{ txt: "Salvar", acao: async function (j) {
        const v = function (q) { return j.q(q).value.trim() || null; };
        if (!(await C.iaSalvarAnamnese(j, s.perfil_id, s.data))) return C.toast("Não consegui guardar a anamnese. Nada foi salvo: tente de novo.", true);
        const nIa = C.iaNotas(j); let nota = "";
        if (nIa) { const n = await supa().from("terapia_notas_privadas").select("texto").eq("sessao_id", sid).maybeSingle(); if (n.error) return C.toast("Não consegui abrir as suas notas. Tente de novo.", true); nota = String((n.data && n.data.texto) || "").trim(); }
        const x = await C.gravarSessao(s, { perfil_id: s.perfil_id, data: s.data, situacao: s.situacao, tema: v("#vTema"), resumo_cliente: v("#vResumo"), tarefa: v("#vTarefa") }, { tarefaAcao: C.lerChave(j.el, "vAcao"), texto: nIa ? (nota ? nota + "\n\n" : "") + nIa : "", nota: "" });
        if (!x.ok) return C.toast("Não consegui salvar. Tente de novo.", true);
        C.transcricao.revisada(sid); j.fechar(); C.toast(x.semNota ? "Salvo, mas as anotações da IA não. Elas estão na transcrição, em Resumo da IA." : x.semAcao ? "Salvo, mas a tarefa não entrou no plano." : "Registro salvo.", x.semNota || x.semAcao); if (C.f) C.f.velho = true; C.atualizar();
      } }, { txt: "Agora não", cls: "sec" }] });
    if (!r.data.usada) await C.iaExtras(jan, "#iaMais", s.perfil_id, g);   /* já revisada: não acrescenta de novo */
  };
  document.addEventListener("casa-transcricao", function () {
    document.querySelectorAll("[data-ia-fim]").forEach(function (e) { const t = por.get(e.dataset.iaFim); if (t && (t.fila.length || t.urgente)) e.innerHTML = "✨ " + progresso(t); });
  });
  window.addEventListener("hashchange", pilula);
  document.addEventListener("click", function (e) {
    let b = e.target.closest("[data-transcricao]"); if (b) return void C.verTranscricao(b.dataset.transcricao);
    b = e.target.closest("[data-revisar]"); if (b) C.revisarSessao(b.dataset.revisar);
  });

  /* ---------- Ajustes › Gravação e transcrição ---------- */
  C.ajustesSessao = async function (raiz, salvar) {
    const aj = C.d.ajustes || {}; let psi = null;
    try { const r = await supa().rpc("atuacao_ler"); psi = r.data && r.data.ok ? r.data.psicologo : null; } catch (e) {}
    if (!raiz.isConnected) return;
    if (psi) { raiz.innerHTML = '<section class="t-cartao" style="max-width:640px"><div class="t-aviso atencao" style="margin:0">Você informou que atende como psicólogo(a), com registro no CRP. Por isso, a gravação e a transcrição ficam desligadas na sua conta.</div></section>'; return; }
    const linha = function (k, on, t, d) { return '<div class="t-campo"><label class="k-check">' + C.chave(k, on, t) + "<span><b>" + t + '</b></span></label><div class="ajuda">' + d + "</div></div>"; };
    raiz.innerHTML = '<section class="t-cartao" style="max-width:640px;margin-bottom:14px">' +
      linha("jGravar", aj.gravar_auto, "Gravar todas as sessões", "Começa sozinho quando a pessoa entra na sala e já autorizou. Vai para o Google Drive, como explicado no quadro abaixo. Pelo celular, grava só o áudio.") +
      '<div class="t-campo"><label for="jTipo">O que gravar</label><select id="jTipo"><option value="video">Vídeo e áudio</option><option value="audio"' + (aj.gravar_tipo === "audio" ? " selected" : "") + ">Só áudio</option></select></div>" +
      linha("jTransc", aj.transcrever_auto, "Transcrever todas as sessões", "A conversa vira texto neste computador e a IA preenche o tema, o resumo, a tarefa, as suas anotações e a anamnese. Você revisa antes de salvar. Pelo celular, o áudio fica guardado e vira texto depois, quando você abrir a Clínica no computador.") +
      '<p class="k-mini">Vale para as sessões por vídeo dentro do site. Cada pessoa autoriza na primeira vez. Em cada sessão, dá para desligar só naquela, embaixo do vídeo.</p>' +
      '<button class="t-btn" type="button" id="jSalvarS">Salvar</button></section><div data-drive></div>' +
      '<section class="t-cartao" style="max-width:640px"><h3 style="margin:0 0 6px">Preparar este computador</h3><p class="k-mini" style="margin:0 0 12px">A transcrição usa uma IA gratuita, que o navegador baixa uma vez (de 250 a 760 MB). Baixe antes da primeira sessão, no computador em que você atende.</p>' +
      '<div class="t-campo"><label for="jVersao">Versão</label><select id="jVersao"><option value="">Melhor qualidade, se o computador aguentar</option><option value="leve"' + (escolhida() === "leve" ? " selected" : "") + '>Mais leve</option></select></div>' +
      '<button class="t-btn sec" type="button" id="jBaixar">Preparar agora</button> <a class="ks-link" href="teste-transcricao.html" style="margin-left:10px">Testar a transcrição</a><p class="k-mini" id="jBaixado" role="status" style="margin:10px 0 0"></p></section>';
    const q = function (x) { return raiz.querySelector(x); };
    if (C.cartaoDrive) C.cartaoDrive(q("[data-drive]"));
    q("#jSalvarS").addEventListener("click", async function (e) { e.target.classList.add("carregando"); await salvar({ gravar_auto: C.lerChave(raiz, "jGravar"), transcrever_auto: C.lerChave(raiz, "jTransc"), gravar_tipo: q("#jTipo").value }); e.target.classList.remove("carregando"); });
    q("#jVersao").addEventListener("change", function () { try { localStorage.setItem("transcricao_versao", this.value); localStorage.removeItem("transcricao_lenta"); } catch (e) {} if (motor && !rodando) { motor.parar(); motor = null; } q("#jBaixado").textContent = ""; });
    q("#jBaixar").addEventListener("click", async function () {
      const b = this, p = q("#jBaixado"); b.disabled = true; p.textContent = "Abrindo…"; aoBaixar = function (x) { p.textContent = x > 0.98 ? "Preparando. Pode levar um minuto…" : "Baixando: " + Math.round(x * 100) + "%"; };
      try { const m = await ligar(); p.textContent = "Pronto: versão " + (m.versao === "melhor" ? "de melhor qualidade" : "mais leve") + ". " + (pesado ? "Este computador é simples para isso: o texto fica pronto alguns minutos depois da chamada." : "O texto aparece durante a chamada, na aba Ao vivo." + (temGpu ? "" : " Sem placa de vídeo compatível, ele vem com um pouco de atraso.")); descansar(); }
      catch (e) { p.textContent = "Não consegui preparar. Confira a internet e tente de novo."; }
      aoBaixar = null; b.disabled = false;
    });
  };
})(window.Casa);
