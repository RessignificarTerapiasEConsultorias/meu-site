/* WhatsApp com a caixa do país (DDI) no painel: usa a mesma caixa dos Mapas (teste/ddi.js) sem mexer nela.
   No banco o número fica só com dígitos, já com o código do país: 5581999999999 (Brasil), 351912345678 (Portugal).
   Todo número do Brasil é gravado com o 55; por isso, o que não começa com 55 + DDD + número é de outro país. */
(function () {
  "use strict";
  const dig = function (t) { return String(t || "").replace(/\D/g, ""); };
  const ehBR = function (d) { return /^55\d{10,11}$/.test(d); };
  window.fonePais = {
    /* número gravado -> texto para ler */
    texto: function (t) { const d = dig(t); return !d ? "" : ehBR(d) ? foneBR(d) : "+" + d; },
    /* número gravado -> campo (o país se escolhe sozinho; vazio volta para o Brasil) */
    por: function (el, t) {
      if (!el) return;
      if (window.ddiPais) window.ddiPais(el, "BR");
      el.value = window.fonePais.texto(t);
    },
    /* o que está no campo -> dígitos como ficam no banco */
    digitos: function (v) { const t = String(v || "").trim(), d = dig(t); return t.charAt(0) !== "+" && (d.length === 10 || d.length === 11) ? "55" + d : d; },
    erro: function (el) {
      const v = String(el.value || "").trim(), d = dig(v); if (!d) return "";
      if (v.charAt(0) === "+") return d.length < 8 || d.length > 15 ? "Confira o WhatsApp: o número do país escolhido parece incompleto." : "";
      return d.length === 10 || d.length === 11 || ehBR(d) ? "" : "Confira o WhatsApp: escreva o DDD e o número, ex.: (81) 99999-9999.";
    }
  };
  /* Brasil: vai montando (81) 99999-9999 enquanto digita no fim do campo */
  document.addEventListener("input", function (e) {
    const el = e.target;
    if (!el || !el.__ddiSel || window.ddiEstrangeiro(el) || (e.inputType || "").indexOf("delete") === 0) return;
    if (el.selectionStart === el.value.length) el.value = window.ddiMascaraBR(el.value);
  });
  /* dentro de uma janela (Editar pessoa), a lista de países precisa abrir por cima dela */
  const naJanela = function (e) {
    const cx = e.target.closest && e.target.closest(".ddi-caixa"), jan = cx && cx.closest("dialog[open]"), p = document.querySelector(".ddi-painel");
    if (!jan || !p || p.style.display === "none" || p.parentNode === jan) return;
    jan.appendChild(p);
    const r = p.shadowRoot || p, fino = window.matchMedia("(hover: hover) and (pointer: fine)").matches, m = r.querySelector('[aria-selected="true"]'), l = r.querySelector(".ddp-lista");
    if (m && l) l.scrollTop = Math.max(0, m.offsetTop - (l.clientHeight - m.offsetHeight) / 2);
    const f = r.querySelector(fino ? ".ddp-busca" : ".ddp-caixa"); if (f) f.focus({ preventScroll: true });
  };
  document.addEventListener("click", naJanela);
  document.addEventListener("keydown", naJanela);
})();
