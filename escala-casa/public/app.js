import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, collection, doc, query, where, onSnapshot, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig } from "./config.js";
import { INICIO, hoje, somar, tarefas } from "./escala.js";

const app = document.getElementById("app"), aviso = document.getElementById("aviso");
const PESSOAS = ["Maurício", "Vitória"], sigla = p => p[0];
const guarda = { ler: k => { try { return localStorage.getItem(k); } catch { return null; } }, por: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

// O código da casa fica no próprio link (depois do #), e o link salvo na tela inicial continua funcionando.
let codigo = decodeURIComponent(location.hash.slice(1));
if (codigo) guarda.por("casa", codigo); else if ((codigo = guarda.ler("casa") || "")) history.replaceState(null, "", "#" + codigo);

let eu = PESSOAS.includes(guarda.ler("eu")) ? guarda.ler("eu") : null;
let ultimoHoje = hoje();
const primeiro = d => d < INICIO ? INICIO : d;
let dia = primeiro(ultimoHoje), aba = "dia", marcas = null, mesOuvido = "", parar = null, falhou = false;
let db;

const dataLonga = d => new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(d + "T00:00:00Z"));
const mesLongo = d => new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(d + "T00:00:00Z"));
const maiuscula = s => s[0].toUpperCase() + s.slice(1);
const quando = m => m.em ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(m.em.toDate()) : "";
const feita = (d, t) => marcas?.get(d + "_" + t.id)?.feito === true;

function avisar(texto, some = true) {
  aviso.textContent = texto; aviso.hidden = !texto;
  clearTimeout(avisar.t); if (some) avisar.t = setTimeout(() => (aviso.hidden = true), 5000);
}

function ouvir() {
  const mes = dia.slice(0, 7);
  if (mes === mesOuvido) return;
  parar?.(); mesOuvido = mes; marcas = null; falhou = false;
  const q = query(collection(db, "casas", codigo, "marcas"), where("data", ">=", mes + "-01"), where("data", "<=", mes + "-31"));
  parar = onSnapshot(q, s => {
    marcas = new Map(s.docs.map(x => [x.id, x.data({ serverTimestamps: "estimate" })]));
    desenhar();
  }, e => {
    falhou = true; mesOuvido = "";
    desenhar();
    avisar(e.code === "permission-denied" ? "Este link não está completo. Abra o link que você recebeu." : "Não consegui carregar as marcações. Recarregue a página.", false);
  });
}

function marcar(t, feito) {
  const d = dia;
  setDoc(doc(db, "casas", codigo, "marcas", d + "_" + t.id), { data: d, tarefa: t.id, responsavel: t.de, feito, por: eu, em: serverTimestamp() })
    .catch(() => avisar("Não salvou. Confira a internet e marque de novo."));
  if (!navigator.onLine) avisar("Sem internet. A marcação será enviada quando a conexão voltar.");
}

function telaQuem() {
  app.innerHTML = `<div class="quem"><h1>Quem está usando este celular?</h1><p>Seu nome aparece nas tarefas que você marcar.</p>${PESSOAS.map(p => `<button class="${sigla(p)}" data-eu="${p}">${p}</button>`).join("")}</div>`;
}

