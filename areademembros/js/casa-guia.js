/* Casa da terapeuta: orientação guiada. Passa pelas telas da Minha Clínica destacando uma parte de cada vez. */
(function (C) {
  const $ = function (s) { return document.querySelector(s); };
  const esc = C.esc;
  const CHAVE = "casa_guia_visto";
  const cel = function () { return window.matchMedia("(max-width:860px)").matches; };
  const cartao = function (titulo) { return Array.prototype.find.call(document.querySelectorAll("#corpo section.t-cartao"), function (s) { const h = s.querySelector("h3"); return h && h.textContent.trim() === titulo; }) || null; };
  const perto = function (sel, de) { const e = $(sel); return e ? (de ? e.closest(de) : e) : null; };

  /* o cliente usado de exemplo: o ativo com mais sessões realizadas */
  function clienteExemplo() {
    const n = {}; (C.d.sessoes || []).forEach(function (s) { if (s.situacao === "realizada") n[s.perfil_id] = (n[s.perfil_id] || 0) + 1; });
    const l = (C.d.clientes || []).slice().sort(function (a, b) { return (n[b.id] || 0) - (n[a.id] || 0); });
    const ativo = l.find(function (c) { const f = C.d.fichas && C.d.fichas[c.id]; return !f || f.situacao === "ativo"; });
    return (ativo || l[0] || {}).id || null;
  }

  /* versão nova (mapa-terapia-2) */
  function passos2(id, nome) {
    return [
      { rota: "#/inicio", alvo: function () { return cel() ? $("#barra") : $("#menu"); }, fixo: true, titulo: "Bem-vindo à sua Minha Clínica",
        texto: cel() ? "Use a barra de baixo para ir de uma parte a outra. O botão dourado do meio é o “+ Sessão”: agenda ou registra em qualquer tela. Em “Mais” ficam Testes, Financeiro, DRE e Ajustes." : "O menu tem três partes: Início (o seu dia), Atender (agenda, clientes e testes) e Dinheiro (financeiro e DRE). Os números mostram o que pede a sua atenção." },
      { rota: "#/inicio", alvo: function () { return $("#corpo .t-kpis"); }, titulo: "O seu dia em números",
        texto: "As sessões de hoje, quantos horários da semana já estão ocupados, quanto falta receber e quanto já entrou no mês. Tudo sai das sessões que você registra." },
      { rota: "#/inicio", alvo: function () { return cartao("Hoje"); }, titulo: "A linha do seu dia",
        texto: "A linha vermelha é agora. Sessão que já começou ganha o botão “Registrar”; os horários livres aparecem tracejados: um toque e você agenda." },
      { rota: "#/inicio", alvo: function () { return cartao("Pede a sua atenção"); }, titulo: "O que pede a sua atenção",
        texto: "Vermelho: sessão sem registro ou ação atrasada. Amarelo: anamnese nova ou cobrança parada. Azul: teste terminado. Cada linha leva direto ao lugar certo." },
      { rota: "#/inicio", alvo: function () { return cel() ? $("#barra .k-barra-mais") : $("#corpo .k-cab [data-mais-sessao]"); }, fixo: cel(), titulo: "+ Sessão: um botão para tudo",
        texto: "Se uma sessão de hoje já começou, ele abre para registrar. Senão, abre para agendar. No alto da janela você troca entre Agendar e Registrar." },
      { rota: "#/agenda", alvo: function () { return perto("#corpo .k-sem-caixa", ".t-cartao") || perto("#corpo .k-tira") ; }, titulo: "A agenda",
        texto: cel() ? "O dia, com a semana em cima. Troque para Semana ou Mês no alto." : "A semana inteira com os horários livres tracejados. Toque num horário livre para agendar, ou numa sessão para registrar ou remarcar. Dia e Mês ficam no alto." },
      { rota: "#/clientes", alvo: function () { return $("#corpo .k-cards") || $("#corpo .k-filtros"); }, titulo: "Os seus clientes",
        texto: "O anel em volta das iniciais é o quanto das ações combinadas já foi feito; a linha é o humor ao sair das últimas sessões. Os selos mostram o que está pendente." },
      { cliente: true, rota: "#/clientes/{id}/visao", alvo: function () { return $("#corpo .k-heroi"); }, titulo: "A ficha de " + nome,
        texto: "Daqui você vê como " + nome + " enxerga a área dela, chama no WhatsApp e usa o “+ Sessão” só para ela. No ⋯: teste, convite e situação." },
      { cliente: true, rota: "#/clientes/{id}/visao", alvo: function () { return $("#corpo .k-abas"); }, titulo: "Quatro abas",
        texto: "Visão geral (os números e os gráficos), Linha do tempo (tudo o que aconteceu), Plano (áreas da vida e ações) e Sobre (cadastro, anamnese e financeiro)." },
      { cliente: true, rota: "#/clientes/{id}/plano", alvo: function () { return perto("#fCorpo .k-kan", ".t-cartao"); }, titulo: "O plano em quadro",
        texto: "As ações em três colunas: a fazer, fazendo e feito. Arraste o cartão ou use ‹ ›. A tarefa de cada sessão pode entrar aqui sozinha." },
      { cliente: true, rota: "#/clientes/{id}/cliente-ve", alvo: function () { return perto("#fCorpo .k-ver", ".t-cartao"); }, titulo: "Você decide o que o cliente vê",
        texto: "Ligue, parte por parte, o que aparece na área do cliente e o que ele pode editar. Notas privadas e financeiro nunca aparecem para ele." },
      { rota: "#/testes/trazer", alvo: function () { return $("#tCorpo .k-lista") || $("#tCorpo .t-vazio"); }, titulo: "Do teste para a clínica",
        texto: "Quem respondeu o seu teste e ainda não é seu cliente aparece aqui. Um toque e a pessoa vira cliente." },
      { rota: "#/financeiro/a-receber", alvo: function () { return $("#corpo .t-kpis"); }, titulo: "O financeiro",
        texto: "A receber, recebido e a DRE saem das sessões que você registra. Marque “Recebi” e lembre o cliente pelo WhatsApp com a mensagem pronta." },
      { rota: null, alvo: null, titulo: "Pronto!",
        texto: "Esse é o caminho. Quando quiser rever, é só tocar em “Orientação guiada”" + (cel() ? ", em Mais." : ", no menu.") }
    ];
  }
  function passos() {
    const id = clienteExemplo(), nome = id ? C.primeiro((C.d.porId[id] || {}).nome) : "";
    const L = C.v2 ? passos2(id, nome) : [
      { rota: "#/inicio", alvo: function () { return cel() ? $("#barra") : $("#menu"); }, fixo: true, titulo: "Bem-vindo à sua Minha Clínica",
        texto: cel() ? "Aqui fica o seu consultório inteiro. Use a barra de baixo para ir de uma parte a outra. Em “Mais” ficam o financeiro e os ajustes." : "Aqui fica o seu consultório inteiro: clientes, agenda, testes, financeiro e ajustes. Use este menu para ir de uma parte a outra." },
      { rota: "#/inicio", alvo: function () { return $("#corpo .t-kpis"); }, titulo: "O seu dia em números",
        texto: "Sessões de hoje, clientes ativos, quanto falta receber e quanto já entrou no mês. Tudo é calculado sozinho a partir das sessões." },
      { rota: "#/inicio", alvo: function () { return cartao("Pede a sua atenção"); }, titulo: "O que pede a sua atenção",
        texto: "Sessão que já passou e não foi registrada, anamnese que o cliente acabou de responder e ação com prazo vencido. Você resolve direto daqui." },
      { rota: "#/inicio", alvo: function () { return $("#corpo .k-cab .k-dir"); }, titulo: "Agendar e cadastrar",
        texto: "Agende uma sessão (uma vez ou repetindo toda semana) e cadastre um cliente novo só com nome, e-mail e WhatsApp." },
      { rota: "#/clientes", alvo: function () { return $("#corpo .k-filtros"); }, titulo: "Os seus clientes",
        texto: "Busque pelo nome, e-mail ou WhatsApp e filtre por ativos, quem pede atenção, pausados ou encerrados. Só você vê os seus clientes." },
      { cliente: true, rota: "#/clientes/{id}", alvo: function () { return $("#corpo .t-cab"); }, titulo: "A ficha de " + nome,
        texto: "Cada cliente tem uma ficha. Daqui você registra a sessão, chama no WhatsApp e, no ⋯, agenda sessão ou teste, manda o convite e muda a situação." },
      { cliente: true, rota: "#/clientes/{id}", alvo: function () { return $("#corpo .t-abas"); }, titulo: "Tudo do processo, em abas",
        texto: "Anamnese, áreas e ações, sessões, testes, evolução, o que o cliente vê, cadastro e financeiro. Nada se perde entre uma sessão e outra." },
      { cliente: true, rota: "#/clientes/{id}", alvo: function () { return $("#fCorpo .t-kpis"); }, titulo: "O resumo do processo",
        texto: "Quantas sessões, quantas ações foram cumpridas, a média das áreas de vida (e quanto subiu desde o início) e o humor na última sessão." },
      { cliente: true, rota: "#/clientes/{id}", alvo: function () { return perto("#fCorpo .k-roda", ".t-cartao") || perto("#fCorpo .t-grade2 .t-cartao"); }, titulo: "A roda da vida",
        texto: "A linha tracejada é como " + nome + " chegou; a dourada é como está agora. É o jeito mais simples de mostrar ao cliente o quanto ele andou." },
      { cliente: true, rota: "#/clientes/{id}/areas", alvo: function () { return perto("#fCorpo [data-nota-area]", "section.t-cartao") || perto("#fCorpo .k-filtros"); }, titulo: "Áreas e ações",
        texto: "Para cada área: uma nota de 0 a 10, a meta e as ações combinadas, com prazo. Ação feita ganha ✓; ação atrasada fica em vermelho e aparece no Início." },
      { cliente: true, rota: "#/clientes/{id}/sessoes", alvo: function () { return perto("#fCorpo .t-tempo .t-ses") || perto("#fCorpo .t-vazio"); }, titulo: "O registro de cada sessão",
        texto: "Tema, resumo para o cliente, tarefa, humor antes e depois e uma nota privada. 🔒 A nota privada é só sua: o cliente nunca vê." },
      { cliente: true, rota: "#/clientes/{id}/cliente-ve", alvo: function () { return perto("#fCorpo .k-ver", ".t-cartao"); }, titulo: "Você decide o que o cliente vê",
        texto: "Ligue, parte por parte, o que aparece na área do cliente e o que ele pode editar. Notas privadas e financeiro nunca aparecem para ele." },
      { rota: "#/agenda", alvo: function () { return perto("#corpo .k-mes", ".t-cartao"); }, titulo: "A agenda",
        texto: "O mês inteiro de relance. Toque num dia para ver as sessões dele, registrar ou agendar." },
      { rota: "#/testes/trazer", alvo: function () { return $("#tCorpo .k-lista") || $("#tCorpo .t-vazio"); }, titulo: "Do teste para a clínica",
        texto: "Quem respondeu o seu teste e ainda não é seu cliente aparece aqui, com a trava mais forte e o que escreveu. Um toque e a pessoa vira cliente." },
      { rota: "#/financeiro/a-receber", alvo: function () { return $("#corpo .t-kpis"); }, titulo: "O financeiro",
        texto: "A receber, recebido e a DRE saem das sessões que você registra. Marque “Recebi” e lembre o cliente pelo WhatsApp com a mensagem pronta." },
      { rota: "#/ajustes/anamnese", alvo: function () { return perto("#corpo .k-modelo", ".t-cartao") || perto("#corpo section.t-cartao"); }, titulo: "Do seu jeito",
        texto: "Em Ajustes você define o valor da sessão, os horários, o texto do convite e as perguntas da anamnese que o cliente responde na área dele." },
      { rota: null, alvo: null, titulo: "Pronto!",
        texto: "Esse é o caminho. Quando quiser rever, é só tocar em “🧭 Orientação guiada”" + (cel() ? ", em Mais." : ", no menu.") }
    ];
    return L.filter(function (p) { return !p.cliente || id; }).map(function (p) { return Object.assign({}, p, { rota: p.rota && p.rota.replace("{id}", id) }); });
  }

  /* peças na tela */
  let bloq, foco, dica, btn, L = [], i = 0, alvo = null, ativo = false, quadro = 0;
  function montar() {
    if (foco) return;
    bloq = document.createElement("div"); bloq.className = "k-guia-bloq"; bloq.hidden = true;
    foco = document.createElement("div"); foco.className = "k-guia-foco"; foco.hidden = true;
    dica = document.createElement("div"); dica.className = "t-dica k-guia-dica"; dica.setAttribute("role", "dialog"); dica.setAttribute("aria-live", "polite"); dica.setAttribute("aria-label", "Orientação guiada");
    document.body.appendChild(bloq); document.body.appendChild(foco); document.body.appendChild(dica);
    dica.addEventListener("click", function (e) {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.a === "p") proximo(); else if (b.dataset.a === "v") voltar(); else fechar();
    });
    window.addEventListener("scroll", agendarPos, { passive: true });
    window.addEventListener("resize", agendarPos);
  }
  function agendarPos() { if (!ativo) return; cancelAnimationFrame(quadro); quadro = requestAnimationFrame(posicionar); }
  function posicionar() {
    const vh = window.innerHeight, vw = window.innerWidth, p = L[i];
    if (alvo && !document.body.contains(alvo) && p && p.alvo) { alvo = p.alvo(); if (alvo) rolarAte(alvo, p.fixo); }   /* a tela foi redesenhada: acha o trecho de novo */
    if (!alvo || !document.body.contains(alvo)) {
      foco.classList.add("sem"); foco.style.cssText = "top:50%;left:50%;width:0;height:0";
      dica.classList.remove("topo"); dica.classList.add("meio"); return;
    }
    const r = alvo.getBoundingClientRect(), pad = 6, m = 12, h = dica.offsetHeight;
    let t = Math.max(r.top - pad, 4), b = Math.min(r.bottom + pad, vh - 4);
    const l = Math.max(r.left - pad, 4), d = Math.min(r.right + pad, vw - 4);
    foco.classList.remove("sem"); dica.classList.remove("meio");
    /* o cartão vai para cima ou para baixo, onde deixar mais do trecho à vista; o destaque para antes do cartão */
    const dr = dica.getBoundingClientRect(), cruza = !(dr.right <= l || dr.left >= d);
    if (cruza) {
      const visBaixo = Math.min(b, vh - m - h - 8) - t, visTopo = b - Math.max(t, m + h + 8), topo = visBaixo < Math.min(140, b - t) && visTopo > visBaixo;   /* de preferência embaixo, para o começo do trecho ficar à vista */
      dica.classList.toggle("topo", topo);
      if (topo) t = Math.max(t, m + h + 8); else b = Math.min(b, vh - m - h - 8);
      if (b < t + 24) b = t + 24;
    } else dica.classList.remove("topo");
    foco.style.cssText = "top:" + t + "px;left:" + l + "px;width:" + Math.max(0, d - l) + "px;height:" + Math.max(0, b - t) + "px";
  }
  function rolarAte(el, fixo) {
    if (fixo) return;
    const r = el.getBoundingClientRect(), topo = cel() ? 70 : 24;
    window.scrollTo(0, Math.max(0, window.scrollY + r.top - topo));
  }
  function esperar(achar, ms) {
    return new Promise(function (ok) {
      const fim = Date.now() + ms;
      (function olhar() { const el = achar ? achar() : null; if (el || !achar || Date.now() > fim) return ok(el); setTimeout(olhar, 120); })();
    });
  }
  /* troca a tela e só segue depois que a nova foi desenhada (senão o passo acharia um trecho da tela anterior) */
  function trocarTela(rota) {
    return new Promise(function (ok) {
      let feito = false;
      const fim = function () { if (feito) return; feito = true; window.removeEventListener("hashchange", aoTrocar); setTimeout(ok, 40); };
      const aoTrocar = function () { fim(); };
      window.addEventListener("hashchange", aoTrocar);
      setTimeout(fim, 1500);
      location.hash = rota;
    });
  }
  async function mostrar(n, dir) {
    i = n; const p = L[i];
    dica.innerHTML = '<h3>' + esc(p.titulo) + '</h3><p class="k-mini" style="margin:0">Um instante…</p>';
    if (p.rota && location.hash !== p.rota) await trocarTela(p.rota);
    const el = await esperar(p.alvo, 6000);
    if (!ativo || i !== n) return;
    if (p.alvo && !el) { if (dir < 0 ? i > 0 : i < L.length - 1) return mostrar(i + (dir < 0 ? -1 : 1), dir); }
    alvo = el; if (el) rolarAte(el, p.fixo);
    dica.innerHTML = "<h3>" + esc(p.titulo) + "</h3><p>" + esc(p.texto) + '</p><div class="l"><span class="pg">' + (i + 1) + " de " + L.length + "</span><span>" +
      (i > 0 ? '<button type="button" class="v" data-a="v">Voltar</button> ' : "") + '<button type="button" data-a="p">' + (i < L.length - 1 ? "Próximo" : "Concluir") + '</button> <button type="button" class="x" data-a="x" aria-label="Fechar a orientação">✕</button></span></div>';
    posicionar(); setTimeout(posicionar, 250);
    const b = dica.querySelector('[data-a="p"]'); if (b) b.focus({ preventScroll: true });
  }
  function proximo() { if (i < L.length - 1) mostrar(i + 1, 1); else fechar(); }
  function voltar() { if (i > 0) mostrar(i - 1, -1); }
  function fechar() {
    ativo = false; alvo = null;
    bloq.hidden = true; foco.hidden = true; dica.classList.remove("ver", "topo", "meio");
    document.documentElement.classList.remove("k-guiando");
    try { localStorage.setItem(CHAVE, "1"); } catch (e) {}
    if (btn) btn.hidden = true;
  }
  C.guia = function () {
    if (!C.d || !C.d.clientes) return;
    montar(); L = passos(); ativo = true;
    const mv = $("#maisVeu"); if (mv) mv.hidden = true;
    document.querySelectorAll("#janelas .t-veu").forEach(function (v) { v.remove(); });
    bloq.hidden = false; foco.hidden = false; dica.classList.add("ver");
    document.documentElement.classList.add("k-guiando");
    if (btn) btn.hidden = true;
    mostrar(0, 1);
  };
  document.addEventListener("click", function (e) { if (e.target.closest("[data-guia]")) { e.preventDefault(); C.guia(); } });
  document.addEventListener("keydown", function (e) {
    if (!ativo) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); proximo(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); voltar(); }
  }, true);

  /* botão flutuante: pulsa até a primeira vez; depois a orientação fica no menu */
  C.botaoGuia = function () {
    let visto = false; try { visto = localStorage.getItem(CHAVE) === "1"; } catch (e) {}
    if (visto || btn) return;
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "t-guia pulsa k-guia-btn"; btn.setAttribute("data-guia", "");
    btn.innerHTML = '<span aria-hidden="true">🧭</span><span class="longo">Orientação guiada</span>';
    btn.setAttribute("aria-label", "Orientação guiada");
    document.body.appendChild(btn);
  };
})(window.Casa);
