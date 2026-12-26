/* Armas, proteção, moedas e loja do tiro. As moedas e as compras ficam guardadas no aparelho da pessoa; não há dinheiro de verdade.
   Para mudar preço ou força, mexa só nestas listas. Quanto cada proteção segura está em corpo.js.
   tiros: quantos cabem na arma. intervalo: tempo entre tiros (s). recarga: tempo para recarregar (s). auto: atira enquanto o botão está apertado.
   forca: machuca pessoas (1 = revólver). dano: machuca robôs. solto e mirando: quanto o tiro pode sair do centro (radianos). coice: quanto a mira sobe a cada tiro.
   balas: chumbos por tiro. zoom: graus que a mira aproxima. vel e area: só o foguete, que voa e explode */
export const ARMAS = [
  { nome: "Revólver",           tiros: 6,  intervalo: .42, recarga: 2.4, forca: 1,   dano: 2,   solto: .03,  mirando: .003, coice: .05,  zoom: 20, preco: 0,    frase: "Seis tiros no tambor. É a arma de quem começa." },
  { nome: "Pistola de 10",      tiros: 10, intervalo: .25, recarga: 1.6, forca: 1,   dano: 2,   solto: .028, mirando: .003, coice: .034, zoom: 20, preco: 300,  frase: "Dez tiros no pente e recarga rápida." },
  { nome: "Pistola de 12",      tiros: 12, intervalo: .21, recarga: 1.5, forca: 1.1, dano: 2.3, solto: .024, mirando: .002, coice: .03,  zoom: 22, preco: 600,  frase: "Doze tiros, mais forte e mais firme na mão." },
  { nome: "Metralhadora",       tiros: 30, intervalo: .085, recarga: 2,  forca: .6,  dano: 1,   solto: .05,  mirando: .014, coice: .013, zoom: 20, preco: 1000, dura: 12, auto: true, frase: "Trinta tiros. Segure o botão e ela não para." },
  { nome: "Espingarda",         tiros: 5,  intervalo: .85, recarga: 2.9, forca: .34, dano: .9,  solto: .06,  mirando: .045, coice: .09,  zoom: 14, preco: 1400, dura: 15, balas: 8, frase: "Oito chumbos por tiro. Terrível de perto, fraca de longe." },
  { nome: "Fuzil",              tiros: 30, intervalo: .11, recarga: 2.2, forca: .95, dano: 1.6, solto: .042, mirando: .006, coice: .017, zoom: 26, preco: 2200, auto: true, frase: "Trinta tiros, forte e certeiro de longe." },
  { nome: "Fuzil de precisão",  tiros: 5,  intervalo: 1.25, recarga: 2.8, forca: 2.4, dano: 8,  solto: .09,  mirando: 0,    coice: .1,   zoom: 45, preco: 3200, luneta: true, frase: "Um tiro de cada vez, com luneta. Mire antes de atirar." },
  { nome: "Lança-foguete",      tiros: 1,  intervalo: 1,   recarga: 3,   forca: 3,   dano: 7,   solto: .03,  mirando: .004, coice: .08,  zoom: 18, preco: 5000, vel: 1100, area: 170, frase: "Explode e pega todo mundo que estiver perto." }
];
/* a posição 0 de cada lista é "sem proteção" */
export const CAPACETES = [null,
  { nome: "Capacete simples",      preco: 300,  segura: .25, frase: "Sem viseira: segura a testa e a nuca uma vez. Tiro no rosto mata." },
  { nome: "Capacete com viseira",  preco: 700,  segura: .5,  frase: "A viseira protege o rosto. O segundo tiro na cabeça já mata." },
  { nome: "Capacete reforçado",    preco: 1500, segura: .75, frase: "Aguenta 2 tiros na cabeça, mas fere. O terceiro mata." },
  { nome: "Capacete extra",        preco: 7500, segura: 1,   frase: "Os 2 primeiros tiros na cabeça não ferem nada. O terceiro mata." }];
export const COLETES = [null,
  { nome: "Colete leve",   preco: 400,  segura: .5,  frase: "Tiro no coração não mata mais na hora. Peito e barriga doem menos." },
  { nome: "Colete pesado", preco: 1200, segura: .85, frase: "Placas de aço: você aguenta 3 tiros no coração. O quarto mata." }];
export const CALCAS = [null,
  { nome: "Calça leve",    preco: 500,  segura: .5,  frase: "Joelheiras e reforço: o tiro na perna fere bem menos." },
  { nome: "Calça blindada", preco: 1200, segura: .8, frase: "Quase não fere, e você não manca quando leva tiro na perna." }];
const LISTAS = { capacete: CAPACETES, colete: COLETES, calca: CALCAS };

