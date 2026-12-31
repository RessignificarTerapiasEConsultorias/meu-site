/* Plano de ação: cada ação com responsável e prazo. Quem atende cria e acompanha de todos; o cliente vê o dele e marca o que fez. */
(async function () {
  "use strict";
  const A = AG, esc = A.esc, raiz = A.$("#plano");
  if (!(await A.entrar())) return;
  let quem = new URLSearchParams(location.search).get("p") || "", l = [], filtro = "tudo";
  async function carregar() {
    if (!A.prof) {
      const h = A.hoje(), r = await supa().rpc("agenda_lista", { p_de: h, p_ate: h });
      if (!r.error && r.data && r.data.ok) { A.contexto(r.data); await A.carregarClientes(); }
      if (quem && quem !== "eu" && !A.nome(quem)) quem = "";
    }
    const r = await supa().from("acoes").select("id,perfil_id,titulo,plano,responsavel,de_quem,prazo,status,comentario_cliente,concluida_em,contexto").neq("status", "cancelado").order("prazo", { ascending: true, nullsFirst: false });
    if (r.error) { raiz.innerHTML = '<div class="cartao"><p>Não consegui abrir o plano agora.</p><button type="button" class="btn auto" onclick="location.reload()">Tentar de novo</button></div>'; return; }
    l = r.data.filter(function (a) { return !A.atende || a.perfil_id === A.eu.id || A.nome(a.perfil_id); }); desenhar();
  }
  const minha = function (a) { return a.perfil_id === A.eu.id ? a.de_quem === "cliente" || A.atende : a.de_quem === "profissional"; };
  const feita = function (a) { return a.status === "feito"; };
  const atrasada = function (a) { return !feita(a) && a.prazo && a.prazo < A.hoje(); };
  function cartao(a) {
    const eu = minha(a), mexe = A.atende || eu, nome = eu ? "Você" : a.perfil_id === A.eu.id ? A.prof : a.responsavel || A.primeiro(A.nome(a.perfil_id));
    return '<article class="pl-a' + (feita(a) ? " feito" : atrasada(a) ? " atraso" : "") + '">' +
      '<button type="button" class="pl-ok" data-ok="' + a.id + '"' + (mexe ? "" : " disabled") + ' aria-pressed="' + feita(a) + '" aria-label="' + (feita(a) ? "Reabrir" : "Marcar como feita") + ": " + esc(a.titulo) + '">' + (feita(a) ? "✓" : "") + "</button>" +
      '<div class="pl-m"><b>' + esc(a.titulo) + "</b>" + (a.plano ? "<p>" + esc(a.plano).replace(/\n/g, "<br>") + "</p>" : "") + (a.comentario_cliente ? '<p class="pl-com">“' + esc(a.comentario_cliente) + "”</p>" : "") +
      '<div class="pl-pe"><span class="pl-q' + (eu ? " eu" : "") + '">' + esc(nome) + "</span>" + (A.atende && (!quem || quem === "eu") && a.perfil_id !== A.eu.id && A.primeiro(nome) !== A.primeiro(A.nome(a.perfil_id)) ? "<span>Plano de " + esc(A.primeiro(A.nome(a.perfil_id))) + "</span>" : "") +
      '<span class="pl-pz">' + (feita(a) ? "Feita" + (a.concluida_em ? " em " + A.curto(a.concluida_em) : "") : a.prazo ? (atrasada(a) ? "Atrasada " : "Prazo ") + A.quando(a.prazo) + (Math.abs(A.dias(A.hoje(), a.prazo)) < 8 ? " (" + A.curto(a.prazo) + ")" : "") : "Sem prazo") + "</span></div></div>" +
      '<div class="pl-b">' + (mexe && !feita(a) ? '<button type="button" class="ag-b" data-and="' + a.id + '" aria-pressed="' + (a.status === "em_andamento") + '">' + (a.status === "em_andamento" ? "Em andamento" : "Comecei") + "</button>" : "") +
      (A.atende ? '<button type="button" class="ag-b" data-ed="' + a.id + '">Editar</button>' : eu ? '<button type="button" class="ag-b" data-com="' + a.id + '">Comentar</button>' : "") + "</div></article>";
  }
  function desenhar() {
    const v = l.filter(function (a) { return !quem || (quem === "eu" ? minha(a) : a.perfil_id === quem); }), f = v.filter(feita).length, at = v.filter(atrasada).length, ab = v.length - f, pc = v.length ? Math.round(100 * f / v.length) : 0;
    const w = v.filter(function (a) { return filtro === "tudo" || (filtro === "minhas" ? minha(a) : !minha(a)); }), semana = A.soma(A.hoje(), 7);
    const g = [["Atrasadas", w.filter(atrasada)], ["Próximos 7 dias", w.filter(function (a) { return !feita(a) && a.prazo && a.prazo >= A.hoje() && a.prazo <= semana; })], ["Depois", w.filter(function (a) { return !feita(a) && a.prazo > semana; })], ["Sem prazo", w.filter(function (a) { return !feita(a) && !a.prazo; })]];
    const feitas = w.filter(feita).sort(function (a, b) { return String(b.concluida_em || "").localeCompare(String(a.concluida_em || "")); });
    const conta = function (id) { const n = l.filter(function (a) { return a.perfil_id === id && !feita(a); }).length; return n ? " (" + n + ")" : ""; };
    raiz.innerHTML = '<div class="ag-topo"><h1>Plano de ação</h1><div class="ag-topo-b"><a class="btn auto contorno" href="agenda.html">Agenda</a>' + (A.atende ? '<button type="button" class="btn auto" data-nova>+ Nova ação</button>' : "") + "</div></div>" +
      (A.atende ? '<label class="ag-c pl-quem"><span>De quem</span><select id="plQ"><option value="">Todas as pessoas</option><option value="eu">As que eu tenho que fazer</option>' + A.clientes.map(function (c) { return '<option value="' + c.id + '">' + esc(c.nome) + conta(c.id) + "</option>"; }).join("") + "</select></label>" : "") +
      '<section class="pl-res"><div><b>' + ab + "</b><span>" + (ab === 1 ? "aberta" : "abertas") + '</span></div><div class="' + (at ? "ruim" : "") + '"><b>' + at + "</b><span>" + (at === 1 ? "atrasada" : "atrasadas") + "</span></div><div><b>" + f + "</b><span>" + (f === 1 ? "feita" : "feitas") + '</span></div><div class="pl-barra"><span>' + pc + '% do plano feito</span><i><em style="width:' + pc + '%"></em></i></div></section>' +
      (quem === "eu" ? "" : '<div class="ag-vistas pl-f" role="group" aria-label="Quem faz">' + [["tudo", "Todas"], ["minhas", "Minhas"], ["outras", A.atende ? "Do cliente" : "De " + A.prof]].map(function (x) { return '<button type="button" data-f="' + x[0] + '" aria-pressed="' + (filtro === x[0]) + '">' + esc(x[1]) + "</button>"; }).join("") + "</div>") +
      (g.map(function (x) { return x[1].length ? '<section class="pl-g"><h2>' + x[0] + "</h2>" + x[1].map(cartao).join("") + "</section>" : ""; }).join("") || '<div class="ag-bloco"><p class="ag-vazio">' + (A.atende ? "Nenhuma ação aberta aqui. Toque em + Nova ação para combinar o próximo passo." : "Nenhuma ação aberta. Quando vocês combinarem um próximo passo, ele aparece aqui.") + "</p></div>") +
      (feitas.length ? '<details class="pl-g"><summary>Feitas (' + feitas.length + ")</summary>" + feitas.map(cartao).join("") + "</details>" : "");
    const q = A.$("#plQ"); if (q) { q.value = quem; q.onchange = function () { quem = q.value; filtro = "tudo"; history.replaceState(null, "", quem ? "?p=" + quem : location.pathname); desenhar(); }; }
  }
  const de = function (id) { return l.find(function (a) { return a.id === id; }); };
  raiz.addEventListener("click", async function (e) {
    const q = function (s) { return e.target.closest(s); }; let x;
    if (q("[data-nova]")) return A.janelaAcao(null, quem === "eu" ? A.eu.id : quem, "", carregar);
    if ((x = q("[data-f]"))) { filtro = x.dataset.f; return desenhar(); }
    if ((x = q("[data-ed]"))) return A.janelaAcao(de(x.dataset.ed), null, null, carregar);
    if ((x = q("[data-ok]"))) { x.disabled = true; await A.mudarStatus(x.dataset.ok, feita(de(x.dataset.ok)) ? "a_fazer" : "feito"); return carregar(); }
    if ((x = q("[data-and]"))) { x.disabled = true; await A.mudarStatus(x.dataset.and, de(x.dataset.and).status === "em_andamento" ? "a_fazer" : "em_andamento"); return carregar(); }
    if ((x = q("[data-com]"))) {
      const a = de(x.dataset.com), j = A.janela("Como foi?", '<label class="ag-c"><span>' + esc(a.titulo) + '</span><textarea id="cmT" rows="4" maxlength="1000">' + esc(a.comentario_cliente) + "</textarea></label>", '<button type="button" class="btn auto" id="cmOk">Salvar</button>');
      A.$("#cmOk", j).onclick = async function () { const r = await supa().from("acoes").update({ comentario_cliente: A.$("#cmT", j).value.trim() || null }).eq("id", a.id); if (r.error) return aviso("Não consegui salvar.", true); A.fechar(); aviso("Comentário salvo."); carregar(); };
    }
  });
  carregar();
})();
