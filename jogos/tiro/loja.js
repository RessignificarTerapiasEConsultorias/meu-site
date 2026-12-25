/* Armas, moedas e loja do tiro. As moedas e as armas compradas ficam guardadas no aparelho da pessoa; não há dinheiro de verdade.
   intervalo entre tiros (s), balas por tiro, abertura (radianos), dano, velocidade, preço em moedas */
export const ARMAS = [
  { nome: "Pistola",          intervalo: .24, balas: 1, abertura: 0,   dano: 1, vel: 950,  preco: 0,    cor: "#FFC21A", frase: "Certeira e sem custo" },
  { nome: "Metralhadora",     intervalo: .09, balas: 1, abertura: .14, dano: 1, vel: 1050, preco: 500,  cor: "#37E0FF", dura: 9, frase: "Dispara sem parar, mas espalha" },
  { nome: "Espalha-tiros",    intervalo: .42, balas: 5, abertura: .5,  dano: 1, vel: 880,  preco: 900,  cor: "#FF7AC8", dura: 10, frase: "Cinco tiros de uma vez, ótima de perto" },
  { nome: "Fuzil",            intervalo: .13, balas: 1, abertura: .03, dano: 1, vel: 1500, preco: 1800, cor: "#23C26B", frase: "Rápido e certeiro de longe" },
  { nome: "Fuzil de precisão", intervalo: .9, balas: 1, abertura: 0,   dano: 4, vel: 2300, preco: 3000, cor: "#8B6BFF", zoom: 36, frase: "Um tiro forte, com zoom maior" },
  { nome: "Lança-foguete",    intervalo: 1.1, balas: 1, abertura: 0,   dano: 4, vel: 820,  preco: 5000, cor: "#FF5A2E", area: 170, frase: "Explode e acerta quem estiver perto" }
];
export const CHAVE = "jogos.tiro.loja";
export const carteira = { moedas: 0, tem: [0], usa: 0 };
try {
  const g = JSON.parse(localStorage.getItem(CHAVE)) || {}; if (Number.isInteger(g.moedas) && g.moedas >= 0) carteira.moedas = Math.min(g.moedas, 999999);
  if (Array.isArray(g.tem)) carteira.tem = [...new Set([0, ...g.tem.filter(n => Number.isInteger(n) && ARMAS[n])])]; if (carteira.tem.includes(g.usa)) carteira.usa = g.usa;
} catch (e) { /* guardado com defeito: começa do zero */ }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(carteira)); } catch (e) { /* sem armazenamento */ } };
export const ganhar = n => { carteira.moedas += n; guardar(); };
export function comprar(i) { if (carteira.tem.includes(i) || carteira.moedas < ARMAS[i].preco) return false; carteira.moedas -= ARMAS[i].preco; carteira.tem.push(i); carteira.usa = i; guardar(); return true; }
export function usar(i) { if (carteira.tem.includes(i)) { carteira.usa = i; guardar(); } }

let fotos = null;
/* conteúdo da loja; t traz as peças de tela do motor */
export function vitrineDaLoja(t, cena, refazer) {
  fotos ||= cena.retratos(); const { el, botao } = t, grade = el("div", "loja");
  ARMAS.forEach((a, i) => {
    const tem = carteira.tem.includes(i), usa = carteira.usa === i, falta = a.preco - carteira.moedas, q = el("article", usa ? "arma usa" : "arma"), im = el("img"); im.src = fotos[i]; im.alt = "";
    const b = botao(usa ? "Em uso" : tem ? "Usar" : falta > 0 ? `Custa ${a.preco}` : `Comprar por ${a.preco}`, () => { if (tem) usar(i); else if (comprar(i)) Som.tocar("compra"); refazer(); }, tem || falta > 0); b.disabled = usa || (!tem && falta > 0); b.classList.add("pequeno");
    const barra = (n, v) => { const l = el("div", "barra"), x = el("i"); x.style.width = Math.round(Math.min(1, v) * 100) + "%"; const f = el("span"); f.append(x); l.append(el("b", "", n), f); return l; };
    q.append(im, el("h2", "", a.nome), el("p", "", a.frase), barra("Força", a.dano * a.balas / 5), barra("Rapidez", .1 / a.intervalo), barra("Alcance", (a.vel / 2300) * (1 - a.abertura)), b); grade.append(q);
  });
  return [el("p", "saldo", `${carteira.moedas} moedas`), "Você ganha moedas a cada robô ou rival derrubado.", grade];
}
