/* Minha Área em quadrados (painel-cliente.html). Lê os cartões escuros que a página já monta e mostra cada um como um quadro com capa.
   - quadro com uma ação só: toca e vai direto;
   - quadro com mais coisa (link para copiar, lista, vários botões): toca e o cartão completo abre logo acima da grade.
   Nada do que a página já faz é trocado: os cartões continuam no lugar, só ficam guardados. Para desligar: ?quadros=0 */
(function () {
  if (/[?&]quadros=0\b/.test(location.search)) return;
  var main = document.querySelector("main.conteudo-painel"); if (!main) return;
  var NOMES = { cartaoAgenda: ["Agenda", "agenda"], cartaoPlano: ["Plano de ação", "plano"], cartaoPag: ["Pagamentos", "pagamentos"], cartaoOfertas: ["Ofertas", "ofertas"], cartaoTravas: ["Meus mapas", "mapas"], cartaoSistema: ["Sistema de gestão", "sistema"],
    cartaoClinicaOt: ["Minha clínica", "clinica"], cartaoTerapia: ["Meu processo", "terapia"], cartaoRaiox: ["Raio-X", "raiox"], cartaoAcompanha: ["Quem acompanho", "acompanha"],
    cartaoClinica: ["Atendimento", "atendimento"], cartaoMentoria: ["Mentoria", "mentoria"], cartaoAulas: ["Aulas", "aulas"], cartaoCrm: ["CRM", "crm"], cartaoEmpresas: ["Empresas e DRE", "empresas"],
    cartaoContratos: ["Contratos", "contratos"], cartaoProjetos: ["Projetos", "projetos"], cartaoPops: ["POPs e manuais", "pops"], cartaoProdutos: ["Produtos", "produtos"], cartaoChat: ["Chat", "chat"] };
  var grade = document.createElement("div"); grade.className = "pq-grade"; grade.id = "pqGrade"; grade.setAttribute("aria-label", "As partes da sua área");
  var aberto = null, marca = 0;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function cartoes() { return Array.prototype.slice.call(main.querySelectorAll(".cartao.cartao-escuro")).filter(function (c) { return !c.hidden && c.id; }); }
  /* uma ação só = um único link e nada para preencher, copiar ou expandir */
  function acaoUnica(c) {
    if (c.querySelector("input,select,textarea,.sg-lista,.ce-corpo,[data-recolhe],ul,ol,table")) return null;
    var as = c.querySelectorAll("a[href]"), bs = c.querySelectorAll("button:not(.pq-fechar)");
    if (as.length !== 1 || bs.length) return null;
    var h = as[0].getAttribute("href"); return h && h !== "#" ? as[0] : null;
  }
  function texto(el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; }
  function desenhar() {
    marca = 0;
    var cs = cartoes(); if (!cs.length) { grade.hidden = true; main.classList.remove("pq-ligado"); return; }
    if (!grade.parentNode) { /* a grade fica depois do último cartão: o que a pessoa abre aparece sempre logo acima dos quadros */
      var todos = main.querySelectorAll(".cartao.cartao-escuro"), ult = todos[todos.length - 1]; ult.parentNode.insertBefore(grade, ult.nextSibling); }
    grade.hidden = false; main.classList.add("pq-ligado");
    if (aberto && (aberto.hidden || !aberto.isConnected)) aberto = null;
    var h = cs.map(function (c) {
      var n = NOMES[c.id] || [texto(c.querySelector(".ce-olho")) || "Abrir", "sistema"], a = acaoUnica(c), sub = texto(c.querySelector(".ce-titulo"));
      var selo = c.querySelector(".ce-olho .selo:not([hidden])"), st = selo ? texto(selo) : "", alerta = !!c.querySelector(".ce-ruim");
      var dentro = '<img alt="" loading="lazy" src="img/painel/' + n[1] + '.jpg?v=2">' + (st ? '<span class="pq-selo">' + esc(st) + "</span>" : alerta ? '<span class="pq-selo alerta">Atenção</span>' : "") +
        '<span class="pq-seta" aria-hidden="true">' + (a ? "→" : c === aberto ? "×" : "+") + '</span><span class="pq-txt"><span class="pq-nome">' + esc(n[0]) + "</span>" + (sub && sub !== n[0] ? '<span class="pq-sub">' + esc(sub) + "</span>" : "") + "</span>";
      return a ? '<a class="pq" data-pq="' + c.id + '" href="' + esc(a.getAttribute("href")) + '"' + (a.target ? ' target="' + esc(a.target) + '" rel="noopener"' : "") + ">" + dentro + "</a>"
        : '<button type="button" class="pq' + (c === aberto ? " aberto" : "") + '" data-pq="' + c.id + '" aria-expanded="' + (c === aberto) + '" aria-controls="' + c.id + '">' + dentro + "</button>";
    }).join("");
    if (grade.innerHTML !== h) grade.innerHTML = h;
  }
  function abrir(c, rolar) {
    if (aberto && aberto !== c) aberto.classList.remove("pq-mostra");
    aberto = c; if (!c) { desenhar(); return; }
    if (!c.querySelector(".pq-fechar")) { var b = document.createElement("button"); b.type = "button"; b.className = "pq-fechar"; b.setAttribute("aria-label", "Fechar e voltar aos quadros"); b.textContent = "×"; c.insertBefore(b, c.firstChild); }
    c.classList.add("pq-mostra"); desenhar();
    if (rolar !== false) setTimeout(function () { c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
  }
  grade.addEventListener("click", function (e) {
    var q = e.target.closest("button.pq"); if (!q) return;
    var c = document.getElementById(q.dataset.pq); if (!c) return;
    if (c === aberto) { c.classList.remove("pq-mostra"); abrir(null); } else abrir(c);
  });
  main.addEventListener("click", function (e) {
    if (e.target.closest(".pq-fechar")) { var c = e.target.closest(".cartao"); if (c) { c.classList.remove("pq-mostra"); abrir(null); var q = grade.querySelector('[data-pq="' + c.id + '"]'); if (q) q.focus(); } }
  });
  /* a página mostra, esconde e preenche os cartões aos poucos: a grade acompanha. Um aviso do topo que "pisca" um cartão abre esse cartão. */
  new MutationObserver(function (ms) {
    var so_grade = true;
    ms.forEach(function (m) {
      if (grade.contains(m.target)) return; so_grade = false;
      if (m.type === "attributes" && m.attributeName === "class" && m.target.classList && m.target.classList.contains("piscar-cartao") && m.target.classList.contains("cartao-escuro") && m.target !== aberto) abrir(m.target, false);
    });
    if (so_grade || marca) return; marca = setTimeout(desenhar, 80);
  }).observe(main, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "class", "href"] });
  desenhar();
})();
