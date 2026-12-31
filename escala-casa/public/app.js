import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, collection, doc, query, where, onSnapshot, setDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig, MEMBROS } from "./config.js";
import { INICIO, REGISTRO, hoje, somar, tarefas } from "./escala.js";

const $ = id => document.getElementById(id);
const app = $("app"), aviso = $("aviso"), dica = $("dica"), dialogo = $("pedir");
const PESSOAS = ["Maurício", "Vitória"], sigla = p => p[0], outro = p => PESSOAS.find(x => x !== p);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const fb = initializeApp(firebaseConfig), auth = getAuth(fb);
auth.languageCode = "pt-BR";
const db = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
if (location.hostname === "127.0.0.1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

const primeiro = d => d < INICIO ? INICIO : d;
let ultimoHoje = hoje(), eu = null, aba = "dia", dia = primeiro(ultimoHoje), periodo = 7;
let marcas = null, pedidos = null, parar = [], desde = "", pedindo = null;

const fmt = (o, d) => new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...o }).format(new Date(d + "T00:00:00Z"));
const dataLonga = d => fmt({ weekday: "long", day: "numeric", month: "long" }, d), dataCurta = d => fmt({ day: "2-digit", month: "2-digit" }, d);
const mesLongo = d => fmt({ month: "long", year: "numeric" }, d);
const maiuscula = s => s[0].toUpperCase() + s.slice(1);
const hora = t => t ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(t.toDate()) : "";

// Situação de cada tarefa. Quando o dia vira, o que não foi marcado passa a contar como não feito.
function situacao(d, t) {
  const id = d + "_" + t.id, m = marcas.get(id), p = pedidos.get(id);
  if (m?.feito) return { s: "feito", m, p };
  if (p?.status === "autorizado") return { s: "autorizado", p };
  return { s: d < ultimoHoje ? "nao" : "aberta", p };
}
const contaFeita = x => x.s === "feito" || x.s === "autorizado";

function avisar(texto, some = true) {
  aviso.textContent = texto; aviso.hidden = !texto;
  clearTimeout(avisar.t); if (some) avisar.t = setTimeout(() => (aviso.hidden = true), 6000);
}

/* ---------- dados ---------- */
function ouvir() {
  const quero = [somar(ultimoHoje, -92), dia.slice(0, 7) + "-01"].sort()[0];
  if (desde && desde <= quero) return;
  pararTudo(); desde = quero; marcas = pedidos = null;
  const erro = () => { desde = ""; avisar("Não consegui carregar os dados. Recarregue a página.", false); };
  const liga = (nome, usar) => onSnapshot(query(collection(db, nome), where("data", ">=", quero)), s => {
    usar(new Map(s.docs.map(x => [x.id, x.data({ serverTimestamps: "estimate" })]))); desenhar();
  }, erro);
  parar = [liga("marcas", x => (marcas = x)), liga("pedidos", x => (pedidos = x))];
}
function pararTudo() { parar.forEach(f => f()); parar = []; desde = ""; }

function marcar(t, feito) {
  setDoc(doc(db, "marcas", dia + "_" + t.id), { data: dia, tarefa: t.id, por: eu, feito, em: serverTimestamp() })
    .catch(() => avisar("Não salvou. Só dá para marcar a sua tarefa, no próprio dia."));
  if (!navigator.onLine) avisar("Sem internet. Reconecte ainda hoje para a marcação valer.");
}
function responder(id, status) {
  updateDoc(doc(db, "pedidos", id), { status, respondidoPor: eu, respondidoEm: serverTimestamp() })
    .then(() => avisar(status === "autorizado" ? "Autorizado. A tarefa passou a contar como feita." : "Pedido não autorizado. A tarefa continua como não feita."))
    .catch(() => avisar("Não consegui responder. Tente de novo."));
}
function abrirPedido(id) {
  const t = tarefas(dia).find(x => x.id === id);
  pedindo = { d: dia, t };
  $("pedir-t").textContent = "Pedir para alterar"; $("motivo").value = "";
  $("pedir-p").textContent = `${t.nome}, ${dataLonga(dia)}. Se ${outro(eu)} autorizar, a tarefa passa a contar como feita.`;
  dialogo.showModal();
}
dialogo.querySelector("form").addEventListener("submit", e => {
  e.preventDefault();
  const texto = $("motivo").value.trim();
  if (texto.length < 5) return avisar("Escreva a justificativa.");
  const { d, t } = pedindo;
  setDoc(doc(db, "pedidos", d + "_" + t.id), { data: d, tarefa: t.id, de: eu, justificativa: texto, status: "pendente", pedidoEm: serverTimestamp() })
    .then(() => avisar(`Pedido enviado para ${outro(eu)}.`)).catch(() => avisar("Não consegui enviar o pedido. Tente de novo."));
  dialogo.close();
});
$("cancelar").addEventListener("click", () => dialogo.close());

