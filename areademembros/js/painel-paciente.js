/* Área do cliente de terapeuta (papel "paciente"): meus testes + o processo terapêutico, bloqueado até a terapeuta liberar. */
(async function () {
  const eu = await protegerPagina("paciente");
  if (!eu) return;
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  const NOME = { travas: "Teste de Travas Mentais", tracos: "Teste de Traços de Caráter", mpcc: "MPCC · Perfil Comportamental", disc: "DISC · Análise Comportamental", ansiedade: "Teste de Ansiedade" };
  const COM_RESULTADO = { travas: 1, tracos: 1 };   // os demais entram na Etapa 4
  const dataBR = function (iso) { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR"); };

  const r = await supa().rpc("paciente_painel");
  if (r.error || !r.data || !r.data.ok) { $("falhaMsg").textContent = "Não encontrei a sua área. Fale com a sua terapeuta."; $("falha").hidden = false; return; }
  const d = r.data, t = d.terapeuta || {}, prim = String(d.nome || "").split(" ")[0] || "tudo bem";

  // cores da terapeuta
  const pal = t.paleta || {}, cor = pal["--ardosia-escura"] || pal["--ardosia"] || t.tema_cor, ouro = pal["--argila"] || pal["--salvia"];
  if (cor) document.documentElement.style.setProperty("--navy", cor);
  if (ouro) document.documentElement.style.setProperty("--gold", ouro);

  $("hero").innerHTML = (t.foto ? '<img class="pa-foto" alt="" src="' + esc(t.foto) + '">' : '<div class="pa-ini">' + esc(String(t.nome || "?").charAt(0).toUpperCase()) + "</div>") +
    "<div><h1>Olá, " + esc(prim) + "!</h1><p>Esta é a sua área " + "com " + "<b>" + esc(t.nome || "a sua terapeuta") + "</b>" + (t.titulo ? " · " + esc(t.titulo) : "") + ".</p></div>";

  const testes = d.testes || [];
  $("listaTestes").innerHTML = testes.length ? testes.map(function (x) {
    const feito = !!x.feito_em, nome = (NOME[x.teste] || "Teste") + (x.modalidade === "casal" ? " (em casal)" : "");
    const link = "/teste/?t=" + encodeURIComponent(x.slug || t.slug) + "&meu=" + encodeURIComponent(x.codigo);
    let acao;
    if (!feito) acao = "";   // o botão "Fazer agora" entra logo abaixo
    else if (COM_RESULTADO[x.teste] && x.modalidade !== "casal") acao = '<a class="btn peq" href="' + link + '">Ver o meu resultado</a>';
    else acao = '<span class="vazio">Resultado em breve aqui</span>';
    return '<div class="pa-teste"><div><b>' + esc(nome) + '<span class="pa-selo' + (feito ? "" : " pend") + '">' + (feito ? "Concluído" : "Para fazer") + "</span></b><small>" +
      (feito ? "Feito em " + dataBR(x.feito_em) : "Comprado em " + dataBR(x.comprado_em)) + "</small></div><div>" + acao + "</div></div>";
  }).join("") : '<p class="vazio">Nenhum teste por aqui ainda.</p>';
  // teste ainda não feito: botão para começar (link do teste com o código)
  testes.forEach(function (x, i) {
    if (x.feito_em) return;
    const pastas = { travas: "teste-de-travas", tracos: "tracos-de-carater", mpcc: "mpcc", disc: "disc", ansiedade: "teste-de-ansiedade" };
    const caixa = $("listaTestes").children[i]; if (!caixa) return;
    const a = document.createElement("a"); a.className = "btn peq"; a.textContent = "Fazer agora";
    a.href = "/" + encodeURIComponent(x.slug || t.slug) + "/" + (pastas[x.teste] || "teste-de-travas") + "/?c=" + encodeURIComponent(x.codigo);
    caixa.lastElementChild.innerHTML = ""; caixa.lastElementChild.appendChild(a);
  });

  $("bloqueados").innerHTML = [
    ["Anamnese", "Conte a sua história com calma, no seu tempo, e a sua terapeuta acompanha cada resposta."],
    ["Áreas e ações", "As áreas da sua vida que você quer trabalhar, com metas e ações combinadas a cada encontro."],
    ["Sessões", "O histórico de cada encontro, o que foi trabalhado e a tarefa para a semana."],
    ["Minha evolução", "A roda da vida e os gráficos de como você está mudando ao longo do processo."]
  ].map(function (b) { return '<div class="pa-bloq"><b>' + b[0] + "</b><span>" + b[1] + "</span></div>"; }).join("");

  // chamar a terapeuta ou o Mauricio (o cliente é da terapeuta; as duas portas ficam abertas)
  const zap = function (num, msg) { const n = String(num || "").replace(/\D/g, ""); return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(msg) : ""; };
  const msgTer = "Oi, " + (t.primeiro || "") + "! Sou " + prim + ". Entrei na minha área do teste e vi o sistema de acompanhamento. Quero saber como funciona e como começar.";
  const msgMau = "Oi, Mauricio! Sou " + prim + ", cliente de " + (t.nome || "uma terapeuta") + ". Vi o sistema de acompanhamento na minha área e quero entender como funciona.";
  const botoes = [];
  const lt = zap(t.whatsapp, msgTer), lm = zap(d.mauricio_whatsapp, msgMau);
  if (lt) botoes.push('<a class="ce-btn" href="' + lt + '" target="_blank" rel="noopener">Falar com ' + esc(t.primeiro || "a minha terapeuta") + "</a>");
  if (lm) botoes.push('<a class="ce-btn sec" href="' + lm + '" target="_blank" rel="noopener">Falar com o Mauricio</a>');
  $("ctaBotoes").innerHTML = botoes.join("") || '<span class="vazio" style="color:#fff">Fale com a sua terapeuta para saber mais.</span>';
  $("ctaTexto").textContent = "Aqui você vê o resultado dos seus testes. O acompanhamento completo, com anamnese, ações e sessões, a sua terapeuta libera quando começarem. Chame para entender como funciona.";

  $("area").hidden = false;
})();
