/* Cartão “Sua próxima sessão” na área da cliente.
   Mostra a sessão no horário do aparelho dela (quem está na Suécia vê a hora da Suécia), com o horário de quem atende ao lado
   quando os relógios são diferentes. O botão de entrar abre 15 minutos antes, e ela pode confirmar a presença
   (quem atende é avisado). Também grava o fuso do aparelho, para quem atende ver o horário dela na hora de agendar. Depende de js/fuso.js. */
window.ProximaSessao = (function () {
  "use strict";
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const AREA = "https://ressignificarterapiaseconsultorias.com/areademembros/";
  let el = null, tema = "tera", dados = null, relogio = null, ultima = 0, agoraFn = function () { return new Date(); };

  async function buscar() {
    ultima = Date.now();
    try { const r = await supa().rpc("paciente_proxima_sessao"); return r.error || !r.data || !r.data.ok ? null : r.data; } catch (e) { return null; }
  }
  const botao = function (extra) { return tema === "area" ? "btn auto" + (extra ? " contorno" : "") : "t-btn" + (extra ? " sec" : ""); };
  function evento(s, ini, meu) {
    const quem = (dados.reuniao ? "Reunião" : "Sessão") + (dados.terapeuta ? " com " + dados.terapeuta : dados.reuniao ? "" : " de terapia");
    return { id: s.id, titulo: quem, inicio: ini, minutos: s.duracao_min || 50, detalhes: "Para entrar, abra a sua área 15 minutos antes: " + AREA, fuso: meu };
  }

  function desenhar() {
    const meu = Fuso.local(), agora = agoraFn(), lista = dados.sessoes || [], s = lista[0];
    if (!s) { el.hidden = true; return; }
    const ini = s.inicio ? new Date(s.inicio) : null, dur = s.duracao_min || 50, quem = dados.terapeuta || "";
    let h = '<div class="ps-cab">' + (tema === "area" ? '<h2 class="ps-olho">Sua próxima sessão</h2>' : '<span class="t-selo ve">Sua próxima sessão</span>');
    if (ini) {
      const emCurso = agora >= ini && agora.getTime() <= ini.getTime() + dur * 60000;
      h += '<span class="ps-falta' + (emCurso ? " agora" : "") + '">' + (emCurso ? "acontecendo agora" : esc(Fuso.falta(ini, meu, agora))) + "</span></div>";
      const outroRelogio = Fuso.valido(s.fuso) && !Fuso.mesmaHora(s.fuso, meu, ini);
      const diaLa = outroRelogio && Fuso.relogio(ini, s.fuso).data !== Fuso.relogio(ini, meu).data ? Fuso.texto(ini, s.fuso, "curto").toLowerCase() + ", " : "";
      h += '<div class="ps-corpo"><div><p class="ps-dia">' + esc(Fuso.texto(ini, meu, "dia")) + '</p><p class="ps-hora">' + Fuso.hora(ini, meu) + "</p>" +
        '<p class="ps-fuso">' + (outroRelogio ? "No seu horário, o " : "No ") + esc(Fuso.apelido(meu, ini)) + "</p></div>" +
        '<div class="ps-lado"><p class="ps-com">' + (quem ? "Com " + esc(quem) + " · " : "") + dur + " minutos</p>" +
        (outroRelogio ? '<p class="ps-la">' + (quem ? "Para " + esc(quem) + ": " : "") + esc(diaLa) + Fuso.hora(ini, s.fuso) + ", no " + esc(Fuso.apelido(s.fuso, ini)) + "</p>" : "") + "</div></div>";
      const ev = evento(s, ini, meu), nome = dados.reuniao ? "reunião" : "sessão";
      let entrar, nota;
      if (s.link && /^https:\/\//.test(s.link)) { entrar = '<a class="' + botao() + '" href="' + esc(s.link) + '" target="_blank" rel="noopener">Entrar na ' + nome + "</a>"; nota = "A chamada abre em outra aba."; }
      else if (s.tem_link) { entrar = '<span class="' + botao() + '" aria-disabled="true">Entrar na ' + nome + "</span>"; nota = "O botão de entrar abre 15 minutos antes do horário."; }
      else { entrar = ""; nota = (quem ? esc(quem) : "Quem atende você") + " envia o endereço da chamada perto do horário."; }
      h += '<div class="ps-acoes">' + entrar + (s.confirmou === false && !emCurso ? '<button type="button" class="' + botao(true) + ' ps-ok" data-ps-ok>Confirmar a ' + nome + "</button>" : "") + '<a class="' + botao(true) + '" href="' + esc(Fuso.google(ev)) + '" target="_blank" rel="noopener">Pôr na Agenda Google</a>' +
        '<button type="button" class="' + botao(true) + '" data-ps-ics>Outra agenda</button></div>' + (s.confirmou ? '<p class="ps-nota ps-sim">✓ Você confirmou esta ' + nome + ".</p>" : "") + '<p class="ps-nota">' + nota + "</p>";
    } else {
      h += "</div>" + '<div class="ps-corpo"><div><p class="ps-dia">' + esc(Fuso.texto(new Date(s.data + "T12:00:00Z"), "UTC", "dia")) + '</p><p class="ps-fuso">Horário a combinar' + (quem ? " com " + esc(quem) : "") + ".</p></div></div>";
    }
    const depois = lista.slice(1).filter(function (x) { return x.inicio; }).slice(0, 3).map(function (x) { const i = new Date(x.inicio); return "<b>" + esc(Fuso.texto(i, meu, "curto")) + "</b> às " + Fuso.hora(i, meu); });
    if (depois.length) h += '<p class="ps-depois">Depois desta: ' + depois.join(" · ") + "</p>";
    if (el._html !== h) { el.innerHTML = h; el._html = h; }
    el.hidden = false;
  }

  async function tique() {
    const s = dados && dados.sessoes && dados.sessoes[0]; if (!s) return;
    const ini = s.inicio ? new Date(s.inicio).getTime() : 0, agora = agoraFn().getTime();
    /* perto da hora e ainda sem o endereço (quem atende pode abrir a sala só na hora), ou a sessão já acabou: busca de novo (no máximo uma vez por minuto) */
    const acaba = ini + ((s.duracao_min || 50) + 30) * 60000;
    if (ini && Date.now() - ultima > 55000 && ((!s.link && ini - agora < 16 * 60000 && agora <= acaba) || agora > acaba)) {
      const n = await buscar(); if (n) dados = n;
    }
    desenhar();
  }

  async function montar(alvo, opcoes) {
    el = alvo; tema = (opcoes && opcoes.tema) || "tera"; if (opcoes && opcoes.agora) agoraFn = opcoes.agora;
    if (!el || !window.Fuso || typeof supa !== "function") return false;
    el.classList.add("ps", "ps-" + tema);
    dados = await buscar();
    if (!dados || !dados.terapia) { el.hidden = true; return false; }
    const meu = Fuso.local();
    if (dados.fuso_aparelho !== meu) { try { supa().rpc("paciente_fuso_registrar", { p_fuso: meu }).then(function () {}, function () {}); } catch (e) {} }
    if (!(dados.sessoes || []).length) { el.hidden = true; return false; }
    desenhar();
    el.addEventListener("click", async function (e) {
      const ok = e.target.closest("[data-ps-ok]");
      if (ok) {
        const s0 = dados.sessoes[0]; ok.disabled = true; ok.textContent = "Confirmando…";
        let r = null; try { r = await supa().rpc("agenda_confirmar", { p_sessao: s0.id }); } catch (er) {}
        if (r && !r.error && r.data && r.data.ok) s0.confirmou = true; else { ok.disabled = false; ok.textContent = "Não consegui. Toque de novo"; return; }
        return desenhar();
      }
      if (!e.target.closest("[data-ps-ics]")) return;
      const s = dados.sessoes[0]; if (!s || !s.inicio) return;
      const blob = new Blob([Fuso.ics(evento(s, new Date(s.inicio), Fuso.local()))], { type: "text/calendar;charset=utf-8" }), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "sessao.ics"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    });
    clearInterval(relogio); relogio = setInterval(tique, 30000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) tique(); });
    return true;
  }
  return { montar: montar };
})();
