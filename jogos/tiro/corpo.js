/* Onde a bala pega no corpo e quanto machuca. Só contas: não desenha nada.
   Medidas do boneco com os joelhos um pouco dobrados, como ele fica no jogo, olhando para +x: a altura vai de 0 (chão) a 116 (alto da cabeça); o lado direito do boneco é o positivo. */
export const PARTES = { 1: "Cabeça", 2: "Rosto", 3: "Coração", 4: "Peito", 5: "Barriga", 6: "Braço", 7: "Braço", 8: "Perna", 9: "Perna" };      // 6 e 8: lado direito; 7 e 9: lado esquerdo
export const ALTO_GENTE = 116, CANO = 97;      // altura da pessoa e do cano da arma apontada
const CABECA = [3.6, 0, 106.4, 9.4], CORACAO = [3, -3.4, 86, 5.4], TRONCO = { frente: 9.6, lado: 14.2, de: 56, ate: 97, peito: 77 };
/* braços e pernas: pedaços [frente, lado, altura] de uma ponta à outra e grossura */
const MEMBROS = [
  [6, [[0, 16, 92], [6, 18, 78]], 6], [6, [[6, 18, 78], [24, 8, 90]], 4.4], [7, [[1, -16, 92], [10, -16, 78]], 6.2], [7, [[10, -16, 78], [30, -3, 89]], 4.4],
  [8, [[-1, 7, 56], [3, 8, 30]], 7], [8, [[3, 8, 30], [-6, 8.5, 4]], 6], [9, [[-1, -7, 56], [10, -8, 32]], 7], [9, [[10, -8, 32], [8, -8.5, 4]], 6]
];
/* menor distância entre a linha da bala e um pedaço reto; devolve [distância, quanto a bala andou até lá] */
function ate(o, d, a, b) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const uu = dot(u, u), ud = dot(u, d), uw = dot(u, w), dw = dot(d, w), den = uu - ud * ud; let s = den > 1e-6 ? (uw - ud * dw) / den : 0; s = Math.max(0, Math.min(1, s)); const t = ud * s - dw;
  return [Math.hypot(o[0] + d[0] * t - a[0] - u[0] * s, o[1] + d[1] * t - a[1] - u[1] * s, o[2] + d[2] * t - a[2] - u[2] * s), t];
}
/* q: { x, y, ang }. o: de onde sai a bala [x, y, altura]; d: direção com tamanho 1. folga: quanto a bala pode passar por fora e ainda valer. desde: distância mínima.
   Devolve null ou { t: distância, parte, x, y, z } */
export function ondePega(q, o, d, folga = 0, desde = 0) {
  const c = Math.cos(q.ang), s = Math.sin(q.ang), rx = o[0] - q.x, ry = o[1] - q.y, O = [rx * c + ry * s, -rx * s + ry * c, o[2]], D = [d[0] * c + d[1] * s, -d[0] * s + d[1] * c, d[2]];
  const longe = O[0] * D[0] + O[1] * D[1]; if (Math.hypot(O[0] - D[0] * longe, O[1] - D[1] * longe) > 60 && Math.abs(D[2]) < .7) return null;      // passa bem longe: nem testa
  const achados = []; let k, r;
  { const [x, y, z, R] = CABECA; [k, r] = ate(O, D, [x, y, z], [x, y, z]); if (k < R + folga) achados.push({ t: r - Math.sqrt(Math.max(0, R * R - k * k)), parte: 1 }); }
  { const e = TRONCO.frente / TRONCO.lado, R = TRONCO.frente + folga, ox = O[0], oy = O[1] * e, dx = D[0], dy = D[1] * e, A = dx * dx + dy * dy, B = ox * dx + oy * dy, C = ox * ox + oy * oy - R * R, q2 = B * B - A * C;
    if (A > 1e-9 && q2 > 0) { const t = (-B - Math.sqrt(q2)) / A, z = O[2] + D[2] * t; if (z >= TRONCO.de - folga && z <= TRONCO.ate + folga) achados.push({ t, parte: z >= TRONCO.peito ? 4 : 5 }); } }
  const lado = Math.abs(D[1]) > .75, tronco = achados.some(a => a.t > desde);
  for (const [parte, [a, b], R] of MEMBROS) { if (parte < 8 && tronco && !lado) continue; [k, r] = ate(O, D, a, b); if (k < R + folga) achados.push({ t: r - Math.sqrt(Math.max(0, R * R - k * k)), parte }); }      // os braços ficam na frente do peito de quem mira: ali vale o peito
  let m = null; for (const a of achados) if (a.t > desde && (!m || a.t < m.t)) m = a; if (!m) return null;
  const x = O[0] + D[0] * m.t, y = O[1] + D[1] * m.t, z = O[2] + D[2] * m.t;
  if (m.parte === 1 && (x - CABECA[0]) > CABECA[3] * .42 && z < CABECA[2] + 3.6) m.parte = 2;      // olho, nariz e boca; acima disso é testa
  if (m.parte === 4 && ate(O, D, CORACAO, CORACAO)[0] < CORACAO[3]) m.parte = 3;
  return { t: m.t, parte: m.parte, x: o[0] + d[0] * m.t, y: o[1] + d[1] * m.t, z };
}
/* proteção: quantos tiros na cabeça até morrer e quanto cada um tira, conforme o capacete (0 = sem) */
export const NA_CABECA = [{ mata: 1, tira: 100 }, { mata: 2, tira: 40 }, { mata: 2, tira: 35 }, { mata: 3, tira: 30 }, { mata: 3, tira: 0 }];
const CORPO = { 3: [100, 45, 25], 4: [45, 25, 14], 5: [30, 18, 10], 6: [15, 15, 11], 8: [22, 12, 6] };
/* equipamento em um número só, para viajar pela internet: capacete (centena), colete (dezena), calça */
export const juntarEq = (capacete, colete, calca) => capacete * 100 + colete * 10 + calca;
export const abrirEq = n => { n = Number.isInteger(n) && n > 0 ? n : 0; return { capacete: Math.min(4, n / 100 | 0), colete: Math.min(2, (n / 10 | 0) % 10), calca: Math.min(2, n % 10) }; };
/* forca: a da arma (1 = revólver). jaLevou: tiros na cabeça que já levou nesta vida.
   Devolve { tira: quanto da vida (0 a 100), mata, segurou: o que protegeu, ou "" } */
export function machuca(parte, forca, eq, jaLevou = 0) {
  if (parte <= 2) { const c = NA_CABECA[eq.capacete]; if (!eq.capacete || (parte === 2 && eq.capacete === 1) || jaLevou + 1 >= c.mata) return { tira: 100, mata: true, segurou: "" }; return { tira: c.tira, mata: false, segurou: parte === 2 ? "viseira" : "capacete" }; }
  const p = parte === 7 ? 6 : parte === 9 ? 8 : parte, nivel = p === 8 ? eq.calca : eq.colete; if (p === 3 && !nivel) return { tira: 100, mata: true, segurou: "" };
  const tira = Math.max(1, Math.round(CORPO[p][nivel] * forca)); return { tira, mata: false, segurou: nivel && p !== 6 ? p === 8 ? "calça" : "colete" : "" };
}