/* ---------- telas ---------- */
function telaEntrar() {
  app.innerHTML = `<form class="entrar" id="entrar"><h1>Escala da casa</h1>
  <label>E-mail<input type="email" id="email" autocomplete="username" required></label>
  <label>Senha<input type="password" id="senha" autocomplete="current-password" required></label>
  <button class="forte">Entrar</button><button type="button" class="link" data-esqueci>Esqueci a senha</button></form>`;
}
async function entrar() {
  try { await signInWithEmailAndPassword(auth, $("email").value.trim(), $("senha").value); }
  catch (e) {
    avisar(e.code === "auth/network-request-failed" ? "Sem internet. Tente de novo." : e.code === "auth/too-many-requests" ? "Muitas tentativas. Espere alguns minutos ou troque a senha." : "E-mail ou senha incorretos.");
  }
}
async function enviarTroca(email) {
  if (!email) return avisar("Digite o seu e-mail primeiro.");
  try { await sendPasswordResetEmail(auth, email); avisar("Se o e-mail estiver cadastrado, o link para trocar a senha chega em alguns minutos. Veja também o spam."); }
  catch (e) { avisar(e.code === "auth/invalid-email" ? "Confira o e-mail digitado." : e.code === "auth/user-not-found" ? "Se o e-mail estiver cadastrado, o link para trocar a senha chega em alguns minutos. Veja também o spam." : "Não consegui enviar o e-mail. Tente de novo mais tarde."); }
}

