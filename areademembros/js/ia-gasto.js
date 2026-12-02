/* Painel master: cartões de gasto do mês (IA e SMS), cada um com barra de 0 a 100% do orçamento e gráfico do gasto acumulado dia a dia.
   Só aparecem para quem é master (as funções do banco recusam os demais). */
(function () {
  if (typeof supa !== "function") return;
  var css = document.createElement("style");
  var C = ".gasto-cartao";
  css.textContent =
    C + " .g-topo{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}" +
    C + " .g-num{font-size:28px;font-variant-numeric:tabular-nums;color:var(--navy)}" +
    C + " .g-de{color:var(--muted)}" +
    C + " .g-pct{font-size:20px;font-variant-numeric:tabular-nums;color:var(--navy)}" +
    C + " .g-barra{height:14px;border-radius:8px;background:var(--sand);border:1px solid var(--line);overflow:hidden;margin-top:8px}" +
    C + " .g-barra i{display:block;height:100%;width:0;border-radius:8px;background:var(--gold);transition:width .6s ease}" +
    C + " .g-barra.alerta i{background:var(--alerta)}" + C + " .g-barra.critico i{background:var(--erro)}" +
    C + " .g-txt{color:var(--muted);font-size:14px;margin-top:6px}" +
    C + " .g-graf{position:relative;margin-top:12px;max-width:820px}" + C + " svg{width:100%;height:auto;display:block}" +
    C + " .eixo{stroke:var(--line);stroke-width:1}" + C + " svg text{fill:var(--muted);font-size:11px}" +
    C + " .barra{fill:var(--gold);pointer-events:none}" + C + " .barra.futuro{fill:var(--line)}" +
    C + " .alvo:hover+.barra{opacity:.75}" +
    C + " .teto{stroke:var(--erro);stroke-width:2;stroke-dasharray:6 4}" +
    C + " .g-dica{position:absolute;pointer-events:none;background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:6px 8px;font-size:12.5px;box-shadow:0 4px 14px rgba(0,0,0,.15);white-space:nowrap;transform:translate(-50%,-110%)}" +
    C + " .g-rodape{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px}" +
    C + " .g-rodape a{color:var(--goldtxt);font-weight:600}" +
    C + " .g-cfg{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-top:12px}" +
    C + " .g-cfg label{display:flex;flex-direction:column;font-size:13.5px;color:var(--muted);gap:4px}" +
    C + " .g-cfg input{width:130px;min-height:40px;padding:6px 10px;border:1px solid var(--line);border-radius:9px;font:inherit;background:#fff}" +
    C + " .g-cfg button{min-height:40px;padding:0 16px;border-radius:9px;border:1.5px solid var(--navy);background:transparent;color:var(--navy);font:600 14px var(--sans);cursor:pointer}" +
    C + " .g-cfg .g-msg{font-size:13.5px;color:var(--muted)}";
  document.head.appendChild(css);

  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var usd = function (v) { return "US$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: Number(v) < 1 ? 4 : 2 }); };
  var brl = function (v) { return "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var num = function (v) { return Number(v || 0).toLocaleString("pt-BR"); };

  /* cfg: el, titulo, rpc, ler(g) -> {total, orcamento, dias:[{dia, valor, n, extra}], linhas}, fmt, fmtOrc, fmtEixo, rodape (html), aposDesenhar */
  function montar(cfg) {
    var el = cfg.el;
    el.classList.add("gasto-cartao");
    el.innerHTML =
      "<h2>" + esc(cfg.titulo) + "</h2>" +
      '<div class="g-topo"><div><b class="g-num" data-g="num"></b><span class="g-de" data-g="de"></span></div><b class="g-pct" data-g="pct">0%</b></div>' +
      '<div class="g-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="' + esc(cfg.titulo) + ': quanto do orçamento já foi usado" data-g="barra"><i></i></div>' +
      '<div data-g="linhas"></div>' +
      '<div class="g-graf"><svg viewBox="0 0 640 200" role="img" aria-label="' + esc(cfg.titulo) + ': gasto acumulado, dia a dia"></svg><div class="g-dica" hidden></div></div>' +
      '<div data-g="extra"></div>' +
      '<div class="g-rodape">' + cfg.rodape + "</div>";
    var q = function (k) { return el.querySelector('[data-g="' + k + '"]'); };
    var svg = el.querySelector("svg"), dica = el.querySelector(".g-dica"), acum = [], fmt = cfg.fmt;

    function desenhar(g) {
      var d = cfg.ler(g), orc = Number(d.orcamento || 0), total = Number(d.total || 0), pct = orc ? total * 100 / orc : 0;
      q("num").textContent = fmt(total); q("de").textContent = " de " + cfg.fmtOrc(orc);
      q("pct").textContent = (pct < 1 && pct > 0 ? pct.toFixed(2) : Math.round(pct)).toString().replace(".", ",") + "%";
      var barra = q("barra"); barra.setAttribute("aria-valuenow", String(Math.min(100, Math.round(pct))));
      barra.classList.toggle("alerta", pct >= 70 && pct < 90); barra.classList.toggle("critico", pct >= 90);
      barra.firstChild.style.width = Math.min(100, pct > 0 ? Math.max(pct, 0.6) : 0) + "%";
      var dias = d.dias || [], nDias = Number(g.dias_no_mes || 30), proj = total / (dias.length || 1) * nDias;
      var linhas = (total > 0 ? ["No ritmo atual, o mês fecha em cerca de " + fmt(proj) + " (" + Math.round(proj * 100 / (orc || 1)) + "% do orçamento)."] : ["Nenhum gasto neste mês ainda."]).concat(d.linhas || []);
      q("linhas").innerHTML = linhas.filter(Boolean).map(function (t) { return '<p class="g-txt">' + esc(t) + "</p>"; }).join("");
      var W = 640, H = 200, L = 44, R = 8, TOP = 12, B = 26, pw = W - L - R, ph = H - TOP - B, soma = 0;
      acum = dias.map(function (x) { soma += Number(x.valor || 0); return { dia: x.dia, valor: Number(x.valor || 0), n: x.n, extra: x.extra, acum: soma }; });
      var topo = Math.max(soma * 1.25, proj * 0.5, 0.01), teto = orc > 0 && orc <= topo * 1.6;
      if (teto) topo = Math.max(topo, orc * 1.08);
      var y = function (v) { return TOP + ph - (v / topo) * ph; }, slot = pw / nDias, bw = Math.max(4, slot - 2);
      var h = '<line class="eixo" x1="' + L + '" x2="' + (W - R) + '" y1="' + (TOP + ph) + '" y2="' + (TOP + ph) + '"></line>';
      [0, 0.5, 1].forEach(function (f) { h += '<text x="' + (L - 6) + '" y="' + (y(topo * f) + 4) + '" text-anchor="end">' + esc(cfg.fmtEixo(topo * f)) + "</text>"; });
      for (var i = 0; i < nDias; i++) {
        var x = L + i * slot + (slot - bw) / 2, a = acum[i];
        if (a) {
          var alt = Math.max(TOP + ph - y(a.acum), a.acum > 0 ? 2 : 0);
          h += '<rect class="alvo" data-i="' + i + '" x="' + (L + i * slot) + '" y="' + TOP + '" width="' + slot + '" height="' + ph + '" fill="transparent"></rect>';
          h += '<rect class="barra" x="' + x.toFixed(1) + '" y="' + (TOP + ph - alt).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + alt.toFixed(1) + '" rx="' + Math.min(4, bw / 2) + '"></rect>';
        } else h += '<rect class="barra futuro" x="' + x.toFixed(1) + '" y="' + (TOP + ph - 2) + '" width="' + bw.toFixed(1) + '" height="2" rx="1"></rect>';
        if (i === 0 || (i + 1) % 5 === 0 || i === nDias - 1) h += '<text x="' + (L + i * slot + slot / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + (i + 1) + "</text>";
      }
      if (teto) h += '<line class="teto" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(orc) + '" y2="' + y(orc) + '"></line><text x="' + (W - R) + '" y="' + (y(orc) - 5) + '" text-anchor="end">orçamento ' + esc(cfg.fmtOrc(orc)) + "</text>";
      svg.innerHTML = h;
      if (cfg.aposDesenhar) cfg.aposDesenhar(g, q("extra"), carregar);
    }
    svg.addEventListener("mousemove", function (ev) {
      var r = ev.target.closest(".alvo"); if (!r) { dica.hidden = true; return; }
      var a = acum[Number(r.dataset.i)]; if (!a) return;
      var box = svg.getBoundingClientRect(), x = (Number(r.getAttribute("x")) + Number(r.getAttribute("width")) / 2) / 640 * box.width;
      dica.innerHTML = "<b>Dia " + esc(String(a.dia).slice(8, 10)) + "/" + esc(String(a.dia).slice(5, 7)) + "</b><br>No dia: " + esc(fmt(a.valor)) + " (" + esc(a.extra || a.n + " usos") + ")<br>Acumulado: " + esc(fmt(a.acum));
      dica.style.left = x + "px"; dica.style.top = (ev.clientY - box.top) + "px"; dica.hidden = false;
    });
    svg.addEventListener("mouseleave", function () { dica.hidden = true; });
    async function carregar() {
      try {
        var r = await supa().rpc(cfg.rpc);
        if (r.error || !r.data || r.data.ok === false) return;
        el.hidden = false; desenhar(r.data);
      } catch (e) { /* sem cartão */ }
    }
    carregar();
  }

  /* ---------- IA ---------- */
  var elIa = document.getElementById("iaGastoMaster");
  if (elIa) montar({
    el: elIa, titulo: "Créditos da IA neste mês", rpc: "crm_admin_ia_gasto", fmt: usd,
    fmtOrc: function (v) { return usd(v).replace(/,(\d{2})\d+$/, ",$1"); },
    fmtEixo: function (v) { return v === 0 ? "$0" : v >= 1 ? "$" + v.toFixed(0) : "$" + v.toFixed(v >= 0.1 ? 2 : 3); },
    ler: function (g) {
      var T = { classificar: "qualificação", auto: "resposta automática", sugestao: "sugestões", resumo: "resumos", proximo: "próximo passo" }, pt = g.por_tipo || {};
      return {
        total: g.total, orcamento: g.orcamento || 120,
        dias: (g.dias || []).map(function (d) { return { dia: d.dia, valor: d.usd, n: d.n }; }),
        linhas: [Number(g.total) > 0 ? "Em reais: cerca de R$ " + (Number(g.total) * 5.5).toFixed(2).replace(".", ",") + " até agora." : "",
          Object.keys(pt).length ? "Onde foi gasto: " + Object.keys(pt).sort(function (a, b) { return pt[b] - pt[a]; }).map(function (k) { return (T[k] || k) + " " + usd(pt[k]); }).join(" · ") + "." : ""]
      };
    },
    rodape: '<span class="g-txt" style="margin:0">Estimativa do CRM (todas as contas). O valor oficial fica no Claude Console, em Gastos e uso.</span><a href="whatsapp.html?aba=ia">Abrir no CRM e mudar o orçamento →</a>'
  });

  /* ---------- SMS ---------- */
  var elSms = document.getElementById("smsGastoMaster");
  if (elSms) montar({
    el: elSms, titulo: "Gasto com SMS neste mês", rpc: "crm_admin_sms_gasto", fmt: brl, fmtOrc: brl,
    fmtEixo: function (v) { return v === 0 ? "R$0" : "R$" + (v >= 10 ? v.toFixed(0) : v.toFixed(v >= 1 ? 1 : 2)).replace(".", ","); },
    ler: function (g) {
      var preco = Number(g.preco || 0.065), O = { disparo: "disparos", automacao: "automações", cobranca: "cobranças", manual: "conversas", teste: "testes" }, po = g.por_origem || {};
      var saldo = g.saldo == null ? "" : "Saldo na GTI: " + num(g.saldo) + " créditos (cerca de " + brl(g.saldo * preco) + ")" + (g.saldo_em ? ", conferido em " + new Date(g.saldo_em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "") + ".";
      return {
        total: Number(g.creditos || 0) * preco, orcamento: g.orcamento || 65,
        dias: (g.dias || []).map(function (d) { return { dia: d.dia, valor: Number(d.cred || 0) * preco, n: d.n, extra: num(d.n) + " SMS" }; }),
        linhas: [num(g.enviados) + " SMS pela GTI este mês (" + num(g.creditos) + " créditos)" + (Number(g.falhas) ? ", dos quais " + num(g.falhas) + " falharam" : "") + "." + (Number(g.android) ? " Mais " + num(g.android) + " pelo seu chip (sem custo de crédito)." : ""),
          saldo,
          Object.keys(po).length ? "Onde foi gasto: " + Object.keys(po).sort(function (a, b) { return po[b] - po[a]; }).map(function (k) { return (O[k] || k) + " " + brl(po[k] * preco); }).join(" · ") + "." : ""]
      };
    },
    aposDesenhar: function (g, box, recarregar) {
      if (box.dataset.pronto) return; box.dataset.pronto = "1";
      box.innerHTML = '<div class="g-cfg"><label>Orçamento do mês (R$)<input type="number" min="1" step="1" data-c="orc"></label>' +
        '<label>Preço de cada SMS (R$)<input type="number" min="0.001" step="0.001" data-c="preco"></label>' +
        '<button type="button" data-c="salvar">Salvar</button><span class="g-msg" data-c="msg"></span></div>';
      var c = function (k) { return box.querySelector('[data-c="' + k + '"]'); };
      c("orc").value = Number(g.orcamento || 65); c("preco").value = Number(g.preco || 0.065);
      c("salvar").addEventListener("click", async function () {
        var o = Number(c("orc").value), p = Number(c("preco").value);
        if (!(o >= 1) || !(p > 0)) { c("msg").textContent = "Preencha os dois valores."; return; }
        var r = await supa().rpc("crm_admin_sms_custos", { p_orcamento: o, p_preco: p });
        if (r.error || (r.data && r.data.ok === false)) { c("msg").textContent = (r.data && r.data.erro) || "Não consegui salvar."; return; }
        c("msg").textContent = "Salvo."; recarregar();
      });
    },
    rodape: '<span class="g-txt" style="margin:0">Valor calculado pelo CRM: créditos usados × preço de cada SMS. O pacote de R$ 65 com 1.000 créditos dá R$ 0,065 por SMS.</span><a href="whatsapp.html?aba=sms">Abrir o SMS no CRM →</a>'
  });
})();
