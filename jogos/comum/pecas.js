/* Peças para montar os cenários em 3D (Tiro e Futebol) */
import * as T from "./three/three.module.min.js";
const V = (x, y, z) => new T.Vector3(x, y, z);
/* junta várias formas coloridas em uma peça só, para desenhar rápido */
export class Peca {
  constructor() { this.p = []; this.n = []; this.c = []; }
  por(geo, cor, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz)));
    const c = new T.Color(cor), k = g.attributes.position.count; for (let i = 0; i < k * 3; i++) { this.p.push(g.attributes.position.array[i]); this.n.push(g.attributes.normal.array[i]); } for (let i = 0; i < k; i++) this.c.push(c.r, c.g, c.b); g.dispose(); return this;
  }
  pronta() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3)); return g; }
}
export const macia = (w, h, d, r) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const f = Math.min(r * .5, d * .2), g = new T.ExtrudeGeometry(s, { depth: d - f * 2, bevelThickness: f, bevelSize: f, bevelOffset: -f, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -d / 2 + f); return g; };
export const bolaG = new T.SphereGeometry(1, 18, 12), bolaP = new T.SphereGeometry(1, 7, 5), tubo = new T.CylinderGeometry(1, 1, 1, 18), cubo = new T.BoxGeometry(1, 1, 1);
/* textura desenhada na hora */
export const tela = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
