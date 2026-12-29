/* Minha Clínica · Videochamada na hora (o master e quem está liberada).
   Uma sala sem cliente marcado: cria, mostra o link para mandar e lista as salas abertas. Antes ficava na página antiga
   de Terapia. Para atender alguém da lista, o caminho é Iniciar sessão, na ficha: a sala abre ao lado do painel.
   O botão Entrar abre a sala nesta mesma aba, de propósito: é nela que o login está, e é pelo login que a sala reconhece
   quem atende. O endereço da sala é igual para todo mundo, então copiar e mandar é sempre seguro. */
(function (C) {
  "use strict";
  if (!C) return;
  const esc = C.esc;
  const SEGREDOS = "https://supabase.com/dashboard/project/gobjhepmnijoceirwgow/functions/secrets";
  const ICONE = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/></svg>';

  async function funcao(corpo) {
    let tk = SUPABASE_ANON_KEY;
    try { const s = await supa().auth.getSession(); if (s.data && s.data.session) tk = s.data.session.access_token; } catch (e) {}
    let r;
    try { r = await fetch(SUPABASE_URL + "/functions/v1/sala", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + tk }, body: JSON.stringify(corpo) }); }
    catch (e) { return { erro: "Sem conexão. Confira a internet e tente de novo.", motivo: "rede" }; }
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!j || typeof j !== "object" || Array.isArray(j)) j = {};
    if (!r.ok && !j.erro) j.erro = r.status === 404 ? "A função da sala ainda não está no ar." : "A sala não respondeu agora.";
    return j;
  }
  const hora = function (iso) { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
  function ate(iso) {
    const d = new Date(iso); if (isNaN(d)) return "";
    const hoje = new Date(), amanha = new Date(Date.now() + 864e5);
    const dia = d.toDateString() === hoje.toDateString() ? "hoje" : d.toDateString() === amanha.toDateString() ? "amanhã" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return dia + ", " + hora(iso);
  }
  const zap = function (link) { return "https://wa.me/?text=" + encodeURIComponent("Oi! Para a nossa conversa por vídeo, toque neste link e permita a câmera e o microfone: " + link); };

  function passos(detalhe) {
    return '<div class="t-aviso atencao" style="display:grid;gap:10px"><b>' + esc(detalhe || "Falta ligar a conta da Daily, o serviço que faz o vídeo. São dois passos, uma vez só:") + "</b>" +
      '<ol style="margin:0;padding-left:20px;display:grid;gap:6px">' +
      '<li>Crie a conta gratuita em <a href="https://dashboard.daily.co/u/signup" target="_blank" rel="noopener">dashboard.daily.co</a>.</li>' +
      '<li>No painel da Daily, abra <a href="https://dashboard.daily.co/developers" target="_blank" rel="noopener">Developers</a> e copie a API key. Depois abra <a href="' + SEGREDOS + '" target="_blank" rel="noopener">os segredos das funções no Supabase</a>, escreva <code>DAILY_API_KEY</code> em Key, cole a chave em Value e clique em Save.</li>' +
      "</ol><span>A chave é uma senha: cole só no Supabase, nunca em conversa.</span>" +
      '<div><button class="t-btn sec mini" type="button" data-sala-conferir>Conferir de novo</button></div></div>';
  }
  function bloco(s, nova) {
    const cam0 = String(s.link || "").replace(/^https?:\/\/[^/]+/, ""), caminho = /^\/sala\/\?c=[\w-]+$/.test(cam0) ? cam0 : "#";   /* só o endereço da sala deste site */
    return '<div class="t-cartao kv-sala" data-sala="' + esc(s.codigo) + '" style="margin-top:12px;display:grid;gap:10px">' +
      "<b>" + (nova ? "Sala criada. Mande o link e entre." : "Sala aberta" + (s.criada_em ? ", criada às " + hora(s.criada_em) : "")) + "</b>" +
      '<div class="t-campo" style="margin:0"><input readonly value="' + esc(s.link) + '" aria-label="Link da sala" data-sala-link></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px"><button class="t-btn mini" type="button" data-sala-copiar>Copiar link</button>' +
      '<a class="t-btn sec mini" target="_blank" rel="noopener" href="' + esc(zap(s.link)) + '">Mandar pelo WhatsApp</a>' +
      (caminho === "#" ? "" : '<button class="t-btn sec mini" type="button" data-sala-entrar>Entrar na sala →</button>') +
      '<button class="t-btn sec mini" type="button" data-sala-encerrar>Encerrar</button></div>' +
      '<small class="k-mini" style="margin:0">A pessoa entra sem login. O link vale até ' + esc(ate(s.expira_em)) + ".</small></div>";
  }

  C.funcaoSala = funcao; C.zapSala = zap;
  C.botaoVideo = function () { return C.podeVideo ? '<button class="t-btn sec" type="button" data-video-na-hora>' + ICONE + "Videochamada na hora</button>" : ""; };

  C.videoNaHora = function () {
    if (!C.podeVideo) return;
    const j = C.janela({ titulo: "Videochamada na hora", corpo:
      '<p style="margin:0 0 12px">Crie uma sala, mande o link e converse dentro do site. A pessoa entra sem login. Serve para apresentar o seu trabalho a quem ainda não é cliente: também grava e transcreve.</p>' +
      '<div id="kvEstado" role="status">Conferindo…</div><div id="kvNova" hidden></div><div id="kvAbertas" hidden></div><div id="kvFeitas" hidden></div>' +
      '<p class="k-mini" style="margin:16px 0 0">Para atender um cliente da sua lista, use Iniciar sessão, na ficha dele: a sala abre ao lado do painel.' + (C.ehMaster ? ' <a href="teste-sessao.html">Abrir o teste de gravação deste computador</a>.' : "") + "</p>",
      botoes: [{ txt: "Criar sala agora", acao: function () { return criar(); } }, { txt: "Fechar", cls: "sec" }] });
    const q = function (s) { return j.q(s); }, btn = q('[data-b="0"]');
    const vivo = function () { return document.body.contains(j.el); };
    btn.disabled = true;

    async function conferir() {
      q("#kvEstado").textContent = "Conferindo…"; btn.disabled = true;
      const r = await funcao({ acao: "estado" }); if (!vivo()) return;
      const e = q("#kvEstado");
      if (r.erro) { e.innerHTML = '<div class="t-aviso erro">' + esc(r.erro) + ' <button class="t-btn sec mini" type="button" data-sala-conferir style="margin-left:8px">Tentar de novo</button></div>'; return; }
      if (!C.ehMaster && (!r.configurada || r.valida === false)) { e.innerHTML = '<div class="t-aviso erro">O vídeo está fora do ar agora. Avise o Mauricio.</div>'; return; }
      if (!r.configurada) { e.innerHTML = passos(""); return; }
      if (r.valida === false) { e.innerHTML = passos(r.detalhe || "A Daily não aceitou a chave."); return; }
      e.innerHTML = '<div class="t-aviso info">Pronto para usar.</div>'; btn.disabled = false;
      listar();
    }
    async function listar() {
      const r = await funcao({ acao: "listar" }); if (!vivo()) return;
      const alvo = q("#kvAbertas"), nova = q("#kvNova [data-sala]"), jaTem = nova ? nova.dataset.sala : "";
      const l = (r.salas || []).filter(function (s) { return s.codigo !== jaTem; });
      alvo.hidden = !l.length;
      alvo.innerHTML = l.map(function (s) { return bloco(s, false); }).join("");
    }
    async function criar() {
      const e = q("#kvEstado");
      const r = await funcao({ acao: "criar" }); if (!vivo()) return;
      if (!r.ok) {
        const semChave = r.motivo === "sem_chave" || r.motivo === "chave_recusada";
        if (semChave && C.ehMaster) { e.innerHTML = passos(r.motivo === "chave_recusada" ? r.erro : ""); btn.disabled = true; }
        else e.innerHTML = '<div class="t-aviso erro">' + esc(r.erro || "Não consegui criar a sala. Tente de novo.") + "</div>";
        return;
      }
      e.innerHTML = '<div class="t-aviso info">Pronto para usar.</div>';
      const antiga = q("#kvNova [data-sala]");
      q("#kvNova").innerHTML = bloco(r, true); q("#kvNova").hidden = false;
      if (antiga) listar();
    }
    j.el.addEventListener("click", async function (ev) {
      const b = ev.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-sala-conferir")) return void conferir();
      const cx = b.closest("[data-sala]"); if (!cx) return;
      if (b.hasAttribute("data-sala-entrar")) { b.disabled = true; const abriu = await C.abrirReuniao(cx.dataset.sala, cx.querySelector("[data-sala-link]").value); if (abriu) j.fechar(); else b.disabled = false; return; }
      if (b.hasAttribute("data-sala-copiar")) {
        const campo = cx.querySelector("[data-sala-link]"), diz = function (t) { b.textContent = t; setTimeout(function () { b.textContent = "Copiar link"; }, 1800); };
        try { await navigator.clipboard.writeText(campo.value); diz("Copiado"); }
        catch (e) { campo.focus(); campo.select(); try { diz(document.execCommand("copy") ? "Copiado" : "Selecionei: copie"); } catch (e2) { diz("Selecionei: copie"); } }
        return;
      }
      if (b.hasAttribute("data-sala-encerrar")) {
        if (!b._certeza) { b._certeza = true; b.textContent = "Confirmar: encerrar"; setTimeout(function () { if (document.body.contains(b)) { b._certeza = false; b.textContent = "Encerrar"; } }, 5000); return; }
        b.disabled = true; b.textContent = "Encerrando…";
        const r = await funcao({ acao: "encerrar", codigo: cx.dataset.sala }); if (!vivo()) return;
        if (!r.ok) { b.disabled = false; b._certeza = false; b.textContent = "Encerrar"; C.toast(r.erro || "Não consegui encerrar a sala.", true); return; }
        const era = cx.parentNode; cx.remove(); if (era === q("#kvNova")) era.hidden = true; if (!q("#kvAbertas").children.length) q("#kvAbertas").hidden = true;
      }
    });
    conferir(); if (C.reunioesFeitas) C.reunioesFeitas(q("#kvFeitas"), vivo);
    return j;
  };

  document.addEventListener("click", function (e) { if (e.target.closest("[data-video-na-hora]")) { e.preventDefault(); C.videoNaHora(); } });

  /* quem vinha do endereço antigo (terapia-lista.html#salaCartao) cai em #/inicio/video: abre O meu dia com a janela por cima */
  const render0 = C.render;
  C.render = function () {
    if (!/^#\/inicio\/video\b/.test(location.hash)) return render0.apply(this, arguments);
    history.replaceState(null, "", "#/inicio"); render0.apply(this, arguments); C.videoNaHora();
  };
})(window.Casa);
