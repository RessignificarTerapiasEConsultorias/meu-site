/* Minha Clínica: a gravação dentro da sessão do cliente (Sessão 1, Vídeo 1).
   O vídeo toca pelo Google, do Drive de quem gravou. Nasce fechado: só quem gravou vê. Liberar abre o link daquele arquivo
   e mostra o vídeo na área do cliente; tirar fecha os dois. Depende de casa.js, casa-telas.js e sessao-drive.js (carregado ao abrir). */
(function () {
  "use strict";
  const C = window.Casa, esc = C.esc, DRIVE_JS = "js/sessao-drive.js?v=20261226g";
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
  async function preparar() {
    if (!window.SessaoDrive) await new Promise(function (ok, no) { const s = document.createElement("script"); s.src = DRIVE_JS; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    if (!conta) conta = new SessaoDrive.Conta(CLIENTE_GOOGLE);
    await conta._carregar();
  }
  function cartao(g, n) {
    const quem = (g.autorizacoes || []).map(function (a) { return esc(a.nome) + " em " + esc(a.quando); }).join("; ");
    const f = venceu(g), src = "https://drive.google.com/file/d/" + encodeURIComponent(g.drive_id);
    return '<section data-g="' + esc(g.id) + '" style="display:grid;gap:10px;margin-bottom:18px"><h3 style="margin:0">' + nomeTipo(g) + " " + n + "</h3>" +
      '<div style="position:relative;aspect-ratio:' + (g.tipo === "audio" ? "16/5" : "16/9") + ';border-radius:12px;overflow:hidden;background:#0B1F3A"><iframe title="' + nomeTipo(g) + " " + n + '" src="' + src + '/preview" allow="autoplay; fullscreen" allowfullscreen referrerpolicy="no-referrer" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>' +
      '<p class="k-mini" style="margin:0">' + tempo(g.segundos) + " · gravado em " + dia(g.criado_em) + (f ? " · o prazo no site terminou em " : " · no site até ") + dia(g.expira_em) + ". A cópia continua no seu Drive.<br>Autorização: " + (quem || "sem registro") + '. Se o vídeo não aparecer, <a target="_blank" rel="noopener" href="' + src + '/view">abra no Drive</a>.</p>' +
      '<div><button class="t-btn ' + (g.liberado || g.drive_aberto ? "sec" : "") + '" type="button" data-lib="' + (g.liberado || g.drive_aberto ? "0" : "1") + '" disabled' + (f && !g.drive_aberto && !g.liberado ? " hidden" : "") + ">" + (g.liberado || g.drive_aberto ? "Tirar o acesso" : "Liberar para o cliente") + "</button></div></section>";
  }
  C.verGravacao = function (sid) {
    const s = C.d.sessoes.find(function (x) { return x.id === sid; }), l = C.f && C.f.grav && C.f.grav[sid]; if (!s || !l) return;
    const pri = C.primeiro(C.nome(s.perfil_id)), n = C.numSessao(s), sec = C.f.acessos && C.f.acessos.paciente.secoes.sessoes, vePagina = !!(sec && (sec.ver || sec.editar));
    const j = C.janela({ titulo: "Sessão " + n, selo: pri, semFoco: true, corpo: '<div data-lista></div>' +
      (vePagina ? "" : '<div class="t-aviso atencao">A parte Sessões ainda está fechada para ' + esc(pri) + '. Para a gravação aparecer na área do cliente, abra Sessões em <a href="#/clientes/' + s.perfil_id + '/cliente-ve">O que o cliente vê</a>.</div>') +
      '<p class="k-mini" style="margin:10px 0 0">Liberar não dá acesso ao seu Drive, só a esta gravação. Quem receber o endereço do vídeo também consegue abrir. Tire o acesso quando não precisar mais.</p>',
      botoes: [{ txt: "Fechar", cls: "sec" }] });
    const lista = j.q("[data-lista]");
    const pronto = function () { lista.querySelectorAll("[data-lib]").forEach(function (b) { b.disabled = false; }); };
    const pinta = function () { lista.innerHTML = l.map(function (g, i) { return cartao(g, l.length > 1 ? n + "." + (i + 1) : n); }).join(""); };
    pinta(); preparar().then(pronto, function () { C.toast("Não consegui carregar o Google. Feche e tente de novo.", true); });
    lista.addEventListener("click", async function (e) {
      const b = e.target.closest("[data-lib]"); if (!b || b.disabled) return;
      const g = l.find(function (x) { return x.id === b.closest("[data-g]").dataset.g; }), abrir = b.dataset.lib === "1"; b.disabled = true;
      const salva = async function (m) { const r = await supa().from("terapia_gravacoes").update(m).eq("id", g.id).select("id"); if (r.error || !(r.data || []).length) throw new Error("Não consegui salvar no site."); Object.assign(g, m); };
      try {
        /* a janela do Google precisa abrir no toque: antes de qualquer outra espera */
        if (!conta.ligada()) await conta._pedir(true);
        const tk = await conta.token();
        if (abrir) {
          await salva({ drive_aberto: true });   /* marca antes: se algo falhar no meio, o botão Tirar o acesso aparece */
          await SessaoDrive.liberar(tk, g.drive_id); await salva({ liberado: true });
          C.toast("Liberado para " + pri + ".");
        } else {
          await salva({ liberado: false });      /* some da área do cliente primeiro */
          await SessaoDrive.fechar(tk, g.drive_id); await salva({ drive_aberto: false });
          C.toast("Acesso fechado. Agora só você vê.");
        }
      } catch (x) { C.toast((abrir ? "Não consegui liberar: " : "O link pode continuar aberto. Tente de novo: ") + ((x && x.message) || "erro desconhecido"), true); }
      pinta(); pronto(); if (!/^#\/sessao\//.test(location.hash)) { C.mesmaTela = true; C.render(); }
    });
  };
  document.addEventListener("click", function (e) { const b = e.target.closest("[data-gravacao]"); if (b) C.verGravacao(b.dataset.gravacao); });
})();
