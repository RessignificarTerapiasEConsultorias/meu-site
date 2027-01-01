/* Aplicativo da área de membros · recebe o aviso do servidor e mostra no aparelho. Não guarda páginas nem dados.
   Fica no endereço "app-avisos/" para não se misturar com os avisos do CRM (crm-sw.js). */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
var AREA = new URL("../", self.registration.scope).href;
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  var velho = d.vale && Date.parse(d.vale) < Date.now();   // o aparelho estava desligado e a hora já passou
  e.waitUntil(self.registration.showNotification(d.titulo || "Ressignificar", {
    body: (velho ? "Aviso que chegou atrasado. " : "") + (d.corpo || ""), tag: d.tag || "app", lang: "pt-BR", icon: AREA + "img/app-icone-192.png", badge: AREA + "img/app-selo.png", data: { url: d.url || "index.html" }
  }).then(function () { return Promise.all([
    self.navigator.setAppBadge && d.tipo !== "teste" ? self.navigator.setAppBadge().catch(function () {}) : null,
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) { l.forEach(function (c) { c.postMessage({ rsApp: "chegou" }); }); })
  ]); }));
});
/* qual janela é a do aplicativo? cada página responde por si */
function perguntar(c) { return new Promise(function (ok) { var m = new MessageChannel(), t = setTimeout(function () { ok(null); }, 400); m.port1.onmessage = function (e) { clearTimeout(t); ok({ c: c, r: e.data }); }; c.postMessage({ rsApp: "quem" }, [m.port2]); }); }
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "index.html", AREA).href; if (url.indexOf(AREA) !== 0) url = AREA + "index.html";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) { return Promise.all(l.map(perguntar)); }).then(function (r) {
    var a = r.filter(function (x) { return x && x.r && x.r.app; })[0];
    if (!a) return self.clients.openWindow(url);
    if (!a.r.ocupado) a.c.postMessage({ rsApp: "abrir", url: url });   // em chamada de vídeo não troca de página
    return a.c.focus();
  }));
});
