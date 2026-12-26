/* Loja do futebol: moedas, craques comprados e quem entra no time. Tudo fica guardado só neste aparelho. */
import { CRAQUES } from "./craques.js";
import { ESQUEMAS, HABILIDADES, NIVEIS, tamanho } from "./regras.js";
import { PELES, CORES_CABELO, mistura } from "./boneco.js";

export const CHAVE = "jogos.futebol.loja", SETORES = { G: "Goleiro", D: "Defesa", M: "Meio-campo", A: "Ataque" };
export const carteira = { v: 1, moedas: 0, tem: [], titulares: [] };
const porId = Object.fromEntries(CRAQUES.map(c => [c.id, c]));
try { const g = JSON.parse(localStorage.getItem(CHAVE)) || {}; if (Number.isInteger(g.moedas) && g.moedas >= 0) carteira.moedas = Math.min(g.moedas, 9999999); if (Array.isArray(g.tem)) carteira.tem = g.tem.filter(i => porId[i]); if (Array.isArray(g.titulares)) carteira.titulares = g.titulares.filter(i => carteira.tem.includes(i)); } catch (e) { /* começa do zero */ }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(carteira)); } catch (e) { /* sem armazenamento */ } };

/* nota geral: pesa mais o que importa para a posição */
const PESOS = { G: [1, 0, 1, 0, 6], D: [2, 0, 2, 1, 4], M: [2, 2, 4, 3, 2], A: [3, 4, 1, 3, 0] };
export const notaDe = c => { const p = PESOS[c.setor], v = HABILIDADES.map(([k]) => c.atr[k]); return Math.round(v.reduce((s, x, i) => s + x * p[i], 0) / p.reduce((a, b) => a + b)); };
export const precoDe = c => 1000 + 500 * Math.round(Math.max(0, (notaDe(c) - 60) / 36) ** 2.2 * 130);
const vagasDe = formato => { const v = { G: 0, D: 0, M: 0, A: 0 }; for (const [s] of ESQUEMAS[tamanho(formato)]) v[s]++; return v; };

export function comprar(id) { const c = porId[id]; if (!c || carteira.tem.includes(id) || carteira.moedas < precoDe(c)) return false; carteira.moedas -= precoDe(c); carteira.tem.push(id); escalar(id, true); guardar(); return true; }
/* põe ou tira do time titular; se o setor estiver cheio (no 11 contra 11), sai o mais fraco */
export function escalar(id, entra) {
  carteira.titulares = carteira.titulares.filter(i => i !== id); const c = porId[id];
  if (entra && c && carteira.tem.includes(id)) { const max = vagasDe(11)[c.setor], l = carteira.titulares.filter(i => porId[i].setor === c.setor).sort((a, b) => notaDe(porId[a]) - notaDe(porId[b])); while (l.length >= max) { const sai = l.shift(); carteira.titulares = carteira.titulares.filter(i => i !== sai); } carteira.titulares.push(id); }
  guardar();
}
/* quem entra em campo neste tamanho de jogo: os melhores titulares de cada setor */
export function escalacao(formato) {
  const v = vagasDe(formato), l = carteira.titulares.map(i => porId[i]).filter(Boolean).sort((a, b) => notaDe(b) - notaDe(a)), fica = [];
  for (const c of l) if (v[c.setor] > 0) { v[c.setor]--; fica.push({ id: c.id, setor: c.setor, nome: c.nome, camisa: c.camisa, atr: c.atr, visual: c.visual }); }
  return fica;
}
/* moedas do fim da partida */
export function premiar(fim, id, resultado, golsDoTime) {
  if (fim.pago) return fim.pago; const meus = (fim.feitos && fim.feitos[id]) || 0, nv = (NIVEIS[fim.nivel] || NIVEIS.medio).premio, tempo = (fim.segundos || 180) / 180;
  const n = Math.max(5, Math.round((meus * 60 + golsDoTime * 20 + (resultado > 0 ? 200 : resultado === 0 ? 80 : 30)) * (fim.sozinho ? nv : 1.5) * tempo / 5) * 5);
  carteira.moedas = Math.min(9999999, carteira.moedas + n); guardar();
  return fim.pago = { moedas: n, texto: `Você ganhou ${n} moedas` + (meus ? ` (${meus} ${meus > 1 ? "gols seus" : "gol seu"}).` : ".") };
}

