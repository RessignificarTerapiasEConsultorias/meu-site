/* Aplicativo da área de membros: instalar, ligar os avisos do aparelho, sininho e o que acontece ao tocar num aviso.
   Entra sozinho em todas as páginas pelo auth.js. A tela completa é aplicativo.html. */
window.Aplicativo = (function () {
  "use strict";
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const suporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let reg = null, ass = null, convite = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); convite = e; document.dispatchEvent(new Event("rs-instalar")); });
  window.addEventListener("appinstalled", function () { convite = null; document.dispatchEvent(new Event("rs-instalado")); });
  function deB64u(t) { const s = atob(t.replace(/-/g, "+").replace(/_/g, "/")), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function b64u(x) { let s = ""; new Uint8Array(x).forEach(function (c) { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function nome() { return (/iPhone/.test(ua) ? "iPhone" : ios ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Aparelho") + (NO_APP ? ", aplicativo" : ", navegador"); }
  async function servidor(corpo) {
    const r = await supa().functions.invoke("app-avisos", { body: corpo });
    if (r.error) { let m = "Não consegui falar com o servidor. Tente de novo."; try { const j = await r.error.context.json(); if (j && j.erro) m = j.erro; } catch (e) {} throw new Error(m); }
    return r.data || {};
  }
  async function rpc(n, a) { const r = await supa().rpc(n, a || {}); if (r.error) throw new Error("Não consegui falar com o servidor. Tente de novo."); return r.data; }
  async function registro() { if (!reg) reg = await navigator.serviceWorker.register("app-sw.js", { scope: "app-avisos/" }); return reg; }
  async function assinatura() { if (!suporta) return null; const r = await registro(); ass = await r.pushManager.getSubscription(); return ass; }
  function pronto(r) { return r.active ? Promise.resolve() : new Promise(function (ok) { const w = r.installing || r.waiting; if (!w) return ok(); w.addEventListener("statechange", function () { if (w.state === "activated") ok(); }); }); }
  /* situação deste aparelho: sem (navegador não serve), instalar (iPhone fora do aplicativo), bloqueado, desligado, ligado */
  async function situacao() {
    if (!suporta) return { s: ios && !NO_APP ? "instalar" : "sem", e: await rpc("app_estado", {}) };
    let a = null; try { a = await assinatura(); } catch (e) {}
    const e = await rpc("app_estado", { p_endpoint: a ? a.endpoint : null });
    return { s: Notification.permission === "denied" ? "bloqueado" : a && e && e.ligado && Notification.permission === "granted" ? "ligado" : "desligado", e: e };
  }
  async function guardar() {
    const r = await rpc("app_aparelho_ligar", { p_endpoint: ass.endpoint, p_p256dh: b64u(ass.getKey("p256dh")), p_auth: b64u(ass.getKey("auth")), p_aparelho: nome(), p_fuso: Intl.DateTimeFormat().resolvedOptions().timeZone || "" });
    if (!r || !r.ok) throw new Error((r && r.erro) || "Não consegui ligar os avisos.");
  }
  async function ligar() {
    if (!suporta) throw new Error(ios ? "No iPhone, os avisos só funcionam dentro do aplicativo instalado." : "Este navegador não consegue receber avisos. Use o Chrome ou o Edge.");
    const p = await Notification.requestPermission();   // primeiro, ainda dentro do toque da pessoa
    if (p !== "granted") throw new Error(p === "denied" ? "Os avisos estão bloqueados nos ajustes deste aparelho." : "Sem a sua permissão o aparelho não avisa.");
    const r = await registro(); await pronto(r);
    const chave = (await servidor({ acao: "chave" })).chave;
    ass = await r.pushManager.getSubscription();
    if (ass && ass.options && ass.options.applicationServerKey && b64u(ass.options.applicationServerKey) !== chave) { await ass.unsubscribe(); ass = null; }
    if (!ass) ass = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64u(chave) });
    await guardar(); try { localStorage.removeItem("rsAppDepois"); } catch (e) {}
  }
  async function desligar() { const a = await assinatura(); if (a) { await rpc("app_aparelho_desligar", { p_endpoint: a.endpoint }); try { await a.unsubscribe(); } catch (e) {} ass = null; } }
  /* ao sair do aplicativo: solta o aparelho, sem travar a saída */
  function esquecerAparelho() { return Promise.race([desligar().catch(function () {}), new Promise(function (ok) { setTimeout(ok, 2500); })]); }
  async function instalar() { if (!convite) return false; const c = convite; convite = null; c.prompt(); const r = await c.userChoice; return r.outcome === "accepted"; }

  /* sininho no topo e convite para ligar os avisos: só dentro do aplicativo */
  function sino(n) {
    const u = document.querySelector(".topo-painel .usuario"); if (!u || /\/aplicativo\.html$/.test(location.pathname)) return;
    let s = document.getElementById("rsSino"); if (!s) { s = document.createElement("a"); s.id = "rsSino"; s.href = "aplicativo.html#avisos"; s.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg><b></b>'; u.insertBefore(s, u.firstChild); }
    s.querySelector("b").textContent = n > 99 ? "99+" : n || ""; s.setAttribute("aria-label", n ? "Avisos, " + n + " novos" : "Avisos");
  }
  function convidar() {
    let quando = 0; try { quando = Number(localStorage.getItem("rsAppDepois")) || 0; } catch (e) {}
    const m = document.querySelector("main.conteudo-painel"); if (!m || Date.now() < quando || !/\/painel-[a-z]+\.html$/.test(location.pathname) || document.getElementById("rsConvite")) return;
    const d = document.createElement("section"); d.id = "rsConvite"; d.className = "rs-convite";
    d.innerHTML = '<p><b>Ligue os avisos deste aparelho</b><span>Você fica sabendo de reuniões, pagamentos, prazos e novidades na hora.</span></p><div><button type="button" class="btn auto" data-l>Ligar os avisos</button><button type="button" class="btn auto contorno" data-n>Agora não</button></div><p class="rs-erro" role="alert" hidden></p>';
    const h = m.querySelector("h1"); if (h) h.insertAdjacentElement("afterend", d); else m.prepend(d);
    d.querySelector("[data-n]").onclick = function () { try { localStorage.setItem("rsAppDepois", Date.now() + 7 * 864e5); } catch (e) {} d.remove(); };
    d.querySelector("[data-l]").onclick = async function () { const b = this, er = d.querySelector(".rs-erro"); b.disabled = true; er.hidden = true;
      try { await ligar(); d.innerHTML = '<p><b>Avisos ligados</b><span>Você pode escolher o que quer receber.</span></p><div><a class="btn auto contorno" href="aplicativo.html">Escolher os avisos</a></div>'; } catch (e) { er.textContent = e.message; er.hidden = false; b.disabled = false; } };
  }
  async function comecar() {
    if (!NO_APP) return;
    document.addEventListener("click", function (e) {   // dentro do aplicativo, página da própria área abre na mesma janela
      const a = e.target.closest && e.target.closest('a[target="_blank"]'); if (a && a.origin === location.origin && /^\/areademembros\/[^.]*(\.html)?$/.test(a.pathname)) a.removeAttribute("target"); }, true);
    try {
      const { data: { session } } = await supa().auth.getSession(); if (!session || !document.querySelector(".topo-painel")) return;
      const x = await situacao(); if (!x.e || !x.e.ok) return;
      sino(x.e.nao_lidos); if (navigator.setAppBadge) (x.e.nao_lidos ? navigator.setAppBadge(x.e.nao_lidos) : navigator.clearAppBadge()).catch(function () {});
      if (x.s === "desligado") { if (Notification.permission === "granted" && ass) await guardar(); else convidar(); }   // já tinha permitido: religa sozinho
    } catch (e) { /* sem internet: tenta na próxima página */ }
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", function (e) {
    const m = e.data && e.data.rsApp; if (!m) return;
    if (m === "quem" && e.ports[0]) e.ports[0].postMessage({ app: NO_APP, ocupado: document.documentElement.classList.contains("ks-com-video") });
    if (m === "abrir" && NO_APP) { const u = new URL(e.data.url, location.href); if (u.origin === location.origin && u.pathname.indexOf("/areademembros/") === 0) location.href = u.pathname.endsWith("/index.html") ? "index.html" : u.href; }
    if (m === "chegou") { document.dispatchEvent(new Event("rs-aviso")); if (NO_APP) situacao().then(function (x) { sino(x.e.nao_lidos); }).catch(function () {}); }
  });
  if (document.readyState === "complete") comecar(); else window.addEventListener("load", comecar);
  return { ios: ios, suporta: suporta, noApp: NO_APP, situacao: situacao, ligar: ligar, desligar: desligar, esquecerAparelho: esquecerAparelho, instalar: instalar, podeInstalar: function () { return !!convite; }, servidor: servidor, rpc: rpc };
})();
