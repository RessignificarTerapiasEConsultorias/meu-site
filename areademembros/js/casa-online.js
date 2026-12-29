/* Minha Clínica · Sessão online na página do cliente: tudo num quadro só, em qualquer aba da ficha.
   O dia e a hora, o link da chamada à vista, copiar, mandar pelo WhatsApp e entrar. Sem passar por menus.
   A sala do site (só o master, por enquanto) é criada aqui mesmo e guardada na sessão; quem usa Meet ou Zoom cola o endereço.
   Depende de casa-sessao.js (C.salaSite: a função da sala) e de casa-fuso.js. */
(function (C) {
  "use strict";
  if (!C) return;
  const esc = C.esc;
  const FOLGA = 60 * 60000, HORA = 3600000, MAX_H = 72;
  let salas = null, salasEm = 0, salasErro = false;   /* salas abertas, conferidas há pouco */
  const caixa = function () { return document.getElementById("kOnline"); };
  const dur = function (s) { return Number(s.duracao_min) || Number(C.d.ajustes && C.d.ajustes.duracao_min) || 50; };
  const inicio = function (s) { try { const d = s.hora && C.inicioDe ? C.inicioDe(s) : null; return d && !isNaN(d.getTime()) ? d.getTime() : null; } catch (e) { return null; } };
  /* a sessão do quadro: a próxima que ainda não terminou (com uma hora de folga). Sem hora, vale até o fim do dia */
  const sessaoDe = function (pid) {
    const a = Date.now();
    return C.d.sessoes.filter(function (s) {
      if (s.perfil_id !== pid || s.situacao !== "agendada") return false;
      const i = inicio(s); return i === null ? s.data >= C.hoje : i + dur(s) * 60000 + FOLGA > a;
    }).sort(function (x, y) { const k = function (s) { return s.data + (s.hora ? C.hora(s.hora) : "00:00"); }; return k(x) < k(y) ? -1 : 1; })[0] || null;
  };
  /* quantas horas o link precisa durar: até 3 horas depois da sessão. null = longe demais para criar agora */
  const horasPara = function (s) {
    const i = inicio(s), fim = i === null ? (s.data === C.hoje ? Date.now() + 9 * HORA : new Date(s.data + "T23:59:00").getTime()) : i + dur(s) * 60000 + 3 * HORA;
    const h = Math.max(6, Math.ceil((fim - Date.now()) / HORA)); return h > MAX_H ? null : h;
  };
  const vale = function (iso) {
    const d = new Date(iso); if (!iso || isNaN(d)) return "";
    const dia = d.toDateString() === new Date().toDateString() ? "hoje" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return dia + ", às " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  };
  const linkDe = function (s) { return String(s.link_chamada || (C.d.ajustes && C.d.ajustes.link_chamada) || ""); };

  C.quadroOnline = function (pid) { return C.salaSite && C.temFuso ? '<section class="t-cartao k-online" id="kOnline" data-pid="' + esc(pid) + '" aria-label="Sessão online"></section>' : ""; };

  function pintar() {
    const x = caixa(); if (!x) return;
    const pid = x.dataset.pid, c = C.d.porId[pid]; if (!c) return;
    const s = sessaoDe(pid), pri = esc(C.primeiro(c.nome)), M = C.podeVideo;
    const topo = function (tit, sub) { return '<div class="k-on-topo"><span class="k-on-ic">' + C.ic("sessao") + "</span><div><h2>Sessão online</h2><p>" + tit + (sub ? " · " + sub : "") + "</p></div></div>"; };
    if (!s) {
      x.dataset.sid = "";
      x.innerHTML = topo(pri + " não tem sessão marcada") + '<div class="k-on-acs">' + (M ? '<button class="t-btn" type="button" data-on="agora">Criar para agora e gerar o link</button>' : "") + '<button class="t-btn sec" type="button" data-on="agendar">Agendar sessão</button></div>';
      return;
    }
    x.dataset.sid = s.id;
    const link = linkDe(s), cod = C.salaSite.codigo(link), sala = cod && salas ? salas.find(function (k) { return k.codigo === cod; }) : null;
    const vencido = !!(cod && salas && !salasErro && !sala);
    let h = topo("<b>" + esc(C.quando(s)) + "</b>", s.hora ? (C.notaFuso ? C.notaFuso(s) : "") : "");
    if (!s.hora) h += '<div class="k-on-hora"><label for="kOnHora">Falta a hora. Sem ela, ' + pri + ' não vê o botão de entrar e a sessão não vai para o Google.</label><span><input type="time" id="kOnHora"><button class="t-btn sec mini" type="button" data-on="hora">Salvar a hora</button></span></div>';
    if (link && !vencido) {
      const msg = "Oi, " + C.primeiro(c.nome) + "! " + (cod ? "Para a nossa sessão por vídeo" + ", toque neste link e permita a câmera e o microfone: " : "O link da nossa sessão por vídeo é este: ") + link;
      h += '<label class="k-on-rot" for="kOnLink">Link para ' + pri + '</label><input class="k-on-link" id="kOnLink" readonly value="' + esc(link) + '">' +
        '<div class="k-on-acs">' + (cod ? '<a class="t-btn" href="#/sessao/' + s.id + '">Entrar na sala</a>' : '<a class="t-btn" target="_blank" rel="noopener" href="' + esc(link) + '">Abrir a chamada</a>') +
        '<button class="t-btn sec" type="button" data-on="copiar">Copiar link</button><a class="t-btn zap" target="_blank" rel="noopener" href="' + esc(C.zap(c.telefone, msg) || "https://wa.me/?text=" + encodeURIComponent(msg)) + '">Mandar no WhatsApp</a>' +
        (cod ? "" : '<button class="t-btn sec" type="button" data-on="colar">Trocar o link</button>') + "</div>" +
        '<p class="k-on-pe">' + (cod ? pri + " entra sem login." + (sala && sala.expira_em ? " O link vale até " + vale(sala.expira_em) + "." : salasErro ? " Não consegui conferir até quando o link vale." : "") : "Chamada por fora do site.") + "</p>";
    } else {
      const longe = M && horasPara(s) === null;
      if (vencido) h += '<p class="k-on-pe k-on-at">O link anterior venceu. Gere um novo.</p>';
      h += '<div class="k-on-acs">' + (M && !longe ? '<button class="t-btn" type="button" data-on="gerar">' + (vencido ? "Gerar link novo" : "Gerar o link da sala") + "</button>" : "") +
        '<button class="t-btn sec" type="button" data-on="colar">' + (M ? "Usar Meet ou Zoom" : "Pôr o link da chamada") + "</button></div>" +
        '<p class="k-on-pe">' + (longe ? "O link da sala do site pode ser gerado a partir de 2 dias antes." : M ? "O link aparece aqui, pronto para copiar ou mandar no WhatsApp." : "Cole o link do Meet ou do Zoom. " + pri + " vê o botão Entrar na sessão 15 minutos antes.") + "</p>";
    }
    x.innerHTML = h;
  }
  async function conferir() {
    if (!C.podeVideo || Date.now() - salasEm < 60000) return;
    const x = caixa(), s = x && sessaoDe(x.dataset.pid);
    if (!s || !C.salaSite.codigo(linkDe(s))) return;
    const r = await C.salaSite.pedir({ acao: "listar" });
    salasErro = !(r.ok && Array.isArray(r.salas)); if (!salasErro) { salas = r.salas; salasEm = Date.now(); }
    pintar();
  }
  C.ligarOnline = function () { if (!caixa()) return; pintar(); conferir(); };

  async function guardarLink(s, link) {
    const r = await supa().from("terapia_sessoes").update({ link_chamada: link }).eq("id", s.id);
    if (!r.error) s.link_chamada = link;
    return !r.error;
  }
  async function gerar(s) {
    const r = await C.salaSite.pedir({ acao: "criar", horas: horasPara(s) || MAX_H });
    if (!r.ok || !r.codigo) { C.toast(r.erro || "Não consegui abrir a sala. Tente de novo.", true); return; }
    if (!(await guardarLink(s, r.link))) { C.salaSite.pedir({ acao: "encerrar", codigo: r.codigo }); C.toast("Não consegui guardar o link na sessão. Tente de novo.", true); return; }
    C.salaSite.trocar(s.id, { codigo: r.codigo, link: r.link });
    salas = (salas || []).concat({ codigo: r.codigo, link: r.link, expira_em: r.expira_em }); salasErro = false;
    pintar(); C.toast("Link pronto.");
  }
  async function agora(pid) {
    const c = C.d.porId[pid], rel = Fuso.relogio(new Date(), C.fusoAgenda());
    if (!(await C.confirmar("Criar uma sessão agora?", "Eu marco uma sessão com " + esc(C.primeiro(c.nome)) + " para hoje, às " + rel.hora + ", e gero o link.", "Criar e gerar o link"))) return;
    const r = await supa().from("terapia_sessoes").insert({ perfil_id: pid, data: rel.data, hora: rel.hora, duracao_min: Number(C.d.ajustes && C.d.ajustes.duracao_min) || 50, situacao: "agendada", valor: c.valor == null ? null : c.valor, fuso: C.fusoAgenda() }).select("id").single();
    if (r.error || !r.data) { C.toast("Não consegui criar a sessão. Tente de novo.", true); return; }
    await C.atualizar();
    const s = C.d.sessoes.find(function (k) { return k.id === r.data.id; }); if (s) await gerar(s);
  }
  function colar(s) {
    const atual = s.link_chamada && !C.salaSite.codigo(s.link_chamada) ? s.link_chamada : "";
    C.janela({ titulo: "Link da chamada", corpo: C.linkCampo("kOnNovo", atual), botoes: [{ txt: "Salvar", acao: async function (j) {
      const lk = C.lerLink(j.q("#kOnNovo").value);
      if (!lk.ok) { C.toast("O endereço da videochamada precisa começar com https://", true); return; }
      if (!(await guardarLink(s, lk.valor))) { C.toast("Não consegui salvar o link. Tente de novo.", true); return; }
      C.salaSite.trocar(s.id, null); j.fechar(); pintar(); C.toast(lk.valor ? "Link salvo." : "Link retirado.");
    } }, { txt: "Cancelar", cls: "sec" }] });
  }
  document.addEventListener("click", async function (e) {
    const b = e.target.closest && e.target.closest("#kOnline [data-on]"); if (!b || b.classList.contains("carregando")) return;
    const x = caixa(), pid = x.dataset.pid, s = C.d.sessoes.find(function (k) { return k.id === x.dataset.sid; }), q = b.dataset.on;
    if (q === "agendar") return C.agendarSessao(pid);
    if (q === "colar") return s && colar(s);
    if (q === "copiar") {
      const campo = document.getElementById("kOnLink"); let ok = false;
      try { await navigator.clipboard.writeText(campo.value); ok = true; } catch (er) { campo.focus(); campo.select(); try { ok = document.execCommand("copy"); } catch (e2) {} }
      C.toast(ok ? "Link copiado." : "Não consegui copiar. Segure o dedo no link e copie.", !ok); return;
    }
    b.classList.add("carregando");
    try {
      if (q === "gerar" && s) await gerar(s);
      else if (q === "agora") await agora(pid);
      else if (q === "hora" && s) {
        const v = document.getElementById("kOnHora").value; if (!v) { C.toast("Escolha a hora.", true); return; }
        const certo = await C.conferirHorario(s.data, v); if (!certo) return;
        const r = await supa().from("terapia_sessoes").update({ hora: certo.hora, fuso: C.fusoAgenda() }).eq("id", s.id);
        if (r.error) { C.toast("Não consegui salvar a hora. Tente de novo.", true); return; }
        C.toast("Hora salva."); await C.atualizar();
      }
    } finally { b.classList.remove("carregando"); }
  });
})(window.Casa);
