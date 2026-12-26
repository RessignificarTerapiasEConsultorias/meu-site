/* Jogador em forma de gente, montado com peças simples: cada parte do corpo é uma peça que dobra nas juntas.
   visual = { pele: 0 a 5, cabelo: 0 a 7 (corte), cor: 0 a 6 (cor do cabelo), barba: 0 a 3, faixa: true, alto: 0.9 a 1.1 } */
import * as T from "../comum/three/three.module.min.js";
import { Peca, bolaG, tubo, cubo } from "../comum/pecas.js";

export const ALTURA = 112;
export const PELES = ["#F6D2B4", "#E9B58C", "#CE9667", "#A66E45", "#94603C", "#6E4529"];
export const CORES_CABELO = ["#2A2220", "#3A2416", "#6B4423", "#B8863B", "#E3C35A", "#C9CDD3", "#B5371F", "#EDE3C8"];
export const CORTES = ["Careca", "Curto", "Moicano", "Comprido", "Black power", "Coque", "Tranças", "Topete", "Raspado", "Cacheado", "Degradê com topo", "Preso para trás"];
/* barba: 0 sem, 1 cheia, 2 cavanhaque, 3 bigode, 4 por fazer. faixa: 1 branca, 2 fina e escura. forte: 0.9 (magro) a 1.25 (largo) */
export const mistura = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
const U = ALTURA / 1.8 * 1.28, TINTA = "#14204A", mat = new T.MeshLambertMaterial({ vertexColors: true }), guardadas = new Map();
const peca = (chave, f) => { if (!guardadas.has(chave)) { const p = new Peca(); f(p); guardadas.set(chave, p.pronta()); } return guardadas.get(chave); };
const panturrilha = new T.CylinderGeometry(.078, .052, .38, 12), meiaBola = new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * .55), sombraG = new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2), sombraM = new T.MeshBasicMaterial({ color: 0x0a2a14, transparent: true, opacity: .38, depthWrite: false });
export const visualPadrao = i => ({ pele: [1, 3, 2, 4, 0, 5, 2, 3, 1, 4, 2][i % 11], cabelo: [1, 7, 1, 4, 2, 1, 6, 3, 0, 7, 5][i * 3 % 11], cor: [0, 1, 0, 0, 2, 1, 0, 3, 0, 1, 0][i * 5 % 11], barba: [0, 0, 1, 0, 2, 0, 0, 3, 0, 1, 0][i * 7 % 11], alto: .96 + (i * 7 % 5) * .02 });

