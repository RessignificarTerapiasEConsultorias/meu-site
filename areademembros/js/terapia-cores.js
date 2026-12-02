/* ============================================================================
   Cores da terapia (Fase B · B.2): a paleta da página da terapeuta vira as variáveis --t-* do tema.
   Uso: TeraCores.aplicar(paleta, "dia" | "noite")  →  põe html.tera.dia/.noite e as variáveis.
   O contraste é conferido aqui: se uma cor da paleta não dá leitura no fundo, o tom é ajustado sozinho.
   ============================================================================ */
(function () {
  var PADRAO = {   // a paleta do Mauricio (azul-noite e dourado), para quem não tem paleta
    "--areia": "#F4EFE5", "--borda": "#E3DCCD", "--papel": "#FFFDF8", "--tinta": "#16203A", "--argila": "#A8832F", "--salvia": "#C9A24A",
    "--ardosia": "#0B1F3A", "--tinta-suave": "#4C5670", "--ardosia-escura": "#06142A"
  };
  function rgb(h) { h = String(h || "").replace("#", "").trim(); if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join(""); var n = parseInt(h, 16); return isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function hex(c) { return "#" + c.map(function (x) { x = Math.max(0, Math.min(255, Math.round(x))); return (x < 16 ? "0" : "") + x.toString(16); }).join("").toUpperCase(); }
  function mistura(a, b, t) { var x = rgb(a), y = rgb(b); return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); }
  function lum(h) { var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contraste(a, b) { var l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  /* garante o contraste mínimo, clareando (fundo escuro) ou escurecendo (fundo claro) a cor aos poucos */
  function garantir(cor, fundo, alvo) {
    var destino = lum(fundo) < 0.3 ? "#FFFFFF" : "#000000", c = cor, i = 0;
    while (contraste(c, fundo) < alvo && i < 20) { c = mistura(cor, destino, (i + 1) * 0.05); i++; }
    return c;
  }
  function melhorTexto(fundo) { return contraste("#FFFFFF", fundo) >= contraste("#1A1405", fundo) ? "#FFFFFF" : "#1A1405"; }
  function rgba(h, a) { var c = rgb(h); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }

  function calcular(paleta, tema) {
    var P = {}, k; for (k in PADRAO) P[k] = PADRAO[k]; for (k in (paleta || {})) if (/^#[0-9a-f]{3,6}$/i.test(String(paleta[k]))) P[k] = paleta[k];
    var escuro = P["--ardosia-escura"], medio = P["--ardosia"], acao = P["--argila"], ouro = P["--salvia"], creme = P["--areia"], papel = P["--papel"], tinta = P["--tinta"], suave = P["--tinta-suave"], borda = P["--borda"];
    var v = {};
    if (tema === "noite") {
      v.fundo = mistura(escuro, "#000000", 0.35); v.fundo2 = medio;
      v.texto = garantir(creme, v.fundo, 7); v.suave = garantir(mistura(creme, escuro, 0.32), v.fundo, 4.5); v.titulo = v.texto;
      v.ouro = garantir(ouro, v.fundo, 4.5); v.ouroFundo = rgba(ouro, 0.16); v.ouroBorda = rgba(ouro, 0.42);
      v.cartao = "rgba(255,255,255,.075)"; v.cartao2 = "rgba(255,255,255,.12)"; v.borda = rgba(ouro, 0.24); v.linha = "rgba(255,255,255,.12)";
      v.menu = "rgba(0,0,0,.30)"; v.menuTexto = v.texto; v.menuAtivo = rgba(ouro, 0.22);
      v.campo = "rgba(0,0,0,.25)"; v.campoBorda = "rgba(255,255,255,.22)";
      v.sombra = "0 26px 50px -24px rgba(0,0,0,.85)";
    } else {
      v.fundo = creme; v.fundo2 = papel;
      v.texto = garantir(tinta, "#FFFFFF", 7); v.suave = garantir(suave, "#FFFFFF", 4.5); v.titulo = garantir(escuro, "#FFFFFF", 4.5);
      v.ouro = garantir(acao, "#FFFFFF", 4.5); v.ouroFundo = rgba(ouro, 0.16); v.ouroBorda = rgba(ouro, 0.55);
      v.cartao = "#FFFFFF"; v.cartao2 = papel; v.borda = borda; v.linha = borda;
      v.menu = escuro; v.menuTexto = garantir("#FFFFFF", escuro, 7); v.menuAtivo = rgba(ouro, 0.26);
      v.campo = "#FFFFFF"; v.campoBorda = mistura(borda, tinta, 0.18);
      v.sombra = "0 18px 34px -22px rgba(20,16,10,.45)";
    }
    v.menuOuro = garantir(ouro, escuro, 4.5);
    v.acao = acao; v.acaoClaro = mistura(acao, "#FFFFFF", 0.38); v.acaoEscuro = mistura(acao, "#000000", 0.35); v.acaoTexto = melhorTexto(acao);
    v.escuro = escuro; v.medio = medio; v.ouroBruto = ouro;
    return v;
  }

  function aplicar(paleta, tema) {
    tema = tema === "noite" ? "noite" : "dia";
    var v = calcular(paleta, tema), h = document.documentElement, s = h.style;
    h.classList.add("tera"); h.classList.remove("dia", "noite"); h.classList.add(tema);
    var mapa = { fundo: "--t-fundo", fundo2: "--t-fundo2", texto: "--t-texto", suave: "--t-suave", titulo: "--t-titulo", ouro: "--t-ouro", ouroFundo: "--t-ouro-fundo", ouroBorda: "--t-ouro-borda",
      cartao: "--t-cartao", cartao2: "--t-cartao2", borda: "--t-borda", linha: "--t-linha", menu: "--t-menu", menuTexto: "--t-menu-texto", menuAtivo: "--t-menu-ativo", menuOuro: "--t-menu-ouro",
      campo: "--t-campo", campoBorda: "--t-campo-borda", sombra: "--t-sombra", acao: "--t-acao", acaoClaro: "--t-acao-claro", acaoEscuro: "--t-acao-escuro", acaoTexto: "--t-acao-texto",
      escuro: "--t-escuro", medio: "--t-medio", ouroBruto: "--t-ouro-bruto" };
    for (var k in mapa) s.setProperty(mapa[k], v[k]);
    return v;
  }

  /* relatório de contraste de uma paleta (para o teste automático das 23 páginas) */
  function relatorio(paleta) {
    var out = [];
    ["dia", "noite"].forEach(function (t) {
      var v = calcular(paleta, t), card = t === "noite" ? v.fundo : "#FFFFFF";
      out.push({ tema: t, texto: +contraste(v.texto, card).toFixed(2), suave: +contraste(v.suave, card).toFixed(2), destaque: +contraste(v.ouro, card).toFixed(2),
        botao: +contraste(v.acaoTexto, v.acao).toFixed(2), menu: +contraste(v.menuTexto, v.menu === "rgba(0,0,0,.30)" ? v.fundo : v.menu).toFixed(2) });
    });
    return out;
  }

  window.TeraCores = { aplicar: aplicar, calcular: calcular, contraste: contraste, relatorio: relatorio, PADRAO: PADRAO };
})();
