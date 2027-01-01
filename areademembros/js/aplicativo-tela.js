/* Tela "Aplicativo e avisos" (aplicativo.html) */
(async function () {
  "use strict";
  const $ = function (i) { return document.getElementById(i); };
  const eu = await protegerPagina(["master", "suporte", "cliente", "vendedor", "profissional", "paciente"]); if (!eu) return;
  $("voltar").href = PAINEL_DO_PAPEL[eu.papel] || "index.html";
  while (!window.Aplicativo) await new Promise(function (ok) { setTimeout(ok, 40); });
  const A = window.Aplicativo; let x = null, conferiu = false;
  const diz = function (el, t, ruim) { el.textContent = t; el.classList.toggle("ruim", !!ruim); };
  const no = function (tag, txt, cls) { const n = document.createElement(tag); if (txt) n.textContent = txt; if (cls) n.className = cls; return n; };
  const quando = function (i) { const d = new Date(i), h = new Date(), mesmo = d.toDateString() === h.toDateString(); return (mesmo ? "hoje" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })) + " às " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
  function botao(t, f, sec) { const b = no("button", t, "btn auto" + (sec ? " contorno" : "")); b.type = "button"; b.onclick = async function () { b.disabled = true; try { await f(); } catch (e) { diz($("stM"), e.message, true); } b.disabled = false; }; return b; }
  function desenhar() {
    const e = x.e || {}, s = x.s;
    $("cxInstalar").hidden = A.noApp;
    $("stT").textContent = s === "ligado" ? "Avisos ligados neste aparelho" : s === "bloqueado" ? "Avisos bloqueados neste aparelho" : "Avisos desligados neste aparelho";
    $("stP").textContent = { ligado: "Tudo certo. Você recebe mesmo com o aplicativo fechado.", desligado: "Ligue para saber de reuniões, pagamentos, prazos e novidades na hora.",
      bloqueado: A.ios ? "Para liberar: Ajustes do iPhone, Notificações, Ressignificar, Permitir Notificações. Depois volte aqui." : /Android/.test(navigator.userAgent) ? "Para liberar: segure o ícone do aplicativo, toque em Informações, Notificações e permita. Depois volte aqui." : "Para liberar: clique no ícone à esquerda do endereço (ou nos três pontos do aplicativo), Notificações, Permitir. Depois volte aqui.",
      instalar: "No iPhone, os avisos só funcionam dentro do aplicativo. Baixe primeiro e volte aqui por ele.", sem: "Este navegador não consegue receber avisos. Use o Chrome, o Edge ou, no iPhone, o aplicativo instalado pelo Safari." }[s];
    $("stB").replaceChildren.apply($("stB"), s === "ligado" ? [botao("Desligar neste aparelho", async function () { await A.desligar(); diz($("stM"), "Avisos desligados neste aparelho."); await ler(); }, true)] : s === "desligado" ? [botao("Ligar os avisos", async function () { await A.ligar(); await ler(); diz($("stM"), "Pronto. Toque num dos exemplos abaixo para ver como chega."); })] : []);
    $("cxTeste").hidden = s !== "ligado";
    if (e.atende) { $("txAgenda").textContent = "Pedido de horário, cliente que confirmou, resumo do seu dia às 7h e aviso 15 minutos antes de cada atendimento."; $("txAcoes").textContent = "Quando um cliente conclui uma ação, e os prazos das suas."; }
    if (e.master) $("txPag").textContent = "Quando o pagamento de um cliente entra.";
    document.querySelectorAll("[data-pf]").forEach(function (i) { i.checked = !e.preferencias || e.preferencias[i.dataset.pf] !== false; });
    $("cxNov").hidden = !e.master;
    const av = e.avisos || [];
    $("lsAv").replaceChildren.apply($("lsAv"), av.length ? av.map(function (v) { const a = no("a", "", "ap-av" + (v.lido ? "" : " novo")), t = no("time", quando(v.criado_em)); a.href = /^[a-z0-9-]+\.html$/.test(v.url) ? v.url : "index.html"; a.append(no("b", v.titulo), no("span", v.corpo), t); return a; }) : [no("p", "Nenhum aviso ainda. Eles aparecem aqui depois que você liga os avisos.", "vazio")]);
    const ap = e.aparelhos || []; $("cxApar").hidden = !ap.length;
    $("lsAp").replaceChildren.apply($("lsAp"), ap.map(function (p) { const l = no("div", "", "ap-apar"); l.append(no("span", (p.nome || "Aparelho") + (p.este ? " (este)" : ""))); if (!p.este) l.append(botao("Remover", async function () { await A.rpc("app_aparelho_desligar", { p_id: p.id }); await ler(); }, true)); return l; }));
  }
  async function ler() {
    try { x = await A.situacao(); desenhar(); if (x.e && x.e.nao_lidos && !conferiu) { conferiu = true; await A.rpc("app_avisos_lidos"); if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {}); } } catch (e) { $("stP").textContent = "Não consegui conferir agora. Verifique a internet e abra de novo."; }
  }
  document.querySelectorAll("[data-pf]").forEach(function (i) { i.addEventListener("change", async function () { try { const r = await A.rpc("app_preferencias_salvar", { p_tipo: i.dataset.pf, p_ligado: i.checked }); if (!r || !r.ok) throw 0; } catch (e) { i.checked = !i.checked; diz($("stM"), "Não consegui salvar a escolha. Tente de novo.", true); } }); });
  document.querySelectorAll("[data-ex]").forEach(function (b) { b.addEventListener("click", async function () { b.disabled = true;
    try { await A.servidor({ acao: "teste", modelo: b.dataset.ex, espera: true }); diz($("exM"), "Feche o aplicativo agora. O aviso chega em cerca de 8 segundos."); } catch (e) { diz($("exM"), e.message, true); } setTimeout(function () { b.disabled = false; }, 9000); }); });
  /* novidade: mostra quantas pessoas recebem e só envia no segundo toque */
  let pronta = null; const campos = ["nvQuem", "nvT", "nvC", "nvU"];
  function solta(t, ruim) { pronta = null; campos.forEach(function (c) { $(c).disabled = false; }); $("nvB").textContent = "Continuar"; $("nvB").disabled = false; $("nvX").hidden = true; diz($("nvM"), t || "", ruim); }
  $("nvX").onclick = function () { solta(); };
  $("fNov").addEventListener("submit", async function (ev) {
    ev.preventDefault(); const d = { p_publico: $("nvQuem").value, p_titulo: $("nvT").value.trim(), p_corpo: $("nvC").value.trim(), p_url: $("nvU").value };
    if (d.p_titulo.length < 3 || d.p_corpo.length < 3) return diz($("nvM"), "Escreva o título e a mensagem.", true);
    $("nvB").disabled = true;
    try {
      const r = await A.rpc("app_novidade", Object.assign({ p_enviar: !!pronta }, pronta || d)); if (!r || !r.ok) throw new Error((r && r.erro) || "Não deu certo agora.");
      if (pronta) { $("nvT").value = $("nvC").value = ""; return solta("Enviada para " + r.pessoas + (r.pessoas === 1 ? " pessoa." : " pessoas.") + " Chega em até 1 minuto."); }
      if (!r.pessoas) return solta(d.p_publico === "eu" ? "Ligue os avisos neste aparelho primeiro." : "Ninguém desse grupo está com os avisos ligados ainda.", true);
      pronta = d; campos.forEach(function (c) { $(c).disabled = true; }); $("nvB").disabled = false; $("nvB").textContent = "Enviar para " + r.pessoas + (r.pessoas === 1 ? " pessoa" : " pessoas"); $("nvX").hidden = false; diz($("nvM"), "Confira o texto. Depois de enviar, não dá para desfazer.");
    } catch (e) { solta(e.message, true); }
  });
  document.addEventListener("rs-aviso", function () { conferiu = false; ler(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) ler(); });
  await ler(); if (location.hash === "#avisos") $("avisos").scrollIntoView();
})();