const caixa = ok => `<span class="caixa ${ok ? "marca-ok" : ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg></span>`;
function item(p, t) {
  const x = situacao(dia, t), ok = contaFeita(x), nota = t.nota ? `<small>${t.nota}</small>` : "";
  if (dia === ultimoHoje && p === eu)
    return `<label class="item"><input type="checkbox" data-t="${t.id}" ${ok ? "checked" : ""}>${caixa(false)}<span><b>${t.nome}</b>${nota}${ok ? `<small class="sim">Feito, ${hora(x.m.em)}</small>` : ""}</span></label>`;
  let estado = "";
  if (x.s === "feito") estado = `<small class="sim">Feito, ${hora(x.m.em)}</small>`;
  else if (x.s === "autorizado") estado = `<small class="sim">Feito, autorizado por ${x.p.respondidoPor}</small><small>Justificativa: ${esc(x.p.justificativa)}</small>`;
  else if (x.s === "nao") {
    estado = `<small class="nao">Não feito</small>`;
    if (x.p?.status === "pendente") estado += `<small>Pedido enviado. Aguardando ${outro(p)}.</small>`;
    else {
      if (x.p?.status === "recusado") estado += `<small>${x.p.respondidoPor} não autorizou a alteração.</small>`;
      if (p === eu) estado += `<button class="leve" data-pedir="${t.id}">Pedir para alterar</button>`;
    }
  } else if (dia === ultimoHoje) estado = `<small>Ainda não marcou</small>`;
  return `<div class="item lido">${caixa(ok)}<span><b>${t.nome}</b>${nota}${estado}</span></div>`;
}
function blocoPessoa(p) {
  const lista = tarefas(dia).filter(t => t.de === p), ok = lista.filter(t => contaFeita(situacao(dia, t))).length;
  return `<section class="${sigla(p)}"><header><h2>${p}</h2><span>${ok} de ${lista.length}</span></header>${lista.map(t => item(p, t)).join("")}</section>`;
}
const foiIgnorante = d => marcas.get(d + "_" + REGISTRO.id)?.feito === true;
function blocoRegistro() {
  if (dia > ultimoHoje) return "";
  const m = marcas.get(dia + "_" + REGISTRO.id), sim = foiIgnorante(dia), nome = dia === ultimoHoje ? REGISTRO.nome : REGISTRO.nome.replace(" hoje", "");
  const texto = `<span><b>${nome}</b><small>${sim ? `Marcado por Vitória, ${hora(m.em)}` : dia === ultimoHoje && eu === REGISTRO.de ? "Marque só se aconteceu" : "Não marcado"}</small></span>`;
  return `<section class="V"><header><h2>Registro da Vitória</h2></header>${dia === ultimoHoje && eu === REGISTRO.de
    ? `<label class="item"><input type="checkbox" data-t="${REGISTRO.id}" ${sim ? "checked" : ""}>${caixa(false)}${texto}</label>`
    : `<div class="item lido">${caixa(sim)}${texto}</div>`}</section>`;
}
function blocoPedidos() {
  const l = [...pedidos].filter(([, p]) => p.status === "pendente" && p.de !== eu).sort();
  if (!l.length) return "";
  return `<section class="pedidos"><header><h2>${eu}, falta você responder</h2><span>${l.length}</span></header>${l.map(([id, p]) => {
    const t = tarefas(p.data).find(x => x.id === p.tarefa);
    return `<div class="pedido"><b>${p.de} diz que fez: ${t?.nome ?? ""}</b><br><small>${maiuscula(dataLonga(p.data))}</small><blockquote>Justificativa: ${esc(p.justificativa)}</blockquote><div class="acoes"><button class="leve" data-resp="recusado" data-id="${id}">Não autorizar</button><button class="forte" data-resp="autorizado" data-id="${id}">Autorizar</button></div></div>`;
  }).join("")}</section>`;
}
function telaDia() {
  const rotulo = dia === ultimoHoje ? "Hoje" : dia === somar(ultimoHoje, 1) ? "Amanhã" : dia === somar(ultimoHoje, -1) ? "Ontem" : "";
  const obs = dia > ultimoHoje ? "Dá para marcar quando o dia chegar" : dia < ultimoHoje ? "Dia fechado" : "";
  return blocoPedidos() + `<div class="data"><button data-anda="-1" aria-label="Dia anterior" ${dia <= INICIO ? "disabled" : ""}>‹</button><div><h1>${rotulo || maiuscula(dataLonga(dia))}</h1><p>${[rotulo && maiuscula(dataLonga(dia)), obs].filter(Boolean).join(". ")}</p></div><button data-anda="1" aria-label="Próximo dia">›</button></div>
  ${dia !== primeiro(ultimoHoje) ? `<button class="volta" data-hoje>Voltar para hoje</button>` : ""}${[eu, outro(eu)].map(blocoPessoa).join("")}${blocoRegistro()}`;
}

