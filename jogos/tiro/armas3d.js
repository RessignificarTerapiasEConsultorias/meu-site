/* Modelos das armas, feitos de formas simples, sem copiar marca nenhuma. O cano aponta para +x; o ponto 0 fica no meio da mão que atira.
   ponta: saída do cano. mira: altura da linha da mira. olho: distância do olho até a mão quando a pessoa mira. mao2: onde vai a outra mão. coronha: até onde a arma vai para trás, apoiada no ombro (0 = arma curta).
   capsula: de onde pula a cápsula vazia. pente: de onde sai o carregador */
import * as T from "../comum/three/three.module.min.js";
import { Peca, macia, bolaG, tubo, cubo } from "../comum/pecas.js";
const D = Math.PI / 2, ACO = 0x3b3f46, ACO2 = 0x6d737c, PRETO = 0x1d1f23, FERRO = 0x2a2d33, MADEIRA = 0x6a3d20, AREIA = 0x7d6d50, LATAO = 0xb98a3a, ESCURO = 0x08090b;
/* contorno visto de lado, com espessura e quinas suaves. furos: outros contornos, vazados */
const perfil = (pontos, esp, quina = .22, furos = []) => {
  const s = new T.Shape(pontos.map(p => new T.Vector2(...p))); for (const f of furos) s.holes.push(new T.Path(f.map(p => new T.Vector2(...p))));
  const q = Math.min(quina, esp * .35), g = new T.ExtrudeGeometry(s, { depth: esp - q * 2, bevelEnabled: q > 0, bevelThickness: q, bevelSize: q, bevelOffset: -q, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -esp / 2 + q); return g;
};
const redondo = (cx, cy, r, n = 14, de = 0, ate = Math.PI * 2) => Array.from({ length: n }, (_, i) => { const a = de + (ate - de) * i / (n - (ate - de < 6.2 ? 1 : 0)); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
class Arma extends Peca {
  cano(cor, x1, x2, y, r, z = 0, r2 = r) { return this.por(r === r2 ? tubo : new T.CylinderGeometry(r2 / r, 1, 1, 18), cor, (x1 + x2) / 2, y, z, 0, 0, -D, r, x2 - x1, r); }      // tubo deitado, da mão para a ponta
  boca(x, y, r) { return this.cano(ESCURO, x - .02, x + .06, y, r); }
  bloco(cor, x1, x2, y1, y2, esp, r = .3, z = 0) { return this.por(macia(x2 - x1, y2 - y1, esp, Math.min(r, (x2 - x1) * .45, (y2 - y1) * .45)), cor, (x1 + x2) / 2, (y1 + y2) / 2, z); }
  gatilho(x, y, cor = ACO2) { return this.por(perfil([[x - .25, y + .9], [x + .35, y + .9], [x + .3, y], [x - .15, y - .9], [x - .5, y - .85], [x - .15, y]], .5, .08), cor); }
  guarda(x, y, w, h, cor, esp = .7) { const c = new T.CatmullRomCurve3([[w, h], [w, -h * .3], [w * .55, -h], [-w * .55, -h], [-w, -h * .35], [-w, h]].map(p => new T.Vector3(...p, 0)), false, "catmullrom", .25), g = new T.TubeGeometry(c, 22, .24, 6); return this.por(g, cor, x, y, 0, 0, 0, 0, 1, 1, esp * 1.7); }
  frisos(cor, x1, x2, n, y, alt, z, esp = .1) { for (let i = 0; i < n; i++) for (const s of [-1, 1]) this.por(cubo, cor, x1 + (x2 - x1) * (i + .5) / n, y, z * s, 0, 0, -.12, (x2 - x1) / n * .42, alt, esp); return this; }
  trilho(cor, x1, x2, y) { const n = Math.round((x2 - x1) / .95); this.bloco(cor, x1, x2, y - .3, y, 1.3, .1); for (let i = 0; i < n; i++) this.por(cubo, cor, x1 + (x2 - x1) * (i + .5) / n, y + .12, 0, 0, 0, 0, .5, .3, 1.5); return this; }
}
/* mira de ponto vermelho: um aro aberto, dá para olhar por dentro */
const pontoVermelho = (a, x, y, cor = PRETO) => a.bloco(cor, x - 1.6, x + 1.6, y - 2.1, y - 1.45, 1.7, .15).por(new T.TorusGeometry(1.45, .22, 8, 26), cor, x + 1.3, y, 0, 0, D, 0).por(new T.TorusGeometry(1.45, .22, 8, 26), cor, x - 1.1, y, 0, 0, D, 0).por(new T.CylinderGeometry(1.5, 1.5, 2.3, 26, 1, true, 0, Math.PI * 2), cor, x + .1, y, 0, 0, 0, D);
const cabo = (inc = -.9, fim = -6.4, frente = 1.25) => [[-1.35, 3], [-1.9, 1.6], [-2.5 + inc * .4, -1.5], [-3 + inc, fim + .5], [-2.7 + inc, fim], [.1 + inc, fim - .35], [.45 + inc, fim + .3], [frente - .45, -2.6], [frente - .25, -1], [frente, .7], [frente + .5, 2.2], [frente + .6, 3]];

const MODELOS = [
  () => ({ curta: true, ponta: [17.6, 5.9], mira: 7.85, olho: 30, mao2: [-.4, -2.1, -1.4], tambor: true, ...(() => { const a = new Arma(), r = new Arma();      // revólver de tambor; o tambor é uma peça à parte, que abre para o lado na recarga
    a.por(perfil([[-1.2, 3.6], [-2.2, 2.6], [-3.1, .4], [-4, -2.6], [-4.7, -5], [-4.3, -5.9], [-1.6, -6.3], [-.9, -5.6], [-.7, -3.4], [.1, -1.5], [.5, .4], [1.2, 2], [1.5, 3.4]], 2.5, .75), MADEIRA).por(bolaG, LATAO, -1.4, -.6, 1.2, 0, 0, 0, .32, .32, .14).por(bolaG, LATAO, -1.4, -.6, -1.2, 0, 0, 0, .32, .32, .14);
    a.por(perfil([[-1.5, 3.1], [-1.9, 4.4], [-1.4, 6.5], [-.6, 7.1], [9, 7.1], [9.4, 6.4], [9.4, 3], [8.6, 2.5], [3, 2.3], [1.4, 2.2], [.6, 2.4]], 1.75, .3, [[[1.9, 2.95], [1.9, 6.35], [7.6, 6.35], [7.6, 2.95]]]), ACO);
    r.cano(ACO2, 2.1, 7.5, 4.65, 2.2); for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3 + .52, y = 4.65 + Math.sin(t) * 2.2, z = Math.cos(t) * 2.2; r.cano(PRETO, 3.6, 7.56, y, .5, z).cano(i % 2 ? LATAO : 0x9c7430, 1.95, 2.14, 4.65 + Math.sin(i * Math.PI / 3) * 1.4, .55, Math.cos(i * Math.PI / 3) * 1.4); }
    a.cano(ACO, 9.2, 17.5, 5.9, 1.02).cano(ACO, 9.2, 15.2, 4.2, .72).bloco(ACO, 9.2, 17.4, 6.6, 7.25, .85, .15).boca(17.55, 5.9, .58).por(perfil([[15.4, 7.2], [17, 7.2], [17, 7.85], [16.6, 7.85]], .34, .05), PRETO).bloco(PRETO, -.7, .1, 7, 7.75, .42, .08, .62).bloco(PRETO, -.7, .1, 7, 7.75, .42, .08, -.62);
    a.por(perfil([[-1.6, 4.6], [-1.2, 6.1], [-2.3, 6.9], [-3.4, 6.95], [-3.5, 6.5], [-2.4, 6], [-2.3, 5]], .7, .12), ACO2).guarda(2.7, .8, 2, 1.75, ACO).gatilho(2.4, 1.1); const aberto = a.pronta(), rolo = r.pronta(); a.p.push(...r.p); a.n.push(...r.n); a.c.push(...r.c); return { mesh: a.pronta(), aberto, rolo }; })() }),
  () => ({ curta: true, ponta: [13.9, 5.4], mira: 7.32, olho: 29, mao2: [-.6, -2.1, -1.4], capsula: [3.4, 6, 1], pente: [-1.8, -6, 0], mesh: (() => { const a = new Arma();      // pistola de 10
    a.por(perfil(cabo(), 2.3, .5), PRETO).bloco(PRETO, -1.7, 11.6, 2.6, 4.2, 2, .3).por(perfil([[-2.6, 4.1], [-2.7, 6.2], [-2.2, 6.75], [12.9, 6.75], [13.6, 6.2], [13.6, 4.1]], 2.2, .32), ACO);
    a.frisos(PRETO, -2.1, .8, 6, 5.4, 1.9, 1.1).cano(ACO2, 12, 13.85, 5.4, .72).boca(13.87, 5.4, .46).bloco(PRETO, 2.6, 5.4, 5.5, 6.5, 1.2, .1, .56).bloco(PRETO, 12.3, 12.75, 6.7, 7.3, .3, .05).bloco(PRETO, -2.1, -1.5, 6.7, 7.3, .5, .05, .66).bloco(PRETO, -2.1, -1.5, 6.7, 7.3, .5, .05, -.66);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) a.por(cubo, FERRO, -.5 - i * .235, .7 - i * .95, s * 1.14, 0, 0, -.1, 1.9, .34, .12);
    return a.bloco(FERRO, -4, -.4, -7, -6.3, 2.2, .25).guarda(3.1, .9, 1.95, 1.75, PRETO, .8).gatilho(2.9, 1.2, ACO2).pronta(); })() }),
  () => ({ curta: true, ponta: [15.6, 5.5], mira: 7.52, olho: 29, mao2: [-.6, -2.1, -1.4], capsula: [3.6, 6.2, 1], pente: [-1.8, -6.4, 0], mesh: (() => { const a = new Arma();      // pistola de 12: aço claro, mais comprida
    a.por(perfil(cabo(-1, -6.9, 1.35), 2.45, .55), 0x24211d).bloco(ACO, -1.8, 13, 2.6, 4.2, 2.1, .3).por(perfil([[-2.8, 4.1], [-2.9, 6.3], [-2.4, 6.95], [14.4, 6.95], [15.1, 6.3], [15.1, 4.1]], 2.3, .35), ACO2);
    a.frisos(ACO, -2.3, .8, 6, 5.5, 2, 1.15).frisos(ACO, 11.6, 13.8, 4, 5.5, 1.8, 1.15).cano(ACO, 14, 15.55, 5.5, .78).boca(15.57, 5.5, .5).bloco(PRETO, 2.8, 5.8, 5.6, 6.7, 1.2, .1, .6).bloco(PRETO, 13.6, 14.1, 6.9, 7.5, .3, .05).bloco(PRETO, -2.3, -1.6, 6.9, 7.5, .5, .05, .68).bloco(PRETO, -2.3, -1.6, 6.9, 7.5, .5, .05, -.68);
    a.trilho(PRETO, 7.6, 12.4, 2.5); for (const s of [-1, 1]) a.por(perfil([[-1.4, 1.6], [-3.2, -5.6], [-.9, -5.9], [.7, 1.2]], .24, .06), 0x5a3a22, 0, 0, s * 1.22).por(bolaG, ACO2, -1.6, -3.8, s * 1.32, 0, 0, 0, .3, .3, .1);
    return a.por(perfil([[-2.7, 5.2], [-2.4, 6.6], [-3.6, 7.3], [-4, 6.9], [-3.2, 5.8]], .6, .1), ACO).bloco(PRETO, -4.4, -.5, -7.6, -6.8, 2.35, .25).guarda(3.2, .9, 2, 1.8, ACO, .85).gatilho(3, 1.2, PRETO).pronta(); })() }),
  () => ({ ponta: [24.6, 5.2], mira: 9.2, olho: 16, coronha: -16.5, mao2: [14.6, 2.6, 0], capsula: [4.6, 6, 1.2], pente: [8.6, -3, 0], mesh: (() => { const a = new Arma();      // metralhadora compacta
    a.por(perfil(cabo(-.7, -6, 1.3), 2.2, .5), PRETO).por(perfil([[-4.2, 3], [-4.2, 6.6], [-3.6, 7], [13, 7], [13.4, 6.4], [13.4, 3.2], [10.6, 2.6], [6.4, 2.4], [0, 2.6]], 2.5, .4), FERRO).bloco(PRETO, 12.8, 21, 3, 6.6, 2.7, .7).cano(ACO, 20.6, 24.5, 5.2, .7).cano(PRETO, 22.6, 24.6, 5.2, .95).boca(24.62, 5.2, .5);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) a.por(macia(1.2, .8, .16, .3), ESCURO, 14.4 + i * 1.7, 5.4, s * 1.36);
    a.por(perfil([[7, 2.6], [10.2, 2.6], [10.6, -2], [11.6, -7.6], [8.6, -8.2], [7.4, -2.6]], 1.6, .25), PRETO).bloco(FERRO, 6.6, 10.6, 1.4, 3, 2.1, .3).bloco(ESCURO, 2.6, 6.2, 5, 6.3, .3, .1, 1.2).trilho(PRETO, -3.6, 12.6, 7.3); pontoVermelho(a, 3.6, 9.2);
    a.cano(ACO, -14, -4, 6, .42, .9).cano(ACO, -14, -4, 6, .42, -.9).por(perfil([[-16.4, 7], [-15, 7], [-14.4, 5], [-15, .4], [-16.6, -.4], [-17, .6]], 2.6, .4), PRETO);
    return a.guarda(3.2, .9, 2, 1.8, PRETO, .8).gatilho(3, 1.2).pronta(); })() }),
  () => ({ ponta: [45.6, 5.4], mira: 7.72, olho: 11, coronha: -19, mao2: [19.6, 2.4, 0], capsula: [5, 5.4, 1.3], pente: [7, 1.6, 0], mesh: (() => { const a = new Arma();      // espingarda de repetição, madeira e aço
    a.por(perfil([[-3.2, 5.8], [-.4, 6.2], [1.4, 3], [.6, 1.4], [-.6, -1.2], [-3, -1.6], [-6, -.6], [-18.4, -5.4], [-19.2, -4.6], [-18.6, 3.4], [-17.6, 4.2], [-7, 5.2]], 2.4, .7), MADEIRA).bloco(PRETO, -19.8, -18.6, -5.5, 4.2, 2.4, .3).por(perfil([[-1.6, 2.4], [-1.8, 6.2], [-.8, 7], [11.6, 7], [12, 6.2], [12, 2.6], [10.6, 2], [1, 2]], 2.35, .4), FERRO);
    a.bloco(ESCURO, 3, 8, 4.4, 6, .3, .15, 1.12).cano(ACO, 11.6, 45.5, 5.5, 1).cano(ACO, 11.6, 39.6, 3.2, .86).cano(ACO2, 39.4, 40.4, 3.2, 1).bloco(ACO, 38.2, 39.2, 2.4, 6.2, 1.5, .2).boca(45.55, 5.5, .72).por(bolaG, LATAO, 44.6, 7.3, 0, 0, 0, 0, .4, .4, .4).bloco(ACO, 44, 45.2, 6.3, 7.1, .5, .1);
    a.cano(MADEIRA, 14.6, 25, 3.1, 1.62); for (let i = 0; i < 8; i++) a.cano(0x4c2a15, 15.6 + i * 1.1, 16 + i * 1.1, 3.1, 1.68);
    return a.guarda(3.4, .7, 2.1, 1.7, FERRO, .8).gatilho(3.1, 1).pronta(); })() }),
  () => ({ ponta: [40.4, 5.3], mira: 9.6, olho: 17, coronha: -18.5, mao2: [21.5, 2.8, 0], capsula: [4.6, 5.6, 1.3], pente: [8.6, -3, 0], mesh: (() => { const a = new Arma();      // fuzil automático
    a.por(perfil(cabo(-1, -6.2, 1.3), 2.1, .5), PRETO).por(perfil([[-3.4, 3.2], [-3.4, 6.8], [-2.8, 7.2], [13.4, 7.2], [13.8, 6.6], [13.8, 3], [11, 1.6], [6.6, 1.5], [6.2, 2.6], [0, 2.6]], 2.35, .35), FERRO).bloco(ESCURO, 2.6, 6.4, 4.7, 6.1, .3, .15, 1.12).cano(ACO2, -3.8, -3.2, 5.4, .8);
    a.bloco(AREIA, 13.6, 28.4, 3.3, 7, 2.9, .8); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) a.por(macia(1.5, .7, .16, .3), ESCURO, 15.4 + i * 2.2, 5.2, s * 1.46); a.trilho(PRETO, -3, 28, 7.5).cano(ACO, 28, 36.6, 5.3, .66).cano(PRETO, 36.4, 40.3, 5.3, .92).boca(40.35, 5.3, .5); for (let i = 0; i < 3; i++) a.por(cubo, ESCURO, 37.4 + i * .95, 5.3, 0, 0, 0, 0, .4, .5, 1.9);
    a.por(perfil([[7, 1.8], [10.6, 1.8], [11.2, -2.4], [12.8, -7], [9.6, -8.2], [8, -4]], 1.55, .25), 0x3a3d42).por(perfil([[-3.2, 6.6], [-8.6, 6.6], [-8.6, 4.4], [-3.2, 4.4]], 1.7, .3), PRETO).por(perfil([[-8, 7.2], [-17.4, 7.2], [-18.6, 6.4], [-18.6, -1.6], [-17, -2], [-13.6, 2.4], [-8, 3.4]], 2.2, .5), AREIA).bloco(PRETO, -19.2, -18.4, -2, 7, 2.2, .3); pontoVermelho(a, 5, 9.6);
    a.por(perfil([[25.6, 7.5], [27.4, 7.5], [27, 9.4], [26.4, 9.4]], .4, .08), PRETO); return a.guarda(3.2, .9, 2, 1.8, PRETO, .8).gatilho(3, 1.2).pronta(); })() }),
  () => ({ luneta: true, ponta: [57.6, 5.4], mira: 9.8, olho: 15, coronha: -20.5, mao2: [21, 2, 0], capsula: [5.4, 5.6, 1.3], pente: [8, -.6, 0], mesh: (() => { const a = new Arma(), V = 0x4a5038;      // fuzil de precisão com luneta
    a.por(perfil([[-1.6, 5], [-2.6, 2.4], [-3.8, -3.6], [-3.4, -4.6], [-.6, -4.8], [.4, -2], [1.4, 1.6], [12, 1.8], [26, 2.6], [27, 3.2], [27, 5], [12, 5.4]], 2.5, .6), V).por(perfil([[-1.6, 5], [-1.8, 2.6], [-6.4, .6], [-19.4, -4.4], [-20.4, -3.8], [-20.4, 4.6], [-19.4, 5.4], [-15, 5.6], [-14.4, 6.6], [-7, 6.6], [-6.4, 5.2]], 2.5, .6, [[[-7, 3.6], [-14, 3.4], [-14, .4], [-9, 1.8]]]), V).bloco(PRETO, -21.2, -20.3, -4.4, 5.2, 2.5, .3);
    a.cano(ACO, -1.6, 13, 5.6, 1.15).cano(ACO, 13, 52.6, 5.4, .95, 0, .72).cano(PRETO, 52.4, 57.5, 5.4, 1.15).boca(57.55, 5.4, .55); for (let i = 0; i < 3; i++) a.por(cubo, ESCURO, 53.8 + i * 1.3, 5.4, 0, 0, 0, 0, .6, .7, 2.4);
    a.cano(ACO2, -.6, 1.4, 5.7, .5, 1.4).por(tubo, ACO2, .2, 5, 2.3, 1.1, 0, 0, .28, 2.6, .28).por(bolaG, PRETO, .2, 4.2, 3.6, 0, 0, 0, .7, .7, .7).por(perfil([[6, 2], [10, 2], [10.2, -2], [6.4, -2.3]], 1.6, .25), PRETO);
    a.cano(PRETO, -3, 12.6, 9.8, 1.05).cano(PRETO, 11, 16.4, 9.8, 1.5, 0, 1.75).cano(PRETO, -5.8, -2.4, 9.8, 1.5).cano(0x23405e, 16.35, 16.5, 9.8, 1.5).cano(0x14202e, -5.95, -5.8, 9.8, 1.25).bloco(PRETO, 3.6, 5.2, 10.6, 12, 1.4, .3).cano(PRETO, 3.7, 5.1, 9.8, .8, 1.3); for (const x of [.6, 9.2]) a.bloco(ACO, x - .7, x + .7, 6.4, 9.6, 1.5, .25).por(new T.TorusGeometry(1.12, .26, 6, 20), ACO, x, 9.8, 0, 0, D, 0);
    for (const s of [-1, 1]) a.por(tubo, ACO, 25.6, 1.2, s * 1.5, 0, 0, D * .92, .32, 8, .32).por(bolaG, PRETO, 29.5, 1.6, s * 1.5, 0, 0, 0, .6, .5, .5); return a.guarda(3.3, .2, 2, 1.7, PRETO, .8).gatilho(3, .5).pronta(); })() }),
  () => ({ ponta: [35, 6.6], mira: 11, olho: 15, coronha: -12, ombro: true, mao2: [12.6, 1.6, 0], capsula: null, pente: [-24, 6.6, 0], mesh: (() => { const a = new Arma(), V = 0x4d5539;      // lança-foguete no ombro
    a.por(perfil(cabo(-.5, -5.6, 1.2), 2.1, .5), PRETO).cano(V, -26, 24, 6.6, 2.5).cano(FERRO, -30, -26, 6.6, 3.5, 0, 2.6).cano(ESCURO, -30.1, -29.95, 6.6, 3).cano(PRETO, 22.4, 25.2, 6.6, 2.9); for (const x of [-18, -8, 9, 17]) a.cano(FERRO, x, x + 1, 6.6, 2.68);
    a.cano(0x5c6146, 25, 29, 6.6, 1.5, 0, 2.7).cano(0x5c6146, 29, 34.6, 6.6, 2.7, 0, .5).cano(LATAO, 34.5, 35.2, 6.6, .45, 0, .2).bloco(PRETO, -14, -3, 2.6, 4.6, 3, .8).por(perfil(cabo(-.4, -4.2, 1.1), 1.9, .4), PRETO, 12.8, 1.6, 0);
    a.bloco(FERRO, -1.6, 6.4, 2.6, 4.6, 2, .3).bloco(FERRO, 6.4, 7.4, 8.8, 13, .5, .1, 1.1).bloco(FERRO, 6.4, 7.4, 8.8, 13, .5, .1, -1.1).bloco(FERRO, 6.4, 7.4, 12.6, 13, 2.6, .1).bloco(FERRO, 18, 18.8, 8.8, 11.1, .4, .1); return a.guarda(3, .8, 1.9, 1.7, PRETO, .8).gatilho(2.8, 1.1).pronta(); })() })
];
/* carregador que a mão leva na recarga */
export const pente = () => new Peca().por(macia(2.2, 5, 1.4, .35), 0x33363c, 0, 0, 0).por(tubo, LATAO, .1, 2.7, 0, 0, 0, D, .34, 1.7, .34).pronta();
/* bala de verdade: ponta de cobre e base de latão, deitada em +x */
export const balaG = () => { const p = [[0, 1], [.34, .93], [.68, .66], [.9, .32], [1, 0]].map(([y, x]) => new T.Vector2(x, y)); return new Peca().por(new T.LatheGeometry(p, 12), 0xc77b45, .1, 0, 0, 0, 0, -D, .5, 1.5, .5).por(tubo, 0xd0a14a, -.55, 0, 0, 0, 0, D, .5, 1.3, .5).pronta(); };
export const capsulaG = () => new Peca().por(tubo, 0xd9a945, 0, 0, 0, 0, 0, D, .42, 1.9, .42).por(tubo, 0x3a2c10, .96, 0, 0, 0, 0, D, .34, .04, .34).por(tubo, 0xb98a3a, -.92, 0, 0, 0, 0, D, .5, .16, .5).pronta();
export const foguete = () => new Peca().por(tubo, 0x5c6146, 0, 0, 0, 0, 0, D, 2.1, 9, 2.1).por(new T.ConeGeometry(2.1, 5, 16), 0x3d4230, 7, 0, 0, 0, 0, -D).por(tubo, 0x2a2d33, -6, 0, 0, 0, 0, D, 1.2, 4, 1.2).por(cubo, 0x2a2d33, -7, 0, 0, 0, 0, 0, 3, 7, .3).por(cubo, 0x2a2d33, -7, 0, 0, D, 0, 0, 3, 7, .3).pronta();
export const criarArmas = () => MODELOS.map(f => f());