function cabeca(v) {
  const pele = PELES[v.pele ?? 2], cor = CORES_CABELO[v.cor ?? 0], c = v.cabelo ?? 1;
  return peca(["cab", v.pele, v.cor, c, v.barba, +v.faixa || 0].join(), p => {
    p.por(tubo, pele, 0, .04, 0, 0, 0, 0, .05, .1, .05).por(bolaG, pele, 0, .17, 0, 0, 0, 0, .118, .135, .112);
    p.por(bolaG, pele, 0, .16, .112, 0, 0, 0, .025, .04, .02).por(bolaG, pele, 0, .16, -.112, 0, 0, 0, .025, .04, .02).por(bolaG, pele, .118, .15, 0, 0, 0, 0, .018, .024, .02);
    for (const z of [.045, -.045]) p.por(bolaG, "#ffffff", .106, .19, z, 0, 0, 0, .006, .014, .015).por(bolaG, "#0B0806", .111, .19, z, 0, 0, 0, .006, .011, .01).por(cubo, cor, .1, .222, z, 0, 0, 0, .015, .008, .042);
    p.por(cubo, "#9A4B3C", .118, .105, 0, 0, 0, 0, .01, .008, .06);
    const capa = (r, alto, tras) => p.por(meiaBola, cor, -tras, .19, 0, 0, 0, tras ? .25 : 0, r, alto, r * .95);
    if (c === 1) capa(.126, .135, .012); if (c === 7) { capa(.126, .13, .012); p.por(bolaG, cor, .05, .3, 0, 0, 0, .5, .085, .035, .1); }
    if (c === 8) p.por(meiaBola, mistura(pele, cor, .5), -.008, .19, 0, 0, 0, .25, .121, .118, .115); if (c === 9) { capa(.126, .135, .012); p.por(bolaG, cor, -.03, .29, 0, 0, 0, 0, .135, .075, .14); }
    if (c === 10) { p.por(meiaBola, mistura(pele, cor, .5), -.008, .19, 0, 0, 0, .25, .121, .118, .115); p.por(bolaG, cor, 0, .3, 0, 0, 0, 0, .1, .05, .095); } if (c === 11) { capa(.127, .135, .012); p.por(bolaG, cor, -.14, .17, 0, 0, 0, 0, .045, .07, .05); }
    if (c === 2) { capa(.121, .124, .01); for (let i = 0; i < 5; i++) p.por(bolaG, cor, .07 - i * .04, .3 + Math.sin(i / 4 * Math.PI) * .035, 0, 0, 0, 0, .042, .05, .032); }
    if (c === 3) { capa(.13, .14, .014); p.por(bolaG, cor, -.085, .12, 0, 0, 0, 0, .075, .15, .115); for (const z of [.115, -.115]) p.por(bolaG, cor, .02, .13, z, 0, 0, 0, .04, .12, .03); }
    if (c === 4) p.por(bolaG, cor, -.05, .28, 0, 0, 0, 0, .16, .13, .165);
    if (c === 5) { capa(.127, .135, .012); p.por(bolaG, cor, -.1, .31, 0, 0, 0, 0, .052, .052, .052); }
    if (c === 6) { capa(.128, .137, .012); for (let i = -3; i <= 3; i++) p.por(tubo, cor, -.1 + Math.abs(i) * .01, .1, i * .034, 0, 0, -.25, .022, .2, .022); }
    if (+v.faixa === 2) p.por(tubo, "#15171C", 0, .24, 0, 0, 0, 0, .123, .014, .117); else if (v.faixa) p.por(tubo, "#ffffff", 0, .235, 0, 0, 0, 0, .124, .028, .118);
    if (v.barba === 1) p.por(bolaG, cor, .02, .075, 0, 0, 0, 0, .09, .045, .098); if (v.barba === 4) p.por(bolaG, mistura(pele, cor, .35), .02, .078, 0, 0, 0, 0, .092, .048, .1); if (v.barba === 2) p.por(bolaG, cor, .095, .085, 0, 0, 0, 0, .035, .04, .045);
    if (v.barba === 3) p.por(cubo, cor, .118, .128, 0, 0, 0, 0, .012, .014, .07);
  });
}
/* roupa = { camisa: textura (metade esquerda = frente, direita = costas), manga, calcao, meiao, luva: cor ou null } */
export function criarBoneco(visual, roupa) {
  const v = visual || {}, forte = v.forte || 1, pele = PELES[v.pele ?? 2], raiz = new T.Group(), corpo = new T.Group(), e = U * (v.alto || 1); corpo.scale.setScalar(e); raiz.add(corpo);
  const junta = (pai, x, y, z, geo, m = mat) => { const g = new T.Group(); g.position.set(x, y, z); if (geo) g.add(new T.Mesh(geo, m)); pai.add(g); return g; };
  const quadril = junta(corpo, 0, .93, 0, peca("q" + roupa.calcao, p => p.por(tubo, roupa.calcao, 0, -.03, 0, 0, 0, 0, .14, .16, .215)));
  const perna = z => {
    const coxa = junta(quadril, 0, -.03, z, peca("cx" + roupa.calcao + pele, p => p.por(tubo, roupa.calcao, 0, -.14, 0, 0, 0, 0, .11, .3, .11).por(tubo, pele, 0, -.33, 0, 0, 0, 0, .08, .16, .08).por(bolaG, pele, 0, -.42, 0, 0, 0, 0, .074, .074, .074)));
    const canela = junta(coxa, 0, -.42, 0, peca("cn" + roupa.meiao + (roupa.chuteira || ""), p => p.por(panturrilha, roupa.meiao, 0, -.2, 0).por(tubo, "#ffffff", 0, -.03, 0, 0, 0, 0, .084, .035, .084).por(bolaG, roupa.chuteira || "#F4F4F4", .06, -.43, 0, 0, 0, 0, .14, .06, .07).por(bolaG, "#15171C", .06, -.47, 0, 0, 0, 0, .135, .02, .065)));
    return { coxa, canela };
  };
  const pernas = [perna(.11), perna(-.11)];
  const tronco = junta(quadril, 0, .02, 0, null), tMat = new T.MeshLambertMaterial({ map: roupa.camisa }), tGeo = peca("tronco", p => p.por(tubo, "#ffffff", 0, .27, 0, 0, 0, 0, .155, .5, .215)).clone();
  { const g = new T.CylinderGeometry(1, .8, 1, 20, 1); g.scale(.168, .5, .232); g.translate(0, .27, 0); const m = new T.Mesh(g, tMat); tronco.add(m); tronco.add(new T.Mesh(peca("omb" + roupa.manga, p => p.por(bolaG, roupa.manga, 0, .5, 0, 0, 0, 0, .182, .085, .262)), mat)); } tGeo.dispose();
  const cab = junta(tronco, 0, .56, 0, cabeca(v)); cab.scale.set(1.28, 1.28, 1.28 / forte);
  const braco = z => {
    const cima = junta(tronco, 0, .49, z, peca("bc" + roupa.manga + pele, p => p.por(tubo, roupa.manga, 0, -.09, 0, 0, 0, 0, .062, .2, .062).por(tubo, pele, 0, -.22, 0, 0, 0, 0, .048, .1, .048)));
    const baixo = junta(cima, 0, -.27, 0, peca("bb" + pele + (roupa.luva || ""), p => p.por(tubo, roupa.luva || pele, 0, -.12, 0, 0, 0, 0, .043, .24, .043).por(bolaG, roupa.luva || pele, 0, -.27, 0, 0, 0, 0, roupa.luva ? .07 : .048, roupa.luva ? .08 : .055, roupa.luva ? .06 : .04)));
    return { cima, baixo };
  };
  const bracos = [braco(.24), braco(-.24)]; tronco.scale.z = forte; for (const b of bracos) b.cima.scale.z = 1 / forte * Math.sqrt(forte);
  const sombra = new T.Mesh(sombraG, sombraM); sombra.scale.set(46, 1, 28); sombra.position.set(14, 1.2, -10); sombra.renderOrder = 1; raiz.add(sombra);
  let fase = Math.random() * 6, passo = 0, tChute = 0, antes = 0, veio = 0;
  const zera = () => { corpo.rotation.set(0, 0, 0); corpo.position.set(0, 0, 0); quadril.rotation.set(0, 0, 0); tronco.rotation.set(0, 0, 0); cab.rotation.set(0, 0, 0); for (const p of pernas) { p.coxa.rotation.set(0, 0, 0); p.canela.rotation.set(0, 0, 0); } for (const b of bracos) { b.cima.rotation.set(0, 0, 0); b.baixo.rotation.set(0, 0, 0); } };
  return {
    raiz, mao: bracos[1].baixo, soltar() { tMat.dispose(); },
    /* s = { vel: unidades por segundo, est: estado das regras, festa, triste, segura (goleiro com a bola), lado (para onde o goleiro pula), braco: 0 a 1 (juiz levantando o cartão), bandeira } */
    animar(dt, s) {
      zera(); const agora = performance.now() / 1000, anda = Math.min(1, s.vel / 330); passo += (anda - passo) * Math.min(1, dt * 10); fase += dt * (5 + Math.min(s.vel, 520) / 34) * (passo > .05 ? 1 : 0);
      if (s.est !== antes) { veio = antes; antes = s.est; tChute = 0; } tChute += dt; const preso = s.est === 3 && (veio === 2 || veio === 4), est = preso ? veio : s.est;   // caiu depois do carrinho ou do mergulho: fica como estava
      const a = Math.sin(fase), b = Math.cos(fase), [pe, pd] = pernas, [be, bd] = bracos; sombra.scale.set(46, 1, 28);
      if (est === 2) {                                   // carrinho: deitado de lado, um pé na frente
        corpo.position.y = -.38 * e; corpo.position.x = .35 * e; corpo.rotation.z = .95; corpo.rotation.x = .2; pd.coxa.rotation.z = .62; pe.coxa.rotation.z = .9; pe.canela.rotation.z = -1.6; be.cima.rotation.z = -.9; bd.cima.rotation.x = .9; tronco.rotation.z = -.35; cab.rotation.z = -.5; sombra.scale.set(48, 1, 30); return;
      }
      if (est === 3) {                                   // caído
        const k = Math.min(1, tChute * 5); corpo.position.y = .1 * e * k; corpo.position.x = -.85 * e * k; corpo.rotation.z = -1.5 * k; pe.coxa.rotation.z = .05 * k; pd.canela.rotation.z = -.5 * k; be.cima.rotation.z = 2.4 * k; bd.cima.rotation.z = 1.9 * k; sombra.scale.set(50, 1, 28); return;
      }
      if (est === 4) {                                   // goleiro pulando
        const k = preso ? 1 : Math.min(1, tChute * 5), d = s.lado || 1; corpo.rotation.x = d * 1.5 * k; corpo.position.y = (.12 + (preso ? 0 : Math.sin(Math.min(1, tChute * 2.2) * Math.PI) * .5)) * e * k; corpo.position.z = d * .55 * e * k; be.cima.rotation.z = 2.7 * k; bd.cima.rotation.z = 3.1 * k; for (const q of bracos) q.cima.rotation.x = -d * .15; pe.coxa.rotation.x = -.5 * d * k; pd.coxa.rotation.x = -.1 * d * k; pe.canela.rotation.z = -.5 * k; sombra.scale.set(34, 1, 46); return;
      }
      /* corrida */
      const amp = .62; corpo.position.y = (-.86 * (1 - Math.cos(a * amp)) * .8 + Math.abs(b) * .03) * passo * e; tronco.rotation.z = -.2 * passo; tronco.rotation.y = a * .16 * passo; cab.rotation.z = .1 * passo;
      pe.coxa.rotation.z = a * amp * passo; pd.coxa.rotation.z = -a * amp * passo; pe.canela.rotation.z = -(.12 + Math.max(0, -b * .9 + .35)) * passo * 1.25; pd.canela.rotation.z = -(.12 + Math.max(0, b * .9 + .35)) * passo * 1.25;
      be.cima.rotation.z = -a * .9 * passo; bd.cima.rotation.z = a * .9 * passo; be.cima.rotation.x = -.1; bd.cima.rotation.x = .1; be.baixo.rotation.z = .2 + 1 * passo; bd.baixo.rotation.z = .2 + 1 * passo;
      if (passo < .1) { const r = Math.sin(agora * 2 + fase) * .03; tronco.rotation.z = r; be.cima.rotation.z = r * 2; bd.cima.rotation.z = -r * 2; pe.coxa.rotation.x = -.08; pd.coxa.rotation.x = .08; be.baixo.rotation.z = bd.baixo.rotation.z = .25; }
      if (s.est === 1) { const k = Math.min(1, tChute / .32), ida = k < .3 ? -k / .3 * .9 : -.9 + (k - .3) / .5 * 2.4; pd.coxa.rotation.z = Math.min(1, ida); pd.canela.rotation.z = k < .3 ? -1.2 : -Math.max(0, 1.2 - (k - .3) * 5); tronco.rotation.z = .12; be.cima.rotation.z = .9; be.cima.rotation.x = -.6; pe.coxa.rotation.z = -.15; pe.canela.rotation.z = -.1; }
      if (s.est === 5) { const k = Math.min(1, tChute / .45), sobe = Math.sin(k * Math.PI); corpo.position.y = sobe * .42 * e; tronco.rotation.z = k < .45 ? .35 : -.4; cab.rotation.z = k < .45 ? .3 : -.45; for (const q of bracos) { q.cima.rotation.z = .6; q.cima.rotation.x = q === be ? -.7 : .7; } pe.canela.rotation.z = pd.canela.rotation.z = -.7 * sobe; }
      if (s.est === 6 || s.arremesso) { const k = s.arremesso ? 0 : Math.min(1, tChute / .3); for (const q of bracos) { q.cima.rotation.z = 3 - k * 1.5; q.baixo.rotation.z = .5 - k * .4; } tronco.rotation.z = .25 - k * .5; }
      if (s.segura) for (const q of bracos) { q.cima.rotation.z = .75; q.cima.rotation.x = q === be ? .45 : -.45; q.baixo.rotation.z = 1.1; }
      if (s.festa) { const p = Math.abs(Math.sin(agora * 6 + fase)); corpo.position.y += p * .22 * e; for (const q of bracos) { q.cima.rotation.z = 2.7 + Math.sin(agora * 9) * .2; q.cima.rotation.x = q === be ? -.35 : .35; q.baixo.rotation.z = .2; } }
      if (s.triste) { cab.rotation.z = -.45; tronco.rotation.z = -.15; for (const q of bracos) { q.cima.rotation.x = q === be ? -.5 : .5; q.baixo.rotation.z = 2; q.cima.rotation.z = .3; } }
      if (s.braco) { bd.cima.rotation.z = 2.95 * s.braco; bd.baixo.rotation.z = .1; }
      if (s.aponta) { bd.cima.rotation.z = 1.55; bd.baixo.rotation.z = 0; }
    }
  };
}