/* ---------- dashboard: só dias fechados ---------- */
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
function telaPainel() {
  const dias = [];
  for (let d = primeiro(somar(ultimoHoje, -periodo)); d < ultimoHoje; d = somar(d, 1)) dias.push(d);
  const filtro = `<div class="filtro" role="group" aria-label="Período">${[7, 30, 90].map(n => `<button data-periodo="${n}" aria-pressed="${n === periodo}">${n} dias</button>`).join("")}</div>`;
  if (!dias.length) return filtro + `<section><p class="vazio">O primeiro dia da escala é 31 de dezembro. O dashboard começa quando esse dia fechar, à meia-noite.</p></section>`;
  const ontem = dias.at(-1);
  const fecho = `<section><div class="corpo"><h2>Fechamento de ontem, ${dataCurta(ontem)}</h2>${PESSOAS.map(p => {
    const l = tarefas(ontem).filter(t => t.de === p), falta = l.filter(t => !contaFeita(situacao(ontem, t)));
    return `<p style="margin-top:8px"><span class="selo ${sigla(p)}">${p}</span>${l.length - falta.length} de ${l.length} feitas${falta.length ? `. Não fez: ${falta.map(t => t.nome).join(", ")}` : ""}</p>`;
  }).join("")}</div></section>`;
  const ruins = dias.filter(foiIgnorante);
  const registro = `<section><div class="corpo"><h2>Dias em que Maurício foi ignorante</h2><div class="total"><strong>${ruins.length}</strong><span>de ${dias.length} ${dias.length === 1 ? "dia" : "dias"}, segundo a Vitória</span></div>${ruins.length ? `<p style="margin-top:8px">${ruins.map(dataCurta).join(", ")}</p>` : ""}</div></section>`;
  return filtro + fecho + PESSOAS.map(p => {
    let fez = 0, aut = 0, tot = 0; const porTarefa = new Map();
    const linhas = dias.map(d => {
      let a = 0, n = 0;
      for (const t of tarefas(d)) if (t.de === p) {
        const x = situacao(d, t), ok = contaFeita(x), r = porTarefa.get(t.nome) ?? { ok: 0, n: 0 };
        n++; r.n++; if (ok) { a++; r.ok++; } if (x.s === "autorizado") aut++; porTarefa.set(t.nome, r);
      }
      fez += a; tot += n; return { d, a, n };
    });
    return `<section class="${sigla(p)}"><header><h2>${p}</h2></header><div class="corpo">
    <div class="total"><strong>${pct(fez, tot)}%</strong><span>das tarefas feitas</span></div>
    <div class="numeros"><div><b>${fez}</b><span>feitas</span></div><div><b>${tot - fez}</b><span>não feitas</span></div><div><b>${aut}</b><span>feitas com autorização</span></div></div>
    <h3>Tarefas feitas por dia</h3><div class="colunas">${[0, 50, 100].map(v => `<span class="grade" style="bottom:${v}%"><i>${v}%</i></span>`).join("")}${linhas.map(r => `<span class="col ${r.a ? "" : "zero"}" tabindex="0" role="img" data-v="${r.a} de ${r.n} feitas" data-l="${maiuscula(dataLonga(r.d))}" aria-label="${dataLonga(r.d)}: ${r.a} de ${r.n} feitas"><i style="height:${pct(r.a, r.n)}%"></i></span>`).join("")}</div>
    <div class="eixo"><span>${dataCurta(dias[0])}</span>${dias.length > 1 ? `<span>${dataCurta(ontem)}</span>` : ""}</div>
    <h3>Por tarefa</h3>${[...porTarefa].map(([nome, r]) => `<div class="barra"><span>${nome}</span><div><i style="width:${pct(r.ok, r.n)}%"></i></div><b>${pct(r.ok, r.n)}%</b></div>`).join("")}</div>
    <details data-tab="${p}"><summary>Ver em tabela</summary><div class="rola"><table><tr><th>Dia</th><th>Feitas</th><th>Não feitas</th></tr>${[...linhas].reverse().map(r => `<tr><td>${dataCurta(r.d)}</td><td>${r.a}</td><td>${r.n - r.a}</td></tr>`).join("")}</table></div></details></section>`;
  }).join("") + registro;
}

function telaHistorico() {
  const mes = dia.slice(0, 7), dias = [];
  for (let d = primeiro(mes + "-01"); d.slice(0, 7) === mes && d < ultimoHoje; d = somar(d, 1)) dias.unshift(d);
  const nav = `<div class="data"><button data-mes="-1" aria-label="Mês anterior" ${mes <= INICIO.slice(0, 7) ? "disabled" : ""}>‹</button><h1>${maiuscula(mesLongo(mes + "-01"))}</h1><button data-mes="1" aria-label="Próximo mês" ${mes >= ultimoHoje.slice(0, 7) ? "disabled" : ""}>›</button></div>`;
  if (!dias.length) return nav + `<section><p class="vazio">Nenhum dia fechado neste mês ainda.</p></section>`;
  return nav + `<section>${dias.map(d => `<div class="dia"><button data-abre="${d}">${maiuscula(dataLonga(d))}</button>${PESSOAS.map(p => {
    const l = tarefas(d).filter(t => t.de === p).map(t => ({ t, x: situacao(d, t) }));
    const fez = l.filter(o => contaFeita(o.x)).map(o => o.t.nome + (o.x.s === "autorizado" ? " (com autorização)" : "")), falta = l.filter(o => !contaFeita(o.x)).map(o => o.t.nome);
    return `<p><span class="selo ${sigla(p)}">${p}</span>${fez.length ? `<span class="sim">Fez: ${fez.join(", ")}.</span> ` : ""}${falta.length ? `<span class="nao">Não fez: ${falta.join(", ")}.</span>` : ""}</p>`;
  }).join("")}${foiIgnorante(d) ? `<p>Vitória marcou: Maurício foi ignorante.</p>` : ""}</div>`).join("")}</section>`;
}

