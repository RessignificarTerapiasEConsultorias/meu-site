/* Mapas do tiro. Cada letra do desenho é um quadrado do chão:
   # parede alta   c caixa baixa   . chão   A onde nasce o time azul (e todos, contra os robôs)   P de onde saem os robôs
   Só se desenha a metade de cima e a linha do meio: a outra metade é a mesma, virada, para ficar justo para os dois times. */
export const ALTO = 86, PAREDE = 230;      // altura do que é baixo (pneus e caixas) e das paredes
const LISTA = [
  { id: "deserto", nome: "Deserto", cela: 170, desenho: [
    "#########################",
    "#AA...#.....P..#........#",
    "#AA...#..c.....#..##..P.#",
    "#A....#..####.....##....#",
    "#..c.....#........##..###",
    "####..#..#..c..#........#",
    "#.....#.....####....c...#",
    "#..##.####..#......##...#",
    "#..#.......#c#.......#..#"] },
  { id: "porto", nome: "Porto", cela: 170, desenho: [
    "###########################",
    "#AA......#.........#...P..#",
    "#AA.###..#..####...#..##..#",
    "#A..#....#.....c......##..#",
    "#...#.c.....####..##......#",
    "###.#..###..#......#..#####",
    "#......#....#..c...#......#",
    "#..##..#..P.....####..##..#",
    "#..##.....####........##..#",
    "#.......c..#####..c.......#"] },
  { id: "labirinto", nome: "Labirinto", cela: 190, desenho: [
    "#########################",
    "#AA.....#.......#......P#",
    "#AA.###.#.###.#.#.###.#.#",
    "#A..#...#..P#.#.......#.#",
    "#####.#####.#.###.#####.#",
    "#...#.......#...#.....#.#",
    "#.#.#####.#####.###.#.#.#",
    "#...#...............#.#.#",
    "#.#.#.####.....####.#.#.#"] },
  { id: "arena", nome: "Arena aberta" }
];

function daArena() {
  const B = { x1: 70, x2: 2230, y1: 100, y2: 1310 }, CX = 1150, CY = 705;
  return { B, pneus: [[480, 400], [1820, 400], [480, 1010], [1820, 1010], [CX, CY], [820, CY], [1480, CY], [CX, 380], [CX, 1030]].map(([x, y]) => ({ x, y, raio: 62 })), blocos: [], portas: [[CX, B.y1], [CX, B.y2], [B.x1, CY], [B.x2, CY]],
    nasce: [[0, 1, 2, 3, 4].map(n => [B.x1 + 240, CY - 260 + n * 130]), [0, 1, 2, 3, 4].map(n => [B.x2 - 240, CY - 260 + n * 130])], juntos: [0, 1, 2, 3, 4].map(n => [CX - 200 + n * 100, 850]), livres: null, campo: null };
}
function doDesenho({ desenho, cela: C }) {
  const linhas = [...desenho, ...desenho.slice(0, -1).reverse().map(l => [...l].reverse().join("").replace(/A/g, "B"))], H = linhas.length, W = linhas[0].length;
  const em = (x, y) => (linhas[y] || "")[x] || "#", passa = (x, y) => em(x, y) !== "#" && em(x, y) !== "c", meio = (x, y) => [(x + .5) * C, (y + .5) * C], achar = f => { const r = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (f(em(x, y))) r.push(meio(x, y)); return r; };
  /* junta quadrados vizinhos em blocos grandes */
  const blocos = [], usado = new Set(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = em(x, y); if ((t !== "#" && t !== "c") || usado.has(y * W + x)) continue; const serve = (a, b) => a < W && b < H && em(a, b) === t && !usado.has(b * W + a); let l = 1, a = 1; if (t === "#") { while (serve(x + l, y)) l++; if (l === 1) while (serve(x, y + a)) a++; }
    for (let j = 0; j < a; j++) for (let i = 0; i < l; i++) usado.add((y + j) * W + x + i); blocos.push({ x1: x * C, y1: y * C, x2: (x + l) * C, y2: (y + a) * C, alt: t === "#" ? PAREDE : ALTO });
  }
  /* distância de cada quadrado até um destino: é assim que os robôs acham o caminho */
  const guardados = new Map(), casa = o => [Math.max(0, Math.min(W - 1, o.x / C | 0)), Math.max(0, Math.min(H - 1, o.y / C | 0))];
  const campo = o => { const [cx, cy] = casa(o), k = cy * W + cx; let d = guardados.get(k); if (d) return d; d = new Float32Array(W * H).fill(1e6); d[k] = 0; const f = [k]; for (let i = 0; i < f.length; i++) { const x = f[i] % W, y = f[i] / W | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (y + b) * W + x + a; if (passa(x + a, y + b) && d[n] > 1e5) { d[n] = d[f[i]] + 1; f.push(n); } } } guardados.set(k, d); return d; };
  const nasce = [achar(t => t === "A").map(([x, y]) => [x + C * .9, y]), achar(t => t === "B").reverse().map(([x, y]) => [x - C * .9, y])];      // longe do muro, para a câmera caber atrás
  return { B: { x1: 0, x2: W * C, y1: 0, y2: H * C }, pneus: [], blocos, portas: achar(t => t === "P"), nasce, juntos: nasce[0], livres: achar(t => t !== "#" && t !== "c"), cela: C, W, H, em, campo,
    longe: (a, b) => { const [x, y] = casa(a); return campo(b)[y * W + x] * C; },
    /* próximo passo de a até b */
    passo(a, b) {
      const d = campo(b), [x, y] = casa(a); let melhor = d[y * W + x], v = null; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (!passa(x + i, y + j) || (i && j && !(passa(x + i, y) && passa(x, y + j)))) continue; const n = d[(y + j) * W + x + i] + (i && j ? .4 : 0); if (n < melhor) { melhor = n; v = [x + i, y + j]; } }
      return v ? meio(...v) : [b.x, b.y];
    } };
}
export const MAPAS = LISTA.map(m => ({ id: m.id, nome: m.nome, ...(m.desenho ? doDesenho(m) : daArena()) }));
export const mapaDe = id => MAPAS.find(m => m.id === id) || MAPAS[0];
const CORES = { deserto: ["#F0D49A", "#A8703C"], porto: ["#AEB9CC", "#1B5FE0"], labirinto: ["#BDE8A0", "#23803F"], arena: ["#A9BAE8", "#D9203A"] };
/* desenho pequeno do mapa, para a tela de escolha */
export function miniatura(m) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), w = m.B.x2 - m.B.x1, h = m.B.y2 - m.B.y1, k = 132 / w; c.width = 132; c.height = Math.round(h * k); const [chao, cor] = CORES[m.id]; g.fillStyle = chao; g.fillRect(0, 0, 132, c.height); g.fillStyle = cor;
  for (const b of m.blocos) g.fillRect((b.x1 - m.B.x1) * k, (b.y1 - m.B.y1) * k, (b.x2 - b.x1) * k + .5, (b.y2 - b.y1) * k + .5); for (const p of m.pneus) { g.beginPath(); g.arc((p.x - m.B.x1) * k, (p.y - m.B.y1) * k, p.raio * k, 0, 7); g.fill(); } return c;
}
