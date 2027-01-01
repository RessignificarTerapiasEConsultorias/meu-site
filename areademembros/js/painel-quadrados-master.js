/* Painel master em quadrados: os botões de atalho do topo viram quadros com capa, no mesmo desenho da Minha Área.
   Os botões originais continuam na página (guardados), porque outros scripts escrevem neles os avisos (carrinhos, chat). Para desligar: ?quadros=0 */
(function () {
  if (/[?&]quadros=0\b/.test(location.search)) return;
  var cx = document.querySelector("main.conteudo-painel > .acoes"); if (!cx) return;
  var CAPA = { "aplicativo.html": "aplicativo", "agenda.html": "agenda", "plano-de-acao.html": "plano", "orcamentos.html": "pagamentos", "catalogo.html": "produtos", "carrinhos.html": "empresas", "contratos.html": "contratos", "raio-x-gestao.html": "raiox", "disc-equipe.html": "disc",
    "pops.html": "pops", "projetos.html": "projetos", "melhoria-dashboard.html": "dashboard", "whatsapp.html": "crm", "chat.html": "chat", "mentoria-lista.html": "mentoria", "terapia-lista.html": "terapia", "minha-clinica.html": "terapia" };
  var grade = document.createElement("div"); grade.className = "pq-grade"; grade.id = "pqGrade"; grade.setAttribute("aria-label", "Atalhos do painel");
  cx.parentNode.insertBefore(grade, cx.nextSibling); cx.hidden = true; cx.style.display = "none";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var marca = 0;
  function desenhar() {
    marca = 0;
    var h = Array.prototype.slice.call(cx.querySelectorAll("a[href]")).map(function (a) {
      var href = a.getAttribute("href"), selo = a.querySelector(".selo:not([hidden])"), st = selo ? selo.textContent.trim() : "";
      var nome = Array.prototype.slice.call(a.childNodes).filter(function (n) { return n.nodeType === 3; }).map(function (n) { return n.textContent; }).join(" ").replace(/\s+/g, " ").trim();
      var capa = CAPA[href] || (/^\/teste\//.test(href) ? "mapas" : "sistema");
      return '<a class="pq" href="' + esc(href) + '"' + (a.title ? ' title="' + esc(a.title) + '"' : "") + '><img alt="" loading="lazy" src="img/painel/' + capa + '.jpg?v=2">' +
        (st ? '<span class="pq-selo alerta">' + esc(st) + "</span>" : "") + '<span class="pq-seta" aria-hidden="true">→</span><span class="pq-txt"><span class="pq-nome">' + esc(nome) + "</span></span></a>";
    }).join("");
    if (grade.innerHTML !== h) grade.innerHTML = h;
  }
  new MutationObserver(function () { if (!marca) marca = setTimeout(desenhar, 80); }).observe(cx, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "href"] });
  desenhar();
})();
