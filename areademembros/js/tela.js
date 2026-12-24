/* Tela da cliente (tela.html): recebe da tela da sessão o que desenhar. Conversa só com páginas deste mesmo site, nesta máquina:
   por um canal com um código sorteado (que vem no endereço, depois do #) ou, onde não há canal, pela janela que a abriu. */
(function () {
  "use strict";
  const $ = function (id) { return document.getElementById(id); };
  /* Uma janela aberta pela Clínica nasce com uma cópia do que a aba da Clínica guardava (o login e os rascunhos da sessão).
     Esta tela não usa nada disso: apaga a cópia logo ao abrir. A aba da Clínica não é afetada. */
  try { if (window.name === "ks-tela") sessionStorage.clear(); } catch (e) {}
  const codigo = (/[#&]c=([A-Za-z0-9]{8,48})/.exec(location.hash || "") || [])[1] || "";
  TelaCenas.montar({ raiz: $("tela"), cena: $("tlCena"), titulo: $("tlTitulo"), olho: $("tlOlho"), pe: $("tlPe"), quem: $("tlQuem") });
  let canal = null, temaAtual = "", sessaoAtual = "";
  /* em que pé a tela está, para a tela da sessão acompanhar (e saber de qual sessão é o que está à vista) */
  const estado = function () { return Object.assign(TelaCenas.estado(), { sessao: sessaoAtual }); };
  function aplicarTema(t) {
    if (!t) return; const marca = JSON.stringify(t); if (marca === temaAtual) return; temaAtual = marca;
    try { TeraCores.aplicar(t.paleta || null, t.modo === "dia" ? "dia" : "noite"); } catch (e) {}
    TelaCenas.tema();
  }
  function dizer(tipo, extra) {
    const m = Object.assign({}, extra || {}, { de: "tela", tipo: tipo });   /* "de" e "tipo" por último: o conteúdo nunca troca quem fala */
    try { if (canal) canal.postMessage(m); else if (window.opener) window.opener.postMessage(m, location.origin); } catch (e) {}
  }
  function receber(m) {
    if (!m || m.de !== "painel") return;
    if (m.tipo === "ola") return dizer("estado", estado());
    if (m.tipo === "cena") { aplicarTema(m.tema); if (m.titulo) document.title = String(m.titulo).slice(0, 80); sessaoAtual = String(m.sessao || ""); TelaCenas.mostrar(m); return dizer("estado", estado()); }
    if (m.tipo === "comando") { TelaCenas.comando(m); return dizer("estado", estado()); }
    if (m.tipo === "fechar") { try { window.close(); } catch (e) {} }
  }
  if (codigo && "BroadcastChannel" in window) { canal = new BroadcastChannel("ks-tela-" + codigo); canal.onmessage = function (e) { receber(e.data); }; }
  window.addEventListener("message", function (e) { if (e.origin === location.origin && window.opener && e.source === window.opener) receber(e.data); });
  try { TeraCores.aplicar(null, "noite"); } catch (e) {}
  dizer("pronta");
  window.addEventListener("pagehide", function () { dizer("tchau"); });
  /* avisa a tela da sessão quando algo muda (em que sessão a evolução está, se terminou) e, de 2 em 2 segundos, que continua aberta */
  let ultimo = "", batida = 0;
  setInterval(function () {
    const s = estado(), marca = JSON.stringify(s); batida++;
    if (marca !== ultimo || batida >= 4) { ultimo = marca; batida = 0; dizer("estado", s); }
  }, 500);
  $("tlCheia").addEventListener("click", function () {
    const d = document.documentElement;
    try { if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().catch(function () {}); } catch (e) {}
  });
  document.addEventListener("keydown", function (e) { if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey) $("tlCheia").click(); });
})();