function blocoPessoa(p) {
  const lista = tarefas(dia).filter(t => t.de === p), prontas = lista.filter(t => feita(dia, t)).length;
  return `<section class="${sigla(p)}"><header><h2>${p}</h2><span>${marcas ? `${prontas} de ${lista.length}` : "…"}</span></header>${lista.map(t => {
    const m = marcas?.get(dia + "_" + t.id), ok = m?.feito === true;
    const estado = ok ? `<small class="sim">Feito por ${m.por}, ${quando(m)}</small>` : marcas && dia < ultimoHoje ? `<small class="nao">Não fez</small>` : "";
    return `<label class="item"><input type="checkbox" data-t="${t.id}" ${ok ? "checked" : ""} ${marcas && dia <= ultimoHoje ? "" : "disabled"}><span class="caixa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg></span><span><b>${t.nome}</b>${t.nota ? `<small>${t.nota}</small>` : ""}${estado}</span></label>`;
  }).join("")}</section>`;
}

function telaDia() {
  const rotulo = dia === ultimoHoje ? "Hoje" : dia === somar(ultimoHoje, 1) ? "Amanhã" : dia === somar(ultimoHoje, -1) ? "Ontem" : "";
  const futuro = dia > ultimoHoje ? "Você poderá marcar quando o dia chegar" : "";
  return `<div class="data"><button data-anda="-1" aria-label="Dia anterior" ${dia <= INICIO ? "disabled" : ""}>‹</button><div><h1>${rotulo || maiuscula(dataLonga(dia))}</h1><p>${[rotulo && maiuscula(dataLonga(dia)), futuro].filter(Boolean).join(". ")}</p></div><button data-anda="1" aria-label="Próximo dia">›</button></div>
  ${dia !== primeiro(ultimoHoje) ? `<button class="volta" data-hoje>Voltar para hoje</button>` : ""}
  ${[eu, PESSOAS.find(p => p !== eu)].map(blocoPessoa).join("")}`;
}

function telaHistorico() {
  const mes = dia.slice(0, 7), dias = [];
  for (let d = primeiro(mes + "-01"); d.slice(0, 7) === mes && d <= ultimoHoje; d = somar(d, 1)) dias.unshift(d);
  const nav = `<div class="data"><button data-mes="-1" aria-label="Mês anterior" ${mes <= INICIO.slice(0, 7) ? "disabled" : ""}>‹</button><h1>${maiuscula(mesLongo(mes + "-01"))}</h1><button data-mes="1" aria-label="Próximo mês" ${mes >= ultimoHoje.slice(0, 7) ? "disabled" : ""}>›</button></div>`;
  if (!marcas) return nav + `<p class="vazio">${falhou ? "Marcações indisponíveis." : "Carregando…"}</p>`;
  if (!dias.length) return nav + `<p class="vazio">A escala começa em 31 de dezembro. O histórico aparece a partir desse dia.</p>`;
  const placar = PESSOAS.map(p => {
    let fez = 0, nao = 0;
    for (const d of dias) for (const t of tarefas(d)) {
      if (feita(d, t)) marcas.get(d + "_" + t.id).por === p && fez++;
      else if (t.de === p && d < ultimoHoje) nao++;
    }
    return `<section class="${sigla(p)}"><header><h2>${p}</h2></header><div><strong>${fez}</strong> fez<br><strong>${nao}</strong> não fez</div></section>`;
  }).join("");
  const linhas = dias.map(d => `<div class="dia"><button data-abre="${d}">${maiuscula(dataLonga(d))}</button>${PESSOAS.map(p => {
    const l = tarefas(d).filter(t => t.de === p), falta = l.filter(t => !feita(d, t)).map(t => t.nome), fez = l.filter(t => feita(d, t)).map(t => {
      const por = marcas.get(d + "_" + t.id).por; return t.nome + (por !== p ? ` (por ${por})` : "");
    });
    return `<p><span class="selo ${sigla(p)}">${p}</span>${fez.length ? `<span class="sim">Fez: ${fez.join(", ")}.</span> ` : ""}${falta.length ? (d < ultimoHoje ? `<span class="nao">Não fez: ${falta.join(", ")}.</span>` : `Falta: ${falta.join(", ")}.`) : ""}</p>`;
  }).join("")}</div>`).join("");
  return nav + `<div class="placar">${placar}</div><section>${linhas}</section>`;
}

function desenhar() {
  if (!eu) return telaQuem();
  const foco = document.activeElement?.dataset?.t;
  app.innerHTML = `<div class="topo"><h1>Escala da casa</h1><button class="eu ${sigla(eu)}" data-trocar aria-label="Você é ${eu}. Trocar pessoa">${eu} · trocar</button></div>
  <nav class="abas"><button data-aba="dia" ${aba === "dia" ? 'aria-current="page"' : ""}>Tarefas do dia</button><button data-aba="hist" ${aba === "hist" ? 'aria-current="page"' : ""}>Quem fez</button></nav>${aba === "dia" ? telaDia() : telaHistorico()}`;
  if (foco) app.querySelector(`[data-t="${foco}"]`)?.focus();
}

function ir(d) { dia = primeiro(d); ouvir(); desenhar(); }

app.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const x = b.dataset;
  if (x.eu) { eu = x.eu; guarda.por("eu", eu); desenhar(); }
  else if ("trocar" in x) { eu = null; desenhar(); }
  else if (x.aba) { aba = x.aba; if (dia > ultimoHoje) dia = primeiro(ultimoHoje); ouvir(); desenhar(); }
  else if (x.anda) ir(somar(dia, +x.anda));
  else if ("hoje" in x) ir(ultimoHoje);
  else if (x.abre) { aba = "dia"; ir(x.abre); scrollTo(0, 0); }
  else if (x.mes) {
    const alvo = +x.mes < 0 ? somar(dia.slice(0, 7) + "-01", -1) : somar(dia.slice(0, 7) + "-01", 32).slice(0, 7) + "-01";
    ir(alvo);
  }
});
app.addEventListener("change", e => {
  const t = tarefas(dia).find(x => x.id === e.target.dataset.t);
  if (t) marcar(t, e.target.checked);
});
// Vira o dia mesmo com a página aberta.
function conferirDia() {
  const h = hoje(); if (h === ultimoHoje) return;
  const estavaHoje = dia === primeiro(ultimoHoje); ultimoHoje = h;
  if (estavaHoje) ir(h); else desenhar();
}
setInterval(conferirDia, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) conferirDia(); });
addEventListener("hashchange", () => location.reload());

if (!codigo) {
  app.innerHTML = `<div class="quem"><h1>Abra pelo link completo</h1><p>Use o link que você recebeu. Ele termina com o código da casa.</p></div>`;
} else {
  db = initializeFirestore(initializeApp(firebaseConfig), { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (firebaseConfig.projectId.startsWith("demo-")) connectFirestoreEmulator(db, "127.0.0.1", 8080);
  ouvir(); desenhar();
}