export const CHAVE = "jogos.tiro.loja";
export const carteira = { v: 2, moedas: 0, tem: [0], usa: 0, eq: { capacete: 0, colete: 0, calca: 0 }, temEq: { capacete: [], colete: [], calca: [] } };
try {
  const g = JSON.parse(localStorage.getItem(CHAVE)) || {}, int = Number.isInteger; if (int(g.moedas) && g.moedas >= 0) carteira.moedas = Math.min(g.moedas, 999999);
  const antiga = g.v !== 2, novo = n => antiga ? [0, 3, 4, 5, 6, 7][n] : n;      // as armas mudaram de lugar na lista: quem já comprou continua com a sua
  if (Array.isArray(g.tem)) carteira.tem = [...new Set([0, ...g.tem.filter(int).map(novo).filter(n => ARMAS[n])])]; if (int(g.usa) && carteira.tem.includes(novo(g.usa))) carteira.usa = novo(g.usa);
  for (const k in LISTAS) { const t = (g.temEq || {})[k]; if (Array.isArray(t)) carteira.temEq[k] = [...new Set(t.filter(n => int(n) && n > 0 && LISTAS[k][n]))]; const u = (g.eq || {})[k]; if (carteira.temEq[k].includes(u)) carteira.eq[k] = u; }
} catch (e) { /* guardado com defeito: começa do zero */ }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(carteira)); } catch (e) { /* sem armazenamento */ } };
export const ganhar = n => { carteira.moedas += n; guardar(); };
export function comprar(i) { if (carteira.tem.includes(i) || carteira.moedas < ARMAS[i].preco) return false; carteira.moedas -= ARMAS[i].preco; carteira.tem.push(i); carteira.usa = i; guardar(); return true; }
export function usar(i) { if (carteira.tem.includes(i)) { carteira.usa = i; guardar(); } }
export function comprarEq(k, i) { const o = LISTAS[k][i]; if (!o || carteira.temEq[k].includes(i) || carteira.moedas < o.preco) return false; carteira.moedas -= o.preco; carteira.temEq[k].push(i); carteira.eq[k] = i; guardar(); return true; }
/* i = 0 tira a proteção */
export function vestir(k, i) { if (!i || carteira.temEq[k].includes(i)) { carteira.eq[k] = i; guardar(); } }

const ABAS = [["armas", "Armas"], ["capacete", "Capacetes"], ["colete", "Coletes"], ["calca", "Calças"]]; let aba = "armas", fotos = null;
/* conteúdo da loja; t traz as peças de tela do motor */
export function vitrineDaLoja(t, cena, refazer) {
  fotos ||= cena.retratos(); const { el, botao } = t, grade = el("div", "loja"), abas = el("div", "abas");
  for (const [k, n] of ABAS) { const b = el("button", k === aba ? "op sim" : "op", n); b.type = "button"; b.setAttribute("aria-pressed", k === aba); b.onclick = () => { aba = k; refazer(); }; abas.append(b); }
  const barra = (n, v) => { const l = el("div", "barra"), x = el("i"); x.style.width = Math.round(Math.min(1, v) * 100) + "%"; const f = el("span"); f.append(x); l.append(el("b", "", n), f); return l; };
  const carta = ({ foto, nome, frase, preco, barras, tem, usa, tirar, pegar, levar }) => {
    const falta = preco > carteira.moedas, q = el("article", usa ? "arma usa" : "arma"), im = el("img"); im.src = foto; im.alt = "";
    const b = botao(usa ? tirar ? "Tirar" : "Em uso" : tem ? "Usar" : falta ? `Custa ${preco}` : `Comprar por ${preco}`, () => { if (usa) tirar(); else if (tem) pegar(); else if (levar()) Som.tocar("compra"); refazer(); }, tem || falta); b.disabled = (usa && !tirar) || (!tem && falta); b.classList.add("pequeno");
    q.append(im, el("h2", "", nome), el("p", "", frase), ...barras, b); grade.append(q);
  };
  if (aba === "armas") ARMAS.forEach((a, i) => carta({ foto: fotos.armas[i], nome: a.nome, frase: a.frase, preco: a.preco, tem: carteira.tem.includes(i), usa: carteira.usa === i, pegar: () => usar(i), levar: () => comprar(i),
    barras: [barra("Força", a.forca * (a.balas || 1) / 2.8), barra("Rapidez", .085 / a.intervalo), barra("Precisão", 1 - a.mirando / .05), el("p", "cabe", `${a.tiros} ${a.tiros > 1 ? "tiros" : "tiro"} por carga`)] }));
  else LISTAS[aba].forEach((o, i) => { if (o) carta({ foto: fotos[aba][i], nome: o.nome, frase: o.frase, preco: o.preco, tem: carteira.temEq[aba].includes(i), usa: carteira.eq[aba] === i, tirar: () => vestir(aba, 0), pegar: () => vestir(aba, i), levar: () => comprarEq(aba, i), barras: [barra("Proteção", o.segura)] }); });
  return [el("p", "saldo", `${carteira.moedas} moedas`), "Você ganha moedas a cada rival ou robô derrubado, e mais com tiro na cabeça.", abas, grade];
}
