/* Área do cliente de terapeuta (papel "paciente"): meus testes + o processo terapêutico, bloqueado até a terapeuta liberar.
   Visual igual ao dos testes (3D, cores da terapeuta) e orientação guiada passo a passo. */
(async function () {
  const eu = await protegerPagina("paciente");
  if (!eu) return;
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  const NOME = { travas: "Teste de Travas Mentais", tracos: "Teste de Traços de Caráter", mpcc: "MPCC · Perfil Comportamental", disc: "DISC · Análise Comportamental", ansiedade: "Teste de Ansiedade" };
  const COM_RESULTADO = { travas: 1, tracos: 1 };   // os demais entram na Etapa 4
  const PASTAS = { travas: "teste-de-travas", tracos: "tracos-de-carater", mpcc: "mpcc", disc: "disc", ansiedade: "teste-de-ansiedade" };
  const dataBR = function (iso) { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR"); };
  const raiz = document.documentElement.style;

  const r = await supa().rpc("paciente_painel");
  if (r.error || !r.data || !r.data.ok) { $("falhaMsg").textContent = "Não encontrei a sua área. Fale com a sua terapeuta."; $("falha").hidden = false; $("area").hidden = true; return; }
  const d = r.data, t = d.terapeuta || {}, prim = String(d.nome || "").split(" ")[0] || "tudo bem";

  // as cores da terapeuta pintam a área inteira
  const pal = t.paleta || {};
  const set = function (v, x) { if (x) raiz.setProperty(v, x); };
  set("--pp-escuro", pal["--ardosia-escura"] || pal["--ardosia"] || t.tema_cor);
  set("--pp-medio", pal["--ardosia"] || pal["--argila"]);
  set("--pp-ouro", pal["--salvia"] || pal["--argila-clara"]);
  set("--pp-argila", pal["--argila"]);
  set("--pp-texto", pal["--areia"] || pal["--papel"]);

  $("hero").innerHTML = '<div class="pp-foto-anel">' + (t.foto ? '<img class="pp-foto" alt="" src="' + esc(t.foto) + '">' : '<div class="pp-ini">' + esc(String(t.nome || "?").charAt(0).toUpperCase()) + "</div>") + "</div>" +
    "<div><p class=\"pp-olho\" style=\"margin-bottom:4px\">Sua área com " + esc(t.primeiro || "a terapeuta") + "</p><h1>Olá, " + esc(prim) + "!</h1><p>" + esc(t.nome || "") + (t.titulo ? " · " + esc(t.titulo) : "") + "</p></div>";

  const testes = d.testes || [];
  $("listaTestes").innerHTML = testes.length ? testes.map(function (x, i) {
    const feito = !!x.feito_em, nome = (NOME[x.teste] || "Teste") + (x.modalidade === "casal" ? " (em casal)" : "");
    const slug = x.slug || t.slug;
    let acao;
    if (!feito) acao = '<a class="pp-btn mini" href="/' + encodeURIComponent(slug) + "/" + (PASTAS[x.teste] || "teste-de-travas") + "/?c=" + encodeURIComponent(x.codigo) + '">Fazer agora</a>';
    else if (COM_RESULTADO[x.teste] && x.modalidade !== "casal") acao = '<a class="pp-btn mini" href="/teste/?t=' + encodeURIComponent(slug) + "&meu=" + encodeURIComponent(x.codigo) + '">Ver o meu resultado</a>';
    else acao = '<span class="pp-vazio">Resultado em breve aqui</span>';
    return '<div class="pp-teste"><div><b>' + esc(nome) + '<span class="pp-selo' + (feito ? "" : " pend") + '">' + (feito ? "Concluído" : "Para fazer") + "</span></b><small>" +
      (feito ? "Feito em " + dataBR(x.feito_em) : "Comprado em " + dataBR(x.comprado_em)) + "</small></div><div>" + acao + "</div></div>";
  }).join("") : '<p class="pp-vazio">Nenhum teste por aqui ainda.</p>';

  $("bloqueados").innerHTML = [
    ["📝", "Anamnese", "Conte a sua história com calma, no seu tempo, e a sua terapeuta acompanha cada resposta."],
    ["🎯", "Áreas e ações", "As áreas da vida que você quer trabalhar, com metas e ações combinadas a cada encontro."],
    ["📅", "Sessões", "O histórico de cada encontro, o que foi trabalhado e a tarefa para a semana."],
    ["📈", "Minha evolução", "A roda da vida e os gráficos de como você está mudando ao longo do processo."]
  ].map(function (b) { return '<div class="pp-mod"><div class="pp-cad" aria-hidden="true">🔒</div><h3>' + b[1] + "</h3><p>" + b[2] + "</p><em>Abre quando " + esc(t.primeiro || "a sua terapeuta") + " liberar</em></div>"; }).join("");

  // chamar a terapeuta ou o Mauricio (o cliente é da terapeuta; as duas portas ficam abertas)
  const zap = function (num, msg) { const n = String(num || "").replace(/\D/g, ""); return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(msg) : ""; };
  const msgTer = "Oi, " + (t.primeiro || "") + "! Sou " + prim + ". Entrei na minha área do teste e vi o sistema de acompanhamento. Quero saber como funciona e como começar.";
  const msgMau = "Oi, Mauricio! Sou " + prim + ", cliente de " + (t.nome || "uma terapeuta") + ". Vi o sistema de acompanhamento na minha área e quero entender como funciona.";
  const botoes = [], lt = zap(t.whatsapp, msgTer), lm = zap(d.mauricio_whatsapp, msgMau);
  if (lt) botoes.push('<a class="pp-btn" href="' + lt + '" target="_blank" rel="noopener">Falar com ' + esc(t.primeiro || "a minha terapeuta") + "</a>");
  if (lm) botoes.push('<a class="pp-btn sec" href="' + lm + '" target="_blank" rel="noopener">Falar com o Mauricio</a>');
  $("ctaBotoes").innerHTML = botoes.join("") || '<span class="pp-vazio">Fale com a sua terapeuta para saber mais.</span>';
  $("ctaTexto").textContent = "Aqui você vê o resultado dos seus testes. O acompanhamento completo, com anamnese, ações e sessões, a sua terapeuta libera quando começarem. Chame para entender como funciona.";

  $("area").hidden = false;

  /* ---------- orientação guiada: um passo de cada vez, com o trecho em destaque ---------- */
  const PASSOS = [
    { alvo: "hero", titulo: "Bem-vindo(a) à sua área", texto: "Esta é a sua área com " + (t.primeiro || "a sua terapeuta") + ". Tudo o que você fizer aqui fica guardado e só você e " + (t.primeiro || "ela") + " veem." },
    { alvo: "cartaoTestes", titulo: "Seus testes", texto: "Aqui ficam os testes que você fez. Toque em “Ver o meu resultado” para abrir o mapa de novo, quando quiser." },
    { alvo: "cartaoProcesso", titulo: "O processo terapêutico", texto: "Estas áreas mostram como é o acompanhamento por aqui. Elas estão bloqueadas de propósito: abrem quando " + (t.primeiro || "a sua terapeuta") + " liberar." },
    { alvo: "cartaoCta", titulo: "Ficou com curiosidade?", texto: "Toque para falar com " + (t.primeiro || "a sua terapeuta") + " ou com o Mauricio e entender como o acompanhamento funciona." }
  ];
  const veu = $("guiaVeu"), dica = $("guiaDica"), btn = $("guiaBtn");
  let i = 0, alvoAtual = null;
  function limpar() { if (alvoAtual) alvoAtual.classList.remove("pp-foco"); alvoAtual = null; }
  function fechar() { limpar(); veu.classList.remove("ver"); dica.classList.remove("ver"); btn.hidden = false; try { localStorage.setItem("pp_guia_visto", "1"); } catch (e) {} btn.classList.remove("pulsa"); }
  function mostrar() {
    limpar();
    const p = PASSOS[i], el = $(p.alvo); if (!el) return fechar();
    alvoAtual = el; el.classList.add("pp-foco"); el.scrollIntoView({ behavior: "smooth", block: "center" });
    veu.classList.add("ver"); btn.hidden = true;
    dica.innerHTML = '<h3>' + esc(p.titulo) + "</h3><p>" + esc(p.texto) + '</p><div class="l"><span class="pg">' + (i + 1) + " de " + PASSOS.length + '</span><span>' +
      (i > 0 ? '<button type="button" class="v" data-a="v">Voltar</button> ' : "") + '<button type="button" data-a="p">' + (i < PASSOS.length - 1 ? "Próximo" : "Entendi") + '</button> <button type="button" class="x" data-a="x" aria-label="Fechar">✕</button></span></div>';
    dica.classList.add("ver");
  }
  dica.addEventListener("click", function (e) { const a = e.target.closest("button"); if (!a) return; const k = a.dataset.a; if (k === "p") { if (i < PASSOS.length - 1) { i++; mostrar(); } else fechar(); } else if (k === "v") { i = Math.max(0, i - 1); mostrar(); } else fechar(); });
  veu.addEventListener("click", fechar);
  btn.addEventListener("click", function () { i = 0; mostrar(); });
  btn.hidden = false;
  let visto = false; try { visto = localStorage.getItem("pp_guia_visto") === "1"; } catch (e) {}
  if (visto) btn.classList.remove("pulsa");
})();
