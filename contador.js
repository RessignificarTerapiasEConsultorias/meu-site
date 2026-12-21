/* ============================================================================
   Contador próprio do site (página principal e /terapia) — Ressignificar
   Mede: visita, clique no card do jogo, clique em "Agendar sessão" (abre a
   triagem), triagem iniciada, formulário enviado, clique no WhatsApp, clique em
   "É terapeuta? Ver a trilha" e chegada à seção da trilha.
   Nada pessoal: sem nome, telefone ou IP. Só conta no site publicado.
   Teste: abra qualquer link com ?origem=teste — este aparelho fica marcado
   como da equipe (para sempre, até abrir com ?interno=0) e não entra nos
   números de cliente.
   Grava pela função site_registrar (ver site-medicao.sql).
   ============================================================================ */
(function () {
  if (window.siteContar) return;
  var ATIVO = /(^|\.)ressignificarterapiaseconsultorias\.com$/.test(location.hostname);
  var ENDERECO = "https://gobjhepmnijoceirwgow.supabase.co/rest/v1/rpc/site_registrar";
  var CHAVE = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdvYmpoZXBtbmlqb2NlaXJ3Z293Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyODgyMDQsImV4cCI6MjEwNzg2NDIwNH0.XPGLdSyG9rwg4VD0hlVAFFWdNeiJom86CSsqnMtMgx4";
  var PAGINA = /^\/terapia(\/|$)/.test(location.pathname) ? "terapia" : "home";

  function sessao(k, v) {
    try { if (v != null) sessionStorage.setItem(k, v); return sessionStorage.getItem(k); }
    catch (e) { window.__rs = window.__rs || {}; if (v != null) window.__rs[k] = v; return window.__rs[k] || null; }
  }
  function limpa(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40); }

  /* de onde veio a visita: ?origem= ou utm_source; sem isso, o site de onde veio (instagram, google...) */
  var origem = (function () {
    var p = new URLSearchParams(location.search), o = limpa(p.get("origem") || p.get("utm_source"));
    if (!o && document.referrer) {
      try {
        var h = new URL(document.referrer).hostname;
        if (h.indexOf("ressignificar") < 0) o = /instagram/.test(h) ? "instagram" : /facebook|^fb\.|\.fb\./.test(h) ? "facebook" : /google\./.test(h) ? "google" : /whatsapp|^wa\.me/.test(h) ? "whatsapp" : limpa(h.replace(/^www\./, ""));
      } catch (e) {}
    }
    var antes = sessao("rs_origem");
    /* aparelho da equipe: abrir uma vez com ?origem=teste deixa este aparelho marcado para sempre (até abrir com ?interno=0) */
    var interno = false;
    try {
      if (o === "teste") localStorage.setItem("rs_interno", "1");
      if (/[?&]interno=0(&|$)/.test(location.search)) localStorage.removeItem("rs_interno");
      interno = localStorage.getItem("rs_interno") === "1";
    } catch (e) {}
    if (interno || antes === "teste") { sessao("rs_origem", "teste"); return "teste"; }
    if (o) { sessao("rs_origem", o); return o; }
    return antes || "direto";
  })();
  var visita = sessao("rs_visita") || sessao("rs_visita", Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4));
  /* medido na hora de cada evento: no começo do carregamento o navegador do celular ainda não sabe a largura certa */
  function celular() { try { return window.matchMedia("(max-width:640px)").matches; } catch (e) { return null; } }

  function contar(evento, ref) {
    if (!ATIVO) return;
    try {
      fetch(ENDERECO, { method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json", apikey: CHAVE, Authorization: "Bearer " + CHAVE },
        body: JSON.stringify({ p_evento: evento, p_pagina: PAGINA, p_origem: origem, p_ref: limpa(ref), p_visita: visita, p_celular: celular() }) }).catch(function () {});
    } catch (e) {}
  }
  window.siteContar = contar;

  /* os eventos que a página já anota (quiz aberto, triagem iniciada, formulário, WhatsApp) passam a ser contados também */
  var DA_PAGINA = { quiz_aberto: 1, quiz_iniciado: 1, formulario_enviado: 1, clique_whatsapp: 1 };
  window.dataLayer = window.dataLayer || [];
  var empurrar = window.dataLayer.push;
  window.dataLayer.push = function (o) {
    try { if (o && DA_PAGINA[o.event]) contar(o.event, o.origem); } catch (e) {}
    return empurrar.apply(window.dataLayer, arguments);
  };

  /* cliques no card do jogo e em "Ver a trilha" */
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a") : null;
    if (!a) return;
    if (a.classList.contains("jogo-card")) contar("clique_jogo", "card");
    else if (a.classList.contains("mf-trilha")) contar("clique_trilha", "topo-celular");
    else if (a.getAttribute("href") === "#terapeutas") contar("clique_trilha", "menu");
  }, true);

  function aoCarregar() {
    contar("pagina_vista", "");
    var s = document.getElementById("terapeutas");
    if (!s || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { if (x.isIntersecting) { contar("trilha_vista", ""); io.disconnect(); } });
    }, { rootMargin: "0px 0px -40% 0px" });
    io.observe(s);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aoCarregar); else aoCarregar();
})();
