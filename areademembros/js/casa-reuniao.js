/* Minha Clínica · Reunião avulsa: vídeo, gravação e transcrição com quem ainda não é cliente (uma apresentação, uma venda, uma parceria).
   Abre por cima da Clínica, com a sala de um lado e a conversa do outro. Nada vai para a ficha de ninguém: fica na lista de reuniões
   de quem conduziu, na janela Videochamada na hora. As autorizações são as mesmas da sessão, e valem só para aquela reunião. */
(function (C) {
  "use strict";
  if (!C) return;
  const esc = C.esc, z = function (n) { return String(n).padStart(2, "0"); };
  const rel = function (s) { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600); return (h ? h + ":" : "") + z(Math.floor(s % 3600 / 60)) + ":" + z(s % 60); };
  const quando = function (iso) { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR") + " às " + z(d.getHours()) + ":" + z(d.getMinutes()); };
  const el = function (id) { return document.getElementById(id); };
  let R = null;   /* a reunião aberta: { id, codigo, link, titulo, estado, gente, gravacao, auto, inicio, fim, resumo, erro } */
  let relogio = 0;

  /* o texto guardado chama quem conduz de Terapeuta e os outros de Cliente (nome): aqui aparecem Você e o nome */
  const legivel = function (t) { return String(t || "").replace(/^(\[[^\]]*\]) Terapeuta:/gm, "$1 Você:").replace(/^(\[[^\]]*\]) Cliente \(([^)]*)\):/gm, function (_, h, n) { return h + " " + (n || "Participante") + ":"; }); };
  const blocos = function (g) { return [["Assunto", g.tema], ["Resumo", g.resumo], ["Próximos passos", g.tarefa], ["Pontos importantes", g.notas]].filter(function (x) { return x[1]; }); };
  const resumoHtml = function (g) { return blocos(g).map(function (x) { return '<div class="kr-bloco"><small>' + x[0] + "</small><p>" + esc(x[1]) + "</p></div>"; }).join(""); };
  const resumoTexto = function (g) { return blocos(g).map(function (x) { return x[0] + "\n" + x[1]; }).join("\n\n"); };
  async function copiar(b, t) { const o = b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = "Copiado"; } catch (e) { C.toast("Não consegui copiar.", true); return; } setTimeout(function () { b.textContent = o; }, 1800); }

  /* ---------- a reunião aberta ---------- */
  const mandar = function (m) { const q = el("krQuadro"); if (q && q.contentWindow) try { q.contentWindow.postMessage(Object.assign({ para: "sala" }, m), location.origin); } catch (e) {} };
  const troca = function (id, h) { const e = el(id); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } };

  C.abrirReuniao = async function (codigo, link) {
    if (R) return false;
    if (el("ksQuadro")) { C.toast("Encerre a sessão que está aberta antes de entrar em outra sala.", true); return false; }
    const r = await supa().rpc("reuniao_abrir", { p_sala: codigo });
    if (r.error || !r.data || !r.data.ok) { C.toast("Não consegui abrir a reunião. Tente de novo.", true); return false; }
    if (R) return false;
    const a = C.d.ajustes || {};
    R = { id: r.data.id, codigo: codigo, link: link, titulo: r.data.titulo || "", estado: "", gente: 0, gravacao: "", auto: null, inicio: 0, fim: "", resumo: null, erro: "", quer: { gravar: !!a.gravar_auto, transcrever: !!a.transcrever_auto, tipo: a.gravar_tipo || "video" } };
    C.transcricao.avulsa(R.id);
    const t = document.createElement("section"); t.className = "kr-tela"; t.id = "krTela"; t.setAttribute("role", "dialog"); t.setAttribute("aria-label", "Reunião por vídeo");
    t.innerHTML = '<header class="kr-cab"><button class="t-btn sec redondo" type="button" data-kr="sair" aria-label="Fechar a reunião">✕</button>' +
      '<label class="kr-nome"><span>Nome da reunião</span><input id="krNome" maxlength="80" placeholder="Ex.: Apresentação para Maria" value="' + esc(R.titulo) + '"></label>' +
      '<div class="kr-tempo" id="krTempo" role="timer"></div><button class="t-btn" type="button" data-kr="encerrar">Encerrar</button></header>' +
      '<div class="kr-meio"><div class="kr-video" id="krVideo"><iframe id="krQuadro" title="Videochamada" allow="camera; microphone; display-capture; autoplay; fullscreen; screen-wake-lock" src="/sala/?c=' + codigo + '&dentro=1"></iframe><div class="kr-barra" id="krBarra"></div></div>' +
      '<div class="kr-lado" tabindex="0" aria-label="A conversa"><div class="ks-vivo-topo" id="krEstado" role="status"></div><div id="krResumo"></div><h3>Conversa</h3><div class="ks-vivo-tx" id="krTexto"></div></div></div>';
    el("casa").appendChild(t); document.documentElement.classList.add("kr-aberta");
    clearInterval(relogio); relogio = setInterval(tempo, 1000); pintar(); return true;
  };
  function tempo() { const e = el("krTempo"); if (e && R) e.textContent = R.inicio ? rel(((R.acabou || Date.now()) - R.inicio) / 1000) : ""; }

  function pintar() {
    if (!R || !el("krTela")) return;
    const e = R.estado, g = R.gente, au = R.auto, v = C.transcricao.vivo(R.id);
    if (!R.fim || R.gravacao) {
      const txt = R.fim ? (R.gravacao === "falhou" || R.gravacao === "sem-ficha" ? "A gravação precisa da sua atenção, no quadro acima." : "Terminando de enviar a gravação. Não feche esta página.") :
        e === "antes" ? "Confira a câmera e toque em Entrar na sala." : e === "chamada" ? (g ? (g === 1 ? "Uma pessoa na sala com você." : g + " pessoas na sala com você.") : "Sala aberta. Mande o link e espere a pessoa entrar.") : e === "saiu" ? "Você saiu da sala." : e === "fim" ? "Esta sala terminou." : "Abrindo a sala…";
      troca("krBarra", '<span class="ks-video-estado' + (e === "chamada" && g ? " ok" : "") + '" role="status">' + txt + "</span>" + (R.fim ? "" : '<span class="ks-video-acs">' + (e === "saiu" ? '<button class="t-btn mini" type="button" data-kr="voltar">Entrar de novo</button>' : "") +
        (e === "fim" ? "" : '<button class="t-btn sec mini" type="button" data-kr="link">Copiar link</button><a class="t-btn zap mini" target="_blank" rel="noopener" href="' + esc(C.zapSala(R.link)) + '">WhatsApp</a>') + "</span>") +
        (au && !R.fim ? '<div class="ks-auto"><label class="k-check">' + C.chave("krGravar", au.gravar, "Gravar esta reunião") + "<span>" + (R.celular ? "Gravar o áudio" : "Gravar") + "</span></label>" + '<label class="k-check">' + C.chave("krTranscrever", au.transcrever, "Transcrever esta reunião") + "<span>" + (R.celular ? "Transcrever depois" : "Transcrever") + "</span></label>" +
          '<span class="ks-apoio">' + esc(au.drive ? "Sem gravar: o Google Drive não está conectado." : au.nota || (R.celular ? C.textoCelular(au, g) : au.texto === "ligada" ? "Ouvindo a conversa." : au.texto === "esperando" ? "Esperando a autorização." : (au.gravar || au.transcrever) && !g ? "Começa quando a pessoa entrar e autorizar." : "")) + "</span></div>" : ""));
    }
    el("krVideo").hidden = !!R.fim && !R.gravacao; el("krTela").classList.toggle("so-texto", !!R.fim && !R.gravacao); el("krTela").classList.toggle("so-video", !!R.celular); el("krEstado").hidden = !!R.celular && !R.fim;
    const b = el("krTela").querySelector('[data-kr="encerrar"]'); b.hidden = !!R.fim;
    const S = { auto: au };
    troca("krEstado", R.fim === "pronta" ? "<span>✓</span><span><b>" + (R.resumo ? "Reunião guardada, com o resumo." : esc(R.erro || (R.celular && R.gravou ? "Reunião encerrada. O áudio está guardado." : "Reunião encerrada."))) + "</b><small>" + (R.celular && R.gravou && R.quer.transcrever ? "Abra a Clínica no computador e toque em “Passar para texto”, em O meu dia." : "Ela fica em Videochamada na hora, na lista de reuniões.") + "</small></span>"
      : R.fim ? '<span class="ks-luz on"></span><span><b>' + esc(v.total ? v.fase : "Encerrando…") + "</b><small>Não feche esta página.</small></span>"
      : R.celular ? "" : C.vivoEstado(v, S).replace(/nesta sessão/g, "nesta reunião").replace("data-ks-ligar-texto", 'data-kr="ligar-texto"'));
    const gq = R.resumo || v.rascunho;
    troca("krResumo", gq ? resumoHtml(gq) + (R.fim ? '<p><button class="t-btn sec mini" type="button" data-kr="copiar-resumo">Copiar resumo</button></p>' : '<p class="ks-apoio">✨ Rascunho da IA. Ela relê a conversa a cada 4 minutos.</p>')
      : '<p class="ks-apoio">' + (v.semIa ? esc(v.semIa) : R.fim === "pronta" ? "" : "✨ O resumo da IA aparece aqui: assunto, próximos passos e pontos importantes.") + "</p>");
    const cx = el("krTexto"), fundo = cx.scrollHeight - cx.scrollTop - cx.clientHeight < 40;
    troca("krTexto", C.vivoTexto(v)); if (fundo) cx.scrollTop = cx.scrollHeight;
    tempo();
  }
  function fechar() {
    if (R) C.transcricao.esquecer(R.id);
    R = null; clearInterval(relogio); const t = el("krTela"); if (t) t.remove(); document.documentElement.classList.remove("kr-aberta");
  }

  window.addEventListener("message", function (e) {
    const q = el("krQuadro"), d = e.data; if (!R || !q || e.origin !== location.origin || e.source !== q.contentWindow || !d || d.origem !== "sala" || d.codigo !== R.codigo) return;
    if (d.trecho) { if (d.sessao === R.id) C.transcricao.receber(R.id, d.trecho); return; }
    R.estado = String(d.estado || ""); R.gente = Number(d.gente) || 0; R.gravacao = String(d.gravacao || ""); R.celular = d.celular === true;
    if (R.gente && !R.inicio) R.inicio = Date.now();
    if (R.gravacao === "gravando") R.gravou = true;
    if (d.anfitriao && !d.temSessao) mandar({ acao: "sessao", sessao: { id: R.id, cliente: R.titulo, avulsa: true, gravar: R.quer.gravar, transcrever: R.quer.transcrever, tipo: R.quer.tipo } });
    R.auto = d.auto || null; if (R.auto && !R.fim) { R.quer.gravar = !!R.auto.gravar; R.quer.transcrever = !!R.auto.transcrever; }
    C.transcricao.chamada(R.id, R.estado === "chamada"); C.transcricao.aliviar(!!d.pesado);
    if (R.auto && R.auto.transcrever && !R.fim && !R.quente && !R.celular) { R.quente = true; C.transcricao.aquecer(); }
    pintar();
  });
  document.addEventListener("casa-transcricao", function () {
    if (!R) return; const c = C.transcricao.curto(R.id); if (R.auto && R.auto.texto === "ligada" && R.curto !== c) { R.curto = c; mandar({ acao: "ritmo", curto: c }); }
    pintar();
  });
  document.addEventListener("change", function (e) {
    const b = e.target.closest && e.target.closest('[data-chave="krGravar"],[data-chave="krTranscrever"]'); if (!b || !R) return;
    const m = { acao: "auto" }; m[b.dataset.chave === "krGravar" ? "gravar" : "transcrever"] = b.classList.contains("on"); if (m.transcrever && !R.celular) C.transcricao.aquecer(); el("krBarra")._h = ""; mandar(m);
  });
  /* o nome vale para o arquivo do Drive e para a lista */
  document.addEventListener("input", function (e) { if (R && e.target.id === "krNome") { R.titulo = e.target.value.trim(); mandar({ acao: "titulo", titulo: R.titulo }); clearTimeout(R.tNome); const id = R.id, n = R.titulo; R.tNome = setTimeout(function () { nomear(id, n); }, 700); } });
  async function nomear(id, n) { const r = await supa().from("reunioes_avulsas").update({ titulo: n || null }).eq("id", id); if (r.error) C.toast("Não consegui guardar o nome da reunião.", true); return !r.error; }

  /* fecha a sala para todos, espera a gravação subir, termina o texto e pede o resumo */
  async function encerrar() {
    if (!R || R.fim) return; const eu = R; R.fim = "fechando"; R.acabou = Date.now(); pintar();
    if (R.estado === "chamada") {
      mandar({ acao: "encerrar" });
      for (let i = 0; R === eu && R.estado === "chamada" && i < 40; i++) await new Promise(function (r) { setTimeout(r, 200); });
    }
    C.funcaoSala({ acao: "encerrar", codigo: eu.codigo });
    if (C.transcricao.tem(eu.id)) {
      eu.fim = "texto"; pintar();
      const r = await C.transcricao.final(eu.id); eu.resumo = r.ok ? r.sugestao : null; eu.erro = r.ok ? "" : r.erro;
    }
    while (R === eu && eu.gravacao && eu.gravacao !== "falhou" && eu.gravacao !== "sem-ficha") await new Promise(function (r) { setTimeout(r, 300); });
    eu.fim = "pronta"; pintar();
  }
  async function pedirFim() { if (await C.confirmar("Encerrar a reunião?", "A sala fecha para todos. O texto e o resumo ficam guardados na sua lista de reuniões.", "Encerrar")) encerrar(); }

  document.addEventListener("click", async function (e) {
    const b = e.target.closest("[data-kr]"); if (!b || !R) return;
    const a = b.dataset.kr;
    if (a === "encerrar") pedirFim();
    else if (a === "sair") {
      if (R.gravacao || R.fim && R.fim !== "pronta") return C.toast(R.gravacao === "falhou" || R.gravacao === "sem-ficha" ? "Resolva a gravação no quadro do vídeo antes de fechar." : R.fim ? "Espere terminar. Falta pouco." : "A reunião está sendo gravada. Toque em Encerrar.", true);
      if (!R.fim && (R.estado === "chamada" || C.transcricao.tem(R.id))) return pedirFim();
      fechar();
    } else if (a === "voltar") { const q = el("krQuadro"); R.estado = ""; q.src = "/sala/?c=" + R.codigo + "&dentro=1"; pintar(); }
    else if (a === "link") copiar(b, R.link);
    else if (a === "ligar-texto") { C.transcricao.aquecer(); mandar({ acao: "auto", transcrever: true }); }
    else if (a === "copiar-resumo") copiar(b, resumoTexto(R.resumo || C.transcricao.vivo(R.id).rascunho || {}));
  });
  window.addEventListener("beforeunload", function (e) { if (R && (R.estado === "chamada" || R.gravacao || R.fim && R.fim !== "pronta")) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- as que já aconteceram ---------- */
  C.reunioesFeitas = async function (alvo, vivo) {
    const r = await supa().from("reunioes_avulsas").select("id,titulo,criado_em,segundos,gravacoes,resumo").order("criado_em", { ascending: false }).limit(60); if (!vivo()) return;
    const l = (r.data || []).filter(function (x) { return x.segundos || x.resumo || (x.gravacoes || []).length; });
    alvo.hidden = !l.length;
    alvo.innerHTML = '<h3 class="kr-lista-t">Reuniões guardadas</h3>' + l.map(function (x) { return '<button type="button" class="kr-item" data-kr-ver="' + esc(x.id) + '"><b>' + esc(x.titulo || (x.resumo && x.resumo.tema) || "Reunião sem nome") + "</b><small>" + quando(x.criado_em) + (x.segundos ? " · texto" : "") + ((x.gravacoes || []).length ? " · gravação" : "") + "</small></button>"; }).join("");
    alvo.onclick = function (e) { const b = e.target.closest("[data-kr-ver]"); if (b) ver(b.dataset.krVer, function () { if (vivo()) C.reunioesFeitas(alvo, vivo); }); };
  };
  async function ver(id, mudou) {
    const r = await supa().from("reunioes_avulsas").select("*").eq("id", id).maybeSingle(); if (r.error || !r.data) return C.toast("Não encontrei a reunião.", true);
    const x = r.data, g = x.resumo, gr = (x.gravacoes || []).filter(function (v) { return /^[\w-]{10,120}$/.test(v.drive || ""); }), quem = (x.autorizacoes || []).concat.apply(x.autorizacoes || [], gr.map(function (v) { return v.autorizacoes || []; })).map(function (a) { return a.nome + " em " + a.quando; }).filter(function (v, i, l) { return l.indexOf(v) === i; }).join("; ");
    C.janela({ titulo: "Reunião", selo: quando(x.criado_em), semFoco: true, corpo:
      '<div class="t-campo"><label for="krVerNome">Nome</label><input id="krVerNome" maxlength="80" value="' + esc(x.titulo || "") + '" placeholder="Reunião sem nome"></div>' +
      (gr.length ? '<div class="kr-gr">' + gr.map(function (v) { return '<a class="t-btn sec mini" target="_blank" rel="noopener" href="https://drive.google.com/file/d/' + v.drive + '/view">▶ ' + (v.tipo === "audio" ? "Ouvir a gravação" : "Ver a gravação") + " (" + rel(v.segundos) + ")</a>"; }).join("") + "</div>" : "") +
      (!x.texto && C.botaoAudio && gr.some(C.audioServe) ? '<p style="margin:0 0 12px">' + C.botaoAudio(id) + "</p>" : "") +
      (x.texto && !x.completa ? '<div class="t-aviso atencao" style="margin-bottom:12px">O texto está incompleto: a página fechou antes de terminar.</div>' : "") + (g ? resumoHtml(g) : "") +
      (x.texto ? '<h3 style="margin:14px 0 6px">Conversa</h3><div class="ks-transc" tabindex="0">' + esc(legivel(x.texto)) + "</div>" : "") +
      '<p class="k-mini" style="margin:10px 0 0">🔒 Só você vê. O texto é feito por um programa e pode ter palavras trocadas. Autorização: ' + esc(quem || "sem registro") + ".</p>",
      aoAbrir: function (j) { const c = j.q("#krVerNome"); c.addEventListener("change", async function () { if (await nomear(id, c.value.trim())) { C.toast("Nome guardado."); mudou(); } }); },
      botoes: [].concat(g ? [{ txt: "Copiar resumo", acao: function (j, b) { return copiar(b, resumoTexto(g)); } }] : x.texto ? [{ txt: "Escrever o resumo com a IA", acao: async function (j) { C.transcricao.avulsa(id); const s = await C.transcricao.resumir(id); if (!s.ok) return C.toast(s.erro, true); j.fechar(); ver(id, mudou); } }] : [],
        x.texto ? [{ txt: "Copiar conversa", cls: "sec", acao: function (j, b) { return copiar(b, legivel(x.texto)); } }] : [],
        [{ txt: "Apagar", cls: "sec", acao: async function (j) {
          if (!(await C.confirmar("Apagar esta reunião?", "O texto e o resumo serão apagados do site." + (gr.length ? " O vídeo continua no Google Drive." : "") + " Não dá para desfazer.", "Apagar", true))) return;
          const d = await supa().from("reunioes_avulsas").delete().eq("id", id); if (d.error) return C.toast("Não consegui apagar.", true); C.transcricao.esquecer(id); j.fechar(); C.toast("Reunião apagada."); mudou();
        } }]) });
  }
})(window.Casa);
