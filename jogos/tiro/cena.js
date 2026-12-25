/* Cena 3D do tiro. As regras (jogo.js) usam o chão em duas medidas, x e y; aqui y vira a profundidade (z) e a altura é o y do Three.js. */
import * as T from "../comum/three/three.module.min.js";
import { criarBoneco, ALTURA } from "./bonecos.js";

const TINTA = 0x14204a, OLHO = 134, V = (x, y, z) => new T.Vector3(x, y, z);
/* junta várias formas coloridas em uma peça só, para desenhar rápido */
class Peca {
  constructor() { this.p = []; this.n = []; this.c = []; }
  por(geo, cor, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz)));
    const c = new T.Color(cor), k = g.attributes.position.count; for (let i = 0; i < k * 3; i++) { this.p.push(g.attributes.position.array[i]); this.n.push(g.attributes.normal.array[i]); } for (let i = 0; i < k; i++) this.c.push(c.r, c.g, c.b); g.dispose(); return this;
  }
  pronta() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3)); return g; }
}
const macia = (w, h, d, r) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const f = Math.min(r * .5, d * .2), g = new T.ExtrudeGeometry(s, { depth: d - f * 2, bevelThickness: f, bevelSize: f, bevelOffset: -f, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -d / 2 + f); return g; };
const bolaG = new T.SphereGeometry(1, 18, 12), bolaP = new T.SphereGeometry(1, 7, 5), tubo = new T.CylinderGeometry(1, 1, 1, 18), cubo = new T.BoxGeometry(1, 1, 1);

/* robô olhando para +x, com raio 1 */
function robo(cor, claro) {
  const p = new Peca(), D = Math.PI / 2;
  for (const z of [-.72, .72]) { p.por(macia(1.7, .5, .42, .24), 0x2a3566, 0, .26, z); for (const x of [-.55, 0, .55]) p.por(tubo, 0xffc21a, x, .26, z * 1.3, D, 0, 0, .13, .05, .13); }
  p.por(macia(1.25, 1.05, 1.2, .28), cor, 0, 1, 0).por(tubo, 0xffc21a, .63, 1.02, 0, 0, 0, D, .22, .08, .22).por(bolaG, 0xffffff, .67, 1.02, 0, 0, 0, 0, .1, .13, .13).por(macia(.5, .8, .8, .14), 0x2a3566, -.68, 1.05, 0);
  p.por(tubo, 0x8e9ac8, 0, 1.6, 0, 0, 0, 0, .25, .2, .25).por(macia(1.25, .92, 1.5, .3), cor, .03, 2.08, 0).por(macia(.2, .56, 1.18, .09), TINTA, .62, 2.1, 0).por(macia(.5, .1, 1.3, .05), claro, .1, 2.56, 0);
  for (const s of [-1, 1]) { p.por(macia(.1, .16, .4, .05), 0xffe66b, .73, 2.13, s * .29, s * -.35); p.por(tubo, 0x8e9ac8, 0, 2.08, s * .8, D, 0, 0, .24, .16, .24); p.por(bolaG, 0x8e9ac8, 0, 1.3, s * .76, 0, 0, 0, .22, .22, .22).por(tubo, 0x8e9ac8, .36, 1.2, s * .85, 0, 0, 1.3, .12, .75, .12).por(macia(.42, .34, .36, .1), cor, .82, 1.12, s * .85).por(macia(.3, .09, .1, .03), 0x2a3566, 1.1, 1.22, s * .85).por(macia(.3, .09, .1, .03), 0x2a3566, 1.1, 1.02, s * .85); }
  return p.por(tubo, TINTA, 0, 2.75, 0, 0, 0, 0, .04, .4, .04).por(bolaG, 0xffc21a, 0, 3, 0, 0, 0, 0, .14, .14, .14).pronta();
}
/* armas de brinquedo, apontadas para +x, na escala do personagem */
function armas(lista) {
  const D = Math.PI / 2, f = [
    c => new Peca().por(macia(5, 2, 1.5, .5), 0xf3f6ff, 0, .5, 0).por(tubo, c, 3.4, .7, 0, 0, 0, D, .55, 2.4, .55).por(macia(1.2, 2.6, 1.1, .3), 0x2a3566, -1.4, -1.3, 0, 0, 0, -.2).por(macia(2.2, .7, 1.6, .2), c, 0, 1.4, 0),
    c => new Peca().por(macia(7, 2, 1.7, .5), 0xf3f6ff, 0, .5, 0).por(tubo, c, 5.2, .7, 0, 0, 0, D, .45, 4, .45).por(tubo, 0x2a3566, 7, .7, 0, 0, 0, D, .65, .8, .65).por(macia(1.2, 2.6, 1.1, .3), 0x2a3566, -1.8, -1.3, 0, 0, 0, -.2).por(macia(1.4, 3, 1, .3), c, 1.3, -1.5, 0, 0, 0, .2).por(macia(3, .8, .8, .2), c, 0, 1.9, 0),
    c => new Peca().por(macia(6, 2.4, 2.2, .6), 0xf3f6ff, 0, .5, 0).por(new T.CylinderGeometry(1.5, .8, 3.2, 16), c, 4.4, .6, 0, 0, 0, -D).por(new T.CylinderGeometry(1.15, 1.15, .2, 16), TINTA, 6, .6, 0, 0, 0, -D).por(macia(1.3, 2.6, 1.2, .3), 0x2a3566, -1.6, -1.4, 0, 0, 0, -.2).por(bolaG, c, -.6, 2, 0, 0, 0, 0, 1.2, 1, 1),
    c => new Peca().por(macia(8, 1.9, 1.6, .5), 0xf3f6ff, 0, .5, 0).por(tubo, 0x2a3566, 5.8, .8, 0, 0, 0, D, .38, 5, .38).por(macia(3.4, 1.2, 1.9, .3), c, 2, .7, 0).por(macia(3, 1.8, 1.3, .4), c, -4.6, .1, 0).por(macia(1.2, 2.6, 1.1, .3), 0x2a3566, -1.6, -1.3, 0, 0, 0, -.2).por(macia(1.3, 2.8, 1, .3), 0x2a3566, 1, -1.5, 0, 0, 0, .3).por(macia(2, .7, .6, .2), TINTA, .4, 1.8, 0),
    c => new Peca().por(macia(8, 1.7, 1.5, .4), c, -.4, .4, 0).por(tubo, 0x2a3566, 6.8, .7, 0, 0, 0, D, .34, 7.4, .34).por(tubo, c, 10.2, .7, 0, 0, 0, D, .6, 1, .6).por(macia(3.2, 2, 1.3, .4), 0xf3f6ff, -5, 0, 0).por(tubo, TINTA, .4, 2.2, 0, 0, 0, D, .62, 4, .62).por(tubo, 0x8fe3ff, 2.5, 2.2, 0, 0, 0, D, .7, .3, .7).por(macia(.5, 1, .6, .15), TINTA, .4, 1.5, 0).por(macia(1.2, 2.6, 1.1, .3), 0x2a3566, -1.8, -1.3, 0, 0, 0, -.2),
    c => new Peca().por(tubo, 0xf3f6ff, .6, 1, 0, 0, 0, D, 1.3, 10, 1.3).por(tubo, c, 5.4, 1, 0, 0, 0, D, 1.7, 1.4, 1.7).por(tubo, c, -4.2, 1, 0, 0, 0, D, 1.65, 1.2, 1.65).por(new T.ConeGeometry(1.1, 2.4, 14), 0xffc21a, 7, 1, 0, 0, 0, -D).por(macia(1.2, 2.6, 1.1, .3), 0x2a3566, -.8, -1.1, 0, 0, 0, -.2).por(macia(1.2, 2.2, 1, .3), 0x2a3566, 2.2, -.9, 0).por(macia(1.6, 1, .5, .2), TINTA, .4, 2.6, 0)];
  return lista.map((a, i) => f[i % f.length](a.cor).pronta());
}
const tela = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

