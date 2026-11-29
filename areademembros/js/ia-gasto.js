/* Cartão "Créditos da IA neste mês" para o painel master: barra de 0 a 100% do orçamento e gráfico do gasto acumulado dia a dia.
   Só aparece para quem é master (a função do banco recusa os demais). */
(function () {
  var el = document.getElementById("iaGastoMaster"); if (!el || typeof supa !== "function") return;
  var css = document.createElement("style");
  css.textContent =
    "#iaGastoMaster .g-topo{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}" +
    "#iaGastoMaster .g-num{font-size:28px;font-variant-numeric:tabular-nums;color:var(--navy)}" +
    "#iaGastoMaster .g-de{color:var(--muted)}" +
    "#iaGastoMaster .g-pct{font-size:20px;font-variant-numeric:tabular-nums;color:var(--navy)}" +
    "#iaGastoMaster .g-barra{height:14px;border-radius:8px;background:var(--sand);border:1px solid var(--line);overflow:hidden;margin-top:8px}" +
    "#iaGastoMaster .g-barra i{display:block;height:100%;width:0;border-radius:8px;background:var(--gold);transition:width .6s ease}" +
    "#iaGastoMaster .g-barra.alerta i{background:var(--alerta)}#iaGastoMaster .g-barra.critico i{background:var(--erro)}" +
    "#iaGastoMaster .g-txt{color:var(--muted);font-size:14px;margin-top:6px}" +
    "#iaGastoMaster .g-graf{position:relative;margin-top:12px;max-width:820px}#iaGastoMaster svg{width:100%;height:auto;display:block}" +
    "#iaGastoMaster .eixo{stroke:var(--line);stroke-width:1}#iaGastoMaster svg text{fill:var(--muted);font-size:11px}" +
    "#iaGastoMaster .barra{fill:var(--gold);pointer-events:none}#iaGastoMaster .barra.futuro{fill:var(--line)}" +
    "#iaGastoMaster .alvo:hover+.barra{opacity:.75}" +
    "#iaGastoMaster .teto{stroke:var(--erro);stroke-width:2;stroke-dasharray:6 4}" +
    "#iaGastoMaster .g-dica{position:absolute;pointer-events:none;background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:6px 8px;font-size:12.5px;box-shadow:0 4px 14px rgba(0,0,0,.15);white-space:nowrap;transform:translate(-50%,-110%)}" +
    "#iaGastoMaster .g-rodape{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px}" +
    "#iaGastoMaster .g-rodape a{color:var(--goldtxt);font-weight:600}";
  document.head.appendChild(css);
  el.innerHTML =
    '<h2>Créditos da IA neste mês</h2>' +
    '<div class="g-topo"><div><b class="g-num" data-g="num">US$ 0,00</b><span class="g-de" data-g="de"></span></div><b class="g-pct" data-g="pct">0%</b></div>' +
    '<div class="g-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Créditos da IA usados no mês" data-g="barra"><i></i></div>' +
    '<p class="g-txt" data-g="proj"></p>' +
    '<div class="g-graf"><svg viewBox="0 0 640 200" role="img" aria-label="Gasto acumulado da IA, dia a dia"></svg><div class="g-dica" hidden></div></div>' +
    '<p class="g-txt" data-g="tipos"></p>' +
    '<div class="g-rodape"><span class="g-txt" style="margin:0">Estimativa do CRM (todas as contas). O valor oficial fica no Claude Console, em Gastos e uso.</span><a href="whatsapp.html?aba=ia">Abrir no CRM e mudar o orçamento →</a></div>';
  var q = function (k) { return el.querySelector('[data-g="' + k + '"]'); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var usd = function (v) { return "US$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: Number(v) < 1 ? 4 : 2 }); };
  var svg = el.querySelector("svg"), dica = el.querySelector(".g-dica"), acum = [];

  function desenhar(g) {
    var orc = Number(g.orcamento || 120), total = Number(g.total || 0), pct = orc ? total * 100 / orc : 0;
    q("num").textContent = usd(total); q("de").textContent = " de " + usd(orc).replace(/,(\d{2})\d+$/, ",$1");
    q("pct").textContent = (pct < 1 && pct > 0 ? pct.toFixed(2) : Math.round(pct)).toString().replace(".", ",") + "%";
    var barra = q("barra"); barra.setAttribute("aria-valuenow", String(Math.min(100, Math.round(pct))));
    barra.classList.toggle("alerta", pct >= 70 && pct < 90); barra.classList.toggle("critico", pct >= 90);
    barra.firstChild.style.width = Math.min(100, pct > 0 ? Math.max(pct, 0.6) : 0) + "%";
    var dias = g.dias || [], nDias = Number(g.dias_no_mes || 30), proj = total / (dias.length || 1) * nDias;
    q("proj").textContent = total > 0 ? "No ritmo atual, o mês fecha em cerca de " + usd(proj) + " (" + Math.round(proj * 100 / orc) + "% do orçamento). Em reais: cerca de R$ " + (total * 5.5).toFixed(2).replace(".", ",") + " até agora." : "Nenhum uso da IA neste mês ainda.";
    var T = { classificar: "qualificação", auto: "resposta automática", sugestao: "sugestões", resumo: "resumos", proximo: "próximo passo" };
    var pt = g.por_tipo || {};
    q("tipos").textContent = Object.keys(pt).length ? "Onde foi gasto: " + Object.keys(pt).sort(function (a, b) { return pt[b] - pt[a]; }).map(function (k) { return (T[k] || k) + " " + usd(pt[k]); }).join(" · ") + "." : "";
    var W = 640, H = 200, L = 44, R = 8, TOP = 12, B = 26, pw = W - L - R, ph = H - TOP - B, soma = 0;
    acum = dias.map(function (d) { soma += Number(d.usd || 0); return { dia: d.dia, usd: Number(d.usd || 0), n: d.n, acum: soma }; });
    var topo = Math.max(soma * 1.25, proj * 0.5, 0.01), teto = orc <= topo * 1.6;
    if (teto) topo = Math.max(topo, orc * 1.08);
    var y = function (v) { return TOP + ph - (v / topo) * ph; }, slot = pw / nDias, bw = Math.max(4, slot - 2);
    var h = '<line class="eixo" x1="' + L + '" x2="' + (W - R) + '" y1="' + (TOP + ph) + '" y2="' + (TOP + ph) + '"></line>';
    [0, 0.5, 1].forEach(function (f) { var v = topo * f; h += '<text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + (v === 0 ? "$0" : v >= 1 ? "$" + v.toFixed(0) : "$" + v.toFixed(v >= 0.1 ? 2 : 3)) + "</text>"; });
    for (var i = 0; i < nDias; i++) {
      var x = L + i * slot + (slot - bw) / 2, a = acum[i];
      if (a) {
        var alt = Math.max(TOP + ph - y(a.acum), a.acum > 0 ? 2 : 0);
        h += '<rect class="alvo" data-i="' + i + '" x="' + (L + i * slot) + '" y="' + TOP + '" width="' + slot + '" height="' + ph + '" fill="transparent"></rect>';
        h += '<rect class="barra" x="' + x.toFixed(1) + '" y="' + (TOP + ph - alt).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + alt.toFixed(1) + '" rx="' + Math.min(4, bw / 2) + '"></rect>';
      } else h += '<rect class="barra futuro" x="' + x.toFixed(1) + '" y="' + (TOP + ph - 2) + '" width="' + bw.toFixed(1) + '" height="2" rx="1"></rect>';
      if (i === 0 || (i + 1) % 5 === 0 || i === nDias - 1) h += '<text x="' + (L + i * slot + slot / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + (i + 1) + "</text>";
    }
    if (teto) h += '<line class="teto" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(orc) + '" y2="' + y(orc) + '"></line><text x="' + (W - R) + '" y="' + (y(orc) - 5) + '" text-anchor="end">orçamento ' + esc(usd(orc)) + "</text>";
    svg.innerHTML = h;
  }
  svg.addEventListener("mousemove", function (ev) {
    var r = ev.target.closest(".alvo"); if (!r) { dica.hidden = true; return; }
    var a = acum[Number(r.dataset.i)]; if (!a) return;
    var box = svg.getBoundingClientRect(), x = (Number(r.getAttribute("x")) + Number(r.getAttribute("width")) / 2) / 640 * box.width;
    dica.innerHTML = "<b>Dia " + esc(String(a.dia).slice(8, 10)) + "/" + esc(String(a.dia).slice(5, 7)) + "</b><br>No dia: " + esc(usd(a.usd)) + " (" + esc(a.n) + " usos)<br>Acumulado: " + esc(usd(a.acum));
    dica.style.left = x + "px"; dica.style.top = (ev.clientY - box.top) + "px"; dica.hidden = false;
  });
  svg.addEventListener("mouseleave", function () { dica.hidden = true; });

  (async function () {
    try {
      var r = await supa().rpc("crm_admin_ia_gasto");
      if (r.error || !r.data || r.data.ok === false) return;
      el.hidden = false; desenhar(r.data);
    } catch (e) { /* sem cartão */ }
  })();
})();
