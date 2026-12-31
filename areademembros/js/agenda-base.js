/* O que a Agenda e o Plano de ação usam em comum: datas, janela, lista de clientes e a janela da ação. */
window.AG = (function () {
  "use strict";
  const A = { eu: null, master: false, atende: false, prof: "", clientes: [], fuso: Fuso.local() };
  const z = function (n) { return String(n).padStart(2, "0"); };
  A.esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  A.$ = function (s, r) { return (r || document).querySelector(s); };
  A.primeiro = function (n) { return String(n || "").trim().split(/\s+/)[0] || ""; };
  A.agora = function () { return Fuso.relogio(new Date(), A.fuso); };
  A.hoje = function () { return A.agora().data; };
  A.d = function (iso) { const p = iso.split("-"); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); };
  A.iso = function (d) { return d.getUTCFullYear() + "-" + z(d.getUTCMonth() + 1) + "-" + z(d.getUTCDate()); };
  A.soma = function (iso, n) { const d = A.d(iso); d.setUTCDate(d.getUTCDate() + n); return A.iso(d); };
  A.dias = function (a, b) { return Math.round((A.d(b) - A.d(a)) / 864e5); };
  A.fmt = function (iso, op) { const t = new Intl.DateTimeFormat("pt-BR", Object.assign({ timeZone: "UTC" }, op)).format(A.d(iso)); return t.charAt(0).toUpperCase() + t.slice(1); };
  A.longo = function (iso) { return A.fmt(iso, { weekday: "long", day: "numeric", month: "long" }); };
  A.curto = function (iso) { return iso.slice(8, 10) + "/" + iso.slice(5, 7) + (iso.slice(0, 4) !== A.hoje().slice(0, 4) ? "/" + iso.slice(0, 4) : ""); };
  A.min = function (h) { const p = String(h).split(":"); return +p[0] * 60 + +p[1]; };
  A.hm = function (m) { return z(Math.floor(m / 60) % 24) + ":" + z(m % 60); };
  A.quando = function (iso) { const n = A.dias(A.hoje(), iso); return n === 0 ? "hoje" : n === 1 ? "amanhã" : n === -1 ? "ontem" : n < 0 ? "há " + -n + " dias" : n < 8 ? "em " + n + " dias" : "até " + A.curto(iso); };
  A.dinheiro = function (v, m) { try { return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: m || "BRL" }); } catch (e) { return "R$ " + v; } };

  /* janela única: dentro(html), e quem abriu liga os botões */
  A.janela = function (titulo, corpo, botoes) {
    const j = A.$("#agDlg"); j.onchange = null;   /* a janela anterior podia estar ouvindo */
    j.innerHTML = '<div class="ag-dlg-cab"><h2>' + A.esc(titulo) + '</h2><button type="button" class="ag-x" data-fecha aria-label="Fechar">×</button></div>' + corpo + '<div class="ag-dlg-pe">' + (botoes || "") + "</div>";
    if (!j.open) j.showModal();
    return j;
  };
  A.fechar = function () { const j = A.$("#agDlg"); if (j.open) j.close(); };
  document.addEventListener("click", function (e) { if (e.target.closest("[data-fecha]") || e.target.id === "agDlg") A.fechar(); });

  /* com a janela aberta, o aviso aparece dentro dela (senão ficaria escondido atrás) */
  const aviso0 = window.aviso;
  window.aviso = function () { aviso0.apply(null, arguments); const j = A.$("#agDlg"); (j.open ? j : document.body).appendChild(document.getElementById("toast")); };
  A.entrar = async function () {
    const p = await protegerPagina(["master", "suporte", "cliente", "vendedor", "profissional", "paciente"]);
    if (!p) return false;
    A.eu = p; A.master = p.papel === "master";
    return true;
  };
  A.contexto = function (r) { A.atende = !!r.atende; A.prof = r.profissional || ""; };
  A.carregarClientes = async function () {
    if (!A.atende) return;
    const r = await supa().rpc("terapia_pacientes_lista");
    A.clientes = (Array.isArray(r.data) ? r.data : []).filter(function (c) { return c.id !== A.eu.id; }).sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), "pt-BR"); });
  };
  A.nome = function (id) { if (A.eu && id === A.eu.id) return A.eu.nome; const c = A.clientes.find(function (x) { return x.id === id; }); return c ? c.nome : ""; };
  A.selCliente = function (id, vazio) {
    return '<select id="' + id + '">' + (vazio || '<option value="">Escolha a pessoa</option>' + (A.pedeReuniao() && A.atende ? '<option value="pedir">' + A.esc(A.prof) + " (precisa confirmar)</option>" : "")) + A.clientes.map(function (c) { return '<option value="' + c.id + '">' + A.esc(c.nome) + "</option>"; }).join("") + "</select>";
  };
  /* em que parte da área do cliente a ação mora: terapia, mentoria ou consultoria */
  A.contextoDe = function (pid) {
    const c = A.clientes.find(function (x) { return x.id === pid; }); if (!c) return "consultoria";
    const s = c.servicos || [];
    return s.indexOf("consultoria_empresarial") > -1 ? "consultoria" : s.indexOf("mentoria") > -1 ? "mentoria" : "terapia";
  };

  /* quem não é o master pode pedir uma reunião a quem atende (e espera ele confirmar) */
  A.pedeReuniao = function () { return !A.master && A.eu.papel !== "suporte" && !!A.prof; };
  /* o cliente cria uma ação para ele mesmo; quem atende também vê */
  A.minhaAcao = function (dia, depois) {
    const j = A.janela("Nova ação", '<label class="ag-c"><span>O que você vai fazer</span><input id="acT" maxlength="140" placeholder="Ex.: Ligar para a gráfica"></label><label class="ag-c"><span>Como fazer (opcional)</span><textarea id="acC" rows="3" maxlength="2000"></textarea></label><label class="ag-c"><span>Para quando</span><input type="date" id="acD" value="' + A.esc(dia) + '"></label><p class="ag-nota">Entra na sua agenda e no seu plano de ação. ' + A.esc(A.prof) + " também vê.</p>", '<button type="button" class="btn auto" id="acOk">Criar ação</button>');
    A.$("#acOk", j).onclick = async function () {
      const t = A.$("#acT", j).value.trim(), d = A.$("#acD", j).value;
      if (!t) return aviso("Escreva o que você vai fazer.", true);
      if (!d) return aviso("Escolha o dia.", true);
      this.disabled = true; const r = await supa().rpc("agenda_acao_minha", { p_titulo: t, p_prazo: d, p_plano: A.$("#acC", j).value.trim() || null }); this.disabled = false;
      if (r.error || !r.data || !r.data.ok) return aviso("Não consegui salvar. Tente de novo.", true);
      A.fechar(); aviso("Ação criada. Já está na agenda."); depois();
    };
  };

  /* criar ou editar uma ação (só quem atende) */
  A.janelaAcao = function (a, pid, dia, depois) {
    if (!A.atende) return A.minhaAcao(dia, depois);
    const nova = !a; a = a || { perfil_id: pid || "", prazo: dia || "", de_quem: "cliente" };
    const so = a.perfil_id === A.eu.id;
    const j = A.janela(nova ? "Nova ação" : "Editar ação",
      '<label class="ag-c"><span>Para quem é o plano</span>' + (nova ? A.selCliente("acP", '<option value="">Escolha a pessoa</option><option value="' + A.eu.id + '">Só eu (ninguém mais vê)</option>') : "<b>" + A.esc(so ? "Só eu" : A.nome(a.perfil_id) || a.com) + "</b>") + "</label>" +
      '<label class="ag-c"><span>O que vai ser feito</span><input id="acT" maxlength="140" placeholder="Ex.: Definir o preço da nova turma" value="' + A.esc(a.titulo) + '"></label>' +
      '<label class="ag-c"><span>Como fazer (opcional)</span><textarea id="acC" rows="3" maxlength="2000">' + A.esc(a.plano) + "</textarea></label>" +
      '<div class="ag-2"><label class="ag-c" id="acQw"><span>Quem faz</span><select id="acQ"><option value="cliente">O cliente</option><option value="profissional">Eu</option><option value="outra">Alguém da equipe do cliente</option></select></label>' +
      '<label class="ag-c"><span>Prazo</span><input type="date" id="acD" value="' + A.esc(a.prazo) + '"></label></div>' +
      '<label class="ag-c" id="acNw"><span>Nome de quem faz</span><input id="acN" maxlength="80" value="' + A.esc(a.responsavel) + '"></label><p class="ag-nota" id="acNota"></p>',
      (nova ? "" : '<button type="button" class="btn auto perigo" id="acX">Excluir</button>') + '<button type="button" class="btn auto" id="acOk">' + (nova ? "Criar ação" : "Salvar") + "</button>");
    const $ = function (s) { return A.$(s, j); }, P = $("#acP"), quem = function () { return P ? P.value : a.perfil_id; };
    if (P) P.value = a.perfil_id;
    const daEquipe = !nova && a.de_quem === "cliente" && a.responsavel && A.primeiro(a.responsavel) !== A.primeiro(A.nome(a.perfil_id));
    $("#acQ").value = a.de_quem === "profissional" ? "profissional" : daEquipe ? "outra" : "cliente";
    const pinta = function () {
      const eu = quem() === A.eu.id, q = eu ? "profissional" : $("#acQ").value, n = A.primeiro(A.nome(quem())) || "O cliente";
      $("#acQw").hidden = eu; $("#acNw").hidden = q !== "outra"; $("#acQ").options[0].textContent = n;
      $("#acNota").textContent = eu ? "Fica só na sua agenda e no seu plano." : "Aparece no plano e na agenda de " + (n === "O cliente" ? "quem você escolher" : n) + " e na sua, no dia do prazo.";
    };
    j.onchange = pinta; pinta();
    $("#acOk").onclick = async function () {
      const p = quem(), t = $("#acT").value.trim(), eu = p === A.eu.id, q = eu ? "profissional" : $("#acQ").value;
      if (!p) return aviso("Escolha de quem é o plano.", true);
      if (!t) return aviso("Escreva o que vai ser feito.", true);
      if (!$("#acD").value) return aviso("Escolha o prazo.", true);
      if (q === "outra" && !$("#acN").value.trim()) return aviso("Escreva o nome de quem faz.", true);
      const reg = { titulo: t, plano: $("#acC").value.trim() || null, prazo: $("#acD").value, de_quem: q === "profissional" ? "profissional" : "cliente", responsavel: q === "outra" ? $("#acN").value.trim() : q === "profissional" ? A.primeiro(A.eu.nome) : A.primeiro(A.nome(p)) || null };
      this.disabled = true;
      const r = nova ? await supa().from("acoes").insert(Object.assign(reg, { perfil_id: p, contexto: eu ? "consultoria" : A.contextoDe(p), criado_por: A.eu.id })) : await supa().from("acoes").update(reg).eq("id", a.id);
      this.disabled = false;
      if (r.error) return aviso("Não consegui salvar. Tente de novo.", true);
      A.fechar(); aviso(nova ? "Ação criada. Já está na agenda." : "Ação salva."); depois();
    };
    if (!nova) $("#acX").onclick = async function () {
      if (this.dataset.certo !== "1") { this.dataset.certo = "1"; this.textContent = "Toque de novo para excluir"; return; }
      const r = await supa().from("acoes").delete().eq("id", a.id);
      if (r.error) return aviso("Não consegui excluir.", true);
      A.fechar(); aviso("Ação excluída."); depois();
    };
  };
  A.mudarStatus = async function (id, status) {
    const r = await supa().from("acoes").update({ status: status }).eq("id", id);
    if (r.error) { aviso("Não consegui salvar. Tente de novo.", true); return false; }
    aviso(status === "feito" ? "Ação concluída." : "Ação atualizada."); return true;
  };
  return A;
})();
