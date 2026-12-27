/* Área do cliente de terapeuta (papel "paciente"): meus mapas + o processo terapêutico, bloqueado até a terapeuta liberar.
   Usa só as peças da terapia (css/terapia-*.css), nas cores da terapeuta (js/terapia-cores.js), com o botão Noite/Dia
   (padrão Noite, cada aparelho lembra) e a orientação guiada passo a passo. */
(async function () {
  const eu = await protegerPagina("paciente");
  if (!eu) return;
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  const NOME = { travas: "Teste de Travas Mentais", tracos: "Teste de Traços de Caráter", mpcc: "MPCC · Perfil Comportamental", disc: "DISC · Análise Comportamental", ansiedade: "Teste de Ansiedade", familia: "Raízes em Família", vida: "Mapa da Vida", procrastinacao: "Mapa da Procrastinação", profissional: "Mapa Profissional", autoestima: "Mapa da Autoestima", dinheiro: "Mapa do Dinheiro" };
  const ICONE = { travas: "🔑", tracos: "🌿", mpcc: "🧭", disc: "📊", ansiedade: "🌊", familia: "🏡", vida: "🎡", procrastinacao: "⏳", profissional: "💼", autoestima: "🌱", dinheiro: "💰" };
  const COM_RESULTADO = { travas: 1, tracos: 1 };   // os demais entram na Etapa 4
  const dataBR = function (iso) { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR"); };

  const r = await supa().rpc("paciente_painel");
  if (r.error || !r.data || !r.data.ok) { TeraCores.aplicar(null, TeraCores.temaSalvo("noite")); $("falhaMsg").textContent = "Não encontrei a sua área. Fale com a sua terapeuta."; $("falha").hidden = false; return; }
  const d = r.data, t = d.terapeuta || {}, prim = String(d.nome || "").split(" ")[0] || "tudo bem", ter = t.primeiro || "a sua terapeuta";

  /* cores da terapeuta + tema (Noite por padrão; o botão troca e o aparelho lembra) */
  const tema = TeraCores.temaSalvo("noite");
  TeraCores.aplicar(t.paleta || null, tema);
  document.querySelectorAll(".t-tema [data-tema]").forEach(function (x) { x.classList.toggle("at", x.dataset.tema === tema); });
  TeraCores.ligarBotaoTema(t.paleta || null);

  $("hero").innerHTML = '<div class="t-foto">' + (t.foto ? '<img alt="" src="' + esc(t.foto) + '">' : "<b>" + esc(String(t.nome || "?").charAt(0).toUpperCase()) + "</b>") + "</div>" +
    '<div><p class="c-olho">Sua área com ' + esc(ter) + "</p><h1>Olá, " + esc(prim) + "!</h1><p>" + esc(t.nome || "") + (t.titulo ? " · " + esc(t.titulo) : "") + "</p></div>";

  /* os mapas que a terapeuta agendou vêm primeiro; depois os que a pessoa comprou */
  const agendados = await MapasCliente.buscar(eu.id), porCodigo = {};
  agendados.forEach(function (x) { porCodigo[x.codigo] = true; });
  const linhaMapa = function (icone, nome, feito, aberto, quando, acao) {
    return '<div class="t-teste"><div><b>' + icone + " " + esc(nome) + '<span class="t-selo ' + (feito ? "ok" : aberto ? "atencao" : "neutro") + '">' + (feito ? "Concluído" : aberto ? "Para fazer" : "Em breve") + "</span></b><small>" + quando + "</small></div><div>" + acao + "</div></div>";
  };
  const linhas = agendados.map(function (x) {
    return linhaMapa(x.icone, x.nome, x.feito, x.pode,
      x.feito ? "Feito em " + dataBR(x.feito_em) : x.pode ? "Já pode fazer. Separe uns minutos com calma." : "Disponível a partir de " + MapasCliente.dataBR(x.desde),
      x.feito ? (x.resultado ? '<a class="t-btn mini" href="terapia.html?aba=testes">Ver o meu resultado</a>' : '<span class="t-selo neutro">' + esc(ter) + " vai liberar o resultado</span>")
        : x.pode ? '<a class="t-btn mini" href="' + esc(MapasCliente.link(t.slug, x.teste, x.codigo)) + '">Fazer o mapa</a>' : "");
  }).concat((d.testes || []).filter(function (x) { return !porCodigo[x.codigo]; }).map(function (x) {
    const feito = !!x.feito_em, nome = (NOME[x.teste] || "Mapa") + (x.modalidade === "casal" ? " (em casal)" : ""), slug = x.slug || t.slug;
    let acao;
    if (!feito) acao = '<a class="t-btn mini" href="' + esc(MapasCliente.link(slug, x.teste, x.codigo)) + '">Fazer o mapa</a>';
    else if (COM_RESULTADO[x.teste] && x.modalidade !== "casal") acao = '<a class="t-btn mini" href="/teste/?t=' + encodeURIComponent(slug) + "&meu=" + encodeURIComponent(x.codigo) + '">Ver o meu resultado</a>';
    else acao = '<span class="t-selo neutro">Resultado em breve aqui</span>';
    return linhaMapa(ICONE[x.teste] || "🗺️", nome, feito, true, feito ? "Feito em " + dataBR(x.feito_em) : "Comprado em " + dataBR(x.comprado_em), acao);
  }));
  $("listaTestes").innerHTML = linhas.length ? linhas.join("") : '<div class="t-vazio"><b>Nenhum mapa por aqui ainda</b>Quando ' + esc(ter) + " separar um mapa para você, ele aparece aqui.</div>";

  /* o processo: cada parte abre (vira link para a área do processo) quando a terapeuta libera aquela seção para o cliente */
  const MODULOS = [
    ["📝", "Minha anamnese", "Conte a sua história com calma, no seu tempo, e a sua terapeuta acompanha cada resposta.", "anamnese", "anamnese"],
    ["✅", "Minhas ações", "As ações combinadas a cada encontro, com a caixa grande de “feito”.", "areas", "areas"],
    ["📅", "Sessões", "O resumo de cada encontro e a tarefa para a semana.", "sessoes", "sessoes"],
    ["📈", "Minha evolução", "A roda da vida e os gráficos de como você está mudando ao longo do processo.", "areas", "geral"],
    ["🗺️", "Mapas e resultados", "Os mapas que você fez e a comparação entre um e outro.", "testes", "testes"]
  ];
  const LIB = {};
  try {
    const ra = await supa().from("terapia_acessos").select("secao,ver,editar").eq("paciente_id", eu.id).eq("perfil_id", eu.id);
    (ra.data || []).forEach(function (a) { if (a.ver || a.editar) LIB[a.secao] = true; });
  } catch (e) {}
  let nLib = 0;
  $("bloqueados").innerHTML = MODULOS.map(function (m) {
    if (LIB[m[3]]) {
      nLib++;
      return '<a class="c-mod" href="terapia.html?aba=' + m[4] + '" style="text-decoration:none;color:inherit;display:block"><span class="ic" aria-hidden="true">' + m[0] + "</span><h3>" + m[1] + "</h3><p>" + m[2] + '</p><span class="estado t-selo ok">Abrir →</span></a>';
    }
    return '<div class="c-mod bloq"><span class="ic" aria-hidden="true">🔒</span><h3>' + m[1] + "</h3><p>" + m[2] + '</p><span class="estado t-selo neutro">Abre quando ' + esc(ter) + " liberar</span></div>";
  }).join("");
  $("seloProcesso").textContent = nLib + " de " + MODULOS.length + (nLib === 1 ? " liberado" : " liberados");

  /* chamar a terapeuta ou o Mauricio (o cliente é da terapeuta; as duas portas ficam abertas) */
  const zap = function (num, msg) { const n = String(num || "").replace(/\D/g, ""); return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(msg) : ""; };
  const lt = zap(t.whatsapp, "Oi, " + (t.primeiro || "") + "! Sou " + prim + ". Entrei na minha área e vi o sistema de acompanhamento. Quero saber como funciona e como começar.");
  const lm = zap(d.mauricio_whatsapp, "Oi, Mauricio! Sou " + prim + ", cliente de " + (t.nome || "uma terapeuta") + ". Vi o sistema de acompanhamento na minha área e quero entender como funciona.");
  $("ctaBotoes").innerHTML = (lt ? '<a class="t-btn" href="' + lt + '" target="_blank" rel="noopener">Falar com ' + esc(t.primeiro || "a minha terapeuta") + "</a>" : "") +
    (lm ? '<a class="t-btn sec" href="' + lm + '" target="_blank" rel="noopener">Falar com o Mauricio</a>' : "") || '<span class="t-selo neutro">Fale com a sua terapeuta para saber mais.</span>';
  $("ctaTexto").textContent = nLib ? "O seu acompanhamento já começou: toque nas partes liberadas acima para ver as suas ações, sessões e a sua evolução." : "Aqui você vê os seus mapas. O acompanhamento completo, com anamnese, ações e sessões, a sua terapeuta libera quando começarem. Chame para entender como funciona.";

  $("area").hidden = false;
  /* a próxima sessão, no horário do aparelho de quem está vendo */
  if (window.ProximaSessao) ProximaSessao.montar($("proximaSessao"), { tema: "tera" });

  /* ---------- orientação guiada: um passo de cada vez, com o trecho em destaque ---------- */
  const PASSOS = [
    { alvo: "hero", titulo: "Bem-vindo(a) à sua área", texto: "Esta é a sua área com " + ter + ". O que você fizer aqui fica guardado, e só você e " + ter + " veem." },
    { alvo: "cartaoTestes", titulo: "Seus mapas", texto: "Aqui ficam os mapas que " + ter + " separou para você e os que você já fez. Toque em “Fazer o mapa” para começar. Quando o resultado estiver liberado, aparece o botão para ver." },
    { alvo: "cartaoProcesso", titulo: "O processo terapêutico", texto: "Estas partes mostram como é o acompanhamento por aqui. Estão com cadeado de propósito: abrem quando " + ter + " liberar." },
    { alvo: "cartaoCta", titulo: "Ficou com curiosidade?", texto: "Toque para falar com " + ter + " ou com o Mauricio e entender como o acompanhamento funciona." }
  ];
  const veu = $("guiaVeu"), dica = $("guiaDica"), btn = $("guiaBtn");
  let i = 0, alvoAtual = null;
  function limpar() { if (alvoAtual) alvoAtual.classList.remove("t-foco"); alvoAtual = null; }
  function fechar() { limpar(); veu.classList.remove("ver"); dica.classList.remove("ver"); btn.hidden = false; btn.classList.remove("pulsa"); try { localStorage.setItem("pp_guia_visto", "1"); } catch (e) {} }
  function mostrar() {
    limpar();
    const p = PASSOS[i], el = $(p.alvo); if (!el) return fechar();
    alvoAtual = el; el.classList.add("t-foco"); el.scrollIntoView({ behavior: "smooth", block: "center" });
    veu.classList.add("ver"); btn.hidden = true;
    dica.innerHTML = "<h3>" + esc(p.titulo) + "</h3><p>" + esc(p.texto) + '</p><div class="l"><span class="pg">' + (i + 1) + " de " + PASSOS.length + "</span><span>" +
      (i > 0 ? '<button type="button" class="v" data-a="v">Voltar</button> ' : "") + '<button type="button" data-a="p">' + (i < PASSOS.length - 1 ? "Próximo" : "Entendi") + '</button> <button type="button" class="x" data-a="x" aria-label="Fechar">✕</button></span></div>';
    dica.classList.add("ver");
  }
  dica.addEventListener("click", function (e) { const a = e.target.closest("button"); if (!a) return; const k = a.dataset.a; if (k === "p") { if (i < PASSOS.length - 1) { i++; mostrar(); } else fechar(); } else if (k === "v") { i = Math.max(0, i - 1); mostrar(); } else fechar(); });
  veu.addEventListener("click", fechar);
  btn.addEventListener("click", function () { i = 0; mostrar(); });
  btn.hidden = false;
  try { if (localStorage.getItem("pp_guia_visto") === "1") btn.classList.remove("pulsa"); } catch (e) {}
})();
