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

  /* rótulo do eixo: o dia do mês de cada barra (o período pode começar no dia 5, por exemplo) */
  function rotulo(dias, i) {
    var base = dias[0] && dias[0].dia; if (!base) return String(i + 1);
    var d = new Date(String(base).slice(0, 10) + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i);
    var dd = String(d.getUTCDate()).padStart(2, "0"), mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    return i === 0 || d.getUTCDate() === 1 ? dd + "/" + mm : dd;
  }
  var ddmm = function (iso) { var p = String(iso || "").slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] : ""; };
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
      var dias = d.dias || [], nDias = Math.max(Number(d.slots || dias.length || 1), dias.length, 7), proj = d.proj != null ? Number(d.proj) : total;
      var linhas = (d.topo || []).concat(d.linhas || []);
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
        var passo = Math.max(1, Math.round(nDias / 6));
        if (i === 0 || i % passo === 0 || i === nDias - 1) h += '<text x="' + (L + i * slot + slot / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(rotulo(dias, i)) + "</text>";
      }
      if (teto) h += '<line class="teto" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(orc) + '" y2="' + y(orc) + '"></line><text x="' + (W - R) + '" y="' + (y(orc) - 5) + '" text-anchor="end">' + esc(cfg.nomeTeto || "orçamento") + " " + esc(cfg.fmtOrc(orc)) + "</text>";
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
    el: elIa, titulo: "Créditos da IA neste ciclo", rpc: "crm_admin_ia_gasto", fmt: usd,
    fmtOrc: function (v) { return usd(v).replace(/,(\d{2})\d+$/, ",$1"); },
    fmtEixo: function (v) { return v === 0 ? "$0" : v >= 1 ? "$" + v.toFixed(0) : "$" + v.toFixed(v >= 0.1 ? 2 : 3); },
    ler: function (g) {
      var T = { classificar: "qualificação", auto: "resposta automática", sugestao: "sugestões", resumo: "resumos", proximo: "próximo passo", sessao: "resumo das sessões" }, pt = g.por_tipo || {};
      var total = Number(g.total || 0), orc = Number(g.orcamento || 120), passados = (g.dias || []).length || 1, nCiclo = Number(g.dias_no_mes || 30), proj = total / passados * nCiclo;
      return {
        total: total, orcamento: orc, slots: nCiclo, proj: proj,
        dias: (g.dias || []).map(function (d) { return { dia: d.dia, valor: d.usd, n: d.n }; }),
        topo: ["Ciclo de " + ddmm(g.inicio) + " a " + ddmm(g.fim) + " · renova em " + ddmm(g.renova_em) + (g.renova_hora ? " às " + g.renova_hora + " (junto com o crédito da API, como no Claude Console)." : " (dia " + (g.ciclo_dia || 5) + ", o dia do pagamento)."),
          total > 0 ? "No ritmo atual, o ciclo fecha em cerca de " + usd(proj) + " (" + Math.round(proj * 100 / orc) + "% do orçamento)." : "Nenhum uso da IA neste ciclo ainda."],
        linhas: [Number(g.total) > 0 ? "Em reais: cerca de R$ " + (Number(g.total) * 5.5).toFixed(2).replace(".", ",") + " até agora." : "",
          Object.keys(pt).length ? "Onde foi gasto: " + Object.keys(pt).sort(function (a, b) { return pt[b] - pt[a]; }).map(function (k) { return (T[k] || k) + " " + usd(pt[k]); }).join(" · ") + "." : ""]
      };
    },
    aposDesenhar: function (g, box, recarregar) {
      if (box.dataset.pronto) return; box.dataset.pronto = "1";
      box.innerHTML = '<div class="g-cfg"><label>Renova todo dia<input type="number" min="1" max="28" step="1" data-c="dia"></label>' +
        '<button type="button" data-c="salvar">Salvar</button><span class="g-msg" data-c="msg">O dia em que a Anthropic cobra e os créditos renovam.</span></div>';
      var c = function (k) { return box.querySelector('[data-c="' + k + '"]'); };
      c("dia").value = Number(g.ciclo_dia || 5);
      if (g.pelo_credito) c("msg").textContent = "Enquanto houver crédito da API cadastrado, o ciclo segue a data e a hora do crédito (renova em " + ddmm(g.renova_em) + " às " + g.renova_hora + ").";
      c("salvar").addEventListener("click", async function () {
        var v = Number(c("dia").value);
        if (!(v >= 1 && v <= 28)) { c("msg").textContent = "Escolha um dia de 1 a 28."; return; }
        var r = await supa().rpc("crm_admin_ia_ciclo_dia", { p_dia: v });
        if (r.error || (r.data && r.data.ok === false)) { c("msg").textContent = (r.data && r.data.erro) || "Não consegui salvar."; return; }
        c("msg").textContent = "Salvo."; recarregar();
      });
    },
    rodape: '<span class="g-txt" style="margin:0">Estimativa do CRM (todas as contas). O valor oficial fica no Claude Console, em Gastos e uso.</span><a href="whatsapp.html?aba=ia">Abrir no CRM e mudar o orçamento →</a>'
  });

  /* ---------- SMS: pacote de créditos (não renova por mês) ---------- */
  var elSms = document.getElementById("smsGastoMaster");
  if (elSms) montar({
    el: elSms, titulo: "Créditos de SMS", rpc: "crm_admin_sms_gasto", nomeTeto: "comprados",
    fmt: function (v) { return num(Math.round(v)) + " créditos"; }, fmtOrc: function (v) { return num(v) + " créditos"; },
    fmtEixo: function (v) { return num(Math.round(v)); },
    ler: function (g) {
      var preco = Number(g.preco || 0.065), usados = Number(g.usados || 0), comprados = Number(g.comprados || 0), dias = g.dias || [];
      var O = { disparo: "disparos", automacao: "automações", cobranca: "cobranças", manual: "conversas", teste: "testes" }, po = g.por_origem || {};
      var ritmo = usados / Math.max(1, dias.length), restam = Math.max(0, comprados - usados), fim = "";
      if (ritmo > 0 && restam > 0) { var f = new Date(); f.setDate(f.getDate() + Math.ceil(restam / ritmo)); fim = f.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }); }
      return {
        total: usados, orcamento: comprados, slots: dias.length, proj: usados,
        dias: dias.map(function (d) { return { dia: d.dia, valor: Number(d.cred || 0), n: d.n, extra: num(d.n) + " SMS" }; }),
        topo: [comprados ? "Usados desde " + ddmm(g.desde) + ": " + num(usados) + " de " + num(comprados) + " créditos comprados. Faltam " + num(restam) + "." + (fim ? " No ritmo atual, acabam por volta de " + fim + "." : "") : "Informe abaixo quantos créditos você comprou."],
        linhas: [
          g.saldo == null ? "" : "Saldo informado pela GTI: " + num(g.saldo) + " créditos" + (g.saldo_em ? " (conferido em " + new Date(g.saldo_em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + ")" : "") + ". É o número oficial.",
          "Gasto até agora: cerca de " + brl(usados * preco) + (Number(g.falhas) ? ". " + num(g.falhas) + " SMS falharam" : "") + "." + (Number(g.android) ? " Mais " + num(g.android) + " pelo seu chip (sem crédito)." : ""),
          Object.keys(po).length ? "Onde foi usado: " + Object.keys(po).sort(function (a, b) { return po[b] - po[a]; }).map(function (k) { return (O[k] || k) + " " + num(po[k]); }).join(" · ") + "." : ""]
      };
    },
    aposDesenhar: function (g, box, recarregar) {
      if (box.dataset.pronto) return; box.dataset.pronto = "1";
      box.innerHTML = '<div class="g-cfg"><label>Créditos comprados (total)<input type="number" min="1" step="1" data-c="cred"></label>' +
        '<label>Data da compra<input type="date" data-c="desde"></label>' +
        '<label>Preço de cada SMS (R$)<input type="number" min="0.001" step="0.001" data-c="preco"></label>' +
        '<button type="button" data-c="salvar">Salvar</button><span class="g-msg" data-c="msg">Comprou mais? Some ao total (ex.: 1.000 + 1.000 = 2.000) e mantenha a data da primeira compra.</span></div>';
      var c = function (k) { return box.querySelector('[data-c="' + k + '"]'); };
      c("cred").value = Number(g.comprados || 1000); c("preco").value = Number(g.preco || 0.065); c("desde").value = String(g.desde || "").slice(0, 10);
      c("salvar").addEventListener("click", async function () {
        var n = Number(c("cred").value), p = Number(c("preco").value), dt = c("desde").value || null;
        if (!(n >= 1) || !(p > 0)) { c("msg").textContent = "Preencha os créditos e o preço."; return; }
        var r = await supa().rpc("crm_sms_pacote_salvar", { p_creditos: Math.round(n), p_preco: p, p_desde: dt });
        if (r.error || (r.data && r.data.ok === false)) { c("msg").textContent = (r.data && r.data.erro) || "Não consegui salvar."; return; }
        c("msg").textContent = "Salvo."; recarregar();
      });
    },
    rodape: '<span class="g-txt" style="margin:0">O SMS é um pacote de créditos: não renova por mês. Cada SMS enviado pela GTI usa 1 crédito.</span><a href="whatsapp.html?aba=sms">Abrir o SMS no CRM →</a>'
  });
})();
