/* Os mapas que quem atende agendou para o cliente (tabela terapia_testes), para a primeira tela das duas áreas do cliente.
   Só lê. A pessoa só recebe os próprios mapas, e só quando a parte "Mapas" está liberada para ela (regra do banco). */
window.MapasCliente = (function () {
  "use strict";
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  /* chave: [ícone, nome, pasta do endereço] */
  const MAPA = { travas: ["🔑", "Teste de Travas Mentais", "teste-de-travas"], tracos: ["🌿", "Teste de Traços de Caráter", "tracos-de-carater"], mpcc: ["🧭", "MPCC · Perfil Comportamental", "mpcc"],
    disc: ["📊", "Análise Comportamental DISC", "disc"], ansiedade: ["🌊", "Teste de Ansiedade", "teste-de-ansiedade"], familia: ["🏡", "Raízes em Família", "travas-em-familia"], vida: ["🎡", "Mapa da Vida", "mapa-da-vida"],
    procrastinacao: ["⏳", "Mapa da Procrastinação", "mapa-da-procrastinacao"], profissional: ["💼", "Mapa Profissional", "mapa-profissional"], autoestima: ["🌱", "Mapa da Autoestima", "mapa-da-autoestima"], dinheiro: ["💰", "Mapa do Dinheiro", "mapa-do-dinheiro"] };
  const dataBR = function (iso) { const d = new Date(String(iso).length === 10 ? iso + "T12:00:00" : iso); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR"); };
  const hoje = function () { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  /* endereço do mapa na página de quem atende; sem o nome da página, /teste/ descobre a página certa pelo próprio código */
  function link(slug, teste, codigo) {
    const c = "?c=" + encodeURIComponent(codigo);
    return slug ? "/" + encodeURIComponent(slug) + "/" + (MAPA[teste] || MAPA.travas)[2] + "/" + c : "/teste/" + c;
  }
  async function buscar(perfil) {
    try {
      const r = await supa().from("terapia_testes").select("id,teste,disponivel_em,mostrar_resultado,codigo,status,feito_em").eq("perfil_id", perfil).neq("status", "cancelado").order("disponivel_em");
      const h = hoje();
      return (r.data || []).map(function (t) {
        const M = MAPA[t.teste] || ["🗺️", t.teste];
        return { id: t.id, teste: t.teste, icone: M[0], nome: M[1], codigo: t.codigo, desde: t.disponivel_em, feito: t.status === "feito", feito_em: t.feito_em, resultado: !!t.mostrar_resultado, pode: t.status !== "feito" && t.disponivel_em <= h };
      }).sort(function (a, b) { return (a.feito - b.feito) || (b.pode - a.pode) || (a.desde < b.desde ? -1 : 1); });
    } catch (e) { return []; }
  }
  /* cartão no topo da área dos clientes do Mauricio: só aparece quando há mapa para fazer */
  async function cartao(el, perfil, slug) {
    if (!el) return;
    const l = (await buscar(perfil)).filter(function (x) { return !x.feito; });
    if (!l.length) { el.hidden = true; return; }
    const n = l.filter(function (x) { return x.pode; }).length;
    el.innerHTML = '<h2 class="ps-olho">' + (n > 1 ? "Seus mapas para fazer" : n ? "Seu mapa para fazer" : "Seu próximo mapa") + '</h2><ul class="mc-lista">' + l.map(function (x) {
      return '<li><span class="mc-ic" aria-hidden="true">' + x.icone + '</span><span class="mc-txt"><b>' + esc(x.nome) + "</b><small>" + (x.pode ? "Já pode fazer. Separe uns minutos com calma." : "Disponível a partir de " + dataBR(x.desde) + ".") + "</small></span>" +
        (x.pode ? '<a class="btn auto" href="' + esc(link(slug, x.teste, x.codigo)) + '">Fazer o mapa</a>' : "") + "</li>";
    }).join("") + "</ul>";
    el.hidden = false;
  }
  return { MAPA: MAPA, link: link, buscar: buscar, cartao: cartao, dataBR: dataBR };
})();
