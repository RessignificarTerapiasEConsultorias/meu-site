/* Cena 3D do tiro. As regras (jogo.js) usam o chão em duas medidas, x e y; aqui y vira a profundidade (z) e a altura é o y do Three.js. */
import * as T from "../comum/three/three.module.min.js";
import { criarSoldado } from "./soldado.js";
import { criarArmas, pente, balaG, foguete } from "./armas3d.js";
import { criarEfeitos, clarao } from "./efeitos.js";
import { Peca, macia, bolaG, bolaP, tubo, cubo, tela } from "../comum/pecas.js";

const TINTA = 0x14204a, OMBRO = 122, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const OLHO = 107.5;      // altura do olho de quem mira
/* robô de guerra olhando para +x, com raio 1: aço escuro, placas na cor do tipo e visor vermelho */
function robo(cor) {
  const p = new Peca(), D = Math.PI / 2, ACO = 0x4a5059, CLARO = 0x8b929d, ESC = 0x1c1f25;
  for (const z of [-.72, .72]) { p.por(macia(1.8, .52, .42, .24), ESC, 0, .27, z); for (let k = 0; k < 9; k++) p.por(cubo, 0x3a3e46, -.8 + k * .2, .53, z, 0, 0, 0, .1, .05, .46); for (const x of [-.6, -.2, .2, .6]) p.por(tubo, CLARO, x, .25, z * 1.3, D, 0, 0, .14, .05, .14); }
  p.por(macia(1.2, .95, 1.1, .2), ACO, 0, 1, 0).por(macia(.16, .6, .9, .06), cor, .62, 1.06, 0).por(macia(.5, .8, .8, .1), ESC, -.68, 1.05, 0).por(cubo, ESC, .71, 1.06, 0, 0, 0, 0, .02, .08, .7).por(tubo, 0x2f333b, 0, 1.6, 0, 0, 0, 0, .26, .24, .26);
  p.por(macia(1.1, .8, 1.3, .2), ACO, .03, 2.06, 0).por(macia(1.14, .24, 1.36, .1), cor, 0, 2.42, 0).por(macia(.2, .3, 1.1, .08), ESC, .56, 2.12, 0).por(cubo, 0xff2a1c, .67, 2.13, 0, 0, 0, 0, .03, .09, .84).por(macia(.3, .24, .7, .06), CLARO, .5, 1.78, 0);
  for (const s of [-1, 1]) { p.por(tubo, CLARO, 0, 2.06, s * .72, D, 0, 0, .2, .16, .2).por(bolaG, CLARO, 0, 1.34, s * .72, 0, 0, 0, .23, .23, .23).por(macia(.5, .4, .44, .1), cor, 0, 1.44, s * .84).por(tubo, ACO, .36, 1.2, s * .85, 0, 0, 1.3, .13, .75, .13).por(macia(.42, .34, .36, .08), ESC, .82, 1.12, s * .85); for (const y of [1.02, 1.12, 1.22]) p.por(macia(.36, .06, .08, .02), CLARO, 1.12, y, s * .85, 0, 0, (y - 1.12) * 2); }
  return p.por(tubo, ESC, -.3, 2.75, .3, 0, 0, 0, .03, .5, .03).por(bolaG, 0xff2a1c, -.3, 3, .3, 0, 0, 0, .06, .06, .06).pronta();
}
/* cores e enfeites de cada mapa */
const TEMAS = {
  arena: { chao: ["#7F8797", "#A3AAB8", "#C2C7D2"], fora: 0x5c8f58, placas: true, po: 0xb4b8c2, parede: "leve" },
  deserto: { chao: ["#C99F5E", "#E3BE82", "#F1D7A6"], fora: 0xdcb674, luz: 0xc79f6c, ceu: ["#3C8FD6", "#A6CDE8", "#F3E3C4"], po: 0xd9b987, parede: "barro" },
  porto: { chao: ["#7A828E", "#99A1AD", "#B6BCC6"], fora: 0x3a6f92, placas: true, ceu: ["#5C86AE", "#A9C2D6", "#DDE4EA"], po: 0xb0b6c0, parede: "ferrugem" },
  labirinto: { chao: ["#6F9A4C", "#94B968", "#B4D084"], fora: 0x4c8a4c, luz: 0x86a86c, grama: true, po: 0x9fae7c, parede: "folhas" }
};
export function criarCena(arena, { ARMAS, ROBOS, ALTO }) {
  let B, PNEUS, PORTAS, BLOCOS, CX = 0, CY = 0, grupo = null, paredes = [], montado = null, po = 0xffffff;
  const leve = matchMedia("(pointer:coarse)").matches, r3 = new T.WebGLRenderer({ antialias: !leve || devicePixelRatio < 2.5, powerPreference: "high-performance" }), cena = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, 6, 9000);
  let nitidez = Math.min(devicePixelRatio || 1, leve ? 1.6 : 2); r3.setPixelRatio(nitidez); r3.shadowMap.enabled = true; r3.shadowMap.type = T.PCFSoftShadowMap; r3.domElement.className = "tela3d"; arena.prepend(r3.domElement);
  const ceus = {}, ceu = (cores = ["#1E8CF0", "#7CCBFF", "#D8F1FF"]) => ceus[cores] ||= tela(4, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, cores[0]); g.addColorStop(.55, cores[1]); g.addColorStop(1, cores[2]); c.fillStyle = g; c.fillRect(0, 0, 4, 256); }); cena.fog = new T.Fog(0xbfe4ff, 2200, 6500);
  const claridade = new T.HemisphereLight(0xe8f5ff, 0x8a93c8, 1.9); cena.add(claridade); const sol = new T.DirectionalLight(0xfff1d6, 2.5); sol.castShadow = true; sol.shadow.mapSize.setScalar(leve ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 100, far: 3200 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = 2; cena.add(sol, sol.target);
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), M4 = new T.Matrix4(), cor = new T.Color();
  /* paredes e objetos do mapa: por cima da cor vai uma textura de parede gasta, encaixada pela posição, e o pé de tudo fica mais escuro, como na vida real */
  const sujeira = { value: null }, matMapa = new T.MeshLambertMaterial({ vertexColors: true }); matMapa.onBeforeCompile = s => {
    s.uniforms.sujeira = sujeira; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPm; varying vec3 vNm;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPm = position; vNm = normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D sujeira; varying vec3 vPm; varying vec3 vNm;").replace("#include <color_fragment>", `#include <color_fragment>
      vec3 an = abs(vNm); vec2 uvm = an.y > .6 ? vPm.xz : an.x > an.z ? vPm.zy : vPm.xy; diffuseColor.rgb *= (.3 + 1.4 * texture2D(sujeira, uvm / 512.).r) * (.7 + .6 * texture2D(sujeira, uvm / 1900. + .37).r); if (an.y < .6) diffuseColor.rgb *= mix(.58, 1., smoothstep(-10., 80., vPm.y));`);
  };
  const gasto = tipo => { const t = tela(512, 512, c => {
    let s = 11; const r = (a = 0, b = 1) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647), gira = f => { for (const i of [-512, 0, 512]) for (const j of [-512, 0, 512]) { c.save(); c.translate(i, j); f(); c.restore(); } }; c.fillStyle = "#808080"; c.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 46; k++) { const x = r(0, 512), y = r(0, 512), R = r(30, 130), v = k % 2 ? "255,255,255" : "0,0,0", f = r(.05, .16); gira(() => { const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(${v},${f})`); g.addColorStop(1, `rgba(${v},0)`); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); }); }
    if (tipo === "barro") for (const [x, y, w, h] of [[96, 330, 62, 40], [330, 120, 74, 34], [420, 420, 40, 30]]) {      // reboco caído: aparecem os tijolos
      const b = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.283, k = r(.72, 1.15); return [x + Math.cos(a) * w * k, y + Math.sin(a) * h * k]; }), forma = () => { c.beginPath(); b.forEach(q => c.lineTo(...q)); c.closePath(); }; forma(); c.lineWidth = 5; c.strokeStyle = "rgba(255,255,255,.34)"; c.stroke(); c.save(); c.clip(); c.fillStyle = "#5e5e5e"; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 12; i++) for (let j = -1; j < 8; j++) { const q = r(70, 116) | 0; c.fillStyle = `rgb(${q},${q},${q})`; c.fillRect(x - w * 1.2 + j * 27 + i % 2 * 13, y - h * 1.2 + i * 10, 24, 7.6); } c.restore(); forma(); c.lineWidth = 2; c.strokeStyle = "rgba(0,0,0,.4)"; c.stroke(); }
    if (tipo === "ferrugem") for (let k = 0; k < 90; k++) { const x = r(0, 512), y = r(0, 512), h = r(24, 150), l = r(1, 6); gira(() => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(0,0,0,${r(.08, .3)})`); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(x, y, l, h); }); }
    if (tipo === "folhas") for (let k = 0; k < 5200; k++) { const x = r(0, 512), y = r(0, 512), v = r() < .52 ? 0 : 255; c.fillStyle = `rgba(${v},${v},${v},${r(.08, .3)})`; c.beginPath(); c.ellipse(x, y, r(3, 8), r(1.5, 3.4), r(0, 3.14), 0, 7); c.fill(); }
    if (tipo !== "folhas") for (let k = 0; k < 9; k++) { c.strokeStyle = `rgba(0,0,0,${r(.16, .4)})`; c.lineWidth = r(.7, 1.6); let x = r(0, 512), y = r(0, 512); c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 8; i++) c.lineTo(x += r(-14, 14), y += r(2, 17)); c.stroke(); }
    for (let k = 0; k < 9000; k++) { c.fillStyle = r() < .5 ? "rgba(0,0,0,.09)" : "rgba(255,255,255,.08)"; c.fillRect(r(0, 512), r(0, 512), r(1, 2.6), r(1, 2.6)); }
  }); t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const fixo = (g, m = matMapa, sombra = true) => { const o = new T.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); grupo.add(o); return o; };
  const cores = [0x9c3a38, 0xb08a3c, 0x34528a, 0x4a7a58, 0x8a6a80, 0xb9bcc4];

  /* paredes dos mapas desenhados em quadrados, no estilo de cada um */
  function blocosDoMapa(m, p) {
    let semente = 7; const r = () => (semente = semente * 16807 % 2147483647) / 2147483647, C = m.cela, alta = (x, y) => m.em(x, y) === "#", folha = new T.IcosahedronGeometry(1, 1), barril = [0x8f3a33, 0x35507a, 0xa3803a];
    m.blocos.forEach((b, i) => {
      const w = b.x2 - b.x1, d = b.y2 - b.y1, x = (b.x1 + b.x2) / 2, z = (b.y1 + b.y2) / 2, a = b.alt;
      if (a < 100) {      // cobertura baixa
        if (m.id === "porto") { for (const [i2, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const bx = x + i2 * w * .25, bz = z + j * d * .25, c = barril[(i2 + j + i + 9) % 3], R = w * .245; p.por(tubo, c, bx, a / 2, bz, 0, 0, 0, R, a, R).por(tubo, 0x2b2f38, bx, a, bz, 0, 0, 0, R * .84, 2, R * .84); for (const y of [2, a * .34, a * .67, a - 2]) p.por(tubo, new T.Color(c).multiplyScalar(.8), bx, y, bz, 0, 0, 0, R + 1.4, 4, R + 1.4); } return; }
        const pedra = m.id === "labirinto", corpo = pedra ? 0xb9bcb4 : 0x9a7142, tampa = pedra ? 0xcfd1ca : 0x7a532c; if (!pedra) for (let y = 16 + 11; y < a - 16; y += 11) p.por(cubo, 0x4a3018, x, y, z, 0, 0, 0, w - 5, 1.4, d - 5); p.por(cubo, corpo, x, a / 2, z, 0, 0, 0, w - 6, a, d - 6); for (const y of [8, a - 8]) p.por(cubo, tampa, x, y, z, 0, 0, 0, w, 16, d); for (const [i2, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.por(cubo, tampa, x + i2 * (w / 2 - 8), a / 2, z + j * (d / 2 - 8), 0, 0, 0, 16, a, 16); return;
      }
      if (m.id === "porto") {      // contêineres empilhados
        const c = [0x94402f, 0x35527c, 0x3f6a52, 0xa5682c, 0x5c5f6b][i * 3 % 5], c2 = [0xa8843a, 0x9fa6b2, 0x3f6f8c][i % 3], meio = a / 2; for (const [y, k] of [[meio / 2, c], [meio * 1.5, c2]]) { p.por(cubo, k, x, y, z, 0, 0, 0, w - 4, meio - 6, d - 4); }
        for (const y of [3, meio, a - 3]) p.por(cubo, 0x2a2e36, x, y, z, 0, 0, 0, w, 7, d); for (let k = b.x1 + 22; k < b.x2 - 10; k += 34) for (const s of [b.y1 + 1, b.y2 - 1]) for (const [y, e] of [[meio / 2, c], [meio * 1.5, c2]]) p.por(cubo, new T.Color(e).multiplyScalar(.72), k, y, s, 0, 0, 0, 11, meio - 16, 3); for (let k = b.y1 + 22; k < b.y2 - 10; k += 34) for (const s of [b.x1 + 1, b.x2 - 1]) for (const [y, e] of [[meio / 2, c], [meio * 1.5, c2]]) p.por(cubo, new T.Color(e).multiplyScalar(.72), s, y, k, 0, 0, 0, 3, meio - 16, 11); return;
      }
      if (m.id === "labirinto") {      // cercas vivas com flores
        p.por(cubo, 0x4c7a3c, x, a / 2 - 8, z, 0, 0, 0, w - 2, a - 16, d - 2).por(cubo, 0x5e452c, x, 7, z, 0, 0, 0, w, 14, d); const f = [0xe6a8bd, 0xf4efdc, 0xd9707f];
        for (let gx = b.x1 + C / 4; gx < b.x2; gx += C / 2) for (let gz = b.y1 + C / 4; gz < b.y2; gz += C / 2) p.por(folha, r() < .5 ? 0x5a8a44 : 0x44703a, gx, a - 14, gz, r(), r(), 0, C * .29, 34 + r() * 14, C * .29);
        const flor = (fx, fz, nx, nz) => { if (r() < .45) p.por(bolaP, f[r() * 3 | 0], fx + nx, 40 + r() * 150, fz + nz, 0, 0, 0, 2.6, 2.6, 2.6); }; for (let k = b.x1 + 15; k < b.x2; k += 42) { flor(k + r() * 20, b.y1, 0, -1); flor(k + r() * 20, b.y2, 0, 1); } for (let k = b.y1 + 15; k < b.y2; k += 42) { flor(b.x1, k + r() * 20, -1, 0); flor(b.x2, k + r() * 20, 1, 0); } return;
      }
      const c = [0xd8b07a, 0xcaa06c, 0xdfc096, 0xc49468][i * 5 % 4];      // casas de barro
      p.por(cubo, c, x, a / 2, z, 0, 0, 0, w, a, d).por(cubo, 0x9a7a58, x, 11, z, 0, 0, 0, w + 4, 22, d + 4).por(cubo, 0xd9c29a, x, a + 1, z, 0, 0, 0, w + 7, 12, d + 7);
    });
    if (m.id === "deserto") for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (alta(x, y)) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {      // portas, janelas e toldos nas faces
      const q = m.em(x + i, y + j); if (x + i < 0 || y + j < 0 || x + i >= m.W || y + j >= m.H || q === "#") continue; const s = r(); if (s > .62) continue; const cx = (x + .5 + i * .5) * C, cz = (y + .5 + j * .5) * C, por = (k, l, y0, h, e) => p.por(cubo, k, cx + i * e, y0, cz + j * e, 0, 0, 0, i ? 6 : l, h, i ? l : 6), azul = [0x4e6f78, 0x5d7058, 0x7c4a3a][s * 90 % 3 | 0];
      const tabua = (k, l, y0, h, e, de) => p.por(cubo, k, cx + i * e + (i ? 0 : de), y0, cz + j * e + (i ? de : 0), 0, 0, 0, i ? 4 : l, h, i ? l : 4), escuro = new T.Color(azul).multiplyScalar(.72); if (s < .2) { por(0x5e4630, 80, 73, 146, 0); for (let k = -2; k < 3; k++) tabua(k % 2 ? azul : escuro, 12.2, 68, 134, 2.5, k * 13); for (const y0 of [26, 112]) por(escuro, 64, y0, 9, 3.2); por(0x2b2622, 4, 66, 12, 5); } else { por(0x5e4630, 74, 140, 80, 0); por(0x1b1c22, 58, 140, 64, 1.2); por(0x5e4630, 4, 140, 64, 2.4); por(0x5e4630, 58, 146, 4, 2.4); por(0xcdb38a, 84, 97, 7, 4); for (const l of [-1, 1]) { tabua(azul, 26, 140, 76, 3.4, l * 51); for (let k = 0; k < 6; k++) tabua(escuro, 20, 112 + k * 11.4, 2.4, 5, l * 51); } if (s > .45) p.por(cubo, azul, cx + i * 24, 192, cz + j * 24, j * .45, 0, -i * .45, i ? 54 : 92, 6, i ? 92 : 54); }
    }
    for (const [x, z] of PORTAS) p.por(tubo, 0x3a3f48, x, .6, z, 0, 0, 0, 58, 1.2, 58).por(new T.TorusGeometry(58, 3, 6, 30).rotateX(Math.PI / 2), 0x5b616c, x, 1, z).por(cubo, 0x23272e, x, 1.4, z, 0, 0, 0, 112, .6, 3);
    /* o que aparece por cima dos muros, do lado de fora */
    const W = B.x2, H = B.y2, volta = []; for (let i = 0; i < 26; i++) { const t = i / 26 * 2 * (W + H), l = 330 + (i % 3) * 170; volta.push(t < W ? [t, -l] : t < W + H ? [W + l, t - W] : t < 2 * W + H ? [2 * W + H - t, H + l] : [-l, 2 * (W + H) - t]); }
    volta.forEach(([x, z], i) => {
      if (m.id === "deserto") { if (i % 3) { const h = 460 + i % 4 * 60; p.por(tubo, 0x7d6243, x, h / 2, z, .04, 0, .05, 16, h, 16); for (let k = 0; k < 7; k++) { const a = k * .9; p.por(bolaP, 0x5b7a3e, x + Math.cos(a) * 75, h - 12, z + Math.sin(a) * 75, 0, -a, -.35, 88, 9, 24); } } else { p.por(cubo, 0xd6b484, x, 230, z, 0, 0, 0, 300, 460, 300).por(cubo, 0xdcc8a2, x, 460, z, 0, 0, 0, 320, 24, 320).por(bolaG, i % 2 ? 0x5f8c94 : 0xc9a24e, x, 470, z, 0, 0, 0, 115, 120, 115); } }
      else if (m.id === "porto") { if (i % 5) for (let k = 0; k < 2 + i % 3; k++) p.por(cubo, [0x94402f, 0x35527c, 0x3f6a52, 0xa8843a][(i + k) % 4], x, 75 + k * 152, z, 0, 0, 0, 360, 148, 170); else { for (const s of [-110, 110]) p.por(cubo, 0xb8752e, x + s, 420, z, 0, 0, 0, 30, 840, 30); p.por(cubo, 0xb8752e, x, 820, z, 0, 0, 0, 760, 40, 60).por(cubo, 0xffffff, x + 40, 770, z, 0, 0, 0, 90, 70, 80).por(cubo, 0x2b2f38, x + 270, 660, z, 0, 0, 0, 5, 300, 5).por(cubo, 0x94402f, x + 270, 500, z, 0, 0, 0, 160, 80, 80); } }
      else { const h = 330 + i % 4 * 60; p.por(tubo, 0x7a5230, x, h / 2, z, 0, 0, 0, 24, h, 24); for (const [a, e, g, k] of [[0, 0, 0, 1], [70, -40, 30, .75], [-65, -30, -40, .8]]) p.por(folha, [0x4f7f42, 0x436f3a, 0x67904c][i % 3], x + a, h + 60 + e, z + g, 0, i, 0, 130 * k, 120 * k, 130 * k); }
    });
  }

  function montar(m) {
  if (montado === m.id) return; montado = m.id; if (grupo) { cena.remove(grupo); grupo.traverse(o => { if (o.geometry && o.geometry !== bolaG) o.geometry.dispose(); if (o.material && o.material !== mat && o.material !== matMapa) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); } grupo = new T.Group(); cena.add(grupo);
  ({ B, pneus: PNEUS, portas: PORTAS, blocos: BLOCOS } = m); const W = B.x2 - B.x1, H = B.y2 - B.y1, tema = TEMAS[m.id], arenaAberta = !m.campo; CX = (B.x1 + B.x2) / 2; CY = (B.y1 + B.y2) / 2; cena.background = ceu(tema.ceu); claridade.groundColor.set(tema.luz || 0x8a93c8); if (sujeira.value) sujeira.value.dispose(); sujeira.value = gasto(tema.parede);
  /* chão */
  const lajota = tela(512, 512, c => {
    let s = 3; const r = (a = 0, b = 1) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647), gira = f => { for (const i of [-512, 0, 512]) for (const j of [-512, 0, 512]) { c.save(); c.translate(i, j); f(); c.restore(); } }; c.fillStyle = tema.chao[1]; c.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 26; k++) { const x = r(0, 512), y = r(0, 512), R = r(40, 120), f = k % 2 ? tema.chao[0] : tema.chao[2]; gira(() => { const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, f + "66"); g.addColorStop(1, f + "00"); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); }); }
    for (let k = 0; k < 5200; k++) { const v = r(); c.fillStyle = v < .5 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.1)"; c.fillRect(r(0, 512), r(0, 512), r(1, 3), r(1, 3)); }
    if (tema.placas) { c.strokeStyle = "rgba(20,26,40,.34)"; c.lineWidth = 3; for (const v of [0, 256]) { c.strokeRect(v, -4, 256, 520); c.strokeRect(-4, v, 520, 256); } for (let k = 0; k < 7; k++) { c.strokeStyle = "rgba(20,26,40,.25)"; c.lineWidth = 1.4; c.beginPath(); let x = r(0, 512), y = r(0, 512); c.moveTo(x, y); for (let i = 0; i < 6; i++) c.lineTo(x += r(-26, 26), y += r(-26, 26)); c.stroke(); } }
    else for (let k = 0; k < 90; k++) { const x = r(0, 512), y = r(0, 512), R = r(1.5, 5); c.fillStyle = tema.grama ? "rgba(40,92,34,.4)" : "rgba(120,84,44,.35)"; if (tema.grama) { for (let i = 0; i < 5; i++) c.fillRect(x + i * 2 - 5, y - r(3, 11), 1.6, 11); } else { c.beginPath(); c.ellipse(x, y, R, R * .7, r(0, 3), 0, 7); c.fill(); } }
  }); lajota.wrapS = lajota.wrapT = T.RepeatWrapping; lajota.repeat.set(W / 420, H / 420);
  const chao = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: lajota })); chao.position.set(CX, 0, CY); chao.receiveShadow = true; grupo.add(chao);
  const fora = new T.Mesh(new T.CircleGeometry(9000, 40).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: tema.fora })); fora.position.set(CX, -3, CY); grupo.add(fora);
  if (arenaAberta) { const anel = new T.Mesh(new T.RingGeometry(150, 178, 64).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0xffc21a })); anel.position.set(CX, .8, CY); anel.receiveShadow = true; grupo.add(anel); }

  /* pilhas de pneus, muros, portões, arquibancada e enfeites */
  const p = new Peca(), rosca = new T.TorusGeometry(1, .42, 12, 36).rotateX(Math.PI / 2), QTD = 3, a1 = ALTO / QTD;
  PNEUS.forEach((o, i) => { for (let k = 0; k < QTD; k++) { const cor = [0x23252a, 0x2b2e34, 0x1d1f23][(k + i) % 3]; p.por(rosca, cor, o.x, a1 * (k + .5), o.y, 0, 0, 0, o.raio / 1.42, a1 / .84, o.raio / 1.42); } p.por(tubo, 0x1b2450, o.x, ALTO / 2 - 6, o.y, 0, 0, 0, o.raio * .62, ALTO - 14, o.raio * .62).por(rosca, 0xb9bcc4, o.x, a1 * 1.5, o.y, 0, 0, 0, o.raio / 1.41, a1 / 2.6, o.raio / 1.41); });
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
  paredes = muros.map(m => { const o = new T.Mesh(m.pronta(), matMapa); o.castShadow = o.receiveShadow = true; grupo.add(o); return o; });
  for (const x of [B.x1 - 20, B.x2 + 20]) for (const z of [B.y1 - 20, B.y2 + 20]) p.por(tubo, 0xffffff, x, 190, z, 0, 0, 0, 9, 380, 9).por(bolaG, 0xffc21a, x, 386, z, 0, 0, 0, 18, 18, 18);
  const bandeira = new T.CylinderGeometry(1, 1, .1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), varal = (x0, z0, x1, z1) => { const n = 26, ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = 350 - Math.sin(t * Math.PI) * 90; p.por(bandeira, cores[i % 6], x0 + (x1 - x0) * t, y - 18, z0 + (z1 - z0) * t, 0, ry, 0, 24, 30, 10).por(cubo, 0xffffff, x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, 0, ry, (t - .5) * -.28, Math.hypot(x1 - x0, z1 - z0) / n + 4, 3, 3); } };
  varal(B.x1 - 20, B.y1 - 20, B.x2 + 20, B.y1 - 20); varal(B.x1 - 20, B.y2 + 20, B.x2 + 20, B.y2 + 20); varal(B.x1 - 20, B.y1 - 20, B.x1 - 20, B.y2 + 20); varal(B.x2 + 20, B.y1 - 20, B.x2 + 20, B.y2 + 20); fixo(p.pronta()); }
  /* nuvens: fumaça branca pintada, longe, em volta do mapa */
  const nuvem = tela(512, 256, c => { let s = 5; const r = (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647); for (let k = 0; k < 150; k++) { const u = r(-1, 1), x = 256 + u * 185, R = r(16, 58) * (1.15 - Math.abs(u) * .7), y = 168 - r(0, 1) * 84 * (1 - u * u), claro = 200 + (1 - (y - 70) / 110) * 55 | 0, g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(${claro},${claro + 2},${Math.min(255, claro + 8)},.2)`); g.addColorStop(1, `rgba(${claro},${claro + 2},${Math.min(255, claro + 8)},0)`); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); } }), matNuvem = new T.MeshBasicMaterial({ map: nuvem, transparent: true, depthWrite: false, fog: false });
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + i % 3 * .2, n = new T.Mesh(new T.PlaneGeometry(1, 1), matNuvem); n.position.set(CX + Math.cos(a) * 6400, 1500 + i * 7 % 5 * 420, CY + Math.sin(a) * 6400); n.lookAt(CX, 100, CY); n.scale.set((i % 2 ? 1 : -1) * (2300 + i * 5 % 4 * 500), 900 + i % 3 * 260, 1); n.material.side = T.DoubleSide; grupo.add(n); }
  po = tema.po; if (publico.length) { const torcida = new T.InstancedMesh(new Peca().por(bolaG, 0xffffff, 0, 0, 0, 0, 0, 0, 15, 20, 13).pronta(), new T.MeshLambertMaterial(), publico.length), cabecas = new T.InstancedMesh(bolaG, new T.MeshLambertMaterial(), publico.length);
  publico.forEach(([x, y, z], i) => { torcida.setMatrixAt(i, M4.makeTranslation(x, y, z)); torcida.setColorAt(i, cor.set(cores[i * 7 % 6])); cabecas.setMatrixAt(i, M4.makeScale(12, 12, 12).setPosition(x, y + 26, z)); cabecas.setColorAt(i, cor.set([0xf2c79b, 0x8a5a3b, 0xc98b5e, 0x5e3b28][i * 5 % 4])); }); grupo.add(torcida, cabecas); }
  }

  /* peças que se mexem */
  const gRobos = ROBOS.map(r => robo(r.cor)), modelos = criarArmas(), matRobo = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x6a7280, shininess: 40 }), matArma = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x777c88, shininess: 46 }), matPisca = new T.MeshBasicMaterial({ color: 0xffb0a0 }), soldados = new Map(), robos = new Map(), premios = new Map(), foguetes = new Map();
  const efeitos = criarEfeitos(cena), novoFogo = clarao(), gFoguete = foguete(), gPente = pente(), gBalas = (() => { const g = balaG(), p = new Peca(); for (let i = 0; i < 3; i++) p.por(g, 0xffffff, .4, 1.4 - i * 1.2, -.6 + i * .5, 0, 0, .3); const c = p.pronta(), a = c.attributes.color.array, b = g.attributes.color.array; for (let i = 0; i < a.length; i++) a[i] = b[i % b.length]; return c; })();
  const luz = leve ? null : new T.PointLight(0xffb866, 0, 460, 1.2); if (luz) cena.add(luz);      // a luz do tiro clareia o que está perto (só em computador)
  const gCaixa = new Peca().por(macia(30, 22, 18, 4), 0xf1f3f6, 0, 0, 0).por(cubo, 0xc9ced8, 0, 3.5, 0, 0, 0, 0, 30.4, 1, 18.6).por(cubo, 0x1f9d55, 0, -1, 9.2, 0, 0, 0, 12, 4, .8).por(cubo, 0x1f9d55, 0, -1, 9.2, 0, 0, 0, 4, 12, .8).por(cubo, 0x1f9d55, 0, -1, -9.2, 0, 0, 0, 12, 4, .8).por(cubo, 0x1f9d55, 0, -1, -9.2, 0, 0, 0, 4, 12, .8).por(macia(12, 3, 3, 1.2), 0x3a3f4a, 0, 12.5, 0).pronta(), gAro = new T.TorusGeometry(24, 1.6, 6, 32).rotateX(Math.PI / 2), matAro = new T.MeshBasicMaterial({ color: 0xffc21a });
  function novoSoldado(q, pvp) {
    const arma = new T.Mesh(modelos[0].mesh, matArma), fogo = novoFogo(); arma.castShadow = !leve; arma.add(fogo); const s = criarSoldado(q.i, pvp ? q.lado : 2 + q.i % 4, arma), leva = new T.Mesh(gPente, matArma); leva.visible = false; s.ossos[9].add(leva); leva.position.set(1, -8.5, 1); cena.add(s.raiz); const rolo = new T.Mesh(modelos[0].rolo, matArma); rolo.visible = false; arma.add(rolo);
    return { s, arma, fogo, leva, rolo, raiz: s.raiz, x: q.x, y: q.y, vx: 0, vy: 0, coice: 0, brilha: 0, pronto: 0, rec: -1, e: { frente: 0, lado: 0, vel: 0, inc: 0, coice: 0, mira: 0, pronto: 0, recarga: -1, manca: 0, braco: 0, dor: null, morte: null, olho: 0, olhoAlt: OLHO, olhoInc: 0, m: modelos[0] } };
  }
  const varrer = (mapa, vivos) => { for (const [k, o] of mapa) if (!vivos.has(k)) { cena.remove(o.raiz || o); mapa.delete(k); } };
  const P3 = V(), dir = V(), suave = t => t * t * (3 - 2 * t); let antiga = null, lento = 0, quadros = 0, perna = 130, visaoZoom = 0, grauZoom = 20, wAnt = 0, hAnt = 0, curvaY = 0, curvaP = 0, modo = "ombro", sangue = true, nosOlhos = false;

  /* a câmera não atravessa pneus nem muros */
  function recuo(px, py, dx, dy, max, alt, sobe) { for (let d = 20; d < max; d += 8) { const x = px + dx * d, y = py + dy * d, z = alt + sobe * d; if (z < 12 || z < ALTO + 20 && PNEUS.some(p => Math.hypot(x - p.x, y - p.y) < p.raio + 10)) return Math.max(20, d - 8); if (BLOCOS.some(b => z < b.alt + 12 && x > b.x1 - 8 && x < b.x2 + 8 && y > b.y1 - 8 && y < b.y2 + 8)) return Math.max(20, d - 8); } return max; }

  return {
    cam, montar, efeitos,
    /* fotos da loja: cada arma, e o soldado vestindo cada proteção */
    retratos() {
      const w = 300, h = 150, c2 = new T.Scene(), k = new T.PerspectiveCamera(28, w / h, .1, 2000); c2.add(new T.HemisphereLight(0xffffff, 0x9aa4c8, 2.1)); const l = new T.DirectionalLight(0xffffff, 2.6); l.position.set(3, 8, 10); c2.add(l, l.target);
      const s = r3.shadowMap.enabled, n = r3.getPixelRatio(), bate = () => { r3.render(c2, k); const f = document.createElement("canvas"); f.width = w; f.height = h; f.getContext("2d").drawImage(r3.domElement, 0, 0, w, h); return f.toDataURL("image/webp", .9); }; r3.shadowMap.enabled = false; r3.setPixelRatio(1); r3.setSize(w, h, false); c2.background = new T.Color(0xe4ecff);
      const sai = { armas: modelos.map(({ mesh: g }) => { const m = new T.Mesh(g, matArma); m.rotation.y = -.3; g.computeBoundingBox(); const b = g.boundingBox, t = b.max.x - b.min.x, e = 62 / Math.max(t, 25); m.scale.setScalar(e); m.position.set(-(b.max.x + b.min.x) / 2 * e, -(b.max.y + b.min.y) / 2 * e, 0); c2.add(m); k.position.set(0, 9, 150); k.lookAt(0, 0, 0); const f = bate(); c2.remove(m); return f; }) };
      const arma = new T.Mesh(modelos[0].mesh, matArma), g = criarSoldado(1, 0, arma), e = { frente: 0, lado: 0, vel: 0, inc: 0, coice: 0, mira: 0, pronto: 0, recarga: -1, manca: 0, braco: 0, dor: null, morte: null, olho: 0, olhoAlt: 0, olhoInc: 0, m: modelos[0] }; g.raiz.rotation.y = -1.05; c2.add(g.raiz); for (let i = 0; i < 40; i++) g.animar(1 / 60, e);
      const pose = (eq, alt, d, x = 0) => { g.vestir({ capacete: 0, colete: 0, calca: 0, ...eq }); k.position.set(x, alt + d * .06, d); k.lookAt(x, alt, 0); return bate(); }; sai.capacete = [1, 2, 3, 4].map(i => pose({ capacete: i }, 106, 86, 3)); sai.colete = [1, 2].map(i => pose({ colete: i }, 82, 132)); sai.calca = [1, 2].map(i => pose({ calca: i }, 33, 150)); for (const q of ["capacete", "colete", "calca"]) sai[q].unshift("");
      r3.shadowMap.enabled = s; r3.setPixelRatio(n); wAnt = hAnt = 0; return sai;
    },
    /* câmera por cima do ombro direito; ao mirar (ou sempre, se a pessoa escolheu nos ajustes), ela entra no olho do soldado. Devolve de onde sai a mira, a direção e a partir de que distância vale */
    olho(eu, yaw, pitch, zoom, dt, forte = 20, olhos = false) {
      if (zoom) grauZoom = forte; visaoZoom = Math.max(0, Math.min(1, visaoZoom + (zoom ? 1 : -1) * dt * 6.5)); const m = suave(visaoZoom), c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); modo = "ombro"; nosOlhos = olhos; const d1 = olhos ? 1 : m; curvaY = yaw; curvaP = pitch;
      const l = recuo(eu.x, eu.y, -s, c, 37, OMBRO, 0), px = eu.x - s * l, py = eu.y + c * l, livre = recuo(px, py, -c, -s, 128 * cp, OMBRO, -sp / cp) / Math.max(.3, cp); perna += (livre - perna) * (livre < perna ? 1 : Math.min(1, dt * 6));
      const alt = Math.max(12, OMBRO - sp * perna); cam.position.set(px - c * cp * perna, alt, py - s * cp * perna).lerp(P3.set(eu.x + c * 7, OLHO, eu.y + s * 7), d1); dir.set(c * cp, sp, s * cp); cam.lookAt(P3.copy(cam.position).add(dir)); return { o: cam.position, d: dir, desde: (perna * cp + 16) * (1 - d1) + 12 * d1, m };
    },
    /* a pessoa caiu: a câmera sobe e olha o corpo */
    caido(eu, yaw, t) { visaoZoom = 0; modo = "caido"; const a = yaw + Math.PI + .5 + t * .12, k = Math.min(1, t / .8), d = recuo(eu.x, eu.y, Math.cos(a), Math.sin(a), 90 + 80 * k, 130, 0); cam.position.set(eu.x + Math.cos(a) * d, 118 + 60 * k, eu.y + Math.sin(a) * d); cam.lookAt(eu.x, 60 - 45 * k, eu.y); perna = 130; },
    /* na abertura, a câmera mostra o personagem de frente */
    vitrine(eu, t) { visaoZoom = 0; modo = "vitrine"; const a0 = Math.atan2(CY - eu.y, CX - eu.x) + .5, a = a0 + Math.sin(t * .35) * .35, d = recuo(eu.x, eu.y, Math.cos(a), Math.sin(a), 235, 118, 0), w = cam.aspect > 1.2 ? 107 * cam.aspect : 0; cam.position.set(eu.x + Math.cos(a) * d, 118, eu.y + Math.sin(a) * d); cam.lookAt(eu.x + Math.sin(a) * w, w ? 62 : 20, eu.y - Math.cos(a) * w); perna = 130; return a0; },
    ponto(x, alt, y, w, h) { P3.set(x, alt, y).project(cam); return P3.z < 1 ? { x: (P3.x + 1) / 2 * w, y: (1 - P3.y) / 2 * h } : null; }, get mirando() { return visaoZoom; }, get graus() { return cam.fov; },
    /* q atirou: clarão, coice, cápsula e as balas até onde pegaram. fins: [{ x, y, z, n }], n = para que lado olha a parede (ou null) */
    disparo(q, fins, soExplode) {
      const o = soldados.get(q.i); if (!o) return; const m = modelos[q.arma], c = Math.cos(q.ang), s = Math.sin(q.ang), boca = V(...m.ponta); o.coice = 1; o.brilha = .055; o.pronto = 2.2; o.fogo.rotation.x = Math.random() * 6; o.fogo.scale.setScalar(.8 + Math.random() * .5 + (q.arma > 3 ? .5 : 0));
      if (o.raiz.visible && o.arma.visible) { o.arma.updateWorldMatrix(true, false); o.arma.localToWorld(boca); } else boca.set(q.x + c * 40, 100, q.y + s * 40); if (luz) { luz.position.copy(boca); luz.intensity = 5e4; }
      if (m.capsula && boca.distanceTo(cam.position) < 1200) { const p = V(...m.capsula); if (o.raiz.visible && o.arma.visible) o.arma.localToWorld(p); else p.set(q.x + c * 20, 98, q.y + s * 20); efeitos.capsula(p, q.ang); } if (modo !== "ombro" || (visaoZoom < .5 && !nosOlhos)) efeitos.fumaca(boca, 1, 4);
      for (const f of fins || []) { const p = V(f.x, f.z, f.y); if (!soExplode) efeitos.bala(boca, p, q.arma === 4 ? .6 : 1); if (f.n) efeitos.furo(p, [f.n[0], f.n[2], f.n[1]], po); if (f.metal) efeitos.faiscas(p, 9, c, s); if (f.sangue) efeitos.ferida(p, c, s, f.sangue); }
    },
    /* alguém levou um tiro: sangue no lugar certo, mancha na roupa ou faísca na proteção */
    golpe(q, parte, ang, { forte = .6, metal = false, jaSaiu = false }) { const o = soldados.get(q.i); if (!o || !parte) return; const p = o.s.lugar(parte, V()), c = Math.cos(ang), s = Math.sin(ang), tras = c * Math.cos(q.ang) + s * Math.sin(q.ang) < 0 ? 1 : -1; if (!jaSaiu) { if (metal) efeitos.faiscas(p, 10, c, s); if (forte) efeitos.ferida(p, c, s, forte); } if (sangue && !metal && forte > .2) o.s.manchar(parte, tras); },
    poca(q) { efeitos.poca(q.x, q.y); }, tambor(q) { const o = soldados.get(q.i); if (!o) return; const p = V(4, 4, 0); o.arma.updateWorldMatrix(true, false); o.arma.localToWorld(p); for (let i = 0; i < 6; i++) efeitos.capsula(p, q.ang + i); },
    faiscas(x, y, z, n = 8) { efeitos.faiscas(V(x, z, y), n); }, estouro(x, y, z = 30) { efeitos.estouro(V(x, z, y)); if (luz) { luz.position.set(x, z + 40, y); luz.intensity = 2e5; } }, sangue(v) { sangue = v; efeitos.sangue(v); if (!v) for (const o of soldados.values()) o.s.limpar(); },
    desenhar(e, id, w, h, dt) {
      if (w !== wAnt || h !== hAnt) { wAnt = w; hAnt = h; r3.setSize(w, h, false); cam.aspect = w / h; }
      const m1 = suave(visaoZoom), d1 = modo !== "ombro" ? 0 : nosOlhos ? 1 : m1; cam.fov = (w > h ? 58 : 74) - m1 * (grauZoom + (w > h ? 0 : 10)); cam.near = 6 - d1 * 3; cam.updateProjectionMatrix(); if (e.chave !== antiga) { antiga = e.chave; for (const m of [soldados, robos, premios, foguetes]) varrer(m, new Set()); efeitos.limpar(); }
      const colado = (q, raio) => e.jogando && d1 < .5 && modo === "ombro" && Math.hypot(q.x - cam.position.x, q.y - cam.position.z) < raio;      // não deixa ninguém tampar a câmera
      let ids = new Set(), criou = 0; const k = Math.min(1, dt * 14), meu = e.gente.find(q => q.id === id), dentro = modo === "ombro" && meu && d1 > .6, luneta = dentro && ARMAS[meu.arma].luneta && visaoZoom > .85;
      for (const q of e.gente) {
        if (q.vida <= 0 && !q.morte) continue; let o = soldados.get(q.i); if (!o) { if (criou++ && e.jogando) continue; o = novoSoldado(q, e.pvp); soldados.set(q.i, o); } ids.add(q.i); const x = o.e, eu = q === meu, m = modelos[q.arma];
        if (dt > 0) { if (Math.hypot(q.x - o.x, q.y - o.y) > 260) { o.vx = o.vy = 0; } else { o.vx += ((q.x - o.x) / dt - o.vx) * k; o.vy += ((q.y - o.y) / dt - o.vy) * k; } } o.x = q.x; o.y = q.y; o.coice = Math.max(0, o.coice - dt * (ARMAS[q.arma].auto ? 14 : 6)); o.brilha -= dt; o.pronto -= dt; if (q.dor) q.dor.t += dt; if (q.morte) q.morte.t += dt;
        const c = Math.cos(q.ang), s = Math.sin(q.ang), olha = eu && modo === "ombro" && q.vida > 0; o.s.vestir(q.eq); o.raiz.position.set(q.x, 0, q.y); o.raiz.rotation.y = -(olha ? q.ang + Math.atan2(Math.sin(curvaY - q.ang), Math.cos(curvaY - q.ang)) * d1 : q.ang); if (q.arma !== o.qual) { o.qual = q.arma; o.arma.geometry = m.mesh; o.fogo.position.set(m.ponta[0] + .5, m.ponta[1], 0); o.leva.geometry = m.tambor || q.arma === 4 ? gBalas : gPente; o.leva.visible = false; }
        Object.assign(x, { m, frente: o.vx * c + o.vy * s, lado: -o.vx * s + o.vy * c, vel: Math.min(1.1, Math.hypot(o.vx, o.vy) / 330), inc: q.inc || 0, coice: o.coice, mira: q.mira ? 1 : 0, pronto: o.pronto > 0 || q.mira || q.vigia || (eu && e.jogando) ? 1 : 0, recarga: q.rec ?? -1, manca: q.pD ? 1 : q.pE ? -1 : 0, braco: q.bD || q.bE ? 1 : 0, dor: q.dor, morte: q.morte, olho: olha ? d1 : 0, olhoMira: m1, olhoInc: curvaP }); o.s.animar(dt, x); { const r = x.recarga, abre = m.tambor && r >= 0 && !q.morte ? suave(Math.max(0, Math.min(1, (r - .1) / .1))) * (1 - suave(Math.max(0, Math.min(1, (r - .84) / .1)))) : 0; o.rolo.visible = abre > 0; if (m.tambor) { o.arma.geometry = abre > 0 ? m.aberto : m.mesh; o.rolo.position.set(0, -1.1 * abre, -4.1 * abre); if (o.rolo.visible) o.rolo.geometry = m.rolo; } }
        o.fogo.visible = o.brilha > 0 && !q.morte; o.leva.visible = x.pente > 0 && !q.morte; o.s.semCabeca(eu && dentro); o.arma.visible = !(eu && luneta); o.raiz.visible = !(!eu && colado(q, 46)) && !(eu && modo === "ombro" && e.jogando && d1 < .5 && perna < 40 && q.vida > 0);
        if (q.vida > 0 && o.morto) { o.morto = false; o.s.limpar(); } if (q.morte) o.morto = true;
      } varrer(soldados, ids); ids = new Set();
      for (const o of e.robos) { ids.add(o.s); let m = robos.get(o.s); if (!m) { m = new T.Mesh(gRobos[o.t], matRobo); m.castShadow = true; m.scale.setScalar(o.raio); robos.set(o.s, m); cena.add(m); } m.material = o.pisca > 0 ? matPisca : matRobo; m.position.set(o.x, Math.abs(Math.sin(e.relogio * 9 + o.s)) * 1.5, o.y); m.rotation.set(Math.sin(e.relogio * 9 + o.s) * .025, -o.ang, 0); m.visible = !colado(o, o.raio + 30); } varrer(robos, ids); ids = new Set();
      for (const o of e.premios) { ids.add(o.s); let m = premios.get(o.s); if (!m) { m = new T.Mesh(o.a ? modelos[o.a].mesh : gCaixa, matArma); m.scale.setScalar(o.a ? 1.7 : 1.3); m.castShadow = true; const a = new T.Mesh(gAro, matAro); a.scale.setScalar(1 / m.scale.x); m.add(a); premios.set(o.s, m); cena.add(m); } m.position.set(o.x, 40 + Math.sin(e.relogio * 3 + o.s) * 4, o.y); m.rotation.y = e.relogio * 1.4; m.children[0].position.y = (2 - m.position.y) / m.scale.x; m.visible = o.t > 2 || e.relogio * 4 % 1 > .4; } varrer(premios, ids); ids = new Set();
      for (const b of e.balas) { ids.add(b.s); let m = foguetes.get(b.s); if (!m) { m = new T.Mesh(gFoguete, matArma); m.scale.setScalar(1.3); foguetes.set(b.s, m); cena.add(m); } m.position.set(b.x, b.z, b.y); m.quaternion.setFromUnitVectors(P3.set(1, 0, 0), dir.set(b.vx, b.vz, b.vy).normalize()); efeitos.fumaca(m.position, 1, 9); } varrer(foguetes, ids);
      if (luz) luz.intensity *= Math.exp(-dt * 34); efeitos.passo(dt, cam);
      const alvo = e.foco, c3 = cam.position, FOLGA = 26; [c3.z < B.y1 + FOLGA, c3.z > B.y2 - FOLGA, c3.x < B.x1 + FOLGA, c3.x > B.x2 - FOLGA].forEach((f, i) => { if (paredes[i]) paredes[i].visible = !f; });
      sol.target.position.set(alvo.x, 0, alvo.y); sol.position.set(alvo.x + 520, 1300, alvo.y + 420); r3.render(cena, cam);
      /* aparelho lento: baixa a nitidez e, se precisar, tira as sombras */
      if (dt > 0 && dt < .1 && e.jogando) { lento += dt; if (++quadros === 90) { if (lento / 90 > .027) { if (nitidez > 1) { nitidez = Math.max(1, nitidez - .4); r3.setPixelRatio(nitidez); wAnt = 0; } else if (sol.castShadow) sol.castShadow = false; } lento = quadros = 0; } }
    }
  };
}
