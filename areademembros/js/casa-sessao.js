/* Casa da terapeuta: a tela da sessão (#/sessao/<id da sessão>).
   Durante o atendimento: o vídeo (quando a chamada é pelo site) ao lado do painel com Roteiro, Ao vivo, Histórico, Evolução, Ações, Mapas e Notas,
   e o Encerrar, que salva tudo na ficha de uma vez (o mesmo registro da janela "Registrar sessão").
   O cabeçalho e o vídeo ficam FORA do #corpo: a casa redesenha o #corpo a cada coisa salva, e a chamada não pode cair por isso.
   Pelo mesmo motivo, se você abre outra parte da Clínica no meio da chamada, o vídeo continua pequeno no canto.
   Nada daqui vai para o cliente antes do Encerrar: só a nota de como chegou e as notas privadas (que só você vê) são salvas na hora.
   Depende de casa.js, casa-telas.js (C.gravarSessao), casa-ficha.js (C.fichaPartes), casa-v2.js (ícones) e casa-fuso.js. */
(function (C) {
  const esc = C.esc, brl = C.brl;
  const el = function (id) { return document.getElementById(id); };
  const CHAVE = "casa_sessao_", ANTES_MIN = 30, HORAS_SALA = 6, DOMINIO = "ressignificarterapiaseconsultorias.com";
  const ABAS = [["roteiro", "Roteiro"], ["vivo", "Ao vivo"], ["historico", "Histórico"], ["evolucao", "Evolução"], ["acoes", "Ações"], ["mapas", "Mapas"], ["notas", "Notas"]];
  const RE_SALA = /^https:\/\/([^/?#]+)\/sala\/\?c=([A-Za-z0-9]{16,40})$/;
  const svg = function (d) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  const IC = {
    video: svg('<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3"/>'),
    fora: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    certo: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    xis: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    voltar: svg('<path d="M15 5l-7 7 7 7"/>'),
    tela: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>')
  };
  const z2 = function (n) { return String(n).padStart(2, "0"); };
  const mmss = function (seg) { seg = Math.max(0, Math.floor(seg)); const h = Math.floor(seg / 3600), m = Math.floor(seg % 3600 / 60); return (h ? h + ":" + z2(m) : z2(m)) + ":" + z2(seg % 60); };
  const valorTxt = function (v) { return v == null ? "" : String(Number(v).toFixed(2)).replace(".", ","); };
  const num1 = function (v) { return v.toFixed(1).replace(".", ","); };
  const raizHtml = document.documentElement;

  /* a sessão aberta nesta aba:
     { id, pid, aba, r: rascunho (só nesta aba, some ao fechar a aba), notaBanco, notaAnterior, notaErro, notaEstado, notaHora,
       sala: { codigo, link, estado, gente } quando a chamada é pela sala do site, fim: já foi encerrada }  */
  let S = null;
  let videoSite = null;                 /* o vídeo pelo site está liberado e ligado para esta conta? (perguntado uma vez à função "sala") */
  let relogio = null, tNota = null, tHumor = null;

  /* ---------- rascunho ---------- */
  function ler(id) { try { return JSON.parse(sessionStorage.getItem(CHAVE + id) || "null"); } catch (e) { return null; } }
  function guardar() { if (!S || S.fim) return; try { sessionStorage.setItem(CHAVE + S.id, JSON.stringify(S.r)); } catch (e) {} }
  function esquecer(id) { try { sessionStorage.removeItem(CHAVE + id); } catch (e) {} }
  /* a janela "Registrar sessão" (casa-telas.js) mostra o que já foi escrito na tela da sessão */
  C.rascunhoDaSessao = function (id) {
    const g = S && S.id === id && !S.fim ? S.r : ler(id);
    return g ? { humor_antes: g.antes == null ? null : g.antes, tema: g.tema || "", resumo_cliente: g.resumo || "", tarefa: g.tarefa || "", nota: g.nota == null ? null : g.nota } : null;
  };
  /* sessão gravada como realizada, falta ou cancelada, por qualquer caminho: o rascunho dela não serve mais */
  const gravar0 = C.gravarSessao;
  C.gravarSessao = async function (s, reg, o) { const g = await gravar0(s, reg, o); if (g && g.ok && reg && reg.situacao !== "agendada") esquecer(g.id); return g; };
  /* saiu da conta: nenhum rascunho fica nesta aba */
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-sair-casa]")) return;
    try { for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (k && k.indexOf(CHAVE) === 0) sessionStorage.removeItem(k); } } catch (x) {}
    mandarTela({ tipo: "fechar" });   /* e a tela da cliente fecha */
  });

  /* o que grava e transcreve nesta sessão: começa como está em Ajustes e muda só aqui */
  const autoDe = function () { if (!S.r.auto) S.r.auto = { gravar: !!(C.d.ajustes && C.d.ajustes.gravar_auto), transcrever: !!(C.d.ajustes && C.d.ajustes.transcrever_auto) }; return S.r.auto; };
  const paraSala = function (m) { const q = el("ksQuadro"); if (q && q.contentWindow) try { q.contentWindow.postMessage(Object.assign({ para: "sala" }, m), location.origin); } catch (e) {} };

  /* ---------- quem, quando ---------- */
  const sessao = function () { return S ? C.d.sessoes.find(function (x) { return x.id === S.id; }) : null; };
  const gravando = function () { return S && S.sala ? S.sala.gravacao || "" : ""; };   /* gravação em andamento ou ainda subindo para o Drive: o quadro da sala não pode sumir */
  const cliente = function () { return S ? (C.d.porId[S.pid] || {}) : {}; };
  const F = function () { return C.f && S && C.f.id === S.pid ? C.f : null; };
  const P = function () { return C.fichaPartes; };
  const durDe = function (s) { return Number(s && s.duracao_min) || Number(C.d.ajustes && C.d.ajustes.duracao_min) || 50; };
  const acoesDe = function () { return C.d.acoes.filter(function (a) { return a.perfil_id === S.pid && a.status !== "cancelado"; }); };
  function inicioDe(s) {
    let d = null;
    try { d = C.inicioDe ? C.inicioDe(s) : null; } catch (e) { d = null; }
    if (d && !isNaN(d.getTime())) return d;
    if (!s || !s.hora) return null;
    d = new Date(s.data + "T" + C.hora(s.hora) + ":00");
    return isNaN(d.getTime()) ? null : d;
  }
  /* a última sessão realizada antes desta */
  function anterior(s) {
    const l = C.d.sessoes.filter(function (x) { return x.perfil_id === s.perfil_id && x.situacao === "realizada" && x.id !== s.id && (x.data < s.data || (x.data === s.data && String(x.hora || "") <= String(s.hora || ""))); });
    return l[l.length - 1] || null;
  }
  const naRota = function () { return !!S && (location.hash || "").indexOf("#/sessao/" + S.id) === 0; };

  /* de 30 minutos antes até o fim do horário marcado, a agenda oferece "Iniciar" no lugar de "Registrar" */
  C.podeIniciar = function (s) {
    if (!s || s.situacao !== "agendada") return false;
    const ini = inicioDe(s); if (!ini) return false;
    const dif = (Date.now() - ini.getTime()) / 60000;
    return dif >= -ANTES_MIN && dif <= durDe(s);
  };
  /* a sessão que está na hora (de um cliente, ou de qualquer um): a mais perto de agora */
  C.sessaoDeAgora = function (pid) {
    const l = (C.d.sessoes || []).filter(function (s) { return (!pid || s.perfil_id === pid) && C.podeIniciar(s); });
    if (!l.length) return null;
    const a = Date.now();
    return l.sort(function (x, y) { return Math.abs(inicioDe(x).getTime() - a) - Math.abs(inicioDe(y).getTime() - a); })[0];
  };
  /* abre a tela da sessão. Com o id, abre aquela. Só com o cliente: a sessão dele marcada para hoje; se não houver, cria uma agora. */
  C.iniciarSessao = async function (pid, sid) {
    let s = sid ? C.d.sessoes.find(function (x) { return x.id === sid; }) : C.sessaoDeAgora(pid);
    if (!s && pid) {
      const a = Date.now();
      s = C.d.sessoes.filter(function (x) { return x.perfil_id === pid && x.situacao === "agendada" && x.data === C.hoje; })
        .sort(function (x, y) { return Math.abs(((inicioDe(x) || new Date()).getTime()) - a) - Math.abs(((inicioDe(y) || new Date()).getTime()) - a); })[0];
    }
    if (!s) {
      const c = C.d.porId[pid]; if (!c) return;
      /* a hora vai no relógio da agenda de quem atende (o mesmo das outras sessões) */
      const rel = C.temFuso && window.Fuso ? Fuso.relogio(new Date(), C.fusoAgenda()) : null, d = new Date();
      const dia = rel ? rel.data : C.hoje, hr = rel ? rel.hora : z2(d.getHours()) + ":" + z2(d.getMinutes());
      if (!(await C.confirmar("Começar uma sessão agora?", esc(C.primeiro(c.nome)) + " não tem sessão marcada para hoje. Eu crio uma agora, às " + hr + ", e abro a tela da sessão.", "Começar"))) return;
      const reg = Object.assign({ perfil_id: pid, data: dia, hora: hr, duracao_min: Number(C.d.ajustes && C.d.ajustes.duracao_min) || 50, situacao: "agendada", valor: c.valor == null ? null : c.valor }, C.temFuso ? { fuso: C.fusoAgenda() } : {});
      const r = await supa().from("terapia_sessoes").insert(reg).select("id").single();
      if (r.error || !r.data) { C.toast("Não consegui criar a sessão. Tente de novo.", true); return; }
      await C.carregar();
      sid = r.data.id;
    } else sid = s.id;
    location.hash = "#/sessao/" + sid;
  };

  /* ---------- função "sala" (videochamada pelo site) ---------- */
  async function funcaoSala(corpo) {
    try {
      const ss = (await supa().auth.getSession()).data.session;
      const r = await fetch(SUPABASE_URL + "/functions/v1/sala", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + (ss ? ss.access_token : SUPABASE_ANON_KEY) }, body: JSON.stringify(corpo) });
      let j = await r.json().catch(function () { return {}; });
      if (!j || typeof j !== "object" || Array.isArray(j)) j = {};
      if (!r.ok && !j.erro) j.erro = "A sala não respondeu agora.";
      return j;
    } catch (e) { return { erro: "Sem conexão. Confira a internet e tente de novo.", motivo: "rede" }; }
  }
  async function perguntarVideo() {
    const r = await funcaoSala({ acao: "estado" });
    videoSite = r.ok ? { liberado: !!r.liberado, configurada: !!r.configurada, valida: r.valida !== false, detalhe: r.detalhe || "" } : { liberado: false, configurada: false, valida: false };
  }
  const salaDoLink = function (link) { const m = RE_SALA.exec(String(link || "")); return m && (m[1] === location.host || m[1] === DOMINIO) ? m[2] : ""; };

  /* para o quadro "Sessão online" da ficha (casa-online.js): a mesma sala, sem abrir a tela da sessão */
  C.salaSite = { pedir: funcaoSala, codigo: salaDoLink, trocar: function (id, sala) {
    const r = ler(id); if (r) { if (sala) r.sala = sala; else delete r.sala; try { sessionStorage.setItem(CHAVE + id, JSON.stringify(r)); } catch (e) {} }
    if (S && S.id === id && !(S.sala && S.sala.estado === "chamada")) { tirarQuadro(); if (sala) { S.sala = { codigo: sala.codigo, link: sala.link, estado: "", gente: 0 }; S.r.sala = sala; guardar(); } }
  } };

  /* ---------- notas privadas: as desta sessão e as da anterior ---------- */
  async function carregarNotas(s) {
    const ant = anterior(s), ids = [s.id].concat(ant ? [ant.id] : []);
    const r = await supa().from("terapia_notas_privadas").select("sessao_id,texto").in("sessao_id", ids);
    if (!S || S.id !== s.id) return;
    if (r.error) { S.notaErro = true; S.notaBanco = ""; S.notaAnterior = ""; return; }   /* sem conseguir ler, não gravo por cima */
    const m = {}; (r.data || []).forEach(function (x) { m[x.sessao_id] = x.texto || ""; });
    S.notaErro = false; S.notaBanco = m[s.id] || ""; S.notaAnterior = ant ? (m[ant.id] || "") : "";
    if (S.r.nota == null) S.r.nota = S.notaBanco;
    else if (String(S.r.nota).trim() !== S.notaBanco.trim()) agendarNota();   /* rascunho mais novo que o banco (a página foi recarregada no meio) */
  }
  function pintarNotaEstado() {
    const e = el("ksNotaEstado"); if (!e || !S) return;
    const t = S.notaErro ? "Não consegui abrir as suas notas agora. Atualize a página antes de escrever." :
      S.notaEstado === "salvando" || S.notaEstado === "pendente" ? "Salvando…" :
      S.notaEstado === "erro" ? "Não consegui salvar agora. Vou tentar de novo." :
      S.notaEstado === "salvo" && S.notaHora ? "Salvas às " + z2(S.notaHora.getHours()) + ":" + z2(S.notaHora.getMinutes()) + "." : "Salvas sozinhas enquanto você escreve.";
    e.textContent = t; e.classList.toggle("erro", !!S.notaErro || S.notaEstado === "erro");
  }
  function agendarNota() { if (!S || S.notaErro) return; S.notaEstado = "pendente"; pintarNotaEstado(); clearTimeout(tNota); tNota = setTimeout(salvarNota, 1500); }
  async function salvarNota() {
    clearTimeout(tNota); tNota = null;
    if (!S || S.fim || S.notaErro || S.r.nota == null || S.notaBanco == null) return;
    const id = S.id, texto = String(S.r.nota).trim();
    if (texto === String(S.notaBanco).trim()) { if (S.notaEstado === "pendente") S.notaEstado = S.notaHora ? "salvo" : ""; pintarNotaEstado(); return; }
    S.notaEstado = "salvando"; pintarNotaEstado();
    const r = texto ? await supa().from("terapia_notas_privadas").upsert({ sessao_id: id, texto: texto, atualizado_em: new Date().toISOString() }, { onConflict: "sessao_id" }) : await supa().from("terapia_notas_privadas").delete().eq("sessao_id", id);
    if (!S || S.id !== id || S.fim) return;
    if (r.error) { S.notaEstado = "erro"; pintarNotaEstado(); tNota = setTimeout(salvarNota, 8000); return; }
    S.notaBanco = texto; S.notaHora = new Date(); S.notaEstado = "salvo"; pintarNotaEstado();
    if (C.f && C.f.id === S.pid && C.f.notas) C.f.notas[id] = !!texto;
    if (String(S.r.nota).trim() !== texto) agendarNota();   /* escreveu mais enquanto salvava */
  }
  /* como chegou: salva na hora (é só um número; o resumo e a tarefa esperam o Encerrar) */
  function agendarHumor() {
    clearTimeout(tHumor);
    tHumor = setTimeout(async function () {
      const s = sessao(); if (!s || !S || S.fim || s.situacao !== "agendada") return;
      const v = S.r.antes == null ? null : S.r.antes; if (s.humor_antes === v) return;
      const r = await supa().from("terapia_sessoes").update({ humor_antes: v }).eq("id", s.id);
      if (!r.error) s.humor_antes = v;
    }, 900);
  }

  /* ================= A TELA ================= */
  C.telas.sessao = function (corpo, id) { abrir(corpo, id).catch(function (e) { console.log(e); }); };

  async function abrir(corpo, id) {
    const s = C.d.sessoes.find(function (x) { return x.id === id; });
    if (!s) {
      if (S && S.sala) await fecharSala();
      if (S && S.id === id) esquecer(id);
      desmontar();
      corpo.innerHTML = '<div class="t-vazio"><b>Sessão não encontrada</b>Ela pode ter sido apagada ou não é de um cliente seu. <a href="#/agenda">Voltar para a agenda</a></div>';
      return;
    }
    C.transcricao.ler(id);
    if (S && S.id !== id && gravando()) { C.toast("Há uma gravação em andamento ou indo para o Drive. Termine antes de abrir outra sessão.", true); location.hash = "#/sessao/" + S.id; return; }
    if (S && S.id !== id) {
      /* abrir outra sessão no meio de uma chamada: pergunta antes, porque a sala fecha para todos */
      if (S.sala && S.sala.estado === "chamada" && !(await C.confirmar("Sair da chamada com " + esc(C.primeiro(cliente().nome)) + "?", "Você está em chamada. Abrir outra sessão fecha esta sala de vídeo para todos.", "Fechar e abrir a outra", true))) { location.hash = "#/sessao/" + S.id; return; }
      if (S.sala) await fecharSala();
      await salvarNota(); desmontar();
    }
    if (!S) {
      const g = s.situacao === "agendada" ? ler(id) : null;
      S = { id: id, pid: s.perfil_id, aba: "roteiro", notaBanco: null, notaAnterior: "", notaErro: false, notaEstado: "", notaHora: null, sala: null, fim: s.situacao !== "agendada",
        r: g || { antes: s.humor_antes == null ? null : s.humor_antes, tema: s.tema || "", resumo: s.resumo_cliente || "", tarefa: s.tarefa || "", tarefaAcao: true, nota: null, passos: {}, aberta: new Date().toISOString() } };
      if (!S.r.passos) S.r.passos = {};
      if (S.r.sala && S.r.sala.codigo && !S.fim) S.sala = { codigo: S.r.sala.codigo, link: S.r.sala.link, estado: "", gente: 0 };
    }
    /* tela da cliente: se a janela está aberta com outra sessão, volta para a capa desta; depois pergunta em que pé ela está */
    if (T.sessao !== id) { const outra = !!T.sessao; T.sessao = id; T.cena = ""; T.mapa = ""; if (outra && telaViva()) enviarCena("capa", true); }
    if (canalTela()) mandarTela({ tipo: "ola" });
    /* a sessão deixou de estar agendada por outro caminho (falta, cancelada, registrada pela janela): fecha a sala */
    if (s.situacao !== "agendada" && S.sala && !S.fechando) { S.fechando = true; fecharSala(); }
    if (s.situacao !== "agendada" && !S.fim) { S.fim = true; esquecer(S.id); }
    montar();
    pintarCab();
    corpo.innerHTML = '<div class="ks-painel" id="ksPainel"></div>';
    ligarPainel(el("ksPainel"));
    pintarVideo();
    pintar();
    const tarefas = [];
    if (!C.f || C.f.id !== S.pid || C.f.velho) tarefas.push(P().carregar(S.pid));
    if (S.notaBanco === null && !S.fim) tarefas.push(carregarNotas(s));
    if (videoSite === null) tarefas.push(perguntarVideo());
    if (S.mapas === undefined && !S.fim) tarefas.push(carregarMapas());
    if (!tarefas.length) return;
    await Promise.all(tarefas);
    if (!S || S.id !== id || !naRota()) return;
    pintarVideo(); pintar();
  }

  /* cabeçalho e doca do vídeo: criados uma vez, fora do #corpo */
  function montar() {
    const corpo = el("corpo"), coluna = corpo.parentNode;
    if (!el("ksCab")) {
      coluna.classList.add("ks-coluna");
      const cab = document.createElement("div"); cab.id = "ksCab"; cab.className = "ks-cab";
      const vid = document.createElement("section"); vid.id = "ksVideo"; vid.className = "ks-video"; vid.setAttribute("aria-label", "Chamada");
      coluna.insertBefore(cab, corpo); coluna.insertBefore(vid, corpo);
      corpo.addEventListener("scroll", function () { if (S && naRota()) S.rolagem = corpo.scrollTop; });
    }
    raizHtml.classList.add("ks-foco"); raizHtml.classList.remove("ks-mini");
    el("ksCab").hidden = false; el("ksVideo").hidden = false;
    if (!relogio) relogio = setInterval(bater, 1000);
    modoQuadro("cheio");
  }
  function desmontar() {
    clearInterval(relogio); relogio = null; clearTimeout(tHumor);
    raizHtml.classList.remove("ks-foco", "ks-mini", "ks-com-video", "ks-video-pequeno");
    if (el("ksCab")) { el("ksCab").hidden = true; el("ksCab").innerHTML = ""; }
    if (el("ksVideo")) { el("ksVideo").hidden = true; el("ksVideo").innerHTML = ""; }
    S = null;
  }
  /* saiu da tela da sessão para outra parte da Clínica */
  function arrumar() {
    if (/^#\/sessao\//.test(location.hash || "")) return;   /* a própria tela cuida */
    raizHtml.classList.remove("ks-foco");
    if (!S || !el("ksCab")) return;
    el("ksCab").hidden = true;
    if (S.sala && el("ksQuadro") && (!S.fim || gravando())) { raizHtml.classList.add("ks-mini"); modoQuadro("mini"); pintarBarraVideo(); return; }   /* chamada aberta: o vídeo fica pequeno no canto */
    el("ksVideo").hidden = true;
    salvarNota().then(function () { if (!/^#\/sessao\//.test(location.hash || "")) desmontar(); });
  }
  window.addEventListener("hashchange", arrumar);
  window.addEventListener("beforeunload", function (e) { if (C.transcricao.ocupada() || S && S.sala && (S.sala.estado === "chamada" || gravando())) { e.preventDefault(); e.returnValue = ""; } });
  window.addEventListener("pagehide", function () { if (S && tNota) salvarNota(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden && S && tNota) salvarNota(); });

  /* ---------- cabeçalho ---------- */
  function pintarCab() {
    const s = sessao(), c = cliente(), cab = el("ksCab"); if (!s || !cab) return;
    const ini = inicioDe(s), quando = ini && C.quando ? C.quando(s) : C.data(s.data) + (s.hora ? " às " + C.hora(s.hora) : "");
    cab.innerHTML =
      '<a class="ks-volta" href="#/inicio" aria-label="Voltar para O meu dia">' + IC.voltar + "</a>" +
      '<a class="ks-quem" href="#/clientes/' + S.pid + '" title="Abrir a ficha">' + C.foto(c.nome) + '<span class="ks-quem-t"><b>' + esc(c.nome || "—") + "</b><small>Sessão " + C.numSessao(s) + " · " + esc(quando) + "</small></span></a>" +
      '<div class="ks-tempo" id="ksTempo" role="timer"></div><div class="ks-fusos" id="ksFusos"></div>' +
      '<div class="ks-cab-acs">' + (s.situacao === "agendada" ?
        '<button class="t-btn sec ks-tela-btn" type="button" id="ksTelaBtn" data-ks-tela aria-label="Projetar para ' + esc(C.primeiro(c.nome)) + '">' + IC.tela + '<span class="ks-lg">Projetar</span></button>' +
        '<button class="t-btn sec redondo" type="button" data-ks-mais aria-label="Mais opções da sessão">⋯</button><button class="t-btn" type="button" data-ks-encerrar><span>Encerrar<span class="ks-lg"> sessão</span></span></button>' : "") + "</div>";
    bater(); medirCab(); pintarTela();
  }
  /* a altura do cabeçalho: no celular o vídeo gruda logo abaixo dele */
  function medirCab() { const cab = el("ksCab"); if (cab && !cab.hidden && cab.offsetHeight) raizHtml.style.setProperty("--ks-cab-h", cab.offsetHeight + "px"); }
  window.addEventListener("resize", medirCab);
  /* a cada segundo: o relógio da sessão e a hora do cliente */
  function bater() {
    if (!S) return;
    /* a janela da cliente avisa sozinha que está aberta, mas o navegador atrasa esses avisos quando ela fica escondida: aqui a Clínica pergunta */
    if ((T.vista > 0 || (T.janela && !T.janela.closed)) && (T.bat = (T.bat || 0) + 1) % 2 === 0) mandarTela({ tipo: "ola" });
    const s = sessao(), t = el("ksTempo"); if (!s || !t) return;
    const ini = inicioDe(s), dur = durDe(s), agora = Date.now();
    let txt = "", apoio = "", cls = "", pct = 0;
    if (s.situacao === "agendada") {
      if (!ini) { txt = mmss((agora - Date.parse(S.r.aberta || new Date().toISOString())) / 1000); apoio = "nesta tela"; }
      else if (agora < ini.getTime()) {   /* ainda não começou: "Começa em 20 min", "Começa amanhã", "Começa em 7 dias" */
        const m = Math.ceil((ini.getTime() - agora) / 60000);
        txt = "Começa " + (window.Fuso ? Fuso.falta(ini, Fuso.local(), new Date(agora)) : "em " + (m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min")); cls = "antes";
      }
      else if (agora - ini.getTime() <= (dur + 240) * 60000) {
        const seg = (agora - ini.getTime()) / 1000, resto = dur * 60 - seg;
        pct = Math.min(100, seg / (dur * 60) * 100); txt = mmss(seg);
        apoio = resto <= 0 ? "passou " + Math.max(1, Math.ceil(-resto / 60)) + " min" : resto <= 300 ? "faltam " + Math.ceil(resto / 60) + " min" : "de " + dur + " min";
        cls = resto <= 0 ? "passou" : resto <= 300 ? "fim" : "";
      }
    }
    const h = txt ? "<b>" + txt + "</b><small>" + apoio + "</small>" + (cls !== "antes" && ini ? '<i class="ks-prog"><u style="width:' + pct.toFixed(1) + '%"></u></i>' : "") : "";
    if (t._h !== h) { t._h = h; t.innerHTML = h; t.className = "ks-tempo" + (cls ? " " + cls : ""); t.hidden = !h; }
    const f = el("ksFusos");
    if (f) {
      let hf = "";
      if (s.situacao === "agendada" && C.temFuso && window.Fuso) {
        const fc = C.fusoCliente(S.pid), agoraD = new Date(agora);
        if (fc && !Fuso.mesmaHora(fc, Fuso.local(), agoraD)) hf = "Para " + esc(C.primeiro(cliente().nome)) + " agora: <b>" + Fuso.hora(agoraD, fc) + "</b> em " + esc(Fuso.cidade(fc));
      }
      if (f._h !== hf) { f._h = hf; f.innerHTML = hf; f.hidden = !hf; }
    }
    const m = el("ksMiniTempo"); if (m) m.textContent = txt && cls !== "antes" ? " · " + txt : "";
  }

  /* ---------- a chamada ---------- */
  function modoQuadro(modo) { const q = el("ksQuadro"); if (q && q.contentWindow) { try { q.contentWindow.postMessage({ para: "sala", acao: "modo", modo: modo }, location.origin); } catch (e) {} } }
  function tirarQuadro() {
    const v = el("ksVideo"); if (v) v.innerHTML = "";
    raizHtml.classList.remove("ks-com-video", "ks-mini", "ks-video-pequeno");
    if (S) { S.sala = null; if (S.r) { delete S.r.sala; guardar(); } }
  }
  function pintarVideo() {
    const v = el("ksVideo"), s = sessao(); if (!v || !s || !S) return;
    const aberta = s.situacao === "agendada", c = cliente(), pri = esc(C.primeiro(c.nome));
    const codDela = aberta && salaDoLink(s.link_chamada), falta = C.inicioDe && s.hora ? C.inicioDe(s) - new Date() : 0;
    const cedo = codDela && !S.sala && falta > 3600000;   /* mais de uma hora antes: a sala está pronta, mas a câmera só liga quando você pedir */
    if (codDela && !S.sala && !cedo) S.sala = { codigo: codDela, link: s.link_chamada, estado: "", gente: 0 };
    if (aberta && S.sala) {
      raizHtml.classList.add("ks-com-video");
      if (!el("ksQuadro") || el("ksQuadro").dataset.codigo !== S.sala.codigo) {
        v.innerHTML = '<a class="ks-volta-mini" href="#/sessao/' + S.id + '"><span>Voltar à sessão com ' + pri + '<span id="ksMiniTempo"></span></span></a>' +
          '<div class="ks-quadro-cx"><iframe id="ksQuadro" data-codigo="' + S.sala.codigo + '" title="Videochamada com ' + pri + '" allow="camera; microphone; display-capture; autoplay; fullscreen; screen-wake-lock" src="/sala/?c=' + S.sala.codigo + '&dentro=1"></iframe></div>' +
          '<div class="ks-video-barra" id="ksVideoBarra"></div>';
      }
      pintarBarraVideo();
      return;
    }
    raizHtml.classList.remove("ks-com-video", "ks-video-pequeno");
    if (!aberta && gravando()) { v.hidden = false; raizHtml.classList.add("ks-com-video"); pintarBarraVideo(); return; }   /* termina de enviar; fecharSala() tira o quadro depois */
    if (!aberta) { v.innerHTML = ""; v.hidden = true; return; }
    v.hidden = false;
    /* sem a sala do site: um cartão curto com o que dá para fazer */
    const fora = s.link_chamada && !salaDoLink(s.link_chamada) ? String(s.link_chamada) : "";
    const podeSite = !!(videoSite && videoSite.liberado && videoSite.configurada && videoSite.valida);
    let h = '<div class="ks-chamada t-cartao">' + '<span class="ks-chamada-ic">' + IC.video + "</span><div class=\"ks-chamada-m\">";
    if (cedo) {
      if (falta < 864e5) { const eu = S; clearTimeout(S.abreSo); S.abreSo = setTimeout(function () { if (S === eu && !S.sala) pintarVideo(); }, falta - 3599000); }
      h += "<b>A sala já está pronta</b><small>Ela abre aqui sozinha perto do horário. " + pri + " entra a partir de 15 minutos antes.</small></div>" +
        '<div class="ks-chamada-acs"><button class="t-btn" type="button" data-ks-sala="ja">' + IC.video + 'Abrir agora</button><button class="t-btn sec" type="button" data-ks-sala="copiar">Copiar link</button></div>';
    } else if (fora) {
      let onde = ""; try { onde = new URL(fora).hostname.replace(/^www\./, ""); } catch (e) {}
      h += "<b>A chamada é por fora do site" + (onde ? " (" + esc(onde) + ")" : "") + "</b><small>O painel ao lado continua valendo: deixe as duas janelas abertas.</small></div>" +
        '<div class="ks-chamada-acs"><a class="t-btn" target="_blank" rel="noopener" href="' + esc(fora) + '">Abrir a chamada ' + IC.fora + "</a>" +
        (podeSite ? '<button class="t-btn sec" type="button" data-ks-sala="abrir">Usar a sala do site</button>' : "") + (C.temFuso ? '<button class="t-btn sec" type="button" data-ks-sala="endereco">Trocar</button>' : "") + "</div>";
    } else if (videoSite === null) {
      h += '<b>Chamada</b><small>Conferindo o vídeo pelo site…</small></div>';
    } else if (podeSite) {
      h += "<b>Vídeo dentro do site</b><small>A chamada abre aqui, ao lado do painel. " + pri + " entra pelo botão Entrar na sessão, na área dela, ou pelo link que você mandar.</small></div>" +
        '<div class="ks-chamada-acs"><button class="t-btn" type="button" data-ks-sala="abrir">' + IC.video + "Abrir a sala de vídeo</button>" + (C.temFuso ? '<button class="t-btn sec" type="button" data-ks-sala="endereco">Usar outro endereço</button>' : "") + "</div>";
    } else if (videoSite.liberado) {
      h += "<b>O vídeo pelo site ainda não está ligado</b><small>" + esc(videoSite.configurada ? (videoSite.detalhe || "A Daily não aceitou a chave.") : "Falta ligar a conta da Daily: são 2 passos.") + " Enquanto isso, use o painel com a chamada por fora.</small></div>" +
        '<div class="ks-chamada-acs"><button class="t-btn sec" type="button" data-video-na-hora>Ver os 2 passos</button>' + (C.temFuso ? '<button class="t-btn sec" type="button" data-ks-sala="endereco">Usar outro endereço</button>' : "") + "</div>";
    } else {
      h += "<b>Vai atender por vídeo?</b><small>Guarde aqui o endereço da chamada (Meet, Zoom, WhatsApp Web). Se o atendimento é presencial, é só usar o painel.</small></div>" +
        (C.temFuso ? '<div class="ks-chamada-acs"><button class="t-btn sec" type="button" data-ks-sala="endereco">Pôr o endereço da chamada</button></div>' : "");
    }
    v.innerHTML = h + "</div>";
  }
  function pintarBarraVideo() {
    const b = el("ksVideoBarra"); if (!b || !S || !S.sala) return;
    const c = cliente(), pri = esc(C.primeiro(c.nome)), e = S.sala.estado, g = S.sala.gente;
    const txt = e !== "chamada" && gravando() ? (gravando() === "falhou" || gravando() === "sem-ficha" ? "A gravação precisa da sua atenção, no quadro acima." : "Terminando de enviar a gravação. Não feche esta página.") :
      e === "antes" ? "Confira a câmera e toque em Entrar na sala." :
      e === "chamada" ? (g > 0 ? (g === 1 ? pri + " está na sala." : g + " pessoas na sala com você.") : "Sala aberta. Esperando " + pri + " entrar.") :
      e === "saiu" ? "Você saiu da sala." : e === "fim" ? "Esta sala terminou." : "Abrindo a sala…";
    const msg = "Oi, " + C.primeiro(c.nome) + "! Para a nossa sessão por vídeo, toque neste link e permita a câmera e o microfone: " + S.sala.link;
    const zap = C.zap(c.telefone, msg) || "https://wa.me/?text=" + encodeURIComponent(msg);
    const h = '<span class="ks-video-estado' + (e === "chamada" && g > 0 ? " ok" : "") + '" role="status">' + txt + "</span>" +
      '<span class="ks-video-acs"' + (S.fim ? " hidden" : "") + ">" +
      (e === "saiu" ? '<button class="t-btn mini" type="button" data-ks-sala="de-novo">Entrar de novo</button>' : "") +
      (e === "fim" ? '<button class="t-btn mini" type="button" data-ks-sala="outra">Abrir outra sala</button>' :
        '<button class="t-btn sec mini" type="button" data-ks-sala="copiar">Copiar link</button><a class="t-btn zap mini" target="_blank" rel="noopener" href="' + esc(zap) + '">WhatsApp</a>') +
      '<button class="t-btn sec mini ks-so-cel" type="button" data-ks-sala="tamanho" aria-pressed="' + raizHtml.classList.contains("ks-video-pequeno") + '">' + (raizHtml.classList.contains("ks-video-pequeno") ? "Aumentar" : "Diminuir") + "</button></span>";
    const au = S.sala.auto, A = !S.fim && au ? '<div class="ks-auto"><label class="k-check">' + C.chave("ksGravar", au.gravar, "Gravar esta sessão") + "<span>" + (S.sala.celular ? "Gravar o áudio" : "Gravar") + "</span></label>" +
      '<label class="k-check">' + C.chave("ksTranscrever", au.transcrever, "Transcrever esta sessão") + "<span>" + (S.sala.celular ? "Transcrever depois" : "Transcrever") + "</span></label>" +
      '<span class="ks-apoio">' + esc(au.drive ? "Sem gravar: o Google Drive não está conectado." : au.nota || (S.sala.celular ? C.textoCelular(au, g) : au.texto === "ligada" ? "Ouvindo a conversa." : au.texto === "esperando" ? "Esperando a autorização." : au.gravar || au.transcrever ? (g > 0 ? "" : "Começa quando " + C.primeiro(c.nome) + " autorizar.") : "")) + "</span></div>" : "";
    if (b._h !== h + A) { b._h = h + A; b.innerHTML = h + A; }
  }
  document.addEventListener("change", function (e) {
    const b = e.target.closest && e.target.closest('[data-chave="ksGravar"],[data-chave="ksTranscrever"]'); if (!b || !S || !S.sala) return;
    const on = b.classList.contains("on"), k = b.dataset.chave === "ksGravar" ? "gravar" : "transcrever", m = { acao: "auto" }; m[k] = on;
    if (k === "transcrever" && on && !S.sala.celular) C.transcricao.aquecer();
    const bb = el("ksVideoBarra"); if (bb) bb._h = ""; paraSala(m);
  });
  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.origem !== "sala" || !S || !S.sala) return;
    const q = el("ksQuadro"); if (!q || e.source !== q.contentWindow || e.data.codigo !== S.sala.codigo) return;
    if (e.data.trecho) { if (e.data.sessao === S.id) { S.r.ia = false; C.transcricao.receber(S.id, e.data.trecho); } return; }
    S.sala.estado = String(e.data.estado || ""); S.sala.gente = Number(e.data.gente) || 0; S.sala.gravacao = String(e.data.gravacao || ""); S.sala.celular = e.data.celular === true;
    /* quanto durou de verdade: de quando a pessoa entrou até a hora em que saiu. O Encerrar já vem com esse tempo */
    if (!S.fim) { if (S.sala.gente > 0) { if (!S.r.inicio) S.r.inicio = Date.now(); S.r.saida = null; } else if (S.r.inicio && !S.r.saida) S.r.saida = Date.now(); guardar(); }
    if (e.data.anfitriao && !e.data.temSessao && sessao()) paraSala({ acao: "sessao", sessao: { id: S.id, cliente: cliente().nome || "", numero: C.numSessao(sessao()), gravar: autoDe().gravar, transcrever: autoDe().transcrever, tipo: (C.d.ajustes && C.d.ajustes.gravar_tipo) || "video" } });
    S.sala.auto = e.data.auto || null; if (S.sala.auto && !S.fim) { S.r.auto = { gravar: !!S.sala.auto.gravar, transcrever: !!S.sala.auto.transcrever }; guardar(); }
    C.transcricao.chamada(S.id, S.sala.estado === "chamada"); C.transcricao.aliviar(!!e.data.pesado);
    if (S.sala.auto && S.sala.auto.transcrever && !S.fim && !S.sala.quente && !S.sala.celular) { S.sala.quente = true; C.transcricao.aquecer(); }   /* a IA já fica aberta antes da primeira fala */
    if (!e.data.temSessao) S.sala.curto = null;
    if (S.sala.auto && S.sala.auto.texto === "ligada" && !S.r.viuVivo && !S.fim) { S.r.viuVivo = true; guardar(); if (S.aba === "roteiro" && naRota()) { S.aba = "vivo"; S.rolagem = 0; pintar(); } }   /* na primeira vez, abre a aba sozinha */
    pintarVivo();
    pintarBarraVideo();
    const quer = raizHtml.classList.contains("ks-mini") ? "mini" : "cheio";
    if (e.data.modo && e.data.modo !== quer) modoQuadro(quer);   /* o quadro recarregou no outro modo */
  });
  async function abrirSala(b) {
    const s = sessao(); if (!s || !S) return;
    const pri = esc(C.primeiro(cliente().nome));
    if (s.link_chamada && !salaDoLink(s.link_chamada) && !(await C.confirmar("Trocar o endereço da chamada?", "Esta sessão está com outro endereço de chamada. Se você abrir a sala do site, é ela que passa a aparecer no botão Entrar na sessão de " + pri + ".", "Abrir a sala do site"))) return;
    if (b) b.classList.add("carregando");
    const r = await funcaoSala({ acao: "criar", horas: HORAS_SALA });
    if (!S || S.id !== s.id) return;
    if (!r.ok || !r.codigo) { if (b) b.classList.remove("carregando"); C.toast(r.erro || "Não consegui abrir a sala. Tente de novo.", true); return; }
    /* o link vai para a sessão: é ele que acende o botão Entrar na sessão na área do cliente */
    const up = C.temFuso ? await supa().from("terapia_sessoes").update({ link_chamada: r.link }).eq("id", s.id) : { error: true };
    if (!up.error) s.link_chamada = r.link;
    S.sala = { codigo: r.codigo, link: r.link, estado: "", gente: 0 }; S.r.sala = { codigo: r.codigo, link: r.link }; guardar();
    if (up.error) C.toast("A sala abriu, mas o botão não apareceu na área de " + C.primeiro(cliente().nome) + ". Mande o link.", true);
    pintarVideo();
  }
  /* fecha a sala para todos. Se você está na chamada, a página de dentro tira as pessoas e apaga a sala; o servidor confirma. */
  function fecharSala() {
    return new Promise(function (ok) {
      const sala = S && S.sala, q = el("ksQuadro");
      if (!sala) return ok();
      let feito = false, ocup = sala.gravacao || "";
      /* se há gravação, espera ela terminar de subir antes de tirar o quadro. A chamada já acabou para todos */
      const ouvir = function (e) { if (e.origin === location.origin && q && e.source === q.contentWindow && e.data && e.data.origem === "sala" && e.data.codigo === sala.codigo) { ocup = String(e.data.gravacao || ""); if ((e.data.estado === "saiu" || e.data.estado === "fim") && !ocup) fim(); } };
      const fim = function () {
        if (feito) return; feito = true; window.removeEventListener("message", ouvir);
        const depois = function () { if (S && S.sala && S.sala.codigo === sala.codigo) { tirarQuadro(); if (S.fim && !naRota()) desmontar(); } ok(); };
        funcaoSala({ acao: "encerrar", codigo: sala.codigo }).then(depois, depois);
      };
      if (q && q.contentWindow && (sala.estado === "chamada" || ocup)) {
        window.addEventListener("message", ouvir);
        try { q.contentWindow.postMessage({ para: "sala", acao: "encerrar" }, location.origin); } catch (e) {}
        setTimeout(function () { if (!ocup) fim(); }, 4000);
      } else fim();
    });
  }
  function enderecoDaChamada() {
    const s = sessao(); if (!s || !C.temFuso) return;
    const atual = s.link_chamada && !salaDoLink(s.link_chamada) ? s.link_chamada : "";
    C.janela({ titulo: "Endereço da chamada", selo: C.primeiro(cliente().nome), corpo: C.linkCampo("ksLink", atual) + '<p class="k-mini" style="margin:0">É o endereço que abre no botão Entrar na sessão, na área do cliente, 15 minutos antes do horário.</p>',
      botoes: [{ txt: "Salvar", acao: async function (j) {
        const lk = C.lerLink(j.q("#ksLink").value);
        if (!lk.ok) { C.toast("O endereço da videochamada precisa começar com https://", true); return; }
        const r = await supa().from("terapia_sessoes").update({ link_chamada: lk.valor }).eq("id", s.id);
        if (r.error) { C.toast("Não consegui salvar o endereço. Tente de novo.", true); return; }
        s.link_chamada = lk.valor; j.fechar(); C.toast(lk.valor ? "Endereço salvo." : "Endereço retirado."); pintarVideo();
      } }, { txt: "Cancelar", cls: "sec" }] });
  }
  async function acaoSala(qual, b) {
    if (!S) return;
    if (qual === "abrir") return abrirSala(b);
    if (qual === "endereco") return enderecoDaChamada();
    if ((qual === "outra" || qual === "de-novo") && gravando()) { C.toast("Espere a gravação terminar de ir para o Drive.", true); return; }
    if (qual === "outra") { tirarQuadro(); const s = sessao(); if (s) s.link_chamada = null; pintarVideo(); return abrirSala(null); }
    if (qual === "ja" && sessao()) { const s = sessao(); S.sala = { codigo: salaDoLink(s.link_chamada), link: s.link_chamada, estado: "", gente: 0 }; return pintarVideo(); }
    const linkDela = S.sala ? S.sala.link : (sessao() || {}).link_chamada;
    if (!S.sala && !(qual === "copiar" && linkDela)) return;
    if (qual === "de-novo") { const q = el("ksQuadro"); if (q) { S.sala.estado = ""; q.src = "/sala/?c=" + S.sala.codigo + "&dentro=1"; pintarBarraVideo(); } return; }
    if (qual === "tamanho") { raizHtml.classList.toggle("ks-video-pequeno"); const bb = el("ksVideoBarra"); if (bb) bb._h = ""; pintarBarraVideo(); return; }
    if (qual === "copiar") {
      const o = b.textContent;
      try { await navigator.clipboard.writeText(linkDela); b.textContent = "Copiado"; }
      catch (e) { C.janela({ titulo: "Link da sala", semFoco: true, corpo: '<div class="t-campo" style="margin:0"><label for="ksLinkVer">Copie e mande para o cliente</label><input id="ksLinkVer" readonly value="' + esc(linkDela) + '"></div>', botoes: [{ txt: "Fechar", cls: "sec" }], aoAbrir: function (j) { const i = j.q("#ksLinkVer"); setTimeout(function () { i.focus(); i.select(); }, 40); } }); return; }
      setTimeout(function () { b.textContent = o; const bb = el("ksVideoBarra"); if (bb) bb._h = ""; }, 1800);
    }
  }

  /* ================= TELA DA CLIENTE: o que quem atende projeta ================= */
  /* Uma janela à parte (tela.html), que quem atende compartilha na chamada ou leva para a TV do consultório. Ela só desenha
     o que recebe daqui, por um canal entre páginas deste site, nesta máquina. Nunca vão para lá notas privadas, o comentário
     que o cliente deixou numa ação, nem valores. Ela só muda quando quem atende escolhe o que projetar. */
  const T = { canal: null, janela: null, vista: 0, cena: "", mapa: "", estado: null, sessao: "" };
  const NOME_CENA = { capa: "a capa", evolucao: "Evolução", roda: "Roda da vida", acoes: "Ações", plano: "Plano", jornada: "Sessão a sessão" };
  const MAPAS_COM_AREAS = ["vida", "autoestima", "dinheiro", "procrastinacao"];   /* os que guardam "áreas"; o Profissional guarda a energia em outro formato */
  function codigoTela() {
    try {
      let t = sessionStorage.getItem("casa_tela");
      if (!t) { const b = new Uint8Array(18); crypto.getRandomValues(b); t = Array.from(b).map(function (x) { return "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"[x % 56]; }).join(""); sessionStorage.setItem("casa_tela", t); }
      return t;
    } catch (e) { return T.codigo || (T.codigo = "t" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36)); }
  }
  const telaViva = function () { return T.vista > 0 && Date.now() - T.vista < 5000 && !(T.janela && T.janela.closed); };
  function canalTela() {
    if (!T.canal && "BroadcastChannel" in window) { T.canal = new BroadcastChannel("ks-tela-" + codigoTela()); T.canal.onmessage = function (e) { receberTela(e.data); }; }
    return T.canal;
  }
  function mandarTela(m) { m.de = "painel"; try { const c = canalTela(); if (c) c.postMessage(m); else if (T.janela && !T.janela.closed) T.janela.postMessage(m, location.origin); } catch (e) {} }
  function receberTela(m) {
    if (!m || m.de !== "tela") return;
    if (m.tipo === "tchau") { T.vista = 0; T.estado = null; pintarTela(); return; }
    T.vista = Date.now();
    if (m.tipo === "pronta") { T.estado = null; T.pendente = false; enviarCena(S && !S.fim && T.sessao === S.id && T.cena ? T.cena : "capa", true); }
    else if (m.tipo === "estado") {
      m = { tipo: "estado", cena: String(m.cena || ""), mapa: String(m.mapa || ""), sessao: String(m.sessao || ""), tocando: !!m.tocando, fim: !!m.fim, ritmo: m.ritmo === "dia" ? "dia" : "sessao", passo: Number(m.passo) || 0, total: Number(m.total) || 0 };
      T.estado = m;
      if (T.pendente && S && !S.fim) { T.pendente = false; enviarCena(T.cena || "capa", true); }   /* a janela já estava aberta: manda o que acabou de ser pedido */
      else if (S && !S.fim) {
        if (m.sessao && m.sessao !== S.id) enviarCena("capa", true);                         /* a janela ainda mostrava outra sessão */
        else if (m.sessao === S.id && !T.cena && m.cena && m.cena !== "capa") { T.cena = m.cena; T.mapa = m.mapa || ""; }   /* a Clínica foi recarregada: retoma o que estava projetado */
        else if (!m.cena) enviarCena(T.cena || "capa", true);
      }
    }
    pintarTela();
  }
  window.addEventListener("message", function (e) { if (e.origin === location.origin && T.janela && e.source === T.janela) receberTela(e.data); });
  function abrirTela() {
    canalTela();
    const w = window.open("tela.html#c=" + codigoTela(), "ks-tela", "popup=yes,width=1280,height=760");
    if (!w) { C.toast("O navegador bloqueou a janela. Permita pop-ups deste site e toque de novo.", true); return false; }
    T.janela = w; return true;
  }
  const quemTela = function () { const d = (C.pagina && C.pagina.dados) || {}; return { cliente: C.primeiro(cliente().nome), terapeuta: d.nome || (C.eu && C.eu.nome) || "", foto: d.foto_url || d.foto || "" }; };
  const temaTela = function () { return { paleta: C.paleta || null, modo: window.TeraCores ? TeraCores.temaSalvo("noite") : "noite" }; };
  /* monta só o que pode ir para a tela da cliente */
  function pacote(cena, mapaId, quieto) {
    const s = sessao(), f = F(), p = P(); if (!s || !S) return null;
    const avisa = function (t) { if (!quieto) C.toast(t, true); return null; };
    if (cena === "mapa") { const m = (S.mapas || []).find(function (x) { return x.id === mapaId; }); return m ? { id: m.id, nome: m.nome, em: m.em, areas: m.areas, legenda: m.legenda } : avisa("Não encontrei este mapa para projetar."); }
    if (!f) return avisa("Os dados ainda estão abrindo. Tente de novo em instantes.");
    const acs = acoesDe(), nomeArea = function (id) { const a = f.areas.find(function (x) { return x.id === id; }); return a ? a.nome : ""; };
    const aberta = function (a) { return a.status === "a_fazer" || a.status === "em_andamento"; };
    if (cena === "acoes") {
      if (!acs.length) return avisa("Ainda não há ações para projetar.");
      const item = function (a) { return { titulo: a.titulo, area: nomeArea(a.area_id), prazo: a.prazo || "", em: a.concluida_em || "" }; };
      return { soma: C.somaAcoes(acs), atrasadas: acs.filter(C.atrasada).sort(function (a, b) { return a.prazo < b.prazo ? -1 : 1; }).map(item),
        andamento: acs.filter(function (a) { return aberta(a) && !C.atrasada(a); }).sort(function (a, b) { return (a.prazo || "9999") < (b.prazo || "9999") ? -1 : 1; }).map(item),
        feitas: acs.filter(function (a) { return a.status === "feito"; }).sort(function (a, b) { return String(a.concluida_em || "") < String(b.concluida_em || "") ? 1 : -1; }).map(item) };
    }
    if (cena === "plano") {
      if (!f.areas.length) return avisa("O plano aparece quando as áreas forem escolhidas.");
      return { areas: f.areas.map(function (a) { const ag = p.ultima(a.id), ini = p.primeira(a.id); return { nome: a.nome, meta: a.meta || "", agora: ag, ini: ag != null && ini != null && ini !== ag ? ini : null, acoes: acs.filter(function (x) { return aberta(x) && x.area_id === a.id; }).map(function (x) { return x.titulo; }) }; }) };
    }
    if (cena === "jornada") return C.evolucaoParaTela(S.pid) || avisa("Não há sessões feitas neste período.");
    if (cena === "roda") {
      const com = f.areas.filter(function (a) { return p.ultima(a.id) !== null; });
      if (com.length < 3) return avisa("A roda aparece quando pelo menos 3 áreas tiverem nota.");
      return { areas: com.map(function (a) { const ag = p.ultima(a.id), ini = p.primeira(a.id); return { nome: a.nome, agora: ag, ini: ini !== ag ? ini : null, foco: acs.some(function (x) { return aberta(x) && x.area_id === a.id; }) }; }) };
    }
    if (cena === "evolucao") {
      const real = C.d.sessoes.filter(function (x) { return x.perfil_id === S.pid && x.situacao === "realizada" && x.id !== s.id; });
      if (!real.length) return avisa("A evolução aparece depois da primeira sessão registrada.");
      const mediaAte = function (data) { let soma = 0, n = 0; f.areas.forEach(function (a) { let u = null; f.aval.forEach(function (v) { if (v.area_id === a.id && v.data <= data) u = v.nota; }); if (u != null) { soma += u; n++; } }); return n ? soma / n : null; };
      const lista = real.map(function (x, i) { return { n: i + 1, data: x.data, antes: x.humor_antes, depois: x.humor_depois, linha: !i || f.aval.some(function (v) { return v.data > real[i - 1].data && v.data <= x.data; }) || (i === real.length - 1 && s.situacao !== "agendada") ? mediaAte(x.data) : null }; });
      if (s.situacao === "agendada") lista.push({ n: real.length + 1, data: C.hoje > real[real.length - 1].data ? C.hoje : real[real.length - 1].data, antes: S.r.antes == null ? null : S.r.antes, depois: null, hoje: true, linha: mediaAte(C.hoje) });
      const temLinha = lista.some(function (x) { return x.linha != null; });
      if (!temLinha) lista.forEach(function (x) { x.linha = x.depois == null ? null : x.depois; });
      const ini = lista[0].data, ev = [];
      acs.forEach(function (a) { if (a.status === "feito" && a.concluida_em && a.concluida_em >= ini && a.concluida_em <= C.hoje) ev.push({ data: a.concluida_em, tipo: "feita" }); else if (C.atrasada(a) && a.prazo >= ini) ev.push({ data: a.prazo, tipo: "atraso" }); });
      return { sessoes: lista, rotulo: temLinha ? "Média das áreas" : "Como você saiu", eventos: ev, pe: temLinha ? "A linha é a média das notas das suas áreas, sessão a sessão." : "A linha é a nota de como você saiu de cada sessão." };
    }
    return null;
  }
  /* manda a cena. Sem dados para ela: a capa (só o nome, o dia e quem atende) */
  function enviarCena(cena, recomecar) {
    if (!S) return;
    let d = !cena || cena === "capa" ? null : pacote(cena, T.mapa, true);
    if (!d) { cena = "capa"; const q = quemTela(); d = S.fim ? { linha1: "Até a próxima sessão", linha2: q.terapeuta ? "com " + q.terapeuta : "" } : { linha1: C.diaLongo(C.hoje), linha2: q.terapeuta ? "com " + q.terapeuta : "" }; }
    T.ultima = cena + "|" + T.mapa + "|" + JSON.stringify(d) + JSON.stringify(temaTela());
    mandarTela({ tipo: "cena", cena: cena, dados: d, recomecar: !!recomecar, sessao: S.id, quem: quemTela(), tema: temaTela(), titulo: "Sessão de " + C.primeiro(cliente().nome) });
  }
  /* algo mudou na ficha (ação nova, nota, como chegou): a cena que está na tela se atualiza, sem recomeçar */
  function telaAoVivo() {
    if (!S || S.fim || !telaViva() || T.sessao !== S.id || !T.cena || T.cena === "capa") return;
    const d = pacote(T.cena, T.mapa, true); if (!d) return;
    const marca = T.cena + "|" + T.mapa + "|" + JSON.stringify(d) + JSON.stringify(temaTela()); if (marca === T.ultima) return; T.ultima = marca;   /* nada mudou: não manda de novo */
    mandarTela({ tipo: "cena", cena: T.cena, dados: d, recomecar: false, sessao: S.id, quem: quemTela(), tema: temaTela(), titulo: "Sessão de " + C.primeiro(cliente().nome) });
  }
  function projetar(cena, mapaId) {
    if (!S || S.fim) return;
    if (cena !== "capa" && !pacote(cena, mapaId)) return;        /* sem dados para esta cena: já avisou */
    T.cena = cena; T.mapa = cena === "mapa" ? (mapaId || "") : ""; T.sessao = S.id;
    if (!telaViva()) { if (abrirTela()) { T.pendente = true; mandarTela({ tipo: "ola" }); pintarTela(); } return; }  /* a cena vai quando a janela responder */
    enviarCena(cena, true); pintarTela();
  }
  /* os Mapas do cliente que têm áreas com nota (os mesmos números que os Mapas já mostram) */
  async function carregarMapas() {
    const id = S.id, email = String(cliente().email || "").trim().toLowerCase(); S.mapas = [];
    if (!email) return;
    const r = await Promise.all(MAPAS_COM_AREAS.map(function (t) {
      return supa().from(t + "_respostas").select("id,dados,criado_em").eq("terapeuta_id", C.eu.id).eq("dados->>email", email).order("criado_em", { ascending: false }).limit(3).then(function (x) { return x; }, function () { return { data: [] }; });
    }));
    if (!S || S.id !== id) return;
    const valida = function (l) { return Array.isArray(l) && l.length > 0 && l.every(function (a) { return a && typeof a === "object" && a.nome && a.nota != null && isFinite(Number(a.nota)); }); };
    MAPAS_COM_AREAS.forEach(function (t, i) {
      const linhas = ((r[i] && r[i].data) || []).filter(function (x) { return x && x.dados && valida(x.dados.areas); }); if (!linhas.length) return;
      const agora = linhas[0], antes = linhas[1] || null, ant = {}, baixa = t === "vida" ? ["tranquilo", "Tranquilo"] : ["leve", "Leve"];
      if (antes) antes.dados.areas.forEach(function (a) { ant[a.id || a.nome] = Number(a.nota); });
      S.mapas.push({ id: t + ":" + agora.id, teste: t, nome: (C.TESTE[t] || ["", "Mapa"])[1], em: agora.criado_em, refeito: !!antes,
        /* as faixas são as dos próprios Mapas: até 3,9, de 4 a 6,9 e de 7 a 10 */
        areas: agora.dados.areas.map(function (a) { const v = Number(a.nota), an = ant[a.id || a.nome]; return { nome: String(a.nome), agora: v, ini: an != null && an !== v ? an : null, faixa: v >= 7 ? "prioridade" : v >= 4 ? "atencao" : baixa[0] }; }).sort(function (a, b) { return b.agora - a.agora; }),
        legenda: "De 0 a 10: quanto maior, mais a área pesa hoje. Até 3,9 " + baixa[1] + " · de 4 a 6,9 Atenção · de 7 a 10 Prioridade." + (antes ? " Anel tracejado: a aplicação anterior." : "") });
    });
  }
  /* a faixa "Ana vê: …" no alto do painel, com os comandos da animação */
  function pintarTela() {
    const viva = telaViva(), e = T.estado, b = el("ksTelaBtn");
    if (b) b.classList.toggle("ativo", viva && !!S && T.sessao === S.id && !!T.cena && T.cena !== "capa");
    const barra = el("ksTelaBarra"); if (!barra || !S) return;
    if (!viva || S.fim || T.sessao !== S.id) { if (!barra.hidden) { barra.hidden = true; barra.innerHTML = ""; barra._a = ""; } return; }
    const pri = esc(C.primeiro(cliente().nome)), cena = (e && e.cena) || T.cena || "capa";
    const nome = cena === "mapa" ? esc((((S.mapas || []).find(function (m) { return m.id === ((e && e.mapa) || T.mapa); }) || {}).nome) || "Mapa") : Object.prototype.hasOwnProperty.call(NOME_CENA, cena) ? NOME_CENA[cena] : "a capa";
    const anima = cena === "evolucao" || cena === "roda" || cena === "mapa", toca = !!(e && e.tocando), fim = !!(e && e.fim);
    if (barra.hidden || !barra.firstChild) { barra.hidden = false; barra.innerHTML = '<span class="ks-tela-ver" role="status"></span><span class="ks-tela-acs"></span>'; barra._a = ""; }
    const txt = "<i></i>" + pri + " vê: <b>" + nome + "</b>" + (cena === "evolucao" && e && e.total ? "<small> · " + (fim ? "até a última sessão" : "sessão " + Math.min(e.passo, e.total) + " de " + e.total) + "</small>" : "");
    const ver = barra.querySelector(".ks-tela-ver"); if (ver._h !== txt) { ver._h = txt; ver.innerHTML = txt; }
    const chave = cena + "|" + toca + "|" + fim + "|" + ((e && e.ritmo) || "");
    if (barra._a !== chave) {
      barra._a = chave;
      barra.querySelector(".ks-tela-acs").innerHTML =
        (anima ? '<button class="t-btn sec mini" type="button" data-ks-tela-cmd="' + (toca ? "pausar" : fim ? "repetir" : "tocar") + '">' + (toca ? "Pausar" : fim ? "Repetir" : "Continuar") + "</button>" : "") +
        (cena === "evolucao" ? '<select class="ks-ritmo" data-ks-ritmo aria-label="Ritmo da evolução"><option value="sessao"' + (!e || e.ritmo !== "dia" ? " selected" : "") + '>1 segundo por sessão</option><option value="dia"' + (e && e.ritmo === "dia" ? " selected" : "") + ">1 segundo por dia</option></select>" : "") +
        (cena !== "capa" ? '<button class="t-btn sec mini" type="button" data-ks-projetar="capa">Esconder</button>' : "");
    }
  }
  /* o botão Projetar do cabeçalho: tudo o que dá para mostrar */
  function telaJanela() {
    if (!S || S.fim) return;
    const nomeC = C.primeiro(cliente().nome), pri = esc(nomeC), viva = telaViva();
    const linha = function (x, ic, b, small) { return '<button class="k-linha" type="button" data-x="' + x + '"><span class="t-foto"><b>' + ic + '</b></span><span class="k-meio"><b>' + b + "</b><small>" + small + "</small></span></button>"; };
    const j = C.janela({ titulo: "Projetar para " + nomeC, semFoco: true, corpo:
      '<p style="margin:0 0 12px">' + pri + " vê só o que você escolher aqui, numa janela à parte. As suas notas privadas e os valores nunca aparecem nela.</p>" +
      '<div class="k-lista">' +
      linha("jornada", "🪜", "Sessão a sessão", "Como chegou e como saiu de cada sessão, com o tema") + linha("evolucao", "📈", "Evolução", "A linha anda sessão a sessão") + linha("roda", "🎡", "Roda da vida", "As áreas em colunas, do início até agora") +
      linha("acoes", "✅", "Ações", "Em andamento, fora do prazo e feitas") + linha("plano", "🧭", "Plano", "Áreas, metas e próximos passos") +
      (S.mapas || []).map(function (m) { return linha("mapa|" + m.id, (C.TESTE[m.teste] || ["🗺️"])[0], esc(m.nome), "As áreas do mapa, com as notas de " + C.data(m.em)); }).join("") +
      (viva ? linha("capa", "🌙", "Esconder", "Volta para a capa: só o nome e o dia") : "") + "</div>" +
      '<details class="ks-mais" style="margin-top:14px"><summary>Como ' + pri + " vê esta janela</summary><p>Por vídeo: na chamada, compartilhe a guia “Sessão de " + pri + "”. No Meet, toque em Apresentar e escolha Uma guia; na sala do site, toque em Mostrar tela e escolha a guia. Compartilhando a guia, a imagem continua andando mesmo com esta tela por cima.</p><p>No consultório: arraste a janela para a TV ou para o segundo monitor e aperte a tecla F para tela cheia.</p></details>" });
    j.el.addEventListener("click", function (e) { const x = e.target.closest("[data-x]"); if (!x) return; j.fechar(); const p = x.dataset.x.split("|"); projetar(p[0], p[1] || ""); });
  }

  /* ================= O PAINEL ================= */
  const ABA = {};
  const bh = function (titulo, dir) { return '<div class="ks-bh"><h3>' + titulo + "</h3>" + (dir || "") + "</div>"; };
  const esqueleto = function () { return '<div class="t-esq" style="height:80px;border-radius:18px"></div><div class="t-esq"></div><div class="t-esq" style="width:70%"></div>'; };

  function pintar() {
    const raiz = el("ksPainel"); if (!raiz || !S) return;
    const s = sessao(); if (!s) return;
    if (s.situacao !== "agendada") { raiz.innerHTML = fimHtml(s); return; }
    const atr = acoesDe().filter(C.atrasada).length;
    raiz.innerHTML =
      '<nav class="ks-abas" role="tablist" aria-label="Partes da sessão">' + ABAS.map(function (a) {
        return '<button type="button" role="tab" id="ksAba-' + a[0] + '" aria-selected="' + (a[0] === S.aba) + '"' + (a[0] === S.aba ? ' class="at"' : "") + ' data-ks-aba="' + a[0] + '">' + a[1] + (a[0] === "vivo" ? '<i class="ks-luz" id="ksVivoLuz"></i>' : "") + (a[0] === "acoes" && atr ? '<em class="erro" aria-label="' + atr + ' atrasadas">' + atr + "</em>" : "") + "</button>";
      }).join("") + "</nav>" +
      '<div class="ks-tela-barra" id="ksTelaBarra" hidden></div>' +
      '<div class="ks-aba" role="tabpanel" aria-labelledby="ksAba-' + S.aba + '">' + (ABA[S.aba] || ABA.roteiro)(s, cliente()) + "</div>";
    pintarNotaEstado(); pintarTela(); pintarVivo(); telaAoVivo();
    const corpo = el("corpo"); if (corpo && S.rolagem) corpo.scrollTop = S.rolagem;
  }

  /* ---------- Roteiro ---------- */
  function mapaRecente() {
    const lim = C.somaDias(C.hoje, -30);
    const t = C.d.testes.filter(function (x) { return x.perfil_id === S.pid && x.status === "feito" && String(x.feito_em || "").slice(0, 10) >= lim; }).pop();
    return t ? { nome: (C.TESTE[t.teste] || ["", t.teste])[1], em: t.feito_em } : null;
  }
  function passos(s, c) {
    const pri = C.primeiro(c.nome), ant = anterior(s), acs = acoesDe(), atr = acs.filter(C.atrasada), f = F(), l = [];
    const p = function (k, titulo, detalhe, auto, campo, botao) { const m = S.r.passos[k]; l.push({ k: k, titulo: titulo, detalhe: detalhe || "", ok: m === true || (m !== false && !!auto), campo: campo || "", botao: botao || "" }); };
    p("chegou", "Acolher e medir como " + pri + " chegou", S.r.antes == null ? "Marque a nota logo acima." : "Chegou com " + S.r.antes + ".", S.r.antes != null);
    if (ant && ant.tarefa) {
      const a = acs.find(function (x) { return String(x.titulo).trim().toLowerCase() === String(ant.tarefa).trim().toLowerCase(); });
      p("tarefa-ant", "Retomar a tarefa da última sessão", "“" + ant.tarefa + "”" + (a ? (a.status === "feito" ? " · marcada como feita" : C.atrasada(a) ? " · passou do prazo" : "") : ""), false);
    }
    if (atr.length) p("atrasadas", atr.length === 1 ? "Olhar a ação que passou do prazo" : "Olhar as " + atr.length + " ações que passaram do prazo", "“" + atr[0].titulo + "”" + (atr.length > 1 ? " e mais " + (atr.length - 1) : ""), false, "", '<button type="button" class="t-btn sec mini" data-ks-aba="acoes">Ver</button>');
    if (f && f.areas.some(function (a) { return P().ultima(a.id) !== null; })) p("evolucao", "Ver a evolução das áreas", "", false, "", '<span class="ks-dois"><button type="button" class="t-btn sec mini" data-ks-aba="evolucao">Abrir</button><button type="button" class="t-btn sec mini" data-ks-projetar="evolucao">Projetar</button></span>');
    const mapa = mapaRecente();
    if (mapa) p("mapa", "Conversar sobre o " + mapa.nome, "Feito em " + C.data(mapa.em) + ".", false, "", '<button type="button" class="t-btn sec mini" data-ks-aba="mapas">Ver</button>');
    p("tema", "Tema de hoje", "", !!String(S.r.tema).trim(), '<input class="ks-campo-l" data-ks="tema" maxlength="160" placeholder="Sobre o que foi a sessão" value="' + esc(S.r.tema) + '" aria-label="Tema de hoje">');
    p("tarefa", "Combinar a tarefa até a próxima sessão", "", !!String(S.r.tarefa).trim(), '<input class="ks-campo-l" data-ks="tarefa" maxlength="400" placeholder="O que ' + esc(pri) + ' leva para a semana" value="' + esc(S.r.tarefa) + '" aria-label="Tarefa até a próxima sessão">');
    p("fechar", "Medir como " + pri + " sai e encerrar", "", false, "", '<button type="button" class="t-btn mini" data-ks-encerrar>Encerrar</button>');
    return l;
  }
  const passoHtml = function (p) {
    return '<div class="ks-passo' + (p.ok ? " ok" : "") + '" data-passo="' + p.k + '"><button type="button" class="t-caixa' + (p.ok ? " ok" : "") + '" data-ks-passo="' + p.k + '" aria-pressed="' + p.ok + '" aria-label="Feito: ' + esc(p.titulo) + '">' + (p.ok ? "✓" : "") + "</button>" +
      '<div class="ks-passo-m"><b>' + esc(p.titulo) + "</b>" + (p.detalhe ? "<small>" + esc(p.detalhe) + "</small>" : "<small hidden></small>") + p.campo + "</div>" + p.botao + "</div>";
  };
  /* depois de marcar a nota ou escrever o tema: acerta os ✓ sem redesenhar (para não tirar o cursor do campo) */
  function atualizarPassos() {
    const raiz = el("ksPainel"), s = sessao(); if (!raiz || !s || S.aba !== "roteiro") return;
    const ps = passos(s, cliente());
    ps.forEach(function (p) {
      const e = raiz.querySelector('[data-passo="' + p.k + '"]'); if (!e) return;
      e.classList.toggle("ok", p.ok);
      const cx = e.querySelector(".t-caixa"); cx.classList.toggle("ok", p.ok); cx.setAttribute("aria-pressed", p.ok); cx.textContent = p.ok ? "✓" : "";
      const sm = e.querySelector(".ks-passo-m small"); if (sm) { sm.textContent = p.detalhe; sm.hidden = !p.detalhe; }
    });
    const cont = raiz.querySelector("#ksPassosN"); if (cont) cont.textContent = ps.filter(function (p) { return p.ok; }).length + " de " + ps.length;
  }
  function ultimaHtml(ant) {
    const hum = ant.humor_antes != null || ant.humor_depois != null;
    return '<section class="t-cartao ks-bloco">' + bh("Da última sessão", '<span class="ks-apoio">' + esc(C.quando ? C.quando(ant) : C.data(ant.data)) + "</span>") +
      '<p class="ks-tema">' + (ant.tema ? esc(ant.tema) : "Sessão " + C.numSessao(ant)) + "</p>" +
      (hum ? '<p class="ks-humor">chegou <b>' + (ant.humor_antes == null ? "–" : ant.humor_antes) + "</b> → saiu <b class=\"o\">" + (ant.humor_depois == null ? "–" : ant.humor_depois) + "</b></p>" : "") +
      (ant.tarefa ? '<p class="ks-tarefa"><small>Tarefa</small>' + esc(ant.tarefa) + "</p>" : "") +
      (ant.resumo_cliente ? '<details class="ks-mais"><summary>Resumo que foi para o cliente</summary><p>' + esc(ant.resumo_cliente) + "</p></details>" : "") +
      (S.notaAnterior ? '<details class="ks-mais ks-privado"><summary>🔒 As suas notas privadas daquela sessão</summary><p>' + esc(S.notaAnterior) + "</p></details>" : "") + "</section>";
  }
  ABA.roteiro = function (s, c) {
    const pri = esc(C.primeiro(c.nome)), ps = passos(s, c), ant = anterior(s);
    return '<section class="t-cartao ks-bloco">' + bh("Como " + pri + " chegou", '<span class="ks-apoio">de 0 a 10</span>') + C.escala("ksAntes", S.r.antes) + "</section>" +
      '<section class="t-cartao ks-bloco">' + bh("Roteiro de hoje", '<span class="ks-apoio" id="ksPassosN">' + ps.filter(function (p) { return p.ok; }).length + " de " + ps.length + "</span>") + '<div class="ks-passos">' + ps.map(passoHtml).join("") + "</div></section>" +
      (ant ? ultimaHtml(ant) : '<section class="t-cartao ks-bloco">' + bh("Primeira sessão") + '<p class="ks-apoio" style="margin:0">Ainda não há sessão anterior registrada.' + (C.d.anamneses && C.d.anamneses[S.pid] ? ' <a class="ks-link" href="#/clientes/' + S.pid + '/sobre/anamnese">Ler a anamnese de ' + pri + "</a>" : "") + "</p></section>");
  };

  /* ---------- Ao vivo: a conversa virando texto e a IA preenchendo os campos ---------- */
  ABA.vivo = function (s, c) {
    const pri = esc(C.primeiro(c.nome)), ve = '<span class="t-selo ve">👁 ' + pri + " pode ver depois</span>";
    return '<div class="ks-vivo-topo" id="ksVivoEstado" role="status"></div>' +
      '<section class="t-cartao ks-bloco">' + bh("Registro da sessão", '<span class="ks-apoio">pode corrigir enquanto conversa</span>') +
        '<div class="t-campo"><label for="kvTema">Tema</label><input id="kvTema" data-ks="tema" maxlength="160" value="' + esc(S.r.tema) + '"></div>' +
        '<div class="t-campo"><label for="kvResumo">Resumo ' + ve + '</label><textarea id="kvResumo" data-ks="resumo" maxlength="4000" rows="5">' + esc(S.r.resumo) + "</textarea></div>" +
        '<div class="t-campo" style="margin-bottom:8px"><label for="kvTarefa">Tarefa até a próxima sessão ' + ve + '</label><input id="kvTarefa" data-ks="tarefa" maxlength="400" value="' + esc(S.r.tarefa) + '"></div>' +
        '<div id="ksVivoIa"></div></section>' +
      '<section class="t-cartao ks-bloco">' + bh("Conversa", '<span class="ks-apoio">🔒 só você vê</span>') + '<div class="ks-vivo-tx" id="ksVivoTx" tabindex="0" aria-label="Conversa em texto"></div></section>';
  };
  /* a IA só escreve em campo vazio ou no que ela mesma escreveu antes. O que você mudou fica */
  function campoLivre(k) { const v = String(S.r[k] || ""), a = S.r.iaV && S.r.iaV[k]; return a == null ? !v.trim() : v === a; }
  function aplicarIa(g) {
    let n = 0; if (!g || !S || S.fim) return 0;
    ["tema", "resumo", "tarefa"].forEach(function (k) {
      const v = String(g[k] || ""), foco = document.activeElement; if (!v || !campoLivre(k) || foco && foco.dataset && foco.dataset.ks === k) return;
      (S.r.iaV = S.r.iaV || {})[k] = v; n++; if (S.r[k] === v) return; S.r[k] = v;
      const r = el("ksPainel"); if (r) r.querySelectorAll('[data-ks="' + k + '"]').forEach(function (e) { e.value = v; e.classList.remove("ks-chegou"); void e.offsetWidth; e.classList.add("ks-chegou"); });
    });
    guardar(); atualizarPassos(); return n;
  }
  function pintarVivo() {
    if (!S || S.fim) return;
    const v = C.transcricao.vivo(S.id), au = S.sala && S.sala.auto, on = !!(au && au.texto === "ligada"), luz = el("ksVivoLuz");
    if (luz) luz.className = "ks-luz" + (on ? " on" : "");
    const quer = C.transcricao.curto(S.id); if (on && S.sala.curto !== quer) { S.sala.curto = quer; paraSala({ acao: "ritmo", curto: quer }); }
    if (v.rascunho && v.hora && S.vivoHora !== v.hora) { S.vivoHora = v.hora; aplicarIa(v.rascunho); }
    const troca = function (id, h) { const e = el(id); if (e && e._h !== h) { e._h = h; e.innerHTML = h; return e; } return null; };
    troca("ksVivoEstado", C.vivoEstado(v, S.sala)); troca("ksVivoIa", C.vivoIa(v));
    const tx = el("ksVivoTx"), fundo = tx && tx.scrollHeight - tx.scrollTop - tx.clientHeight < 60; if (troca("ksVivoTx", C.vivoTexto(v)) && (fundo || !tx._ja)) { tx._ja = true; tx.scrollTop = tx.scrollHeight; }
  }
  document.addEventListener("casa-transcricao", function () { if (S && naRota()) pintarVivo(); });

  /* ---------- Histórico: as outras sessões e a anamnese, sem sair da chamada ---------- */
  ABA.historico = function (s, c) {
    const f = F(); if (!f) return esqueleto();
    const pri = esc(C.primeiro(c.nome)), sub = S.hist || "sessoes", chip = function (k, t) { return '<button type="button" class="k-chip" data-ks-hist="' + k + '" aria-pressed="' + (sub === k) + '">' + t + "</button>"; };
    if (!S.notasTodas) { S.notasTodas = {}; lerNotasTodas(); }
    C.evolucaoOpcoes("ks", { sessao: true, notas: S.notasTodas });
    return '<div class="ks-proj"><span>Mostrar para ' + pri + ':</span><button type="button" class="t-btn sec mini" data-ks-projetar="jornada">' + IC.tela + 'Sessão a sessão</button><button type="button" class="t-btn sec mini" data-ks-projetar="evolucao">' + IC.tela + 'Evolução</button><button type="button" class="t-btn sec mini" data-ks-projetar="acoes">' + IC.tela + "Ações</button></div>" +
      '<p class="ks-so">🔒 Esta parte é só sua. ' + pri + " vê apenas o que você projetar. Ao compartilhar, escolha a guia “Sessão de " + pri + "”, e não a tela inteira.</p>" +
      '<div class="ks-hist">' + chip("sessoes", "Sessões") + chip("anamnese", "Anamnese") + "</div>" +
      (sub === "anamnese" ? C.anamneseLer(S.pid) : C.evolucaoHtml(S.pid, { sessao: true, notas: S.notasTodas }));
  };
  async function lerNotasTodas() {
    const id = S.id, ids = C.d.sessoes.filter(function (x) { return x.perfil_id === S.pid && x.situacao === "realizada"; }).map(function (x) { return x.id; }); if (!ids.length) return;
    const r = await supa().from("terapia_notas_privadas").select("sessao_id,texto").in("sessao_id", ids);
    if (!S || S.id !== id) return; if (r.error) { S.notasTodas = null; return C.toast("Não consegui abrir as notas das outras sessões agora.", true); }
    (r.data || []).forEach(function (x) { if (x.texto) S.notasTodas[x.sessao_id] = x.texto; });
    if (S.aba === "historico" && naRota()) pintar();
  }
  C.aoFiltrarEvolucao = function () { if (S && T.cena === "jornada") telaAoVivo(); };   /* o filtro também vale para o que está projetado */

  /* ---------- Evolução ---------- */
  ABA.evolucao = function (s, c) {
    const f = F(), p = P(); if (!f) return esqueleto();
    const pri = esc(C.primeiro(c.nome));
    const comNota = f.areas.filter(function (a) { return p.ultima(a.id) !== null; });
    const media = function (fn) { return comNota.length ? comNota.reduce(function (t, a) { return t + fn(a.id); }, 0) / comNota.length : null; };
    const mA = media(p.ultima), mI = media(p.primeira);
    const real = C.d.sessoes.filter(function (x) { return x.perfil_id === S.pid && x.situacao === "realizada"; });
    const comHumor = real.filter(function (x) { return x.humor_antes != null || x.humor_depois != null; });
    const acs = acoesDe(), feitas = acs.filter(function (a) { return a.status === "feito"; }).length, atr = acs.filter(C.atrasada).length;
    return '<div class="ks-proj"><span>Mostrar para ' + pri + ':</span><button type="button" class="t-btn sec mini" data-ks-projetar="evolucao">' + IC.tela + 'Evolução</button><button type="button" class="t-btn sec mini" data-ks-projetar="roda">' + IC.tela + "Roda da vida</button></div>" +
      '<div class="ks-kpis">' +
      '<div class="ks-kpi"><small>Média das áreas</small><b>' + (mA === null ? "–" : num1(mA)) + "</b>" + (mA !== null && mI !== null && mA !== mI ? '<span class="' + (mA > mI ? "sobe" : "desce") + '">' + (mA > mI ? "▲ " : "▼ ") + num1(Math.abs(mA - mI)) + " desde o início</span>" : "<span>" + (comNota.length ? "sem comparação ainda" : "sem notas ainda") + "</span>") + "</div>" +
      '<div class="ks-kpi"><small>Sessões feitas</small><b>' + real.length + "</b><span>" + (real.length ? "desde " + C.dataCurta(real[0].data) : "esta é a primeira") + "</span></div>" +
      '<div class="ks-kpi"><small>Ações feitas</small><b>' + feitas + ' <i>de ' + acs.length + "</i></b><span>" + (atr ? atr + (atr === 1 ? " passou do prazo" : " passaram do prazo") : "nenhuma atrasada") + "</span></div></div>" +
      '<section class="t-cartao ks-bloco">' + bh("Roda da vida", comNota.length >= 3 ? p.leg("Início", "Agora") : "") +
        (comNota.length >= 3 ? p.roda(comNota.map(function (a) { return a.nome; }), comNota.map(function (a) { return p.primeira(a.id); }), comNota.map(function (a) { return p.ultima(a.id); })) : '<p class="ks-apoio" style="margin:0">A roda aparece quando pelo menos 3 áreas tiverem nota.</p>') + "</section>" +
      '<section class="t-cartao ks-bloco">' + bh("Áreas", '<a class="ks-link" href="#/clientes/' + S.pid + '/plano">Abrir o plano</a>') +
        (f.areas.length ? '<div class="ks-areas">' + f.areas.map(function (a) {
          const nt = p.ultima(a.id), n0 = p.primeira(a.id);
          return '<div class="ks-ar"><span class="ks-ar-n">' + esc(a.nome) + '</span><span class="ks-ar-b"><i style="width:' + ((nt || 0) * 10) + '%"></i></span>' +
            '<span class="ks-ar-v">' + (nt === null ? "–" : "<b>" + nt + "</b>") + (nt !== null && n0 !== null && nt !== n0 ? '<small class="' + (nt > n0 ? "sobe" : "desce") + '">' + (nt > n0 ? "▲" : "▼") + Math.abs(nt - n0) + "</small>" : "") + "</span>" +
            '<button class="t-btn sec mini" type="button" data-ks-nota="' + a.id + '">Dar nota</button></div>';
        }).join("") + "</div>" : '<p class="ks-apoio" style="margin:0">' + pri + " ainda não tem áreas. Monte no plano: as notas de cada área viram a roda da vida.</p>") + "</section>" +
      '<section class="t-cartao ks-bloco">' + bh("Como chega e como sai", comHumor.length >= 2 ? p.leg("Chega", "Sai") : "") +
        (comHumor.length >= 2 ? p.linhas(comHumor.map(function (x) { return C.dataCurta(x.data); }), comHumor.map(function (x) { return x.humor_antes; }), comHumor.map(function (x) { return x.humor_depois; }), "Como chega e como sai de cada sessão") : '<p class="ks-apoio" style="margin:0">Aparece depois de duas sessões com as notas de chegada e de saída.</p>') + "</section>";
  };

  /* ---------- Ações ---------- */
  function prazoPadrao(s) {
    const prox = C.d.sessoes.filter(function (x) { return x.perfil_id === S.pid && x.situacao === "agendada" && x.id !== s.id && x.data > C.hoje; }).sort(function (a, b) { return a.data < b.data ? -1 : 1; })[0];
    return prox ? prox.data : C.somaDias(C.hoje, 7);
  }
  ABA.acoes = function (s, c) {
    const f = F(), p = P(); if (!f) return esqueleto();
    const pri = esc(C.primeiro(c.nome)), acs = acoesDe();
    const atr = acs.filter(C.atrasada).sort(function (a, b) { return a.prazo < b.prazo ? -1 : 1; });
    const pend = acs.filter(function (a) { return (a.status === "a_fazer" || a.status === "em_andamento") && !C.atrasada(a); }).sort(function (a, b) { return (a.prazo || "9999") < (b.prazo || "9999") ? -1 : 1; });
    const feitas = acs.filter(function (a) { return a.status === "feito"; }).sort(function (a, b) { return String(a.concluida_em || "") < String(b.concluida_em || "") ? 1 : -1; });
    const ant = anterior(s), dia = ant && ant.data, novas = dia ? acs.filter(function (a) { return a.status !== "feito" && String(a.criado_em || "").slice(0, 10) >= dia; }).length : 0, prontas = dia ? feitas.filter(function (a) { return String(a.concluida_em || "").slice(0, 10) >= dia; }).length : 0;
    const quadro = '<section class="t-cartao ks-bloco">' + bh(dia ? "Desde a última sessão" : "Plano de ação", dia ? '<span class="ks-apoio">' + C.data(dia) + "</span>" : "") + '<div class="ks-kpis" style="margin:0">' +
      '<div class="ks-kpi"><small>Feitas</small><b>' + (dia ? prontas : feitas.length) + "</b><span>" + feitas.length + ' no total</span></div><div class="ks-kpi"><small>Pendentes</small><b>' + (pend.length + atr.length) + "</b><span>" + (dia ? novas + (novas === 1 ? " nova" : " novas") : "em aberto") + '</span></div><div class="ks-kpi"><small>Fora do prazo</small><b>' + atr.length + "</b><span>" + (atr.length ? "olhar hoje" : "nenhuma") + '</span></div></div><div class="ks-diag">' + Diagonal.acoes(C.somaAcoes(acs), { w: 460, h: 190, f: 13 }) + "</div></section>";
    return '<div class="ks-proj"><span>Mostrar para ' + pri + ':</span><button type="button" class="t-btn sec mini" data-ks-projetar="acoes">' + IC.tela + 'Ações</button><button type="button" class="t-btn sec mini" data-ks-projetar="plano">' + IC.tela + "Plano</button></div>" + (acs.length ? quadro : "") +
      '<form class="t-cartao ks-bloco ks-nova" data-ks-nova novalidate>' + bh("Nova ação") +
        '<div class="t-campo"><label for="ksAcTit">O que ficou combinado</label><input id="ksAcTit" maxlength="140" autocomplete="off"></div>' +
        '<div class="ks-linha2"><div class="t-campo"><label for="ksAcArea">Área</label><select id="ksAcArea"><option value="">Sem área</option>' + f.areas.map(function (a) { return '<option value="' + a.id + '">' + esc(a.nome) + "</option>"; }).join("") + "</select></div>" +
        '<div class="t-campo"><label for="ksAcPrazo">Prazo</label><input id="ksAcPrazo" type="date" value="' + prazoPadrao(s) + '"></div></div>' +
        '<button class="t-btn" type="submit">Definir ação</button></form>' +
      (atr.length ? '<section class="t-cartao ks-bloco ks-atraso">' + bh("Passaram do prazo", '<span class="ks-cont erro">' + atr.length + "</span>") + atr.map(p.htmlAcao).join("") + "</section>" : "") +
      '<section class="t-cartao ks-bloco">' + bh("Em andamento", '<span class="ks-cont">' + pend.length + "</span>") + (pend.length ? pend.map(p.htmlAcao).join("") : '<p class="ks-apoio" style="margin:0">' + (atr.length ? "Nada além das que passaram do prazo." : "Nenhuma ação aberta. Combine uma com " + pri + " e defina acima.") + "</p>") + "</section>" +
      (feitas.length ? '<details class="t-cartao ks-bloco ks-feitas"><summary><h3>Feitas</h3><span class="ks-cont ok">' + feitas.length + "</span></summary>" + feitas.slice(0, 12).map(p.htmlAcao).join("") + (feitas.length > 12 ? '<p class="ks-apoio" style="margin:8px 0 0">e mais ' + (feitas.length - 12) + " no plano.</p>" : "") + "</details>" : "");
  };

  /* ---------- Mapas ---------- */
  ABA.mapas = function (s, c) {
    const f = F(); if (!f) return esqueleto();
    const pri = esc(C.primeiro(c.nome)), slug = C.pagina && C.pagina.slug;
    const ts = C.d.testes.filter(function (t) { return t.perfil_id === S.pid && t.status !== "cancelado"; }).slice().reverse();
    return '<section class="t-cartao ks-bloco">' + bh("Mapas de " + pri, '<button class="t-btn sec mini" type="button" data-puxar-mapa="' + S.pid + '">Puxar já feito</button> <button class="t-btn sec mini" type="button" data-agendar-teste="' + S.pid + '">+ Agendar mapa</button>') +
        (ts.length ? ts.map(function (t) {
          const T = C.TESTE[t.teste] || ["🗺️", t.teste];
          return '<div class="ks-mapa"><span class="ks-mapa-ic">' + T[0] + '</span><div class="ks-mapa-m"><b>' + esc(T[1]) + "</b><small>" + (t.status === "feito" ? "Feito em " + C.data(t.feito_em || t.disponivel_em) : t.disponivel_em > C.hoje ? "Agendado para " + C.data(t.disponivel_em) : "Liberado desde " + C.data(t.disponivel_em) + " · ainda não fez") + "</small></div>" +
            (t.status === "feito" ? '<label class="k-check ks-mapa-v"><button type="button" class="t-chave' + (t.mostrar_resultado ? " on" : "") + '" role="switch" aria-checked="' + !!t.mostrar_resultado + '" aria-label="' + pri + ' vê o resultado" data-liberar="' + t.id + '"></button><span>' + pri + " vê o resultado</span></label>" : '<span class="t-selo atencao">Aguardando</span>') + "</div>";
        }).join("") : '<p class="ks-apoio" style="margin:0">Nenhum mapa agendado para ' + pri + " pela Clínica.</p>") + "</section>" +
      ((S.mapas || []).length ? '<section class="t-cartao ks-bloco">' + bh("Mapas para projetar") + S.mapas.map(function (m) {
        return '<div class="ks-mapa"><span class="ks-mapa-ic">' + (C.TESTE[m.teste] || ["🗺️"])[0] + '</span><div class="ks-mapa-m"><b>' + esc(m.nome) + "</b><small>Respondido em " + C.data(m.em) + " · " + m.areas.length + " áreas" + (m.refeito ? " · com a aplicação anterior" : "") + '</small></div><button type="button" class="t-btn sec mini" data-ks-projetar="mapa" data-ks-mapa="' + esc(m.id) + '">' + IC.tela + "Projetar</button></div>";
      }).join("") + '<p class="ks-apoio" style="margin:10px 0 0">Mostra as áreas e as notas do mapa, com as mesmas faixas. A leitura completa e a apresentação continuam na área dos mapas.</p></section>' : "") +
      (f.travas.length ? '<section class="t-cartao ks-bloco">' + bh("Respostas no seu link") + f.travas.map(function (r) {
        const d = r.dados || {};
        return '<div class="ks-mapa"><span class="ks-mapa-ic">🗝️</span><div class="ks-mapa-m"><b>Respondeu em ' + C.data(r.criado_em) + "</b><small>" + [d.travaMaisForte ? "Ponto de maior atenção: " + esc(d.travaMaisForte) : "", d.geral != null ? "índice geral " + esc(d.geral) : ""].filter(Boolean).join(" · ") + "</small></div></div>";
      }).join("") + "</section>" : "") +
      '<section class="t-cartao ks-bloco">' + bh("Resultado completo e apresentação") +
        '<p class="ks-apoio" style="margin:0 0 12px">O resultado inteiro de cada mapa e a apresentação ficam na área dos mapas. ' + (S.sala ? "Para mostrar a " + pri + ", abra em outra aba e use Mostrar tela, no vídeo." : "Abra em outra aba para acompanhar durante a sessão.") + "</p>" +
        (slug ? '<a class="t-btn sec" target="_blank" rel="opener" href="/teste/?t=' + encodeURIComponent(slug) + '#admin">Abrir a área dos mapas ' + IC.fora + "</a>" : '<span class="ks-apoio">A área dos mapas aparece aqui quando a sua página estiver ativa.</span>') + "</section>";
  };

  /* ---------- Notas ---------- */
  ABA.notas = function (s, c) {
    const pri = esc(C.primeiro(c.nome)), pronta = S.notaBanco !== null && !S.notaErro;
    return '<section class="t-cartao ks-bloco">' +
      '<div class="t-campo t-privado"><label for="ksNota">Notas privadas <span class="t-selo so">🔒 Só você vê</span></label><textarea id="ksNota" data-ks="nota" maxlength="10000" rows="7"' + (pronta ? "" : " disabled") + ' placeholder="' + (pronta ? "O que você observa durante a sessão" : "Abrindo as suas notas…") + '">' + esc(S.r.nota == null ? "" : S.r.nota) + '</textarea><div class="ajuda" id="ksNotaEstado" role="status"></div></div>' +
      '<div class="t-campo"><label for="ksResumo">Resumo para o cliente <span class="t-selo ve">👁 ' + pri + ' pode ver</span></label><textarea id="ksResumo" data-ks="resumo" maxlength="4000" rows="4" placeholder="O que vocês olharam hoje, em poucas linhas">' + esc(S.r.resumo) + "</textarea></div>" +
      '<div class="t-campo" style="margin-bottom:6px"><label for="ksTarefa">Tarefa até a próxima sessão <span class="t-selo ve">👁 ' + pri + ' pode ver</span></label><input id="ksTarefa" data-ks="tarefa" maxlength="400" value="' + esc(S.r.tarefa) + '">' +
        '<label class="k-check k-check-p">' + C.chave("ksTarefaAcao", S.r.tarefaAcao !== false, "Também vira ação no plano") + "<span>Também vira ação no plano de " + pri + "</span></label></div>" +
      '<p class="ks-apoio" style="margin:10px 0 0">O resumo e a tarefa só vão para a ficha, e para ' + pri + ", quando você encerrar a sessão.</p></section>";
  };

  /* ---------- depois de encerrar ---------- */
  function fimHtml(s) {
    const c = cliente(), pri = C.primeiro(c.nome), n = C.numSessao(s);
    const T = s.situacao === "realizada" ? ["Sessão " + n + " encerrada", "ok", IC.certo] : s.situacao === "faltou" ? [pri + " faltou a esta sessão", "falta", IC.xis] : ["Sessão cancelada", "neutro", IC.xis];
    const msg = s.situacao === "realizada" && (s.resumo_cliente || s.tarefa) ? "Oi, " + pri + "! " + (s.resumo_cliente ? "Resumo da nossa sessão: " + s.resumo_cliente + " " : "") + (s.tarefa ? "Para esta semana: " + s.tarefa : "") : "";
    const zap = msg ? C.zap(c.telefone, msg.trim()) : "";
    const prox = C.d.sessoes.filter(function (x) { return x.perfil_id === S.pid && x.situacao === "agendada" && x.id !== s.id && !C.passou(x); })[0];
    const hum = s.humor_antes != null || s.humor_depois != null;
    return '<section class="t-cartao ks-fim"><div class="ks-fim-cab"><span class="ks-fim-ic ' + T[1] + '">' + T[2] + "</span><div><h2>" + esc(T[0]) + '</h2><p class="ks-apoio">' + C.data(s.data) + (s.hora ? " às " + C.hora(s.hora) : "") + (s.situacao === "realizada" ? " · tudo salvo na ficha de " + esc(pri) : "") + "</p></div></div>" +
      (s.situacao === "realizada" ? '<div class="ks-fim-res">' +
        (hum ? '<p class="ks-humor">chegou <b>' + (s.humor_antes == null ? "–" : s.humor_antes) + "</b> → saiu <b class=\"o\">" + (s.humor_depois == null ? "–" : s.humor_depois) + "</b></p>" : "") +
        (s.tema ? '<p class="ks-tema">' + esc(s.tema) + "</p>" : "") +
        (s.tarefa ? '<p class="ks-tarefa"><small>Tarefa</small>' + esc(s.tarefa) + "</p>" : "") +
        (Number(s.valor) > 0 ? '<p class="ks-apoio" style="margin:8px 0 0">' + brl(s.valor) + (s.pago ? " · pago" : " · a receber") + "</p>" : "") + "</div>" : "") +
      (prox ? '<p class="ks-prox">Próxima sessão: <b>' + esc(C.quando ? C.quando(prox) : C.data(prox.data)) + "</b></p>" : "") +
      (s.situacao === "realizada" ? C.transcricao.avisoFim(s.id) : "") +
      '<div class="ks-fim-acs">' + '<button class="t-btn' + (prox ? " sec" : "") + '" type="button" data-agendar="' + S.pid + '">' + (prox ? "Agendar outra" : "Agendar a próxima") + "</button>" +
        (zap ? '<a class="t-btn zap" target="_blank" rel="noopener" href="' + esc(zap) + '">Mandar o resumo pelo WhatsApp</a>' : "") +
        '<a class="t-btn sec" href="#/clientes/' + S.pid + '">Abrir a ficha</a><a class="t-btn sec" href="#/inicio">Voltar para O meu dia</a></div>' +
      '<p class="ks-apoio" style="margin:14px 0 0">Faltou alguma coisa? <button type="button" class="ks-link" data-sessao="' + s.id + '">Abrir o registro desta sessão</button></p></section>';
  }

  /* ---------- Encerrar: a mesma gravação da janela "Registrar sessão" ---------- */
  function encerrar() {
    const s = sessao(); if (!s || !S || s.situacao !== "agendada") return;
    const c = cliente(), pri = esc(C.primeiro(c.nome));
    const ult = C.d.sessoes.filter(function (x) { return x.perfil_id === S.pid && x.situacao === "realizada" && Number(x.valor) > 0; }).pop();   /* sem valor na ficha: o da última sessão */
    const valor = s.valor != null ? s.valor : c.valor != null ? c.valor : ult ? ult.valor : null, outroDia = s.data !== C.hoje;
    const jan = C.janela({ titulo: "Encerrar a sessão " + C.numSessao(s), selo: C.primeiro(c.nome), semFoco: true, corpo:
      '<div class="t-aviso info ks-ia" id="eIa" role="status" hidden></div>' +
      (outroDia ? '<div class="t-aviso atencao" style="margin-bottom:14px">Esta sessão está marcada para ' + C.data(s.data) + ". Confira o dia em que ela aconteceu.</div>" +
        '<div class="t-campo"><label for="eData">Data da sessão</label><input id="eData" type="date" value="' + esc(s.data > C.hoje ? C.hoje : s.data) + '"></div>' : "") +
      '<div class="t-campo"><span class="t-rot">Como ' + pri + " saiu (0 a 10)" + (S.r.antes != null ? ' <span class="t-selo neutro">chegou com ' + S.r.antes + "</span>" : "") + "</span>" + C.escala("depois", s.humor_depois) + "</div>" +
      '<div class="t-campo"><label for="eTema">Tema da sessão</label><input id="eTema" maxlength="160" value="' + esc(S.r.tema) + '"></div>' +
      '<div class="t-campo"><label for="eResumo">Resumo para o cliente <span class="t-selo ve">👁 O cliente pode ver</span></label><textarea id="eResumo" maxlength="4000">' + esc(S.r.resumo) + "</textarea></div>" +
      '<div class="t-campo"><label for="eTarefa">Tarefa até a próxima sessão <span class="t-selo ve">👁 O cliente pode ver</span></label><input id="eTarefa" maxlength="400" value="' + esc(S.r.tarefa) + '">' +
        '<label class="k-check k-check-p">' + C.chave("tarefaAcao", S.r.tarefaAcao !== false, "Também vira ação no plano") + "<span>Também vira ação no plano de " + pri + "</span></label></div>" +
      '<div class="t-linha2"><div class="t-campo"><label for="eValor">Valor da sessão</label><input id="eValor" inputmode="decimal" value="' + esc(valorTxt(valor)) + '" placeholder="Sem valor"></div>' +
      '<div class="t-campo"><span class="t-rot">Pagamento</span><label class="k-check" style="padding:9px 0">' + C.chave("pago", s.pago, "Pago") + "<span>Já foi pago</span></label></div></div>" +
      '<div class="t-campo"><label for="eDur">Duração (minutos)</label><input id="eDur" type="number" min="1" max="300" value="' + (S.r.inicio ? Math.min(300, Math.max(1, Math.round(((S.r.saida || Date.now()) - S.r.inicio) / 60000))) : durDe(s)) + '">' + (S.r.inicio ? '<div class="ajuda">Contada pela chamada. Pode mudar.</div>' : "") + "</div>" +
      '<div id="iaMais"></div><p class="k-mini" style="margin:0">As suas notas privadas já estão salvas.' + (S.sala ? " Ao salvar, a sala de vídeo fecha para todos." : "") + "</p>",
      botoes: [{ txt: "Salvar e encerrar", acao: async function (j) {
        const vTxt = j.q("#eValor").value.trim(), v = vTxt ? C.lerValor(vTxt) : null;
        if (vTxt && v === null) { C.toast("Confira o valor da sessão.", true); return; }
        const data = j.q("#eData") ? j.q("#eData").value : s.data;
        if (!data) { C.toast("Escolha a data.", true); return; }
        const pago = C.lerChave(j.el, "pago");
        S.r.tema = j.q("#eTema").value; S.r.resumo = j.q("#eResumo").value; S.r.tarefa = j.q("#eTarefa").value; S.r.tarefaAcao = C.lerChave(j.el, "tarefaAcao"); guardar();
        const reg = { perfil_id: S.pid, data: data, hora: s.hora || null, situacao: "realizada", humor_antes: S.r.antes == null ? null : S.r.antes, humor_depois: C.lerEscala(j.el, "depois"),
          tema: S.r.tema.trim() || null, resumo_cliente: S.r.resumo.trim() || null, tarefa: S.r.tarefa.trim() || null, valor: v, pago: pago, pago_em: pago ? (s.pago_em || C.hoje) : null, duracao_min: Number(j.q("#eDur").value) || null };
        clearTimeout(tNota); tNota = null; clearTimeout(tHumor);
        const semNotas = S.notaErro || S.notaBanco === null || S.r.nota == null;   /* sem ter lido as notas, o Encerrar não mexe nelas */
        const nIa = C.iaNotas(j), notaS = semNotas ? "" : String(S.r.nota).trim(), pid = S.pid;
        const g = await C.gravarSessao(s, reg, { tarefaAcao: S.r.tarefaAcao, texto: semNotas ? "" : (notaS && nIa ? notaS + "\n\n" : notaS) + nIa, nota: semNotas ? "" : S.notaBanco });
        if (!g.ok) { C.toast("Não consegui salvar a sessão. Tente de novo.", true); return; }
        const an = await C.iaSalvarAnamnese(j, pid, data);
        const V = S.r.iaV || {}, proprio = reg.tema && reg.resumo_cliente && S.r.tema !== V.tema && S.r.resumo !== V.resumo;   /* escritos por você, e não pelo rascunho ao vivo */
        S.fim = true; esquecer(S.id);
        if (C.transcricao.tem(s.id)) { if (S.r.ia || proprio) C.transcricao.fechar(s.id); else { C.transcricao.parcial(s.id, S.r.iaV || {}); C.transcricao.depois(s.id); } }
        j.fechar();
        if (telaViva()) { T.cena = ""; T.mapa = ""; enviarCena("capa", true); }   /* a tela da cliente volta para a capa */
        if (S.sala) {
          const fechou = fecharSala(); S.fechando = true;
          if (gravando()) { C.toast("Sessão salva. Terminando de enviar a gravação: não feche esta página."); await C.atualizar(); }   /* a tela já mostra a sessão encerrada; o quadro fica até o envio terminar */
          await fechou;
        }
        C.toast(!an ? "A sessão foi salva, mas a anamnese não. As respostas estão na transcrição, em Resumo da IA." : nIa && semNotas ? "A sessão foi salva, mas as anotações da IA não. Elas estão na transcrição, em Resumo da IA." : g.semNota ? "A sessão foi salva, mas as notas privadas não. Abra o registro e tente de novo." : g.semAcao ? "A sessão foi salva, mas a tarefa não entrou no plano." : "Sessão salva na ficha.", !an || nIa && semNotas || g.semNota || g.semAcao);
        await C.atualizar();
      } }, { txt: "Voltar", cls: "sec" }] });
    jan.el.addEventListener("input", function (e) {
      if (e.target.dataset.ia && S && !S.fim) { (S.r.iaEd = S.r.iaEd || {})[e.target.dataset.ia] = e.target.value; return guardar(); }
      const k = { eTema: "tema", eResumo: "resumo", eTarefa: "tarefa" }[e.target.id]; if (!k || !S || S.fim) return;
      S.r[k] = e.target.value; guardar();
    });
    preencherIa(jan, s);
    const fechar0 = jan.fechar;
    jan.fechar = function () { fechar0(); if (S && !S.fim && naRota()) pintar(); };
  }
  /* a transcrição escreve tema, resumo e tarefa. Só entra em campo vazio: o que você escreveu fica */
  async function preencherIa(jan, s) {
    const av = jan.q("#eIa"), au = S.sala && S.sala.auto, aqui = function () { return document.body.contains(jan.el) && S && S.id === s.id && !S.fim; };
    if (!C.transcricao.tem(s.id) && !(au && au.texto === "ligada")) return;
    const dizer = function (t, x) {
      if (!aqui()) return; if (!av.querySelector(".ks-prog-t")) av.innerHTML = '✨ <span class="ks-prog-t"><b></b><i class="ks-barra"><u></u></i><small>Pode esperar aqui ou já salvar: eu termino sozinho e aviso quando estiver pronto para revisar.</small></span>';
      av.querySelector("b").textContent = t; av.querySelector("u").style.width = Math.round(Math.max(0.04, x || 0) * 100) + "%";
    };
    av.hidden = false; dizer("Passando as últimas falas para texto…", 0);
    if (S.sala && S.sala.estado === "chamada") { paraSala({ acao: "texto-agora" }); await new Promise(function (r) { setTimeout(r, 500); }); }
    const r = await C.transcricao.resumir(s.id, dizer);
    if (!aqui()) return;
    if (!r.ok) { av.className = "t-aviso atencao ks-ia"; av.textContent = r.erro + " Você pode escrever os campos."; return; }
    const antes = { tema: S.r.tema, resumo: S.r.resumo, tarefa: S.r.tarefa }; let pos = aplicarIa(r.sugestao);
    [["#eTema", "tema"], ["#eResumo", "resumo"], ["#eTarefa", "tarefa"]].forEach(function (x) { const i = jan.q(x[0]); if (i.value === String(antes[x[1]] || "")) i.value = S.r[x[1]] || ""; });
    S.r.ia = true; guardar();
    pos += await C.iaExtras(jan, "#iaMais", S.pid, r.sugestao, S.r.iaEd); if (!aqui()) return;
    av.innerHTML = "✨ <span>" + (pos ? "A IA preencheu " + (pos === 1 ? "um campo" : pos + " campos") + " com a conversa. <b>Leia e corrija antes de salvar.</b>" : "A IA terminou, mas os campos já estavam escritos.") + (r.sugestao.tarefa ? "" : " Ela não encontrou uma tarefa combinada.") + "</span>";
  }

  /* o "⋯" do cabeçalho */
  function mais() {
    const s = sessao(); if (!s || !S) return;
    const pri = esc(C.primeiro(cliente().nome));
    const linha = function (x, ic, b, small) { return '<button class="k-linha" type="button" data-x="' + x + '"><span class="t-foto"><b>' + ic + '</b></span><span class="k-meio"><b>' + b + "</b><small>" + small + "</small></span></button>"; };
    const j = C.janela({ titulo: "Mais opções", selo: C.primeiro(cliente().nome), semFoco: true, corpo: '<div class="k-lista">' +
      linha("registro", "📝", "Remarcar, marcar falta ou cancelar", "Abre o registro completo desta sessão") +
      linha("ficha", "👤", "Abrir a ficha de " + pri, S.sala ? "O vídeo continua pequeno no canto" : "A anamnese, o plano e o histórico") +
      (S.sala ? linha("fechar-sala", "📵", "Fechar a sala de vídeo", "Tira todos da chamada. A sessão continua aberta aqui") : "") +
      linha("sair", "↩️", "Sair sem encerrar", "O que você escreveu fica guardado nesta aba até encerrar") + "</div>" });
    j.el.addEventListener("click", async function (e) {
      const x = e.target.closest("[data-x]"); if (!x) return;
      j.fechar();
      if (x.dataset.x === "registro") { await salvarNota(); C.registrarSessao(s); }
      else if (x.dataset.x === "ficha") location.hash = "#/clientes/" + S.pid;
      else if (x.dataset.x === "fechar-sala") { if (await C.confirmar("Fechar a sala de vídeo?", "Todos saem da chamada e o link deixa de funcionar. A sessão continua aberta aqui, com o painel.", "Fechar a sala", true)) { const ss = sessao(); await fecharSala(); if (ss && C.temFuso) { const r = await supa().from("terapia_sessoes").update({ link_chamada: null }).eq("id", ss.id); if (!r.error) ss.link_chamada = null; } pintarVideo(); pintar(); } }
      else if (x.dataset.x === "sair") location.hash = "#/inicio";
    });
  }

  /* ---------- cliques e digitação ---------- */
  function ligarPainel(raiz) {
    raiz.addEventListener("input", function (e) {
      const k = e.target.dataset && e.target.dataset.ks; if (!k || !S) return;
      if (k === "nota") { S.r.nota = e.target.value; agendarNota(); }
      else if (k === "tema" || k === "resumo" || k === "tarefa") S.r[k] = e.target.value;
      guardar();
      if (k === "tema" || k === "tarefa") atualizarPassos();
    });
    raiz.addEventListener("change", function (e) {
      const b = e.target.closest && e.target.closest('[data-chave="ksTarefaAcao"]');
      if (b && S) { S.r.tarefaAcao = b.classList.contains("on"); guardar(); }
      if (e.target.matches && e.target.matches("[data-ks-ritmo]")) mandarTela({ tipo: "comando", ritmo: e.target.value });
    });
    raiz.addEventListener("submit", async function (e) {
      const f = e.target.closest("[data-ks-nova]"); if (!f || !S) return;
      e.preventDefault();
      const campo = f.querySelector("#ksAcTit"), tit = campo.value.trim();
      if (tit.length < 2) { C.toast("Escreva o que ficou combinado.", true); campo.focus(); return; }
      const b = f.querySelector('[type="submit"]'); b.disabled = true;
      const r = await supa().from("acoes").insert({ perfil_id: S.pid, contexto: "terapia", titulo: tit.slice(0, 140), area_id: f.querySelector("#ksAcArea").value || null, responsavel: C.primeiro(cliente().nome) || null, prazo: f.querySelector("#ksAcPrazo").value || null });
      if (r.error) { b.disabled = false; C.toast("Não consegui salvar a ação.", true); return; }
      C.toast("Ação definida."); C.atualizar();
    });
  }
  document.addEventListener("click", function (e) {
    const t = e.target; let b;
    if ((b = t.closest("[data-iniciar-sessao]"))) { e.preventDefault(); C.iniciarSessao("", b.dataset.iniciarSessao); return; }
    if (!S) return;
    if ((b = t.closest("[data-ks-aba]"))) { S.aba = b.dataset.ksAba; S.rolagem = 0; pintar(); const at = document.querySelector("#ksPainel .ks-abas .at"); if (at) at.focus(); return; }
    if ((b = t.closest("[data-ks-hist]"))) { S.hist = b.dataset.ksHist; pintar(); return; }
    if (t.closest("[data-ks-ligar-texto]")) { C.transcricao.aquecer(); paraSala({ acao: "auto", transcrever: true }); return; }
    if (t.closest("[data-ks-ia-agora]")) { C.transcricao.atualizarAgora(S.id); return; }
    if ((b = t.closest("[data-ks-passo]"))) { const k = b.dataset.ksPasso, p = passos(sessao(), cliente()).find(function (x) { return x.k === k; }); if (p) { S.r.passos[k] = !p.ok; guardar(); atualizarPassos(); } return; }
    if ((b = t.closest('[data-escala="ksAntes"] button'))) { S.r.antes = C.lerEscala(el("ksPainel"), "ksAntes"); guardar(); atualizarPassos(); agendarHumor(); telaAoVivo(); return; }
    if (t.closest("[data-ks-encerrar]")) { encerrar(); return; }
    if (t.closest("[data-ks-mais]")) { mais(); return; }
    if ((b = t.closest("[data-ks-projetar]"))) { projetar(b.dataset.ksProjetar, b.dataset.ksMapa || ""); return; }
    if (t.closest("[data-ks-tela]")) { telaJanela(); return; }
    if ((b = t.closest("[data-ks-tela-cmd]"))) { mandarTela({ tipo: "comando", comando: b.dataset.ksTelaCmd }); return; }
    if ((b = t.closest("[data-ks-nota]"))) { const f = F(), a = f && f.areas.find(function (x) { return x.id === b.dataset.ksNota; }); if (a) P().janelaNota(S.pid, a); return; }
    if ((b = t.closest("[data-ks-sala]"))) { acaoSala(b.dataset.ksSala, b); return; }
  });
})(window.Casa);
