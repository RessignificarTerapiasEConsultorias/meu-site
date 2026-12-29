/* Minha Clínica: a gravação dentro da sessão do cliente (Sessão 1, Vídeo 1).
   O vídeo toca pelo Google, do Drive de quem gravou. Nasce fechado: só quem gravou vê. Liberar abre o link daquele arquivo
   e mostra o vídeo na área do cliente; tirar fecha os dois. Depende de casa.js, casa-telas.js e sessao-drive.js (carregado ao abrir). */
(function () {
  "use strict";
  const C = window.Casa, esc = C.esc, DRIVE_JS = "js/sessao-drive.js?v=20261229h";
  const CLIENTE_GOOGLE = "291456655235-brr2quadkhdh6rgco978td5kv4kt2r8j.apps.googleusercontent.com";
  let conta = null;
  const tempo = function (s) { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), z = function (n) { return String(n).padStart(2, "0"); }; return (h ? h + ":" : "") + z(m) + ":" + z(Math.floor(s % 60)); };
  const dia = function (iso) { return new Date(iso).toLocaleDateString("pt-BR"); };
  const venceu = function (g) { return new Date(g.expira_em) <= new Date(); };
  const nomeTipo = function (g) { return g.tipo === "audio" ? "Áudio" : "Vídeo"; };
  C.CAMPOS_GRAVACAO = "id,sessao_id,drive_id,tipo,segundos,autorizacoes,liberado,drive_aberto,criado_em,expira_em";

  /* botão na linha da sessão, na ficha */
  C.botaoGravacao = function (sid) {
    const l = (C.f && C.f.grav && C.f.grav[sid]) || []; if (!l.length) return "";
    const aberta = l.some(function (g) { return g.liberado && !venceu(g); });
    return '<span class="t-selo ' + (aberta ? 've">👁 O cliente assiste' : 'so">🔒 Gravação só sua') + '</span><button class="t-btn sec mini" type="button" data-gravacao="' + sid + '">▶ Ver a gravação</button>';
  };
  async function funcao(corpo) {
    try {
      const ss = (await supa().auth.getSession()).data.session;
      const r = await fetch(SUPABASE_URL + "/functions/v1/clinica-drive", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + (ss ? ss.access_token : "") }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(function () { return null; });
      return j && typeof j === "object" ? j : {};
    } catch (e) { return { ok: false, erro: "Sem conexão. Confira a internet e tente de novo." }; }
  }
  /* Ajustes › Gravação e transcrição: conectar o Drive uma vez */
  /* na primeira conexão, a gravação já fica ligada: sem o Drive não havia onde guardar */
  async function ligarGravacao() {
    if (!C.salvarAjustes || C.d.ajustes.gravar_auto || !(await C.salvarAjustes({ gravar_auto: true }))) return false;
    const b = document.querySelector('#jSessao [data-chave="jGravar"]'); if (b) { b.classList.add("on"); b.setAttribute("aria-checked", "true"); }
    C.toast("Google Drive conectado. A gravação já ficou ligada."); return true;
  }
  /* quem grava no Drive da Ressignificar: a orientação guiada muda de texto. Pergunta uma vez */
  let perguntou = null;
  C.verDriveCasa = function () { return perguntou || (perguntou = funcao({ acao: "estado" }).then(function (r) { C.driveCasa = !!(r && r.casa); if (!r || !r.ok) perguntou = null; })); };
  C.cartaoDrive = async function (el) {
    const r = await funcao({ acao: "estado" }); if (!el.isConnected) return;
    if (!r.ok) { el.innerHTML = ""; return; }
    C.driveCasa = !!r.casa;
    if (r.casa) {
      el.innerHTML = '<section class="t-cartao" style="max-width:640px;margin-bottom:14px"><h3 style="margin:0 0 6px">Onde ficam as gravações ' + (r.conectada ? '<span class="t-selo ok">Pronto</span>' : '<span class="t-selo">Aguardando</span>') + "</h3>" +
        "<p>No <b>Drive da Ressignificar</b>, em uma pasta com o seu nome. Você não precisa conectar nenhuma conta e assiste pelo site.</p><p class=\"k-mini\" style=\"margin:0\">A Ressignificar também tem acesso a essas gravações. Cada pessoa é avisada disso antes de autorizar." + (r.conectada ? "" : " <b>O Drive da Ressignificar ainda não está conectado:</b> por enquanto, a chamada e a transcrição funcionam, sem gravar.") + "</p></section>";
      return;
    }
    if (!r.conectada) conta = null;   /* a ligação caiu com a página aberta: começa de novo, num toque só */
    el.innerHTML = '<section class="t-cartao" style="max-width:640px;margin-bottom:14px"><h3 style="margin:0 0 6px">Google Drive' + (r.conectada ? ' <span class="t-selo ok">Conectado</span>' : "") + "</h3>" +
      (r.conectada ? "<p>" + (r.email ? "Conta: <b>" + esc(r.email) + "</b>. " : "") + 'As gravações vão para lá sozinhas, sem pedir login de novo.' + ((r.recebe || []).length ? " As de " + esc(r.recebe.join(", ")) + " também, cada uma na sua pasta." : "") + '</p><button class="t-btn sec" type="button" data-dv-sair>Desconectar</button>'
        : (r.motivo === "reconectar" ? '<div class="t-aviso atencao" style="margin-bottom:12px">O Google encerrou a ligação. Conecte de novo: as gravações continuam no seu Drive.</div>' : "") +
          '<p>Só é preciso para <b>gravar</b> o vídeo ou o áudio. Conecte uma vez: a gravação já fica ligada e o Google não pede mais login. Para a chamada, a transcrição e a IA, não precisa.</p><button class="t-btn" type="button" data-dv-conectar disabled>Conectar meu Google Drive</button>') + "</section>";
    const b = el.querySelector("[data-dv-conectar]"), s = el.querySelector("[data-dv-sair]");
    if (b) {
      preparar().then(function () { b.disabled = false; }, function () { C.toast("Não consegui carregar o Google. Confira a internet.", true); });
      b.addEventListener("click", async function () { b.classList.add("carregando"); try { await conta._pedir(true); if (r.motivo === "reconectar" || !(await ligarGravacao())) C.toast("Google Drive conectado."); } catch (e) { C.toast((e && e.message) || "Não consegui conectar.", true); } b.classList.remove("carregando"); C.cartaoDrive(el); });
    }
    if (s) s.addEventListener("click", async function () {
      if (!(await C.confirmar("Desconectar o Google Drive?", "As gravações que já existem continuam no seu Drive. Para gravar de novo, será preciso conectar." + ((r.recebe || []).length ? " " + r.recebe.join(", ") + " também fica sem gravar." : ""), "Desconectar"))) return;
      const x = await funcao({ acao: "desconectar" }); conta = null; C.toast(x.ok ? "Google Drive desconectado." : x.erro || "Tente de novo.", !x.ok); C.cartaoDrive(el);
    });
  };
  async function preparar() {
    if (!window.SessaoDrive) await new Promise(function (ok, no) { const s = document.createElement("script"); s.src = DRIVE_JS; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    if (!conta) conta = new SessaoDrive.Conta(CLIENTE_GOOGLE, funcao);
    await conta._carregar();
  }
  /* o áudio inteiro, para virar texto neste computador (casa-audio.js). A janela do Google, se precisar, abre no toque */
  C.driveNoToque = async function () { if (!conta || !(conta.casa || conta.ligada())) await preparar(); if (!conta.ligada()) await conta._pedir(true); };
  C.baixarAudio = async function (id) {
    let r;
    if (conta.casa) { const ss = (await supa().auth.getSession()).data.session; r = await fetch(SUPABASE_URL + "/functions/v1/clinica-drive", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + (ss ? ss.access_token : "") }, body: JSON.stringify({ acao: "baixar", arquivo: id }) }); }
    else r = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(id) + "?alt=media", { headers: { Authorization: "Bearer " + await conta.token() } });
    if (!r.ok) throw new Error("O Drive não entregou o áudio. Tente de novo em instantes.");
    return r.arrayBuffer();
  };
  function cartao(g, n) {
    const quem = (g.autorizacoes || []).map(function (a) { return esc(a.nome) + " em " + esc(a.quando); }).join("; ");
    const f = venceu(g), src = "https://drive.google.com/file/d/" + encodeURIComponent(g.drive_id);
    return '<section data-g="' + esc(g.id) + '" style="display:grid;gap:10px;margin-bottom:18px"><h3 style="margin:0">' + nomeTipo(g) + " " + n + "</h3>" +
      '<div style="position:relative;aspect-ratio:' + (g.tipo === "audio" ? "16/5" : "16/9") + ';border-radius:12px;overflow:hidden;background:#0B1F3A"><iframe title="' + nomeTipo(g) + " " + n + '" src="' + src + '/preview" allow="autoplay; fullscreen" allowfullscreen referrerpolicy="no-referrer" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>' +
      '<p class="k-mini" style="margin:0">' + tempo(g.segundos) + " · gravado em " + dia(g.criado_em) + (f ? " · o prazo no site terminou em " : " · no site até ") + dia(g.expira_em) + ". A cópia continua no " + (C.driveCasa ? "Drive da Ressignificar" : "seu Drive") + ".<br>Autorização: " + (quem || "sem registro") + '. Se o vídeo não aparecer, <a target="_blank" rel="noopener" href="' + src + '/view">abra no Drive</a>.</p>' +
      '<div><button class="t-btn ' + (g.liberado || g.drive_aberto ? "sec" : "") + '" type="button" data-lib="' + (g.liberado || g.drive_aberto ? "0" : "1") + '" disabled' + (f && !g.drive_aberto && !g.liberado ? " hidden" : "") + ">" + (g.liberado || g.drive_aberto ? "Tirar o acesso" : "Liberar para o cliente") + "</button></div></section>";
  }
  C.verGravacao = function (sid) {
    const s = C.d.sessoes.find(function (x) { return x.id === sid; }), l = C.f && C.f.grav && C.f.grav[sid]; if (!s || !l) return;
    const pri = C.primeiro(C.nome(s.perfil_id)), n = C.numSessao(s), sec = C.f.acessos && C.f.acessos.paciente.secoes.sessoes, vePagina = !!(sec && (sec.ver || sec.editar));
    const j = C.janela({ titulo: "Sessão " + n, selo: pri, semFoco: true, corpo: '<div data-lista></div>' +
      (vePagina ? "" : '<div class="t-aviso atencao">A parte Sessões ainda está fechada para ' + esc(pri) + '. Para a gravação aparecer na área do cliente, abra Sessões em <a href="#/clientes/' + s.perfil_id + '/cliente-ve">O que o cliente vê</a>.</div>') +
      '<p class="k-mini" style="margin:10px 0 0">Liberar dá acesso só a esta gravação, não ao resto do Drive. Quem receber o endereço do vídeo também consegue abrir. Tire o acesso quando não precisar mais.</p>',
      botoes: [{ txt: "Fechar", cls: "sec" }] });
    const lista = j.q("[data-lista]");
    const pronto = function () { lista.querySelectorAll("[data-lib]").forEach(function (b) { b.disabled = false; }); };
    const pinta = function () { lista.innerHTML = l.map(function (g, i) { return cartao(g, l.length > 1 ? n + "." + (i + 1) : n); }).join(""); };
    pinta(); preparar().then(async function () {
      C.driveCasa = conta.casa;
      /* gravação no Drive da Ressignificar: a conta dela precisa estar na lista de quem assiste */
      if (conta.casa) { await Promise.all(l.map(function (g) { return funcao({ acao: "acesso", arquivo: g.drive_id }); })); pinta(); }
      pronto();
    }).catch( function () { C.toast("Não consegui carregar o Google. Feche e tente de novo.", true); });
    lista.addEventListener("click", async function (e) {
      const b = e.target.closest("[data-lib]"); if (!b || b.disabled) return;
      const g = l.find(function (x) { return x.id === b.closest("[data-g]").dataset.g; }), abrir = b.dataset.lib === "1"; b.disabled = true;
      const salva = async function (m) { const r = await supa().from("terapia_gravacoes").update(m).eq("id", g.id).select("id"); if (r.error || !(r.data || []).length) throw new Error("Não consegui salvar no site."); Object.assign(g, m); };
      try {
        /* a janela do Google precisa abrir no toque: antes de qualquer outra espera */
        if (!conta.ligada()) await conta._pedir(true);
        const tk = await conta.token(), casa = async function (acao) { const r = await funcao({ acao: acao, arquivo: g.drive_id }); if (!r.ok) throw new Error(r.erro || "O Drive não respondeu."); };
        if (abrir) {
          await salva({ drive_aberto: true });   /* marca antes: se algo falhar no meio, o botão Tirar o acesso aparece */
          await (conta.casa ? casa("liberar") : SessaoDrive.liberar(tk, g.drive_id)); await salva({ liberado: true });
          C.toast("Liberado para " + pri + ".");
        } else {
          await salva({ liberado: false });      /* some da área do cliente primeiro */
          await (conta.casa ? casa("fechar") : SessaoDrive.fechar(tk, g.drive_id)); await salva({ drive_aberto: false });
          C.toast(conta.casa ? "Acesso fechado para o cliente." : "Acesso fechado. Agora só você vê.");
        }
      } catch (x) { C.toast((abrir ? "Não consegui liberar: " : "O link pode continuar aberto. Tente de novo: ") + ((x && x.message) || "erro desconhecido"), true); }
      pinta(); pronto(); if (!/^#\/sessao\//.test(location.hash)) { C.mesmaTela = true; C.render(); }
    });
  };
  document.addEventListener("click", function (e) { const b = e.target.closest("[data-gravacao]"); if (b) C.verGravacao(b.dataset.gravacao); });
})();