/* retrato desenhado: mostra pele, cabelo e barba do craque */
const retratos = {};
export function retrato(c) {
  if (retratos[c.id]) return retratos[c.id]; const t = document.createElement("canvas"); t.width = 160; t.height = 120; const x = t.getContext("2d"), v = c.visual, pele = PELES[v.pele], cab = CORES_CABELO[v.cor];
  const nota = notaDe(c), fundo = x.createLinearGradient(0, 0, 160, 120), tons = nota >= 88 ? ["#FFE58A", "#E9A91C"] : nota >= 80 ? ["#F1F4FA", "#AEB9CC"] : ["#F3CFA8", "#C98B5E"]; fundo.addColorStop(0, tons[0]); fundo.addColorStop(1, tons[1]); x.fillStyle = fundo; x.fillRect(0, 0, 160, 120);
  const clube = Object.values(window.TIMES || {}).find(t => t.nome === c.origem), SEL = { Brasil: ["#FFD400", "#0B7A3B"], Portugal: ["#C8102E", "#0B6B3A"], Argentina: ["#75AADB", "#ffffff"], "França": ["#1B3F96", "#ffffff"], Inglaterra: ["#ffffff", "#1B3F96"], Espanha: ["#C8102E", "#FFD400"], Noruega: ["#C8102E", "#1B3F96"], Egito: ["#C8102E", "#ffffff"], "Bélgica": ["#C8102E", "#FFD400"], "Croácia": ["#ffffff", "#D8182B"], Alemanha: ["#ffffff", "#151515"], Holanda: ["#F36C21", "#151515"], Uruguai: ["#6CB4EE", "#151515"], "Colômbia": ["#FFD400", "#1B3F96"], "Coreia do Sul": ["#D8182B", "#151515"], Marrocos: ["#C8102E", "#0B6B3A"], "Polônia": ["#ffffff", "#D8182B"], "Nigéria": ["#0B8A45", "#ffffff"] }, cores = c.setor === "G" ? ["#FF9F1C", "#14204A"] : clube ? [clube.cores[0], clube.cores[1] || clube.calcao] : SEL[c.origem] || ["#1B5FE0", "#ffffff"]; x.lineJoin = "round"; x.strokeStyle = "#14204A"; x.lineWidth = 4;
  const forma = (cor, f) => { x.beginPath(); f(); x.fillStyle = cor; x.fill(); x.stroke(); };
  forma(cores[0], () => { x.moveTo(34, 124); x.quadraticCurveTo(38, 92, 66, 88); x.lineTo(94, 88); x.quadraticCurveTo(122, 92, 126, 124); }); x.fillStyle = cores[1]; x.fillRect(74, 90, 12, 32);
  if (v.cabelo === 4) forma(cab, () => x.arc(80, 44, 40, 0, 7)); if (v.cabelo === 3) forma(cab, () => x.roundRect(46, 30, 68, 66, 22));
  if (v.cabelo === 6) for (let i = 0; i < 6; i++) forma(cab, () => x.roundRect(46 + i * 12, 40, 8, 54, 4));
  forma(pele, () => x.roundRect(70, 74, 20, 22, 6)); forma(pele, () => x.ellipse(80, 54, 25 + (v.forte || 1) * 2, 32, 0, 0, 7)); forma(pele, () => x.ellipse(52, 56, 5, 8, 0, 0, 7)); forma(pele, () => x.ellipse(108, 56, 5, 8, 0, 0, 7));
  if (v.barba === 4) { x.save(); x.globalAlpha = .35; x.beginPath(); x.ellipse(80, 54, 27, 32, 0, 0, 7); x.clip(); x.fillStyle = cab; x.fillRect(40, 64, 80, 40); x.restore(); }
  if (v.barba === 1) { x.save(); x.beginPath(); x.ellipse(80, 54, 27, 32, 0, 0, 7); x.clip(); x.fillStyle = cab; x.fillRect(40, 64, 80, 40); x.fillStyle = pele; x.beginPath(); x.ellipse(80, 60, 15, 10, 0, 0, 7); x.fill(); x.restore(); }
  if (v.barba === 2) forma(cab, () => x.roundRect(72, 74, 16, 12, 5)); if (v.barba === 3) { x.fillStyle = cab; x.fillRect(68, 66, 24, 5); }
  const topo = (h, l = 28) => { x.save(); x.beginPath(); x.ellipse(80, 52, l, 33, 0, 0, 7); x.clip(); x.fillStyle = cab; x.fillRect(40, 10, 80, h); x.restore(); };
  if ([1, 3, 5, 6, 11].includes(v.cabelo)) topo(v.cabelo === 11 ? 26 : 30); if (v.cabelo === 8 || v.cabelo === 10) { x.globalAlpha = .5; topo(20); x.globalAlpha = 1; } if (v.cabelo === 10) forma(cab, () => x.ellipse(80, 20, 20, 12, 0, 0, 7)); if (v.cabelo === 9) { forma(cab, () => x.arc(80, 30, 30, Math.PI, 0)); topo(30); } if (v.cabelo === 7) { topo(26); forma(cab, () => x.ellipse(84, 22, 22, 10, -.2, 0, 7)); } if (v.cabelo === 2) { topo(22); forma(cab, () => x.roundRect(72, 8, 16, 30, 6)); } if (v.cabelo === 5) { forma(cab, () => x.arc(80, 14, 11, 0, 7)); topo(30); }
  if (+v.faixa === 2) { x.fillStyle = "#15171C"; x.fillRect(53, 36, 54, 4); } else if (v.faixa) { x.fillStyle = "#fff"; x.fillRect(53, 34, 54, 7); x.strokeRect(53, 34, 54, 7); }
  x.fillStyle = "#14204A"; for (const ox of [69, 91]) { x.beginPath(); x.arc(ox, 54, 3.2, 0, 7); x.fill(); } x.lineWidth = 3; x.beginPath(); x.arc(80, 64, 9, .25, 2.9); x.stroke();
  x.font = "italic 900 30px Kanit,system-ui,sans-serif"; x.textAlign = "left"; x.lineWidth = 5; x.strokeStyle = "#ffffff"; x.strokeText(nota, 6, 30); x.fillStyle = "#14204A"; x.fillText(nota, 6, 30); x.font = "800 13px Nunito,system-ui,sans-serif"; x.fillText({ G: "GOL", D: "DEF", M: "MEI", A: "ATA" }[c.setor], 8, 46);
  return retratos[c.id] = t.toDataURL();
}