function desenhar() {
  if (!eu) return;
  dica.hidden = true;
  const foco = document.activeElement?.dataset?.t, abertos = [...app.querySelectorAll("details[open]")].map(x => x.dataset.tab);
  const abas = [["dia", "Tarefas"], ["painel", "Dashboard"], ["hist", "Histórico"]];
  app.innerHTML = `<div class="topo"><h1>Escala da casa</h1><span class="selo ${sigla(eu)}">${eu}</span></div>
  <nav class="abas">${abas.map(([k, n]) => `<button data-aba="${k}" ${aba === k ? 'aria-current="page"' : ""}>${n}</button>`).join("")}</nav>
  ${marcas && pedidos ? { dia: telaDia, painel: telaPainel, hist: telaHistorico }[aba]() : `<p class="vazio">Carregando…</p>`}
  <div class="conta"><button class="link" data-senha>Trocar senha</button><button class="link" data-sair>Sair</button></div>`;
  abertos.forEach(k => app.querySelector(`details[data-tab="${k}"]`)?.setAttribute("open", ""));
  if (foco) app.querySelector(`[data-t="${foco}"]`)?.focus();
}
function ir(d) { dia = primeiro(d); ouvir(); desenhar(); }

app.addEventListener("submit", e => { e.preventDefault(); if (e.target.id === "entrar") entrar(); });
app.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const x = b.dataset;
  if ("esqueci" in x) enviarTroca($("email").value.trim());
  else if ("senha" in x) { if (confirm(`Enviar para ${auth.currentUser.email} um link para trocar a senha?`)) enviarTroca(auth.currentUser.email); }
  else if ("sair" in x) signOut(auth);
  else if (x.aba) { aba = x.aba; if (dia > ultimoHoje) dia = primeiro(ultimoHoje); ouvir(); desenhar(); scrollTo(0, 0); }
  else if (x.periodo) { periodo = +x.periodo; desenhar(); }
  else if (x.anda) ir(somar(dia, +x.anda));
  else if ("hoje" in x) ir(ultimoHoje);
  else if (x.abre) { aba = "dia"; ir(x.abre); scrollTo(0, 0); }
  else if (x.mes) ir(+x.mes < 0 ? somar(dia.slice(0, 7) + "-01", -1) : somar(dia.slice(0, 7) + "-01", 32).slice(0, 7) + "-01");
  else if (x.pedir) abrirPedido(x.pedir);
  else if (x.resp) responder(x.id, x.resp);
});
app.addEventListener("change", e => {
  const t = [...tarefas(dia), REGISTRO].find(x => x.id === e.target.dataset.t);
  if (t) marcar(t, e.target.checked);
});
function mostrarDica(e) {
  const c = e.target.closest?.(".col"); if (!c) { dica.hidden = true; return; }
  dica.replaceChildren(Object.assign(document.createElement("b"), { textContent: c.dataset.v }), c.dataset.l);
  dica.hidden = false;
  const r = c.getBoundingClientRect(), w = dica.offsetWidth;
  dica.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
  dica.style.top = Math.max(8, r.top - dica.offsetHeight - 6) + "px";
}
app.addEventListener("pointerover", mostrarDica); app.addEventListener("focusin", mostrarDica);
addEventListener("scroll", () => (dica.hidden = true), { passive: true });

// Vira o dia mesmo com a página aberta.
function conferirDia() {
  const h = hoje(); if (h === ultimoHoje) return;
  const estavaHoje = dia === primeiro(ultimoHoje); ultimoHoje = h;
  if (eu) estavaHoje ? ir(h) : desenhar();
}
setInterval(conferirDia, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) conferirDia(); });

if (location.hash) history.replaceState(null, "", location.pathname); // links antigos, com código
onAuthStateChanged(auth, u => {
  pararTudo(); marcas = pedidos = null;
  eu = u ? MEMBROS[u.uid] ?? null : null;
  if (u && !eu) { signOut(auth); return avisar("Esta conta não faz parte da escala.", false); }
  if (!eu) { if (dialogo.open) dialogo.close(); return telaEntrar(); }
  avisar(""); aba = "dia"; dia = primeiro(ultimoHoje); ouvir(); desenhar();
});
