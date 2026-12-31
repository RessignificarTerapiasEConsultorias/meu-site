/* Avisos da agenda, em qualquer página (agenda, painel, Clínica).
   Para quem atende: pedido de reunião (aceitar ou recusar), quem confirmou e quem ainda não confirmou.
   Para o cliente: a resposta do pedido e a reunião que falta confirmar. Depende de fuso.js e css/agenda-avisos.css.
   AgendaAvisos.montar(elemento, { depois: função, semConfirmar: true, base: "", selo: elemento }) */
window.AgendaAvisos = (function () {
  "use strict";
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const pri = function (n) { return esc(String(n || "").trim().split(/\s+/)[0]); };
  let el = null, op = {}, d = null, choques = {}, recusando = "", pedindo = false;
  const fuso = function () { return op.fuso ? op.fuso() : Fuso.local(); };
  function quando(iso) {
    const i = new Date(iso), f = fuso(), dia = Fuso.relogio(i, f).data, hoje = Fuso.relogio(new Date(), f).data, am = Fuso.relogio(new Date(Date.now() + 864e5), f).data;
    return "<b>" + (dia === hoje ? "hoje" : dia === am ? "amanhã" : esc(Fuso.texto(i, f, "dia").toLowerCase())) + ", às " + Fuso.hora(i, f) + "</b>";
  }
  const dur = function (m) { return m < 60 ? m + " minutos" : Math.floor(m / 60) + (m < 120 ? " hora" : " horas") + (m % 60 ? " e " + m % 60 + " minutos" : ""); };
  const caixa = function (cls, texto, extra, botoes) { return '<section class="av ' + cls + '"><div class="av-t"><p>' + texto + "</p>" + (extra || "") + '</div><div class="av-b">' + botoes + "</div></section>"; };
  const b = function (acao, id, txt, sec) { return '<button type="button" class="av-btn' + (sec ? " sec" : "") + '" data-av="' + acao + '" data-id="' + id + '">' + txt + "</button>"; };
  function desenhar() {
    if (!d || !d.ok) { el.hidden = true; return; }
    const h = d.pedidos.map(function (p) {
      const area = '<a class="av-btn sec" href="' + (op.base || "") + "minha-clinica.html#/clientes/" + esc(p.perfil_id) + '">Área de ' + pri(p.nome) + "</a>";
      return caixa("pede", pri(p.nome) + " pediu uma reunião para " + quando(p.inicio) + ".", "<small>" + dur(p.duracao_min) + (p.assunto ? " · " + esc(p.assunto) : "") + "</small>" + (choques[p.id] ? '<small class="av-ruim">Nesse horário você já tem: ' + esc(choques[p.id]) + "</small>" : "") +
        (recusando === p.id ? '<label class="av-c"><span>Recado para ' + pri(p.nome) + ' (opcional)</span><input id="avRec" maxlength="300" placeholder="Ex.: pode ser na quinta, às 10h?"></label>' : ""),
        recusando === p.id ? b("recusar", p.id, "Recusar e avisar") + b("voltar", p.id, "Voltar", 1) : b("aceitar", p.id, "Aceitar") + b("recusa", p.id, "Recusar", 1) + area);
    }).concat(d.confirmaram.map(function (s) { return caixa("sim", "✓ " + pri(s.nome) + " confirmou a reunião de " + quando(s.inicio) + ".", "", b("confirmou", s.id, "Entendi", 1)); }),
      d.nao_confirmaram.map(function (s) { return caixa("nao", pri(s.nome) + " ainda não confirmou a reunião de " + quando(s.inicio) + ".", "<small>A reunião continua marcada.</small>", b("nao", s.id, "Entendi", 1)); }),
      d.respostas.map(function (r) { return caixa(r.aceito ? "sim" : "nao", r.aceito ? "✓ A sua reunião de " + quando(r.inicio) + " foi aceita. Já está na sua agenda." : "O pedido de reunião para " + quando(r.inicio) + " não pôde ser aceito.", r.recado ? "<small>" + esc(r.recado) + "</small>" : "", b("resposta", r.id, "Entendi", 1)); }),
      op.semConfirmar ? [] : d.confirmar.slice(0, 1).map(function (s) { return caixa("pede", "Você tem uma reunião " + quando(s.inicio) + ". Pode confirmar?", "", b("confirmar", s.id, "Confirmar")); })).join("");
    if (el._h !== h) { const v = document.getElementById("avRec"), t = v ? v.value : ""; el.innerHTML = h; el._h = h; const n = document.getElementById("avRec"); if (n && t) n.value = t; }
    el.hidden = !h;
    if (op.selo) { const n = d.pedidos.length + d.confirmaram.length; op.selo.textContent = n || ""; op.selo.hidden = !n; }
  }
  async function carregar() {
    if (pedindo) return; pedindo = true;
    try {
      const r = await supa().rpc("agenda_avisos"); if (!r.error && r.data) d = r.data;
      desenhar();
      /* o horário pedido bate com alguma coisa? */
      for (const p of (d && d.pedidos || []).slice(0, 5)) {
        if (p.id in choques) continue;
        const a = Date.parse(p.inicio), z = a + p.duracao_min * 6e4, dia = Fuso.relogio(new Date(a), fuso()).data, l = await supa().rpc("agenda_lista", { p_de: dia, p_ate: dia });
        if (l.error || !l.data || !l.data.ok) continue;
        const s = (l.data.sessoes || []).find(function (x) { const i = Date.parse(x.inicio); return x.situacao === "agendada" && i < z && i + x.duracao_min * 6e4 > a; }), c = (l.data.compromissos || []).find(function (x) { return x.inicio && Date.parse(x.inicio) < z && Date.parse(x.fim) > a; });
        choques[p.id] = s ? "reunião com " + s.com : c ? c.titulo : "";
      }
      desenhar();
    } catch (e) { /* tenta de novo na próxima volta */ } finally { pedindo = false; }
  }
  const diz = function (t, ruim) { if (window.Casa && Casa.toast) Casa.toast(t, ruim); else if (typeof window.aviso === "function") window.aviso(t, ruim); };
  async function clicar(e) {
    const x = e.target.closest("[data-av]"); if (!x) return; const q = x.dataset.av, id = x.dataset.id;
    if (q === "recusa" || q === "voltar") { recusando = q === "recusa" ? id : ""; desenhar(); const c = document.getElementById("avRec"); if (c) c.focus(); return; }
    x.disabled = true; let r, msg = "";
    if (q === "aceitar" || q === "recusar") {
      const p = d.pedidos.find(function (k) { return k.id === id; }); let valor = null;
      if (q === "aceitar") { const l = await supa().rpc("terapia_pacientes_lista"), c = (Array.isArray(l.data) ? l.data : []).find(function (k) { return k.id === p.perfil_id; }); valor = c && c.valor != null ? c.valor : null; }
      r = await responder(id, q === "aceitar", q === "recusar" ? document.getElementById("avRec").value.trim() : null, valor);
      msg = q === "aceitar" ? "Marcada nas duas agendas, com a sala pronta." : "Pedido recusado. " + String(p.nome).split(" ")[0] + " vai ver a resposta.";
    } else if (q === "confirmar") { r = await supa().rpc("agenda_confirmar", { p_sessao: id }); msg = "Confirmada. Obrigado por avisar."; }
    else r = await supa().rpc("agenda_aviso_visto", { p_tipo: q, p_id: id });
    if (r.error || !r.data || !r.data.ok) { x.disabled = false; diz(r.data && r.data.erro === "passou" ? "Esse horário já passou. Recuse e combine outro." : r.data && r.data.erro === "respondido" ? "Esse pedido já foi respondido." : "Não consegui. Tente de novo.", true); return carregar(); }
    recusando = ""; if (msg) diz(msg); await carregar(); if (msg && op.depois) op.depois();
  }
  function responder(id, sim, recado, valor) { return supa().rpc("agenda_pedido_responder", { p_id: id, p_aceitar: sim, p_recado: recado || null, p_valor: valor == null ? null : valor }); }
  function montar(alvo, opcoes) {
    el = alvo; op = opcoes || {}; if (!el || !window.Fuso) return; el.classList.add("avs"); el.setAttribute("aria-live", "polite"); el.addEventListener("click", clicar); carregar();
    setInterval(function () { if (!document.hidden) carregar(); }, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) carregar(); });
  }
  return { montar: montar, atualizar: function () { if (el) return carregar(); }, responder: responder };
})();