const ABAS = [["meu", "Meu time"], ["clube", "Clubes"], ["selecao", "Seleções"]]; let aba = "clube";
/* conteúdo da loja; t traz as peças de tela do motor */
export function vitrine(t, refazer) {
  const { el, botao } = t, grade = el("div", "loja"), abas = el("div", "abas");
  for (const [k, n] of ABAS) { const b = el("button", k === aba ? "op sim" : "op", n); b.type = "button"; b.setAttribute("aria-pressed", k === aba); b.onclick = () => { aba = k; refazer(); }; abas.append(b); }
  const barra = (n, v) => { const l = el("div", "barra larga"), x = el("i"); x.style.width = v + "%"; const f = el("span"); f.append(x); l.append(el("b", "", `${n} ${v}`), f); return l; };
  const lista = CRAQUES.filter(c => (aba === "meu" ? carteira.tem.includes(c.id) : c.grupo === aba)).sort((a, b) => precoDe(b) - precoDe(a));
  for (const c of lista) {
    const tem = carteira.tem.includes(c.id), joga = carteira.titulares.includes(c.id), preco = precoDe(c), falta = preco > carteira.moedas, q = el("article", joga ? "arma usa" : "arma"), im = el("img"); im.src = retrato(c); im.alt = "";
    const b = botao(joga ? "Tirar do time" : tem ? "Pôr no time" : falta ? `Custa ${preco}` : `Comprar por ${preco}`, () => { if (joga) escalar(c.id, false); else if (tem) escalar(c.id, true); else if (comprar(c.id)) Som.tocar("compra"); refazer(); }, tem || falta); b.disabled = !tem && falta; b.classList.add("pequeno");
    q.append(im, el("h2", "", c.nome), el("p", "", `${SETORES[c.setor]} · ${c.origem} · nota ${notaDe(c)}`), ...HABILIDADES.map(([k, n]) => barra(n, c.atr[k])), b); grade.append(q);
  }
  const vazio = aba === "meu" && !lista.length ? el("p", "", "Você ainda não tem craques. Compre nas abas Clubes e Seleções.") : null;
  return [el("p", "saldo", `${carteira.moedas} moedas`), "Ganhe moedas a cada partida: mais por gol seu, por vitória, no nível difícil e em jogos longos. Os craques do seu time entram no lugar dos jogadores comuns quando você joga sozinho.", abas, vazio, grade].filter(Boolean);
}