/* cores e enfeites de cada mapa */
const TEMAS = {
  arena: { chao: ["#7E93CF", "#A9BAE8"], fora: 0x4fbf6b },
  deserto: { chao: ["#E9C98C", "#F2D8A2"], fora: 0xe6c283, luz: 0xe0b98c, ceu: ["#2E9BE8", "#A9DCFF", "#FFF0CC"] },
  porto: { chao: ["#97A3B8", "#A6B1C5"], fora: 0x2f8fd0 },
  labirinto: { chao: ["#CFE8A6", "#DDF0BA"], fora: 0x4fbf6b, luz: 0x9fc48a }
};
export function criarCena(arena, { ARMAS, ROBOS, ALTO }) {
  let B, PNEUS, PORTAS, BLOCOS, CX = 0, CY = 0, grupo = null, paredes = [], montado = null;
  const leve = matchMedia("(pointer:coarse)").matches, r3 = new T.WebGLRenderer({ antialias: !leve || devicePixelRatio < 2.5, powerPreference: "high-performance" }), cena = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, 6, 9000);
  let nitidez = Math.min(devicePixelRatio || 1, leve ? 1.6 : 2); r3.setPixelRatio(nitidez); r3.shadowMap.enabled = true; r3.shadowMap.type = T.PCFSoftShadowMap; r3.domElement.className = "tela3d"; arena.prepend(r3.domElement);
  const ceus = {}, ceu = (cores = ["#1E8CF0", "#7CCBFF", "#D8F1FF"]) => ceus[cores] ||= tela(4, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, cores[0]); g.addColorStop(.55, cores[1]); g.addColorStop(1, cores[2]); c.fillStyle = g; c.fillRect(0, 0, 4, 256); }); cena.fog = new T.Fog(0xbfe4ff, 2200, 6500);
  const claridade = new T.HemisphereLight(0xe8f5ff, 0x8a93c8, 1.9); cena.add(claridade); const sol = new T.DirectionalLight(0xfff1d6, 2.5); sol.castShadow = true; sol.shadow.mapSize.setScalar(leve ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 100, far: 3200 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = 2; cena.add(sol, sol.target);
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), M4 = new T.Matrix4(), cor = new T.Color();
  const fixo = (g, m = mat, sombra = true) => { const o = new T.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); grupo.add(o); return o; };
  const cores = [0xe8283f, 0xffc21a, 0x1b5fe0, 0x23c26b, 0xff7ac8, 0xffffff];

  /* paredes dos mapas desenhados em quadrados, no estilo de cada um */
  function blocosDoMapa(m, p) {
    let semente = 7; const r = () => (semente = semente * 16807 % 2147483647) / 2147483647, C = m.cela, alta = (x, y) => m.em(x, y) === "#", folha = new T.IcosahedronGeometry(1, 1), barril = [0xe8283f, 0x1b5fe0, 0xffc21a];
    m.blocos.forEach((b, i) => {
      const w = b.x2 - b.x1, d = b.y2 - b.y1, x = (b.x1 + b.x2) / 2, z = (b.y1 + b.y2) / 2, a = b.alt;
      if (a < 100) {      // cobertura baixa
        if (m.id === "porto") { for (const [i2, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const bx = x + i2 * w * .25, bz = z + j * d * .25, c = barril[(i2 + j + i + 9) % 3], R = w * .245; p.por(tubo, c, bx, a / 2, bz, 0, 0, 0, R, a, R).por(tubo, 0xffffff, bx, a * .5, bz, 0, 0, 0, R + 1, 14, R + 1).por(tubo, TINTA, bx, a, bz, 0, 0, 0, R * .8, 2, R * .8); } return; }
        const corpo = m.id === "labirinto" ? 0xd9dde8 : 0xb97a3d, tampa = m.id === "labirinto" ? 0xf4f6fb : 0x8a5627; p.por(cubo, corpo, x, a / 2, z, 0, 0, 0, w - 6, a, d - 6); for (const y of [8, a - 8]) p.por(cubo, tampa, x, y, z, 0, 0, 0, w, 16, d); for (const [i2, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.por(cubo, tampa, x + i2 * (w / 2 - 8), a / 2, z + j * (d / 2 - 8), 0, 0, 0, 16, a, 16); return;
      }
      if (m.id === "porto") {      // contêineres empilhados
        const c = [0xd9402f, 0x1b5fe0, 0x23a062, 0xf08a24, 0x7b5bd6][i * 3 % 5], c2 = [0xf2b632, 0xe6ebf5, 0x2c8fc4][i % 3], meio = a / 2; for (const [y, k] of [[meio / 2, c], [meio * 1.5, c2]]) { p.por(cubo, k, x, y, z, 0, 0, 0, w - 4, meio - 6, d - 4); }
        for (const y of [3, meio, a - 3]) p.por(cubo, TINTA, x, y, z, 0, 0, 0, w, 7, d); for (let k = b.x1 + 22; k < b.x2 - 10; k += 34) for (const s of [b.y1 + 1, b.y2 - 1]) for (const [y, e] of [[meio / 2, c], [meio * 1.5, c2]]) p.por(cubo, new T.Color(e).multiplyScalar(.72), k, y, s, 0, 0, 0, 11, meio - 16, 3); for (let k = b.y1 + 22; k < b.y2 - 10; k += 34) for (const s of [b.x1 + 1, b.x2 - 1]) for (const [y, e] of [[meio / 2, c], [meio * 1.5, c2]]) p.por(cubo, new T.Color(e).multiplyScalar(.72), s, y, k, 0, 0, 0, 3, meio - 16, 11); return;
      }
      if (m.id === "labirinto") {      // cercas vivas com flores
        p.por(cubo, 0x2f9a4b, x, a / 2 - 8, z, 0, 0, 0, w - 2, a - 16, d - 2).por(cubo, 0x7a5230, x, 7, z, 0, 0, 0, w, 14, d); const f = [0xff7ac8, 0xffc21a, 0xffffff, 0xe8283f];
        for (let gx = b.x1 + C / 4; gx < b.x2; gx += C / 2) for (let gz = b.y1 + C / 4; gz < b.y2; gz += C / 2) p.por(folha, r() < .5 ? 0x37aa56 : 0x278944, gx, a - 14, gz, r(), r(), 0, C * .29, 34 + r() * 14, C * .29);
        const flor = (fx, fz, nx, nz) => { p.por(bolaP, f[r() * 4 | 0], fx + nx * 2, 40 + r() * 150, fz + nz * 2, 0, 0, 0, 8, 8, 8); }; for (let k = b.x1 + 15; k < b.x2; k += 42) { flor(k + r() * 20, b.y1, 0, -1); flor(k + r() * 20, b.y2, 0, 1); } for (let k = b.y1 + 15; k < b.y2; k += 42) { flor(b.x1, k + r() * 20, -1, 0); flor(b.x2, k + r() * 20, 1, 0); } return;
      }
      const c = [0xe2b06a, 0xd99c58, 0xe9c084, 0xcf8f55][i * 5 % 4];      // casas de barro
      p.por(cubo, c, x, a / 2, z, 0, 0, 0, w, a, d).por(cubo, 0xa86c3c, x, 14, z, 0, 0, 0, w + 6, 28, d + 6).por(cubo, 0xf6deb0, x, a + 2, z, 0, 0, 0, w + 12, 18, d + 12);
    });
    if (m.id === "deserto") for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (alta(x, y)) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {      // portas, janelas e toldos nas faces
      const q = m.em(x + i, y + j); if (x + i < 0 || y + j < 0 || x + i >= m.W || y + j >= m.H || q === "#") continue; const s = r(); if (s > .62) continue; const cx = (x + .5 + i * .5) * C, cz = (y + .5 + j * .5) * C, por = (k, l, y0, h, e) => p.por(cubo, k, cx + i * e, y0, cz + j * e, 0, 0, 0, i ? 6 : l, h, i ? l : 6), azul = [0x1f86a8, 0x2a9d6f, 0xc8452f][s * 90 % 3 | 0];
      if (s < .2) { por(0x8a5627, 78, 72, 144, 1); por(azul, 62, 68, 132, 3); por(0xffc21a, 8, 66, 8, 7); } else { por(0x8a5627, 72, 140, 76, 1); por(0x3a2c4a, 56, 140, 60, 3); por(azul, 6, 140, 60, 5); por(azul, 56, 140, 6, 5); if (s > .45) p.por(cubo, azul, cx + i * 24, 192, cz + j * 24, j * .45, 0, -i * .45, i ? 54 : 92, 6, i ? 92 : 54); }
    }
    for (const [x, z] of PORTAS) p.por(tubo, 0x0c1330, x, 1, z, 0, 0, 0, 62, 2, 62).por(new T.TorusGeometry(60, 7, 8, 28).rotateX(Math.PI / 2), 0xffc21a, x, 3, z).por(new T.TorusGeometry(34, 4, 6, 24).rotateX(Math.PI / 2), 0xe8283f, x, 3, z);
    /* o que aparece por cima dos muros, do lado de fora */
    const W = B.x2, H = B.y2, volta = []; for (let i = 0; i < 26; i++) { const t = i / 26 * 2 * (W + H), l = 330 + (i % 3) * 170; volta.push(t < W ? [t, -l] : t < W + H ? [W + l, t - W] : t < 2 * W + H ? [2 * W + H - t, H + l] : [-l, 2 * (W + H) - t]); }
    volta.forEach(([x, z], i) => {
      if (m.id === "deserto") { if (i % 3) { const h = 460 + i % 4 * 60; p.por(tubo, 0x9a6a3a, x, h / 2, z, .04, 0, .05, 16, h, 16); for (let k = 0; k < 7; k++) { const a = k * .9; p.por(bolaP, 0x2f9a4b, x + Math.cos(a) * 75, h - 12, z + Math.sin(a) * 75, 0, -a, -.35, 88, 9, 24); } } else { p.por(cubo, 0xe9c084, x, 230, z, 0, 0, 0, 300, 460, 300).por(cubo, 0xf6deb0, x, 460, z, 0, 0, 0, 320, 24, 320).por(bolaG, i % 2 ? 0x1f86a8 : 0xffc21a, x, 470, z, 0, 0, 0, 115, 120, 115); } }
      else if (m.id === "porto") { if (i % 5) for (let k = 0; k < 2 + i % 3; k++) p.por(cubo, [0xd9402f, 0x1b5fe0, 0x23a062, 0xf2b632][(i + k) % 4], x, 75 + k * 152, z, 0, 0, 0, 360, 148, 170); else { for (const s of [-110, 110]) p.por(cubo, 0xf08a24, x + s, 420, z, 0, 0, 0, 30, 840, 30); p.por(cubo, 0xf08a24, x, 820, z, 0, 0, 0, 760, 40, 60).por(cubo, 0xffffff, x + 40, 770, z, 0, 0, 0, 90, 70, 80).por(cubo, TINTA, x + 270, 660, z, 0, 0, 0, 5, 300, 5).por(cubo, 0xd9402f, x + 270, 500, z, 0, 0, 0, 160, 80, 80); } }
      else { const h = 330 + i % 4 * 60; p.por(tubo, 0x7a5230, x, h / 2, z, 0, 0, 0, 24, h, 24); for (const [a, e, g, k] of [[0, 0, 0, 1], [70, -40, 30, .75], [-65, -30, -40, .8]]) p.por(folha, [0x37aa56, 0x2f9a4b, 0x5cbf4a][i % 3], x + a, h + 60 + e, z + g, 0, i, 0, 130 * k, 120 * k, 130 * k); }
    });
  }

  function montar(m) {
  if (montado === m.id) return; montado = m.id; if (grupo) { cena.remove(grupo); grupo.traverse(o => { if (o.geometry && o.geometry !== bolaG) o.geometry.dispose(); if (o.material && o.material !== mat) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); } grupo = new T.Group(); cena.add(grupo);
  ({ B, pneus: PNEUS, portas: PORTAS, blocos: BLOCOS } = m); const W = B.x2 - B.x1, H = B.y2 - B.y1, tema = TEMAS[m.id], arenaAberta = !m.campo; CX = (B.x1 + B.x2) / 2; CY = (B.y1 + B.y2) / 2; cena.background = ceu(tema.ceu); claridade.groundColor.set(tema.luz || 0x8a93c8);
  /* chão */
  const lajota = tela(256, 256, c => { for (let i = 0; i < 4; i++) { c.fillStyle = tema.chao[(i % 3) ? 0 : 1]; c.fillRect((i % 2) * 128, (i >> 1) * 128, 128, 128); c.strokeStyle = "#ffffff30"; c.lineWidth = 4; c.strokeRect((i % 2) * 128 + 3, (i >> 1) * 128 + 3, 122, 122); } }); lajota.wrapS = lajota.wrapT = T.RepeatWrapping; lajota.repeat.set(W / 240, H / 240);
  const chao = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: lajota })); chao.position.set(CX, 0, CY); chao.receiveShadow = true; grupo.add(chao);
  const fora = new T.Mesh(new T.CircleGeometry(9000, 40).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: tema.fora })); fora.position.set(CX, -3, CY); grupo.add(fora);
  if (arenaAberta) { const anel = new T.Mesh(new T.RingGeometry(150, 178, 64).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0xffc21a })); anel.position.set(CX, .8, CY); anel.receiveShadow = true; grupo.add(anel); }

  /* pilhas de pneus, muros, portões, arquibancada e enfeites */
  const p = new Peca(), rosca = new T.TorusGeometry(1, .42, 12, 36).rotateX(Math.PI / 2), QTD = 3, a1 = ALTO / QTD;
  PNEUS.forEach((o, i) => { for (let k = 0; k < QTD; k++) { const cor = [0xe8283f, 0xffffff, 0x2a3150][(k + i) % 3]; p.por(rosca, cor, o.x, a1 * (k + .5), o.y, 0, 0, 0, o.raio / 1.42, a1 / .84, o.raio / 1.42); } p.por(tubo, 0x1b2450, o.x, ALTO / 2 - 6, o.y, 0, 0, 0, o.raio * .62, ALTO - 14, o.raio * .62); });
  const publico = []; paredes = []; if (!arenaAberta) { blocosDoMapa(m, p); fixo(p.pronta()); } else {
  const lados = [[CX, B.y1 - 16, W + 64, 0, 0, -1], [CX, B.y2 + 16, W + 64, 0, 0, 1], [B.x1 - 16, CY, H, Math.PI / 2, -1, 0], [B.x2 + 16, CY, H, Math.PI / 2, 1, 0]], muros = lados.map(() => new Peca());      // um muro por lado, para sumir quando a câmera passa dele
  for (const [x, z, comp, ry, nx, nz] of lados) {
    const muro = muros[lados.findIndex(l => l[0] === x && l[1] === z)]; muro.por(cubo, 0xffffff, x, 45, z, 0, ry, 0, comp, 90, 30).por(cubo, 0x1b5fe0, x, 96, z, 0, ry, 0, comp, 14, 38).por(cubo, TINTA, x, 6, z, 0, ry, 0, comp, 12, 34);
    const n = Math.round(comp / 60), l = comp / n; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { const d = -comp / 2 + l * (i + .5); muro.por(cubo, 0x1b5fe0, nx ? x - nx * 15.5 : x + d, 38 + j * 26, nx ? z + d : z - nz * 15.5, 0, ry, 0, l, 26, 2); }
    p.por(cubo, 0xd9a866, x + nx * 120, 0, z + nz * 120, 0, ry, 0, comp + 480, 4, 210); for (let k = 0; k < 6; k++) { const d = 250 + k * 62, y = 60 + k * 46; p.por(cubo, k % 2 ? 0x3f7bea : 0x2c62cf, x + nx * d, y / 2, z + nz * d, 0, ry, 0, comp * .96, y, 62); for (let q = -comp * .47; q < comp * .47; q += 58) if (Math.random() < .8) publico.push([nx ? x + nx * d : x + q + Math.random() * 14, y + 22, nx ? z + q + Math.random() * 14 : z + nz * d]); }
  }
  PORTAS.forEach(([x, z], qual) => {
    const v = x === CX, s = v ? Math.sign(z - CY) : Math.sign(x - CX), por = (cor, d, y, e, w, h, t) => muros[qual].por(cubo, cor, v ? x + d : x + s * e, y, v ? z + s * e : z + d, 0, 0, 0, v ? w : t, h, v ? t : w);
    por(0x0c1330, 0, 85, 4, 170, 170, 10); for (const d of [-98, 98]) for (let k = 0; k < 6; k++) por(k % 2 ? TINTA : 0xffc21a, d, 16 + k * 32, 0, 30, 32, 44); for (let k = 0; k < 7; k++) por(k % 2 ? 0xffc21a : TINTA, -98 + k * 32.6, 200, 0, 33, 30, 44);
  });
  paredes = muros.map(m => { const o = new T.Mesh(m.pronta(), mat); o.castShadow = o.receiveShadow = true; grupo.add(o); return o; });
  for (const x of [B.x1 - 20, B.x2 + 20]) for (const z of [B.y1 - 20, B.y2 + 20]) p.por(tubo, 0xffffff, x, 190, z, 0, 0, 0, 9, 380, 9).por(bolaG, 0xffc21a, x, 386, z, 0, 0, 0, 18, 18, 18);
  const bandeira = new T.CylinderGeometry(1, 1, .1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), varal = (x0, z0, x1, z1) => { const n = 26, ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = 350 - Math.sin(t * Math.PI) * 90; p.por(bandeira, cores[i % 6], x0 + (x1 - x0) * t, y - 18, z0 + (z1 - z0) * t, 0, ry, 0, 24, 30, 10).por(cubo, 0xffffff, x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, 0, ry, (t - .5) * -.28, Math.hypot(x1 - x0, z1 - z0) / n + 4, 3, 3); } };
  varal(B.x1 - 20, B.y1 - 20, B.x2 + 20, B.y1 - 20); varal(B.x1 - 20, B.y2 + 20, B.x2 + 20, B.y2 + 20); varal(B.x1 - 20, B.y1 - 20, B.x1 - 20, B.y2 + 20); varal(B.x2 + 20, B.y1 - 20, B.x2 + 20, B.y2 + 20); fixo(p.pronta()); }
  const alto = new Peca(); for (const [x, y, z, s, c] of [[300, 900, -1500, 150, 0], [1900, 1050, -1700, 180, 2], [3500, 950, 500, 160, 4], [-1300, 1000, 900, 170, 1], [1200, 1000, 3000, 170, 3]]) { for (let k = 0; k < 10; k++) alto.por(new T.SphereGeometry(1, 3, 14, k * Math.PI / 5, Math.PI / 5), k % 2 ? 0xffffff : cores[c], x, y, z, 0, 0, 0, s, s * 1.15, s); alto.por(cubo, 0x8a5a2b, x, y - s * 1.65, z, 0, 0, 0, s * .4, s * .32, s * .4); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, x = CX + Math.cos(a) * 4200, z = CY + Math.sin(a) * 4200, y = 1300 + i % 3 * 260; for (let k = -2; k < 3; k++) alto.por(bolaG, 0xffffff, x - Math.sin(a) * k * 190, y - Math.abs(k) * 28, z + Math.cos(a) * k * 190, 0, 0, 0, 200 - Math.abs(k) * 38, 120 - Math.abs(k) * 26, 200 - Math.abs(k) * 38); } fixo(alto.pronta(), new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x667788 }), false);
  if (publico.length) { const torcida = new T.InstancedMesh(new Peca().por(bolaG, 0xffffff, 0, 0, 0, 0, 0, 0, 15, 20, 13).pronta(), new T.MeshLambertMaterial(), publico.length), cabecas = new T.InstancedMesh(bolaG, new T.MeshLambertMaterial(), publico.length);
  publico.forEach(([x, y, z], i) => { torcida.setMatrixAt(i, M4.makeTranslation(x, y, z)); torcida.setColorAt(i, cor.set(cores[i * 7 % 6])); cabecas.setMatrixAt(i, M4.makeScale(12, 12, 12).setPosition(x, y + 26, z)); cabecas.setColorAt(i, cor.set([0xf2c79b, 0x8a5a3b, 0xc98b5e, 0x5e3b28][i * 5 % 4])); }); grupo.add(torcida, cabecas); }
  }

  /* peças que se mexem */
  const gRobos = ROBOS.map(r => robo(r.cor, 0xffffff)), gArmas = armas(ARMAS), matPisca = new T.MeshBasicMaterial({ color: 0xffffff }), bonecos = new Map(), robos = new Map(), premios = new Map();
  const MAX = 160, balas = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial(), MAX), pos = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), MAX); for (const m of [balas, pos]) { m.frustumCulled = false; m.count = 0; for (let i = 0; i < MAX; i++) m.setColorAt(i, cor.set(0xffffff)); cena.add(m); }
  const gCoracao = (() => { const s = new T.Shape(); s.moveTo(0, -1); s.bezierCurveTo(-1.9, .2, -1, 1.5, 0, .6); s.bezierCurveTo(1, 1.5, 1.9, .2, 0, -1); return new Peca().por(new T.ExtrudeGeometry(s, { depth: .35, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 }), 0xe8283f, 0, 0, -.18).pronta(); })(), gAro = new T.TorusGeometry(26, 3.5, 8, 28).rotateX(Math.PI / 2);
  const clarao = () => { const c = new T.Mesh(new T.IcosahedronGeometry(1.5, 0), new T.MeshBasicMaterial({ color: 0xfff2a8 })); c.visible = false; return c; };
  function novoBoneco(q, pvp) {
    const arma = new T.Mesh(gArmas[0], mat); arma.castShadow = true; const fogo = clarao(); fogo.position.set(6.5, .7, 0); arma.add(fogo); const b = criarBoneco(q.i % 8, arma), aro = new T.Mesh(gAro, new T.MeshBasicMaterial({ color: pvp ? q.cor : 0xffffff })); aro.position.y = 3; b.raiz.add(aro);
    cena.add(b.raiz); return { b, arma, fogo, aro, x: q.x, y: q.y, vx: 0, vy: 0, coice: 0, tiros: q.tiros };
  }
  const varrer = (mapa, vivos) => { for (const [k, o] of mapa) if (!vivos.has(k)) { cena.remove(o.raiz || o); mapa.delete(k); } };
  const Q = new T.Quaternion(), P3 = V(0, 0, 0), E3 = V(1, 1, 1), X = V(1, 0, 0), dir = V(0, 0, 0); let antiga = null, lento = 0, quadros = 0, perna = 190, visaoZoom = 0, grauZoom = 20, wAnt = 0, hAnt = 0;

  /* a câmera não atravessa pneus nem muros */
  function recuo(px, py, dx, dy, max, alt, sobe) { for (let d = 20; d < max; d += 8) { const x = px + dx * d, y = py + dy * d, z = alt + sobe * d; if (z < 12 || z < ALTO + 20 && PNEUS.some(p => Math.hypot(x - p.x, y - p.y) < p.raio + 10)) return Math.max(20, d - 8); if (BLOCOS.some(b => z < b.alt + 12 && x > b.x1 - 8 && x < b.x2 + 8 && y > b.y1 - 8 && y < b.y2 + 8)) return Math.max(20, d - 8); } return max; }

  return {
    cam, montar,
    /* foto de cada arma, para a loja */
    retratos() {
      const w = 300, h = 150, c2 = new T.Scene(), k = new T.PerspectiveCamera(28, w / h, .1, 100), sai = []; c2.add(new T.HemisphereLight(0xffffff, 0x9aa4d8, 2.4)); const l = new T.DirectionalLight(0xffffff, 2.2); l.position.set(3, 8, 10); c2.add(l); k.position.set(1.8, 3.4, 33); k.lookAt(1.8, .2, 0);
      const s = r3.shadowMap.enabled, n = r3.getPixelRatio(); r3.shadowMap.enabled = false; r3.setPixelRatio(1); r3.setSize(w, h, false); c2.background = new T.Color(0xe4ecff);
      for (const g of gArmas) { const m = new T.Mesh(g, mat); m.rotation.y = -.35; g.computeBoundingBox(); const t = g.boundingBox.max.x - g.boundingBox.min.x; m.scale.setScalar(19 / Math.max(t, 11)); m.position.x = 1.8 - (g.boundingBox.max.x + g.boundingBox.min.x) / 2 * m.scale.x; c2.add(m); r3.render(c2, k); const f = document.createElement("canvas"); f.width = w; f.height = h; f.getContext("2d").drawImage(r3.domElement, 0, 0, w, h); sai.push(f.toDataURL("image/webp", .9)); c2.remove(m); }
      r3.shadowMap.enabled = s; r3.setPixelRatio(n); wAnt = hAnt = 0; return sai;
    },
    /* câmera atrás do ombro direito; devolve origem e direção da mira */
    olho(eu, yaw, pitch, zoom, dt, forte = 20) {
      if (zoom) grauZoom = forte;
      visaoZoom += ((zoom ? 1 : 0) - visaoZoom) * Math.min(1, dt * 12); const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), lado = 44 - visaoZoom * 6, max = 205 - visaoZoom * 95;
      const l = recuo(eu.x, eu.y, -s, c, lado, OLHO, 0), px = eu.x - s * l, py = eu.y + c * l, livre = recuo(px, py, -c, -s, max * cp, OLHO, -sp / cp) / Math.max(.3, cp); perna += (livre - perna) * (livre < perna ? 1 : Math.min(1, dt * 6));
      const alt = Math.max(12, OLHO - sp * perna); cam.position.set(px - c * cp * perna, alt, py - s * cp * perna); dir.set(c * cp, sp, s * cp); cam.lookAt(P3.copy(cam.position).add(dir)); return { o: cam.position, d: dir, perna };
    },
    /* na abertura, a câmera mostra o personagem de frente */
    vitrine(eu, t) { const a0 = Math.atan2(CY - eu.y, CX - eu.x) + .5, a = a0 + Math.sin(t * .35) * .35, d = recuo(eu.x, eu.y, Math.cos(a), Math.sin(a), 235, 125, 0), w = cam.aspect > 1.2 ? 107 * cam.aspect : 0; cam.position.set(eu.x + Math.cos(a) * d, 125, eu.y + Math.sin(a) * d); cam.lookAt(eu.x + Math.sin(a) * w, w ? 62 : 20, eu.y - Math.cos(a) * w); perna = 190; return a0; },
    ponto(x, alt, y, w, h) { P3.set(x, alt, y).project(cam); return P3.z < 1 ? { x: (P3.x + 1) / 2 * w, y: (1 - P3.y) / 2 * h } : null; },
    desenhar(e, id, w, h, dt) {
      if (w !== wAnt || h !== hAnt) { wAnt = w; hAnt = h; r3.setSize(w, h, false); cam.aspect = w / h; }
      cam.fov = (w > h ? 58 : 74) - visaoZoom * grauZoom; cam.updateProjectionMatrix(); if (e.chave !== antiga) { antiga = e.chave; for (const m of [bonecos, robos, premios]) varrer(m, new Set()); }
      const colado = (q, raio) => e.jogando && Math.hypot(q.x - cam.position.x, q.y - cam.position.z) < raio + 45;      // não deixa ninguém tampar a câmera
      let ids = new Set(); const k = Math.min(1, dt * 14);
      for (const q of e.gente) {
        if (q.vida <= 0) continue; ids.add(q.i); let o = bonecos.get(q.i); if (!o) { o = novoBoneco(q, e.pvp); o.raiz = o.b.raiz; bonecos.set(q.i, o); }
        if (dt > 0) { o.vx += ((q.x - o.x) / dt - o.vx) * k; o.vy += ((q.y - o.y) / dt - o.vy) * k; } o.x = q.x; o.y = q.y; if (q.tiros !== o.tiros) { o.tiros = q.tiros; o.coice = 1; } o.coice = Math.max(0, o.coice - dt * 9);
        const c = Math.cos(q.ang), s = Math.sin(q.ang), vel = 300; o.raiz.position.set(q.x, 0, q.y); o.raiz.rotation.y = -q.ang; o.b.animar(dt, Math.max(-1, Math.min(1, (o.vx * c + o.vy * s) / vel)), Math.max(-1, Math.min(1, (-o.vx * s + o.vy * c) / vel)), q.inc || 0, o.coice);
        o.arma.geometry = gArmas[q.arma]; o.fogo.visible = o.coice > .55; o.fogo.position.x = [5, 7.8, 6.6, 8.8, 11.2, 7.6][q.arma]; o.fogo.rotation.x += 1; o.raiz.visible = !(q.id !== id && colado(q, 32)) && !(q.salvo > 0 && q.salvo * 8 % 1 < .35) && !(q.id === id && e.jogando && perna < 90); o.aro.visible = e.pvp || q.id !== id && e.gente.length > 1;
      } varrer(bonecos, ids); ids = new Set();
      for (const o of e.robos) { ids.add(o.s); let m = robos.get(o.s); if (!m) { m = new T.Mesh(gRobos[o.t], mat); m.castShadow = true; m.scale.setScalar(o.raio); robos.set(o.s, m); cena.add(m); } m.material = o.pisca > 0 ? matPisca : mat; m.position.set(o.x, Math.abs(Math.sin(e.relogio * 9 + o.s)) * 3, o.y); m.rotation.set(Math.sin(e.relogio * 9 + o.s) * .05, -o.ang, 0); m.visible = !colado(o, o.raio); } varrer(robos, ids); ids = new Set();
      for (const o of e.premios) { ids.add(o.s); let m = premios.get(o.s); if (!m) { m = new T.Mesh(o.a ? gArmas[o.a] : gCoracao, mat); m.scale.setScalar(o.a ? 6 : 19); m.castShadow = true; const a = new T.Mesh(gAro, new T.MeshBasicMaterial({ color: o.a ? ARMAS[o.a].cor : 0xe8283f })); a.scale.setScalar(1 / m.scale.x); a.name = "aro"; m.add(a); premios.set(o.s, m); cena.add(m); } m.position.set(o.x, 48 + Math.sin(e.relogio * 3 + o.s) * 6, o.y); m.rotation.y = e.relogio * 2; m.children[0].position.y = (3 - m.position.y) / m.scale.x; m.visible = o.t > 2 || e.relogio * 4 % 1 > .4; } varrer(premios, ids);
      let n = 0; for (const b of e.balas) { if (n >= MAX) break; dir.set(b.vx, b.vz, b.vy).normalize(); Q.setFromUnitVectors(X, dir); balas.setMatrixAt(n, M4.compose(P3.set(b.x, b.z, b.y), Q, b.a === 5 ? E3.set(26, 11, 11) : b.a === 4 ? E3.set(46, 5, 5) : E3.set(20, 5, 5))); balas.setColorAt(n++, cor.set(ARMAS[b.a].cor)); } balas.count = n; balas.instanceMatrix.needsUpdate = balas.instanceColor.needsUpdate = true;
      n = 0; for (const f of e.faiscas) { if (n >= MAX) break; const s = 2 + f.t * 14; pos.setMatrixAt(n, M4.compose(P3.set(f.x, Math.max(2, f.z), f.y), Q.identity(), E3.set(s, s, s))); pos.setColorAt(n++, cor.set(f.cor)); } pos.count = n; pos.instanceMatrix.needsUpdate = pos.instanceColor.needsUpdate = true;
      const alvo = e.foco; const c3 = cam.position, FOLGA = 26; [c3.z < B.y1 + FOLGA, c3.z > B.y2 - FOLGA, c3.x < B.x1 + FOLGA, c3.x > B.x2 - FOLGA].forEach((f, i) => { if (paredes[i]) paredes[i].visible = !f; });
      sol.target.position.set(alvo.x, 0, alvo.y); sol.position.set(alvo.x + 520, 1300, alvo.y + 420); r3.render(cena, cam);
      /* aparelho lento: baixa a nitidez e, se precisar, tira as sombras */
      if (dt > 0 && dt < .1 && e.jogando) { lento += dt; if (++quadros === 90) { if (lento / 90 > .027) { if (nitidez > 1) { nitidez = Math.max(1, nitidez - .4); r3.setPixelRatio(nitidez); wAnt = 0; } else if (sol.castShadow) sol.castShadow = false; } lento = quadros = 0; } }
    }
  };
}
export { ALTURA };
