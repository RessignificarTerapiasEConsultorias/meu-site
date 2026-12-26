/* Tiro em 3D. Aqui ficam as regras; o desenho está em cena.js, as armas e a proteção em loja.js, e a conta de onde a bala pega em corpo.js.
   Modos: time contra time (pessoas e robôs soldados) ou todos juntos contra robôs de aço.
   Quem atira faz a conta do próprio tiro, com o que está vendo na tela; o aparelho de quem criou a sala confere e aplica o dano. */
import { criarCena } from "./cena.js";
import { MAPAS, mapaDe, miniatura, ALTO } from "./mapas.js";
import { ARMAS, carteira, ganhar, vitrineDaLoja } from "./loja.js";
import { ondePega, machuca, juntarEq, abrirEq, PARTES, CANO } from "./corpo.js";
{
  const CONFIG = { vida: 100, velocidade: 330, intervaloEntreOndas: 2.5, chanceDePremio: .2, volta: 4, moedasPorRival: 25, moedasPorCabeca: 10, danoDoRobo: 20, cura: 50 };
  const ROBOS = [       // desdeOnda: em que onda começa a aparecer
    { nome: "Comum",  desdeOnda: 1, vida: 4,  vel: 125, raio: 36, alt: 112, cor: "#A8202C", pontos: 10, moedas: 10 },
    { nome: "Veloz",  desdeOnda: 2, vida: 2,  vel: 225, raio: 28, alt: 88,  cor: "#D9791E", pontos: 15, moedas: 15 },
    { nome: "Tanque", desdeOnda: 4, vida: 16, vel: 80,  raio: 54, alt: 166, cor: "#2F7D4F", pontos: 40, moedas: 40 }
  ];
  const robosNaOnda = (onda, pessoas) => Math.round((4 + onda * 2) * (1 + (pessoas - 1) * .6));
  const LADOS = [{ nome: "Azul", cor: "#1B5FE0" }, { nome: "Laranja", cor: "#FF8A1F" }];
  const NO = { 1: "na cabeça", 2: "no rosto", 3: "no coração", 4: "no peito", 5: "na barriga", 6: "no braço", 7: "no braço", 8: "na perna", 9: "na perna" }, mulher = i => i % 8 === 2 || i % 8 === 6;

  const micAberto = () => { const m = document.querySelector('.micro'); return !!m && !m.hidden; };      // o botão da voz ocupa o canto: os avisos descem
  const { el, escolha, dist, limitar, sorteio, caixa, seguirAlvo } = Motor, giro = a => Math.atan2(Math.sin(a), Math.cos(a)), int = Number.isInteger, normal = () => (Math.random() + Math.random() + Math.random() - 1.5) / .5;      // normal: erro parecido com o de uma mão de verdade
  /* mapa em uso: B = limites, PNEUS = redondos, BLOCOS = paredes e caixas */
  let mapa, B, PNEUS, BLOCOS, PORTAS; const usarMapa = id => { mapa = mapaDe(id); B = mapa.B; PNEUS = mapa.pneus; BLOCOS = mapa.blocos; PORTAS = mapa.portas; };
  usarMapa("deserto"); let receberMoedas = () => 0;
  /* ajustes da mira: nível 5 é o normal; 1 vira 3 vezes mais devagar e 10 vira 4 vezes mais rápido. folga: quanto a bala perdoa, em centímetros do boneco */
  const forca = n => 2 ** ((n - 5) / 2.5), AJUDA = { nao: { freio: 1, puxa: 0, folga: 1.5 }, leve: { freio: .72, puxa: 1.8, folga: 4 }, forte: { freio: .5, puxa: 4.5, folga: 7 } }; let ajuste = { camera: "olhos", mira: 5, zoom: 5, ajuda: "leve", vertical: 0, sangue: 1 };
  let cena = null; const olhar = { yaw: 0, pitch: -.06, alvo: null, dor: 0, acerto: 0, coice: 0, abre: .03, m: 0, tapado: false };
  /* voz do narrador, em português, feita pelo próprio aparelho (nada vai para a internet) */
  const falar = t => { try { if (Som.mudo || !Som.volumes.efeitos || !window.speechSynthesis) return; const v = speechSynthesis.getVoices().filter(v => /^pt/i.test(v.lang) && v.localService), voz = v.find(v => /br/i.test(v.lang)) || v[0]; if (!voz) return; const f = new SpeechSynthesisUtterance(t); f.voice = voz; f.lang = voz.lang; f.rate = 1.1; f.pitch = .72; f.volume = Math.min(1, Som.volumes.efeitos / 9); speechSynthesis.cancel(); speechSynthesis.speak(f); } catch (e) { /* aparelho sem voz: fica só o letreiro */ } };
  addEventListener("click", function primeira() { removeEventListener("click", primeira, true); try { const f = new SpeechSynthesisUtterance(" "); f.volume = 0; speechSynthesis.speak(f); } catch (e) { /* sem voz */ } }, true);      // o iPhone só fala depois do primeiro toque

  /* trecho [entra, sai] de uma reta dentro de um bloco, no chão, ou null */
  const cruza = (b, x, y, ux, uy, m = 0) => {
    let a = -1e9, z = 1e9; for (const [o, u, p, q] of [[x, ux, b.x1 - m, b.x2 + m], [y, uy, b.y1 - m, b.y2 + m]]) { if (Math.abs(u) < 1e-9) { if (o < p || o > q) return null; continue; } const c = (p - o) / u, d = (q - o) / u; a = Math.max(a, Math.min(c, d)); z = Math.min(z, Math.max(c, d)); } return a < z && z > 0 ? [a, z] : null; };
  /* primeira coisa do mapa que a bala toca: { t: distância, n: para que lado a parede olha }. o e d em [x, y, altura] */
  function bate(o, d, desde = 0, max = 5200) {
    let t = max, n = null; const chao = d[2] < -1e-6 ? -o[2] / d[2] : 1e9; if (chao > 0 && chao < t) { t = chao; n = [0, 0, 1]; }
    for (const [i, a, b] of [[0, B.x1, B.x2], [1, B.y1, B.y2]]) if (d[i]) { const k = ((d[i] > 0 ? b : a) - o[i]) / d[i]; if (k > desde && k < t) { t = k; n = o[2] + d[2] * k < (mapa.campo ? 230 : 100) ? i ? [0, -Math.sign(d[1]), 0] : [-Math.sign(d[0]), 0, 0] : null; } }
    for (const b of BLOCOS) {
      let e = -1e9, s = 1e9, eixo = 0; for (const [i, p, q] of [[0, b.x1, b.x2], [1, b.y1, b.y2], [2, 0, b.alt]]) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < p || o[i] > q) { s = -1; break; } continue; } let k1 = (p - o[i]) / d[i], k2 = (q - o[i]) / d[i]; if (k1 > k2) [k1, k2] = [k2, k1]; if (k1 > e) { e = k1; eixo = i; } if (k2 < s) s = k2; }
      if (e < s && e > desde && e < t) { t = e; n = [0, 0, 0]; n[eixo] = -Math.sign(d[eixo]); }
    }
    for (const p of PNEUS) { const x = o[0] - p.x, y = o[1] - p.y, A = d[0] * d[0] + d[1] * d[1], q = x * d[0] + y * d[1], D = q * q - A * (x * x + y * y - p.raio * p.raio); if (A < 1e-9 || D < 0) continue; const k = (-q - Math.sqrt(D)) / A, z = o[2] + d[2] * k; if (k > desde && k < t && z < ALTO && z > 0) { t = k; n = [(x + d[0] * k) / p.raio, (y + d[1] * k) / p.raio, 0]; } else if (d[2] < 0) { const c = (ALTO - o[2]) / d[2]; if (c > desde && c < t && Math.hypot(x + d[0] * c, y + d[1] * c) < p.raio) { t = c; n = [0, 0, 1]; } } }
    return { t, n };
  }
  const reta = (o, a) => { const v = [a[0] - o[0], a[1] - o[1], a[2] - o[2]], l = Math.hypot(...v) || 1; return { d: v.map(k => k / l), l }; }, limpo = (o, a) => { const { d, l } = reta(o, a); return bate(o, d).t > l - 4; }, direcao = (ang, inc) => [Math.cos(ang) * Math.cos(inc), Math.sin(ang) * Math.cos(inc), Math.sin(inc)];
  /* um enxerga o outro? (por cima das caixas baixas, sim) */
  const ve = (p, q, alt = 90) => limpo([p.x, p.y, 106], [q.x, q.y, alt]);
  const tirarDosPneus = o => {
    for (const p of PNEUS) { const d = dist(o, p) || 1, r = p.raio + o.raio; if (d < r) { o.x = p.x + (o.x - p.x) / d * r; o.y = p.y + (o.y - p.y) / d * r; } }
    for (const b of BLOCOS) { const x = limitar(o.x, b.x1, b.x2), y = limitar(o.y, b.y1, b.y2), dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy); if (d >= o.raio) continue; if (d) { o.x = x + dx / d * o.raio; o.y = y + dy / d * o.raio; } else { const l = [o.x - b.x1, b.x2 - o.x, o.y - b.y1, b.y2 - o.y], k = l.indexOf(Math.min(...l)); if (k < 2) o.x = k ? b.x2 + o.raio : b.x1 - o.raio; else o.y = k > 2 ? b.y2 + o.raio : b.y1 - o.raio; } }
  };
  const dentro = o => { o.x = limitar(o.x, B.x1 + o.raio, B.x2 - o.raio); o.y = limitar(o.y, B.y1 + o.raio, B.y2 - o.raio); };
  const livre = (a, b, folga = 6) => { const d = dist(a, b) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; return !PNEUS.some(p => { const t = (p.x - a.x) * ux + (p.y - a.y) * uy; return t > 0 && t < d && Math.hypot(a.x + ux * t - p.x, a.y + uy * t - p.y) < p.raio + folga; }) && !BLOCOS.some(q => { const t = cruza(q, a.x, a.y, ux, uy, folga); return t && t[0] < d; }); };
  /* direção para chegar em alguém, dando a volta nas paredes */
  const rumo = (o, a) => { let [x, y] = !mapa.campo || livre(o, a, o.raio - 3) ? [a.x, a.y] : mapa.passo(o, a); x -= o.x; y -= o.y; const n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
  const contornar = (o, x, y, giro) => { for (const p of PNEUS) { const k = dist(o, p) || 1; if (k < p.raio + o.raio + 28 && (p.x - o.x) * x + (p.y - o.y) * y > 0) { x += -(o.y - p.y) / k * giro * 1.4; y += (o.x - p.x) / k * giro * 1.4; } } const n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
  const perto = (l, o) => l.reduce((a, b) => !a || dist(b, o) < dist(a, o) ? b : a, null);
  /* robô de aço: onde a bala pega (1 = cabeça, 2 = corpo) */
  const pegaRobo = (o, p, d, folga, desde) => {
    const r = o.raio, x = p[0] - o.x, y = p[1] - o.y, z = p[2] - r * 2.1, R = r * .72 + folga, b = x * d[0] + y * d[1] + z * d[2], D = b * b - (x * x + y * y + z * z - R * R); if (D > 0 && -b - Math.sqrt(D) > desde) return { t: -b - Math.sqrt(D), parte: 1 };
    const A = d[0] * d[0] + d[1] * d[1], q = x * d[0] + y * d[1], C = x * x + y * y - (r * .95 + folga) ** 2, E = q * q - A * C; if (A < 1e-9 || E < 0) return null; const t = (-q - Math.sqrt(E)) / A, h = p[2] + d[2] * t; return t > desde && h > -4 && h < r * 1.6 + folga ? { t, parte: 2 } : null;
  };

  function partida(config, elenco, api) {
    usarMapa(config.mapa); if (cena) cena.montar(mapa); let ganhas = 0, moedasVistas = 0, subiu = { n: 0, t: 0 };
    const pvp = config.modo === "times", gente = [], mortes = [0, 0], vez = () => (api.numero || 0) % 1000; let balas = [], robos = [], premios = [], fila = [], onda = 0, pontos = 0, pausaOnda = .8, relogio = 0, tempo = config.segundos, serie = 0;
    /* golpes: quem levou tiro, onde e de quem. Vão para todos os aparelhos, e cada um mostra a dor, o sangue e o som */
    let golpes = [], nGolpe = 0, golpeVisto = 0, novos = [];
    const novo = (id, nome, lado, robo) => gente.push({ i: gente.length, id, nome, lado, robo, raio: 24, ang: lado ? Math.PI : 0, inc: 0, tiros: 0, tAng: 0, tInc: 0, x: 0, y: 0, vida: CONFIG.vida, salvo: 1.5, arma: 0, base: 0, temp: 0, armaT: 0, moedas: 0, mexe: false, volta: 0, feitos: 0, eq: abrirEq(0), eqN: 0, nTiro: 0, fichas: 3, cabecas: 0, mira: false, recarrega: false, rec: -1, pD: false, pE: false, bD: false, bE: false, tonto: 0, ex: 0, ey: 0, dor: null, morte: null, robot: null });
    let relogio3d = 0, meu = null, vidaVista = CONFIG.vida;
    /* os robôs soldados do time contra time têm arma, munição e proteção sorteadas */
    const armar = p => { const s = Math.random(), a = s < .3 ? 0 : s < .55 ? 1 : s < .75 ? 2 : s < .88 ? 3 : s < .95 ? 4 : 5; p.base = p.arma = a; p.eqN = juntarEq([0, 0, 0, 1, 1, 2, 3][Math.random() * 7 | 0], [0, 0, 1, 1, 2][Math.random() * 5 | 0], [0, 0, 0, 1, 2][Math.random() * 5 | 0]); p.eq = abrirEq(p.eqN); p.robot = { bala: ARMAS[a].tiros, espera: 0, rec: 0, viu: 0, muda: 0, giro: 1, alvo: null, rajada: 0, parte: 75, lado: 0 }; };
    if (pvp) { for (const l of [0, 1]) { const h = elenco.filter(e => e.lado === l); h.forEach(e => novo(e.id, e.nome, l, false)); for (let i = h.length; i < config.tamanho; i++) novo("r" + l + i, "Robô " + (i + 1), l, true); } } else elenco.forEach(e => novo(e.id, e.nome, 0, false));
    const nascer = p => { const n = gente.filter(q => q.lado === p.lado).indexOf(p), l = pvp ? mapa.nasce[p.lado] : mapa.juntos; [p.x, p.y] = l[n % l.length]; if (p.robo) armar(p); Object.assign(p, { vida: CONFIG.vida, salvo: 2, armaT: 0, arma: p.base, volta: 0, cabecas: 0, pD: false, pE: false, bD: false, bE: false, tonto: 0, ex: 0, ey: 0, dor: null, morte: null, ang: pvp && p.lado ? Math.PI : 0, inc: 0 }); };
    gente.forEach(nascer);
    const vivos = l => gente.filter(p => p.vida > 0 && (l == null || p.lado === l)), eu = id => gente.find(p => p.id === id), r = Math.round;
    const soltarPremio = (x, y) => premios.push({ s: ++serie, x, y, raio: 26, t: 12, a: Math.random() < .5 ? 0 : [3, 4, 3, 5][Math.random() * 4 | 0] });      // a 0 = caixa de curativos
    /* quanto a pessoa anda: mirando, mancando ou zonza do tiro vai mais devagar */
    const passoDe = p => (p.mira ? .6 : 1) * (p.pD && p.pE ? .48 : p.pD || p.pE ? p.eq.calca ? .8 : .62 : 1) * (p.tonto > 0 ? .45 : 1);
    const andarCom = (p, x, y, dt) => { const v = CONFIG.velocidade * passoDe(p); p.x += (x * v + p.ex) * dt; p.y += (y * v + p.ey) * dt; const k = Math.exp(-7 * dt); p.ex *= k; p.ey *= k; p.tonto = Math.max(0, p.tonto - dt); tirarDosPneus(p); dentro(p); };
    const tranco = (p, ang, f) => { p.ex += Math.cos(ang) * f; p.ey += Math.sin(ang) * f; p.tonto = Math.max(p.tonto, .3); };

    /* ---------- dano (só no aparelho de quem criou a partida) ---------- */
    /* golpe: [número, quem levou, parte, quem atirou (-1 = robô de aço), 1 matou | 2 a proteção segurou, quanto tirou, direção da bala] */
    const golpear = (q, parte, de, matou, segurou, tirou, ang) => { const g = [++nGolpe, q.i, parte, de, +matou + 2 * +segurou, tirou, r(giro(ang) * 1000)]; golpes.push(g); if (golpes.length > 8) golpes.shift(); golpeVisto = nGolpe; novos.push(g); };
    function acertar(p, q, partes, ang) {
      if (!q || q.vida <= 0 || q.salvo > 0 || (q.lado === p.lado && q !== p)) return; const a = ARMAS[p.arma]; let parte = partes[0], tira = 0, mata = false, segurou = "";
      if (!a.balas) { const m = machuca(parte, a.forca, q.eq, q.cabecas); if (parte <= 2) q.cabecas++; ({ tira, mata, segurou } = m); }
      else {      // espingarda: soma os chumbos; de longe eles perdem força, e cabeça e coração só contam com dois ou mais
        const f = a.forca * limitar(1.35 - dist(p, q) / 700, .3, 1.15), cab = partes.filter(x => x <= 2), cor = partes.filter(x => x === 3); let maior = 0;
        if (cab.length > 1) { const m = machuca(cab.includes(2) ? 2 : 1, 1, q.eq, q.cabecas); q.cabecas++; parte = cab.includes(2) ? 2 : 1; tira = maior = m.tira; mata = m.mata; segurou = m.segurou; }
        for (let x of partes) { if (x <= 2 && cab.length > 1) continue; if (x <= 2 || (x === 3 && cor.length < 2 && !q.eq.colete)) x = 4; const m = machuca(x, f, q.eq, 0); tira += m.tira; mata ||= m.mata; if (m.tira > maior) { maior = m.tira; parte = x; segurou = m.segurou; } }
      }
      ferir(p, q, parte, r(tira), mata, segurou, ang, limitar(130 * Math.sqrt(a.forca * (a.balas ? partes.length * .5 : 1)), 90, 300));
    }
    function ferir(p, q, parte, tira, mata, segurou, ang, empurra) {
      tira = Math.min(q.vida, mata ? q.vida : tira); q.vida -= tira; const morreu = q.vida <= 0; golpear(q, parte, p ? p.i : -1, morreu, !!segurou, tira, ang); tranco(q, ang, empurra);
      if (parte === 6 && q.eq.colete < 2) q.bD = true; if (parte === 7 && q.eq.colete < 2) q.bE = true; if (parte === 8 && q.eq.calca < 2) q.pD = true; if (parte === 9 && q.eq.calca < 2) q.pE = true; if (!morreu) return;
      q.volta = CONFIG.volta; if (!p || p === q) { if (pvp) mortes[1 - q.lado]++; return; } mortes[p.lado]++; p.feitos++; p.moedas += CONFIG.moedasPorRival + (parte <= 2 ? CONFIG.moedasPorCabeca : 0);
    }
    function quebrar(p, o, partes) {
      if (!o || o.vida <= 0) return; const a = ARMAS[p.arma]; for (const x of partes) o.vida -= a.dano * (x === 1 ? 1.7 : 1); o.pisca = .08; if (o.vida > 0) return;
      const t = ROBOS[o.t]; pontos += t.pontos; p.feitos++; p.moedas += t.moedas + (partes[0] === 1 ? 5 : 0); novos.push({ robo: o }); if (Math.random() < CONFIG.chanceDePremio) soltarPremio(o.x, o.y);
    }
    /* tiro de uma pessoa ou de um robô soldado. pegou: [alvo * 10 + parte, ...] */
    function disparar(p, ang, inc, pegou) {
      const a = ARMAS[p.arma]; p.tiros = (p.tiros + 1) % 1000; p.tAng = ang; p.tInc = inc; p.salvo = 0;
      if (a.area) { const d = direcao(ang, inc); balas.push({ s: ++serie, de: p, a: p.arma, x: p.x + d[0] * 46, y: p.y + d[1] * 46, z: 100 + d[2] * 46, vx: d[0] * a.vel, vy: d[1] * a.vel, vz: d[2] * a.vel }); return; }
      const m = new Map(); for (const h of pegou.slice(0, a.balas || 1)) { if (!int(h) || h < 1) continue; const q = h / 10 | 0, x = h % 10; if (x) m.set(q, [...m.get(q) || [], x]); }
      for (const [q, partes] of m) if (pvp) { const v = gente[q]; if (v && alcanca(p, v)) acertar(p, v, partes, ang); } else quebrar(p, robos.find(o => o.s === q), partes.map(x => x === 1 ? 1 : 2));
    }
    /* confere se havia caminho entre os dois, com folga para o atraso da internet */
    const alcanca = (p, q) => { const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); for (const k of [0, 26, -26]) for (const j of [0, 30, -30]) for (const z of [104, 60]) if (limpo([p.x + c * k, p.y + s * k, 104], [q.x + c * j, q.y + s * j, z])) return true; return false; };
    /* o que chega do controle de cada pessoa: [partida, proteção, bits, ...tiros]; tiro: [número, direção, inclinação, ...onde pegou] */
    function receber(p, x) {
      if (!Array.isArray(x) || x[0] !== vez()) return; if (x[1] !== p.eqN) { const q = p.eq = abrirEq(x[1]); p.eqN = juntarEq(q.capacete, q.colete, q.calca); } p.mira = !!(x[2] & 1); p.recarrega = !!(x[2] & 2);
      for (const s of x.slice(3, 9)) { if (!Array.isArray(s) || !int(s[0]) || !Number.isFinite(s[1]) || !Number.isFinite(s[2]) || s[0] <= p.nTiro) continue; p.nTiro = s[0]; if (p.fichas < 1 || p.vida <= 0) continue; p.fichas--; disparar(p, s[1] / 1000, limitar(s[2] / 1000, -1.5, 1.5), s.slice(3)); }
    }
    function explodir(b) {
      const a = ARMAS[b.a], c = { x: b.x - b.vx * .03, y: b.y - b.vy * .03 }; novos.push({ estouro: [b.x, b.y, b.z] }); api.evento("explosao");
      for (const q of pvp ? gente.filter(q => q.vida > 0 && (q.lado !== b.de.lado || q === b.de)) : [...robos]) { const d = dist(q, b) - q.raio; if (d > a.area || !limpo([c.x, c.y, Math.max(20, b.z)], [q.x, q.y, 70])) continue; const f = 1 - Math.max(0, d) / a.area; if (!pvp) { q.vida -= a.dano * (.3 + f); if (q.vida <= 0) { q.vida = .01; quebrar(b.de, q, [2]); } continue; } if (q.salvo > 0) continue; const v = [1, .72, .5][q.eq.colete]; ferir(b.de, q, 5, r((25 + 110 * f) * v), false, q.eq.colete ? "colete" : "", Math.atan2(q.y - b.y, q.x - b.x), 320); }
    }

    /* ---------- robô soldado do time contra time ---------- */
    function pensar(p, dt) {
      const b = p.robot, a = ARMAS[p.arma], rivais = vivos(1 - p.lado); b.espera -= dt; if (b.rec > 0 && (b.rec -= dt) <= 0) b.bala = a.tiros; p.recarrega = b.rec > 0;
      if ((b.muda -= dt) <= 0) { b.muda = sorteio(.6, 1.6); b.giro = Math.random() < .5 ? 1 : -1; const vistos = rivais.filter(q => ve(p, q)), antes = b.alvo; b.alvo = perto(vistos, p) || perto(rivais, p); if (b.alvo !== antes) b.viu = 0; const s = Math.random(); b.parte = s < .42 ? 68 : s < .75 ? 84 : s < .95 ? 34 : 105; b.lado = b.parte > 80 && b.parte < 90 ? 5 : 0; }
      const q = b.alvo; p.mira = false; if (!q || q.vida <= 0) { b.muda = Math.min(b.muda, .15); return { x: 0, y: 0 }; }
      const d = dist(p, q), ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, enxerga = ve(p, q); b.viu = enxerga ? b.viu + dt : Math.max(0, b.viu - dt * 1.5);
      let quer = Math.atan2(uy, ux), x, y; if (!enxerga) { [x, y] = rumo(p, q); quer = Math.atan2(y, x); [x, y] = contornar(p, x, y, b.giro); }
      else { const longe = a.balas ? 260 : 560, f = d > longe ? .8 : d < 240 ? -.8 : 0; [x, y] = contornar(p, ux * f - uy * b.giro * .75, uy * f + ux * b.giro * .75, b.giro); if (b.rec > 0) { x -= ux * .6; y -= uy * .6; } }
      const g = giro(quer - p.ang); p.ang += limitar(g, -5 * dt, 5 * dt); p.inc = enxerga ? Math.atan2(b.parte - 100, d) : p.inc * (1 - dt * 3); p.vigia = enxerga; const n = Math.hypot(x, y) || 1, v = enxerga ? .62 : .85; if (n > 1) { x /= n; y /= n; }
      if (enxerga && b.viu > .55 && Math.abs(g) < .15 && b.espera <= 0 && b.rec <= 0 && d < (a.balas ? 620 : 1500) && q.salvo <= 0) {
        const erro = (.02 + .04 * Math.exp(-(b.viu - .55) / 1.1)) * (q.robo ? 1 : 1.55) * (q.mexe ? 1.3 : 1) * (p.bD || p.bE ? 1.7 : 1) * (a.auto ? 1.35 : 1), o = [p.x, p.y, 101], c = Math.cos(q.ang), s = Math.sin(q.ang), { d: dir } = reta(o, [q.x - s * b.lado, q.y + c * b.lado, b.parte]), ang = Math.atan2(dir[1], dir[0]) + normal() * erro, inc = Math.asin(dir[2]) + normal() * erro * .7;
        const pegou = []; for (let i = 0; i < (a.balas || 1); i++) { const h = tiro(o, direcao(ang + (a.balas ? normal() * a.solto : 0), inc + (a.balas ? normal() * a.solto * .7 : 0)), 0, 0, p); if (h.alvo) pegou.push(h.alvo.i * 10 + h.parte); }
        disparar(p, ang, inc, pegou); if (--b.bala <= 0) { b.rec = a.recarga * 1.25; } b.espera = a.intervalo * sorteio(1.1, 1.6) + (a.auto ? (++b.rajada % 5 ? 0 : sorteio(.5, .9)) : sorteio(.12, .4));
      }
      return { x: x * v, y: y * v };
    }
    /* segue a bala até a primeira coisa que ela toca: gente, robô ou mapa */
    function tiro(o, d, folga, desde, de) {
      const m = bate(o, d, desde); let t = m.t, alvo = null, parte = 0; if (pvp) { for (const q of gente) if (q.vida > 0 && q.lado !== de.lado) { const h = ondePega(q, o, d, folga, desde); if (h && h.t < t) { t = h.t; alvo = q; parte = h.parte; } } } else for (const q of robos) { const h = q.vida > 0 && pegaRobo(q, o, d, folga, desde); if (h && h.t < t) { t = h.t; alvo = q; parte = h.parte; } }
      return { t, alvo, parte, n: alvo ? null : m.n, x: o[0] + d[0] * t, y: o[1] + d[1] * t, z: o[2] + d[2] * t };
    }

    function novaOnda() {
      onda++; for (const p of gente) if (p.vida <= 0 && !p.fora) nascer(p);
      fila = Array.from({ length: robosNaOnda(onda, gente.filter(p => !p.fora).length) }, () => { const t = ROBOS.filter(r => r.desdeOnda <= onda); return Math.random() * Math.random() * t.length | 0; }); relogio = 0; api.evento("onda", "Onda " + onda);
    }
    /* moedas novas vão para a carteira de quem joga neste aparelho */
    const contarMoedas = p => { if (!p || p.moedas === moedasVistas) return; const n = p.moedas - moedasVistas; moedasVistas = p.moedas; if (n <= 0 || !elenco.some(e => e.id === p.id)) return; ganhar(n); ganhas += n; subiu = { n: subiu.t > 0 ? subiu.n + n : n, t: 1.4 }; Som.tocar("moeda", .6); };
    receberMoedas = id => { contarMoedas(eu(id)); return ganhas; };

    /* ---------- arma na mão de quem joga neste aparelho ---------- */
    const mao = { balas: {}, arma: -1, espera: 0, rec: 0, dura: 1, n: 0, lista: [], apertado: true, pediu: 0, quente: 0, contaR: 0, seco: 0 }, letreiros = [], baixas = []; let aviso = null, setas = [];
    const encher = () => { mao.balas = {}; mao.rec = 0; mao.espera = .2; mao.lista = []; }, naArma = p => mao.balas[p.arma] ??= ARMAS[p.arma].tiros;
    const recarregar = p => { const a = ARMAS[p.arma]; if (mao.rec > 0 || naArma(p) >= a.tiros || p.vida <= 0) return; mao.dura = mao.rec = a.recarga * (p.bD || p.bE ? 1.35 : 1); mao.pediu = 0; Som.tocar(p.arma === 0 ? "recargaTambor" : p.arma === 4 ? "recargaCartucho" : "recargaPente", .8, 0, mao.dura); if (p.arma === 0 && cena) setTimeout(() => cena.tambor(p), 260); };
    /* a bala de verdade: sai do olho (ou da câmera) no centro da mira, e depois confere se o cano não está atrás de uma parede */
    function puxarGatilho(p, v, folga) {
      const a = ARMAS[p.arma], o = [v.o.x, v.o.z, v.o.y], fins = [], pegou = []; let ang = 0, inc = 0; mao.balas[p.arma]--; mao.espera = a.intervalo; mao.quente = Math.min(1, mao.quente + (a.auto ? .19 : .5));
      for (let i = 0; i < (a.balas || 1); i++) {
        const raio = olhar.abre * Math.sqrt(Math.random()), t = Math.random() * 6.283, d = direcao(olhar.yaw + Math.cos(t) * raio / Math.max(.3, Math.cos(olhar.pitch)), olhar.pitch + Math.sin(t) * raio); let h = tiro(o, d, folga, v.desde, p);
        const cano = [p.x, p.y, olhar.m > .5 ? 104 : CANO], { d: dc, l } = reta(cano, [h.x, h.y, h.z]), b = bate(cano, dc); if (b.t < l - 8) h = { alvo: null, n: b.n, x: cano[0] + dc[0] * b.t, y: cano[1] + dc[1] * b.t, z: cano[2] + dc[2] * b.t }; if (!i) { ang = l > 70 ? Math.atan2(dc[1], dc[0]) : olhar.yaw; inc = l > 70 ? Math.asin(limitar(dc[2], -1, 1)) : olhar.pitch; }
        const f = { x: h.x, y: h.y, z: h.z, n: a.area ? null : h.n }; if (h.alvo && !a.area) { pegou.push((pvp ? h.alvo.i : h.alvo.s) * 10 + h.parte); if (pvp) { const e = h.alvo.eq, duro = (h.parte <= 2 && e.capacete > (h.parte === 2 ? 1 : 0)) || (h.parte > 2 && h.parte < 6 && e.colete) || (h.parte > 7 && e.calca === 2); if (h.alvo.salvo > 0) f.metal = true; else { f.metal = !!duro; f.sangue = duro ? .18 : h.parte <= 3 ? 1 : .6; } } else f.metal = true; } fins.push(f);
      }
      mao.lista.push([++mao.n, r(giro(ang) * 1000), r(inc * 1000), ...pegou]); if (mao.lista.length > 4) mao.lista.shift(); cena.disparo(p, fins, !!a.area); Som.tocar("tiro" + p.arma, .95);
      const c = a.coice * (p.bD || p.bE ? 1.4 : 1) * (olhar.m > .5 ? .8 : 1); olhar.pitch = limitar(olhar.pitch + c, -1.2, 1.1); olhar.coice += c * .72; olhar.yaw += sorteio(-.35, .35) * c; if (navigator.vibrate) try { navigator.vibrate(a.forca > 1.5 || a.balas ? 30 : 14); } catch (e) { /* sem vibração */ }
      if (mao.balas[p.arma] <= 0) mao.pediu = p.arma === 6 ? .7 : .35;
    }
    /* mostra na tela e no som o que aconteceu com cada um que levou tiro */
    function mostrar(p, foco) {
      for (const g of novos.splice(0)) {
        if (g.robo) { const o = g.robo; cena.faiscas(o.x, o.y, o.raio * 1.6, 26); cena.faiscas(o.x, o.y, o.raio * 2.2, 14); cena.efeitos.fumaca({ x: o.x, y: 50, z: o.y }, 5, 26); Som.tocar("explode", .7 * perto2(o, foco)); continue; } if (g.estouro) { cena.estouro(...g.estouro); continue; }
        const [, iq, parte, ia, bits, tirou, dir] = g, q = gente[iq], a = gente[ia], morreu = !!(bits & 1), segurou = !!(bits & 2), ang = dir / 1000, tras = Math.cos(ang - q.ang) < 0 ? 1 : -1, minha = a === p && a, sou = q === p, vol = sou ? 1 : perto2(q, foco), pan = lado(q, foco);
        q.dor = { parte: parte || 4, t: 0, tras }; if (q === meu) tranco(q, ang, 130); if (morreu && !q.morte) { q.morte = { t: 0, tipo: parte <= 2 && g[0] % 3 === 0 ? 2 : tras > 0 ? 0 : 1 }; setTimeout(() => { if (q.morte) { cena.poca(q); Som.tocar("queda", .9 * vol, pan); } }, 620); }
        cena.golpe(q, parte, ang, { forte: parte ? segurou ? parte <= 2 && !tirou ? 0 : .18 : morreu || parte === 3 ? 1 : .6 : 0, metal: segurou && (parte <= 2 || parte > 7 || q.eq.colete === 2), jaSaiu: !!minha });
        if (parte) Som.tocar(segurou ? parte <= 2 ? "capacete" : "colete" : "carne", (sou ? 1.5 : 1.3) * vol, pan); else Som.tocar("dano", vol); Som.tocar((morreu ? "morte" : "dor") + (mulher(q.i) ? "F" : "M"), vol * (morreu ? 1 : .9), pan);
        if (sou) { olhar.dor = Math.min(1, .35 + tirou / 60); setas.push({ ang: ang + Math.PI, t: 1.6 }); olhar.pitch = limitar(olhar.pitch + .03, -1.2, 1.1); olhar.yaw += sorteio(-.05, .05); aviso = { t: morreu ? 9 : 1.7, x: morreu ? `${a && a !== q ? a.nome : "Um robô"} derrubou você${parte ? parte <= 2 ? " com um tiro na cabeça" : a ? ": tiro " + NO[parte] : "" : ""}` : segurou ? `${prote(q, parte)} segurou! ${tirou ? "-" + tirou + "%" : ""}` : parte ? `Tiro ${NO[parte]} -${tirou}%` : `-${tirou}%` }; }
        if (minha && !sou) { olhar.acerto = 1; olhar.fatal = morreu; Som.tocar("marca", morreu ? .9 : .55); letreiros.length = 0; const cab = parte <= 2; letreiros.push(morreu && cab ? { grande: "Tiro na cabeça!", x: `${q.nome} caiu`, t: 1.7 } : morreu ? { grande: parte === 3 ? "Tiro no coração!" : "", x: `${q.nome} caiu`, t: 1.5 } : { x: segurou ? `${prote(q, parte)} segurou${tirou ? ` -${tirou}%` : ""}` : `${PARTES[parte]} -${tirou}%`, t: 1.1 }); if (morreu && cab) falar("Tiro na cabeça!"); }
        if (morreu) { baixas.push({ a: a && a !== q ? a.nome : "", ca: a ? a.lado : -1, v: q.nome, cv: q.lado, cab: parte > 0 && parte <= 2, eu: sou || !!minha, t: 5 }); if (baixas.length > 4) baixas.shift(); }
      }
    }
    const prote = (q, parte) => parte === 1 ? "Capacete" : parte === 2 ? "Viseira" : parte > 7 ? "Calça" : "Colete", perto2 = (q, f) => Math.max(.06, 1 - dist(q, f) / 1900) ** 1.6, lado = (q, f) => { const a = giro(Math.atan2(q.y - f.y, q.x - f.x) - olhar.yaw), d = dist(q, f); return d < 40 ? 0 : Math.sin(a) * Math.min(.8, d / 400); };

    return {
      mundo: { w: B.x2, h: B.y2 }, mapa, gente, mortes, mao, olhar, get golpes() { return golpes; }, get premios() { return premios; }, get moedas() { return ganhas; }, get robos() { return robos; }, get balas() { return balas; }, get onda() { return onda; }, get letreiro() { return letreiros[0] || null; }, get aviso() { return aviso; }, get baixas() { return baixas; },
      passo(dt, ctl) {
        for (const p of gente) {
          if (!p.robo && !ctl[p.id]) { if (pvp) { p.robo = true; armar(p); } else { p.fora = true; p.vida = 0; } }       // saiu da sala
          const a = ARMAS[p.arma]; p.fichas = Math.min(4, p.fichas + dt / a.intervalo * 1.08); if (!p.robo) { p.base = ARMAS[ctl[p.id].arma] ? ctl[p.id].arma : 0; }
          if (p.vida <= 0) { if (!p.robo) receber(p, ctl[p.id].extra); if (pvp && (p.volta -= dt) <= 0) nascer(p); continue; }
          p.armaT = Math.max(0, p.armaT - dt); if (!p.robo) p.arma = p.armaT > 0 ? p.temp : p.base; const c = p.robo ? pensar(p, dt) : ctl[p.id]; if (p.vida <= 0) continue;
          if (!p.robo) { p.ang = c.ang; p.inc = limitar(c.inc || 0, -1.2, 1.2); } andarCom(p, c.x, c.y, dt); p.mexe = Math.hypot(c.x, c.y) > .1; p.salvo = Math.max(0, p.salvo - dt); if (!p.robo) receber(p, c.extra);
        }
        for (let i = 0; i < gente.length; i++) for (let j = i + 1; j < gente.length; j++) { const a = gente[i], b = gente[j], d = dist(a, b) || 1; if (a.vida > 0 && b.vida > 0 && d < 46) { const f = (46 - d) / 2 / d, x = (a.x - b.x) * f, y = (a.y - b.y) * f; a.x += x; a.y += y; b.x -= x; b.y -= y; } }

        if (pvp) { tempo -= dt; if ((relogio -= dt) <= 0) { relogio = 7; if (premios.length < 4) { const c = mapa.livres && mapa.livres[Math.random() * mapa.livres.length | 0], o = c ? { x: c[0], y: c[1], raio: 30 } : { x: sorteio(400, 1900), y: sorteio(250, 1160), raio: 30 }; tirarDosPneus(o); soltarPremio(o.x, o.y); } } }
        else {
          if (!fila.length && !robos.length && (pausaOnda -= dt) <= 0) { novaOnda(); pausaOnda = CONFIG.intervaloEntreOndas; }
          if (fila.length && (relogio -= dt) <= 0) {
            relogio = Math.max(.3, 1.1 - onda * .06) / (1 + (gente.length - 1) * .3); const t = fila.pop(), v = vivos(), longeDe = ([x, y]) => Math.min(...v.map(p => mapa.campo ? mapa.longe({ x, y }, p) : dist({ x, y }, p))), l = PORTAS.filter(q => !v.some(p => Math.hypot(q[0] - p.x, q[1] - p.y) < (mapa.campo ? 600 : 280) || (mapa.campo && livre(p, { x: q[0], y: q[1] })))).sort((a, b) => longeDe(a) - longeDe(b)).slice(0, mapa.campo ? 3 : 4), [x, y] = (l.length ? l : PORTAS)[Math.random() * (l.length || PORTAS.length) | 0];
            robos.push({ s: ++serie, t, x, y, raio: ROBOS[t].raio, vida: ROBOS[t].vida, pisca: 0, giro: Math.random() < .5 ? 1 : -1, ang: 0 });
          }
          for (const o of robos) {
            const p = perto(vivos(), o); if (!p) break; o.pisca -= dt; let [x, y] = rumo(o, p); o.ang = Math.atan2(y, x); [x, y] = contornar(o, x, y, o.giro); const v = ROBOS[o.t].vel * (mapa.campo && !livre(o, p) ? 1.5 : 1); o.x += x * v * dt; o.y += y * v * dt;
            for (const q of robos) if (q !== o) { const k = dist(o, q) || 1, s = o.raio + q.raio; if (k < s) { o.x += (o.x - q.x) / k * (s - k) * .5; o.y += (o.y - q.y) / k * (s - k) * .5; } }
            tirarDosPneus(o); dentro(o); for (const q of vivos()) if (q.salvo <= 0 && dist(o, q) < o.raio + q.raio + 4) { q.salvo = 1.3; ferir(null, q, 0, CONFIG.danoDoRobo, false, "", Math.atan2(q.y - o.y, q.x - o.x), 420); }
          }
        }

        for (const b of balas) {      // foguetes
          const v = Math.hypot(b.vx, b.vy, b.vz) || 1, d = [b.vx / v, b.vy / v, b.vz / v], h = tiro([b.x, b.y, b.z], d, 6, 0, b.de), anda = v * dt; if (h.t <= anda) { b.x = h.x; b.y = h.y; b.z = h.z; b.fim = true; explodir(b); } else { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.z > 700) b.fim = true; }
        }
        for (const o of premios) { o.t -= dt; const p = vivos().find(p => dist(p, o) < p.raio + o.raio + 8); if (!p) continue; o.t = 0; api.evento("premio"); if (o.a && !p.robo && ARMAS[o.a].preco > ARMAS[p.base].preco) { p.temp = o.a; p.armaT = ARMAS[o.a].dura || 14; } else { p.vida = Math.min(CONFIG.vida, p.vida + CONFIG.cura); p.pD = p.pE = p.bD = p.bE = false; } }
        balas = balas.filter(b => !b.fim); robos = robos.filter(o => o.vida > 0); premios = premios.filter(o => o.t > 0);
        const feitos = gente.filter(p => !p.robo).map(p => [p.id, p.nome, p.feitos]);
        if (pvp ? tempo <= 0 || Math.max(...mortes) >= config.meta : !vivos().length) api.fim({ pvp, mortes: [...mortes], onda, pontos, feitos });
      },
      foto: () => [[r(tempo * 10), onda, pontos, mortes[0], mortes[1]], gente.map(p => [r(p.x), r(p.y), r(p.ang * 100), Math.ceil(p.vida), +(p.salvo > 0), p.arma, +p.mexe + 2 * +p.mira + 4 * +p.recarrega + 8 * +p.pD + 16 * +p.pE + 32 * +p.bD + 64 * +p.bE + 128 * +!!p.vigia, r(p.inc * 100), p.tiros, p.moedas, p.eqN, r(giro(p.tAng) * 1000), r(p.tInc * 1000)]), balas.map(b => [b.s, r(b.x), r(b.y), r(b.vx), r(b.vy), r(b.z), r(b.vz)]), robos.map(o => [o.s, r(o.x), r(o.y), r(o.ang * 100), o.t, +(o.pisca > 0)]), premios.map(o => [o.s, r(o.x), r(o.y), o.a, r(o.t)]), golpes],
      aplicar([g, ps, bs, os, es, gs]) {
        tempo = g[0] / 10; onda = g[1]; pontos = g[2]; mortes[0] = g[3]; mortes[1] = g[4];
        /* veio de outro aparelho: arma que não existe vira revólver, e moeda estragada não chega na carteira */
        ps.forEach(([x, y, a, vida, salvo, arma, bits, inc, tiros, moedas, eqN, tAng, tInc], i) => {
          const p = gente[i]; if (!p) return; if (p.vida <= 0 && vida > 0) { p.x = x; p.y = y; p.morte = p.dor = null; p.ex = p.ey = 0; } if (vida <= 0 && !p.morte) p.morte = { t: 0, tipo: 0 }; if (p !== meu) { p.ang = a / 100; p.inc = inc / 100; p.mira = !!(bits & 2); p.recarrega = !!(bits & 4); if (eqN !== p.eqN) { p.eqN = eqN; p.eq = abrirEq(eqN); } }
          if (!ARMAS[arma]) arma = 0; if (!int(moedas) || moedas < p.moedas || moedas > 50000) moedas = p.moedas; Object.assign(p, { tx: x, ty: y, tiros, moedas, vida, arma, mexe: !!(bits & 1), pD: !!(bits & 8), pE: !!(bits & 16), bD: !!(bits & 32), bE: !!(bits & 64), vigia: !!(bits & 128), tAng: tAng / 1000, tInc: tInc / 1000, salvo: salvo ? 1 : 0 });
        });
        const casar = (velhos, novos, f) => { const m = new Map(velhos.map(o => [o.s, o])); return novos.map(n => { const o = m.get(n[0]) || { s: n[0], x: n[1], y: n[2] }; f(o, n); o.tx = n[1]; o.ty = n[2]; return o; }); };
        const voando = balas; balas = casar(balas, bs, (o, n) => { o.vx = n[3]; o.vy = n[4]; if (o.z == null) o.z = n[5]; o.vz = n[6]; }); for (const b of voando) if (!balas.includes(b)) novos.push({ estouro: [b.x, b.y, Math.max(20, b.z)] }); const antes = robos; robos = casar(robos, os, (o, n) => { o.ang = n[3] / 100; o.t = ROBOS[n[4]] ? n[4] : 0; o.raio = ROBOS[o.t].raio; o.vida = 1; o.pisca = n[5]; });
        for (const o of antes) if (!robos.includes(o)) novos.push({ robo: o }); premios = casar(premios, es, (o, n) => { o.a = ARMAS[n[3]] ? n[3] : 0; o.t = n[4]; });
        for (const x of Array.isArray(gs) ? gs : []) if (Array.isArray(x) && x.every(int) && x[0] > golpeVisto && gente[x[1]] && x[2] >= 0 && x[2] < 10) { golpeVisto = x[0]; novos.push(x); }
      },
      suavizar(dt, c, id) {        // quem entrou na sala: o próprio personagem anda na hora e vai sendo corrigido
        meu = eu(id); for (const p of gente) {
          if (p === meu && p.vida > 0 && c) { andarCom(p, c.x, c.y, dt); if (p.tx != null) { const d = Math.hypot(p.tx - p.x, p.ty - p.y), k = d > 260 ? 1 : 1 - Math.exp(-(c.x || c.y ? 2 : 7) * dt); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; } p.ang = c.ang; p.inc = c.inc; } else if (p.vida > 0) seguirAlvo(p, dt); }
        for (const o of robos) seguirAlvo(o, dt); for (const b of balas) { b.tx += b.vx * dt; b.ty += b.vy * dt; b.x += b.vx * dt; b.y += b.vy * dt; seguirAlvo(b, dt, 12); b.z += b.vz * dt; } },
      camera(id) { return eu(id) || gente[0]; },
      placar() { const s = Math.max(0, Math.ceil(tempo)); return pvp ? `${LADOS[0].nome} ${mortes[0]} x ${mortes[1]} ${LADOS[1].nome}  |  ${s / 60 | 0}:${String(s % 60).padStart(2, "0")}` : `Onda ${Math.max(onda, 1)}  |  ${pontos} pontos`; },
      girar(dx, dy, toque) {        // no dedo: devagar é preciso, rápido vira mais. Com a mira aproximada, vira menos, na medida do quanto aproximou
        const solta = toque ? 1 + Math.min(1, Math.max(0, Math.hypot(dx, dy) - 5) / 25) : 1, perto = olhar.zoom && cena ? Math.tan(cena.graus * .00873) / .554 * .85 : 1, k = (toque ? .0072 : .0027) * solta * forca(olhar.zoom ? ajuste.zoom : ajuste.mira) * Math.min(1, perto) * (toque && olhar.alvo ? AJUDA[ajuste.ajuda].freio : 1);
        olhar.yaw += dx * k; olhar.pitch = limitar(olhar.pitch - dy * k * (toque ? .7 : 1) * (ajuste.vertical ? -1 : 1), -1, .7);
      },
      /* transforma o controle da tela em direção no chão, mira e tiros: [x, y, direção, 1, fogo, inclinação, arma, partida, proteção, bits, ...tiros] */
      controle(e, id, dt) {
        const p = eu(id); if (!p) return [0, 0, 0, 0, 0, 0]; if (olhar.de !== p) { olhar.de = p; olhar.yaw = p.ang; olhar.pitch = -.06; olhar.coice = olhar.dor = olhar.acerto = 0; mao.contaR = e.recarrega || 0; mao.apertado = true; encher(); }
        const a = ARMAS[p.arma], vivo = p.vida > 0; if (vivo && olhar.morto) { olhar.yaw = p.lado && pvp ? Math.PI : 0; olhar.pitch = -.06; olhar.coice = 0; aviso = null; encher(); } olhar.morto = !vivo;
        if (p.arma !== mao.arma) { if (mao.arma >= 0) { mao.espera = .35; Som.tocar("saca", .6); } if (p.armaT > 0 || p.arma !== p.base) delete mao.balas[p.arma]; mao.arma = p.arma; mao.rec = 0; }
        /* recarga e tempo entre um tiro e outro */
        mao.espera -= dt; mao.seco -= dt; mao.quente = Math.max(0, mao.quente - dt * (a.auto ? .9 : 1.9)); if (mao.rec > 0 && (mao.rec -= dt) <= 0) { mao.rec = 0; mao.balas[p.arma] = a.tiros; } if ((e.recarrega || 0) !== mao.contaR) { mao.contaR = e.recarrega || 0; recarregar(p); } if (mao.pediu > 0 && (mao.pediu -= dt) <= 0) recarregar(p);
        const ferido = p.bD || p.bE, mirando = vivo && e.zoom && mao.rec <= 0; olhar.zoom = mirando; { const v = olhar.coice * (1 - Math.exp(-7 * dt)); olhar.pitch -= v; olhar.coice -= v; } if (ferido && mirando) { olhar.yaw += Math.sin(relogio3d * 2.3) * .0006; olhar.pitch += Math.sin(relogio3d * 3.1) * .0005; }
        const v = cena.olho(p, olhar.yaw, olhar.pitch, mirando, dt, a.zoom, ajuste.camera === "olhos"), o = [v.o.x, v.o.z, v.o.y], d = [v.d.x, v.d.z, v.d.y], aj = AJUDA[ajuste.ajuda], folga = e.toque ? aj.folga * (1 - v.m * .4) : 1; olhar.m = v.m;
        olhar.abre = (a.solto + (a.mirando - a.solto) * v.m) * (1 + (Math.hypot(e.x, e.y) > .1 ? .5 : 0) + mao.quente * (a.auto ? .9 : .4)) * (ferido ? 1.8 : 1) + (ferido ? .004 : 0);
        const h = tiro(o, d, folga, v.desde, p), dd = Math.hypot(h.x - p.x, h.y - p.y), junto = dd < 70 && !h.alvo, ang = junto ? olhar.yaw : Math.atan2(h.y - p.y, h.x - p.x), inc = junto ? olhar.pitch : Math.atan2(h.z - CANO, dd); olhar.alvo = h.alvo ? h : null; olhar.tapado = !!h.alvo && !limpo([p.x, p.y, v.m > .5 ? 104 : CANO], [h.x, h.y, h.z]); if (olhar.tapado) olhar.alvo = null;
        /* ajuda no celular: a mira escorrega devagar para o inimigo que está bem perto dela. Nunca escolhe a altura por você: peito, perna ou cabeça é com a sua mão */
        if (e.toque && aj.puxa && vivo && (e.fogo || e.girando)) { let m = null, md = .12; for (const q of pvp ? vivos(1 - p.lado) : robos) { const alto = pvp ? 112 : ROBOS[q.t].alt, D = Math.hypot(q.x - o[0], q.y - o[1]), dif = giro(Math.atan2(q.y - o[1], q.x - o[0]) - olhar.yaw), p1 = Math.atan2(alto - o[2], D), p0 = Math.atan2(alto * .5 - o[2], D), dp = limitar(olhar.pitch, p0, p1) - olhar.pitch; if (Math.hypot(dif, dp) < md && ve(p, q, alto * .8)) { md = Math.hypot(dif, dp); m = [dif, dp]; } } if (m) { const k = 1 - Math.exp(-aj.puxa * dt); olhar.yaw += m[0] * k; olhar.pitch += m[1] * k; } }
        /* gatilho: um aperto, um tiro. Só as automáticas atiram com o botão preso */
        if (e.fogo && !mao.apertado) mao.quer = .16; mao.apertado = !!e.fogo; mao.quer -= dt; if (vivo && mao.rec <= 0 && mao.espera <= 0 && (a.auto ? e.fogo : mao.quer > 0)) { if (naArma(p) > 0) { mao.quer = 0; puxarGatilho(p, v, folga); } else if (mao.seco <= 0) { mao.seco = .4; mao.quer = 0; Som.tocar("seco", .8); mao.pediu = mao.pediu > 0 ? mao.pediu : .15; } }
        p.rec = mao.rec > 0 ? 1 - mao.rec / mao.dura : -1; p.mira = mirando; if (p.eqN !== eqMeu()) { p.eqN = eqMeu(); p.eq = abrirEq(p.eqN); }
        const c = Math.cos(olhar.yaw), s = Math.sin(olhar.yaw), sai = [vivo ? +(c * -e.y - s * e.x).toFixed(2) : 0, vivo ? +(s * -e.y + c * e.x).toFixed(2) : 0, +ang.toFixed(3), 1, +!!e.fogo, +limitar(inc, -1.2, 1.2).toFixed(3), carteira.usa, vez(), p.eqN, +mirando + 2 * +(mao.rec > 0)]; let lista = mao.lista; while (lista.length > 1 && JSON.stringify([...sai, ...lista]).length > 190) lista = lista.slice(1); return [...sai, ...lista];
      },
      desenho(c, id, v, dt) {
        const p = eu(id), w = v.w, h = v.h, joga = v.estado === "jogando" || v.estado === "pausa"; relogio3d += dt; const foco = p && (p.vida > 0 || p.morte) ? p : perto(vivos(p && p.lado), p || gente[0]) || p || gente[0];
        if (!joga) { if (v.estado !== "fim" && !v.sala) { foco.arma = foco.base = carteira.usa; foco.eqN = eqMeu(); foco.eq = abrirEq(foco.eqN); } const a = cena.vitrine(foco, relogio3d); if (v.estado !== "fim" && !v.sala) foco.ang = a; }
        else if (!p || p.vida <= 0) { const outro = p && (pvp || p.morte && p.morte.t < 3.5) ? null : perto(vivos(p && p.lado), p || gente[0]); if (outro) cena.olho(outro, outro.ang, -.08, false, dt); else cena.caido(p || gente[0], olhar.yaw, p && p.morte ? p.morte.t : 1); } else cena.olho(p, olhar.yaw, olhar.pitch, olhar.zoom, 0, ARMAS[p.arma].zoom, ajuste.camera === "olhos");
        if (joga) mostrar(p, foco); else novos = [];
        /* tiros dos outros: som, clarão e a bala voando */
        for (const q of gente) {
          if (q !== p) q.rec = q.recarrega ? Math.min(.98, Math.max(0, q.rec) + dt / ARMAS[q.arma].recarga) : -1; if (q.recarrega && !q.ouviuR && q !== p && joga) Som.tocar("recargaPente", .3 * perto2(q, foco), lado(q, foco), 1.6); q.ouviuR = q.recarrega;
          if (q.tiros !== q.ouvidos && q.ouvidos != null && joga && q !== p) {
            const a = ARMAS[q.arma], o = [q.x, q.y, 101], fins = []; for (let i = 0; i < (a.balas || 1); i++) { const d = direcao(q.tAng + (a.balas ? normal() * a.solto * .8 : 0), q.tInc + (a.balas ? normal() * a.solto * .6 : 0)), b = tiro(o, d, 0, 0, q); fins.push({ x: b.x, y: b.y, z: b.z, n: a.area ? null : b.n }); if (!i && p && p.vida > 0 && b.alvo !== p && q.lado !== p.lado) { const k = (p.x - q.x) * d[0] + (p.y - q.y) * d[1]; if (k > 60 && k < b.t && Math.hypot(q.x + d[0] * k - p.x, q.y + d[1] * k - p.y) < 90) Som.tocar("zunido", .5, lado({ x: q.x + d[0] * k, y: q.y + d[1] * k }, p)); } }
            cena.disparo(q, fins, !!a.area); Som.tocar("tiro" + q.arma, .8 * perto2(q, foco), lado(q, foco));
          } q.ouvidos = q.tiros;
        }
        cena.desenhar({ gente, robos, balas, premios, pvp, foco, relogio: relogio3d, jogando: joga, chave: elenco }, id, w, h, dt); if (!joga || !p) return; contarMoedas(p);

        /* ---------- painel ---------- */
        const topo = h > w ? 44 : 0, texto = (t, x, y, cor, tam = 15, onde = "center", linha = 4) => { c.font = `800 ${tam}px Nunito,system-ui,sans-serif`; c.textAlign = onde; c.lineJoin = "round"; if (linha) { c.lineWidth = linha; c.strokeStyle = "#0c1226d0"; c.strokeText(t, x, y); } c.fillStyle = cor; c.fillText(t, x, y); }, titulo = (t, x, y, cor, tam) => { c.font = `italic 900 ${tam}px Kanit,system-ui,sans-serif`; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = tam * .17; c.strokeStyle = "#0c1226"; c.strokeText(t, x, y); c.fillStyle = cor; c.fillText(t, x, y); };
        if (p.vida > 0 && olhar.m > .85 && ARMAS[p.arma].luneta) luneta(c, w, h);
        for (const q of gente) { if (q === p || q.vida <= 0) continue; const rival = pvp && q.lado !== p.lado, mirado = olhar.alvo && olhar.alvo.alvo === q; if (rival ? !mirado : !ve(p, q) && dist(p, q) > 700) continue; const o = cena.ponto(q.x, 128, q.y, w, h); if (!o || o.x < -60 || o.x > w + 60) continue; texto(q.nome, o.x, o.y - 6, rival ? "#FFB3A8" : "#CFE6FF", 13); if (rival) { caixa(c, o.x - 24, o.y - 1, 48, 6, 2, "#0c1226", 0); caixa(c, o.x - 23, o.y, 46 * q.vida / CONFIG.vida, 4, 1, "#FF5147", 0); } }
        olhar.dor = Math.max(0, olhar.dor - dt * 1.1); olhar.acerto = Math.max(0, olhar.acerto - dt * 3.5); const fraco = p.vida > 0 && p.vida <= 30 ? .28 + Math.sin(relogio3d * 5) * .08 : 0, verm = Math.max(olhar.dor * .75, fraco, p.vida <= 0 ? .35 : 0);
        if (verm > 0) { const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .32, w / 2, h / 2, Math.max(w, h) * .62); g.addColorStop(0, "rgba(120,4,10,0)"); g.addColorStop(1, `rgba(120,4,10,${verm})`); c.fillStyle = g; c.fillRect(0, 0, w, h); }
        /* de que lado veio o tiro */
        setas = p.vida > 0 ? setas.filter(s => (s.t -= dt) > 0) : []; for (const s of setas) { const a = giro(s.ang - olhar.yaw) - Math.PI / 2, R = Math.min(w, h) * .3; c.globalAlpha = Math.min(1, s.t); c.lineWidth = 9; c.lineCap = "round"; c.strokeStyle = "#D31C26"; c.beginPath(); c.arc(w / 2, h / 2, R, a - .22, a + .22); c.stroke(); c.globalAlpha = 1; }
        /* vida e proteção */
        const vx = 14, vy = 14 + topo, vl = w <= 760 ? 146 : 176, vq = Math.ceil(p.vida); caixa(c, vx, vy, vl, 22, 5, "#0c1226c0", 0); if (vq > 0) caixa(c, vx + 3, vy + 3, (vl - 6) * vq / 100, 16, 3, vq > 60 ? "#3BB273" : vq > 30 ? "#E8A317" : "#D7263D", 0); texto(`Vida ${vq}%`, vx + vl / 2, vy + 16, "#fff", 14, "center", 3);
        { let x = vx; const y = vy + 27, prot = (n, f) => { caixa(c, x, y, 24, 22, 5, n ? "#0c1226c0" : "#0c122660", 0); c.save(); c.translate(x + 12, y + 11); c.fillStyle = c.strokeStyle = n ? "#CFE6FF" : "#8791ad"; c.lineWidth = 1.8; f(); c.restore(); if (n) for (let i = 0; i < n; i++) { c.fillStyle = "#FFC21A"; c.fillRect(x + 4 + i * 4.4, y + 19, 3, 2); } x += 28; };
          prot(p.eq.capacete, () => { c.beginPath(); c.arc(0, 1.5, 7, Math.PI, 0); c.lineTo(7, 4); c.lineTo(-7, 4); c.fill(); }); prot(p.eq.colete, () => { c.beginPath(); for (const [i, j] of [[-6, -7], [-3, -7], [-2, -3], [2, -3], [3, -7], [6, -7], [6, 6], [-6, 6]]) c.lineTo(i, j); c.fill(); }); prot(p.eq.calca, () => { c.beginPath(); for (const [i, j] of [[-5, -7], [5, -7], [6, 6], [1.6, 6], [0, -2], [-1.6, 6], [-6, 6]]) c.lineTo(i, j); c.fill(); });
          const f = [p.pD || p.pE ? "Perna ferida" : "", p.bD || p.bE ? "Braço ferido" : ""].filter(Boolean).join(", "); if (f && p.vida > 0) texto(f, x + 2, y + 16, "#FFB3A8", 13, "left", 3); }
        /* radar: o que está na sua frente fica em cima. No time contra time, só mostra rival que você ou um aliado está vendo */
        const R = Math.min(44, h * .12), rx = 16 + R, ry = vy + 60 + R, al = 900, cy = Math.cos(olhar.yaw), sy = Math.sin(olhar.yaw), marca = (q, cor, s) => { const dx = q.x - p.x, dy = q.y - p.y, f = dx * cy + dy * sy, l = -dx * sy + dy * cy, d = Math.hypot(f, l), k = Math.min(1, al / (d || 1)) * R * .9 / al; c.beginPath(); c.arc(rx + l * k, ry - f * k, s, 0, 7); c.fillStyle = cor; c.fill(); };
        c.beginPath(); c.arc(rx, ry, R, 0, 7); c.fillStyle = "#0c1226b8"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#ffffffb0"; c.stroke(); c.beginPath(); c.moveTo(rx, ry); c.arc(rx, ry, R - 2, -Math.PI / 2 - .5, -Math.PI / 2 + .5); c.fillStyle = "#ffffff22"; c.fill();
        c.save(); c.beginPath(); c.arc(rx, ry, R - 1.5, 0, 7); c.clip(); c.fillStyle = "#6f7fa8"; const e1 = R * .9 / al; for (const b of BLOCOS) { if (b.x1 > p.x + al || b.x2 < p.x - al || b.y1 > p.y + al || b.y2 < p.y - al) continue; c.beginPath(); for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y1], [b.x2, b.y2], [b.x1, b.y2]]) { const dx = x - p.x, dy = y - p.y; c.lineTo(rx + (-dx * sy + dy * cy) * e1, ry - (dx * cy + dy * sy) * e1); } c.fill(); } c.restore();
        for (const o of premios) marca(o, "#FFC21A", 3); for (const o of robos) marca(o, "#FF5A5F", o.raio > 50 ? 5 : 3.5); const vistos = q => !pvp || q.lado === p.lado || vivos(p.lado).some(a => ve(a, q)); for (const q of gente) if (q !== p && q.vida > 0 && vistos(q)) marca(q, pvp && q.lado !== p.lado ? "#FF5A5F" : "#5BE08F", 3.6); c.beginPath(); c.moveTo(rx, ry - 6); c.lineTo(rx + 4.5, ry + 5); c.lineTo(rx - 4.5, ry + 5); c.fillStyle = "#fff"; c.fill();
        /* carteira */
        { const x = 26, y = ry + R + 18; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fillStyle = "#FFC21A"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = "#0c1226"; c.stroke(); texto(String(carteira.moedas), x + 14, y + 5.5, "#fff", 16, "left"); if ((subiu.t -= dt) > 0) { c.globalAlpha = Math.min(1, subiu.t * 2); texto(`+${subiu.n} moedas`, w / 2, h / 2 + 100 - (1.4 - subiu.t) * 8, "#FFE66B", 17); c.globalAlpha = 1; } }
        /* quem derrubou quem */
        { let y = h > w ? 246 : micAberto() ? 142 : 128; for (const b of baixas) { if ((b.t -= dt) <= 0 || p.vida <= 0) continue; c.globalAlpha = Math.min(1, b.t); const cor = l => l < 0 ? "#FFB3A8" : pvp ? l ? "#FFB36B" : "#8FC0FF" : "#CFE6FF", t = [[b.a, cor(b.ca)], [b.a ? b.cab ? " acertou a cabeça de " : " derrubou " : "", "#fff"], [b.v, cor(b.cv)], [b.a ? "" : " caiu", "#fff"]]; c.font = "800 13px Nunito,system-ui,sans-serif"; const L = t.reduce((s, [x]) => s + c.measureText(x).width, 0); let x = w - 14 - L; caixa(c, x - 7, y - 14, L + 14, 20, 4, b.eu ? "#5a1018d0" : "#0c1226a0", 0); for (const [s, k] of t) { c.textAlign = "left"; c.fillStyle = k; c.fillText(s, x, y); x += c.measureText(s).width; } y += 24; c.globalAlpha = 1; } while (baixas.length && baixas[0].t <= 0) baixas.shift(); }
        if (aviso && (aviso.t -= dt) <= 0) aviso = null; const grande = Math.min(w / 12, h / 7, 64);
        if (p.vida <= 0) { titulo(aviso ? aviso.x : "Você caiu", w / 2, h * .3, "#fff", Math.min(grande * .62, w / 32)); return texto(pvp ? `Você volta em ${Math.max(1, Math.ceil(CONFIG.volta - (p.morte ? p.morte.t : 0)))}` : "Você volta na próxima onda", w / 2, h * .3 + 30, "#FFE1B0", 17); }
        if (aviso) texto(aviso.x, w / 2, h * .5 + Math.min(120, h * .24), "#FF9C90", 17);
        /* munição: as balas que ainda estão na arma */
        { const a = ARMAS[p.arma], n = naArma(p), y = h - 18, cx = w / 2, poucas = a.tiros <= 12, passo = 11, L = poucas ? a.tiros * passo : 0; caixa(c, cx - 82, y - 38, 164, 48, 8, "#0c1226a8", 0); texto(a.nome + (p.arma !== p.base ? " (achada)" : ""), cx, y - 22, "#CFE6FF", 13, "center", 0);
          if (mao.rec > 0) { const k = 1 - mao.rec / mao.dura; caixa(c, cx - 66, y - 12, 132, 12, 4, "#ffffff30", 0); caixa(c, cx - 66, y - 12, 132 * k, 12, 4, "#FFC21A", 0); texto("Recarregando", cx, y - 2, "#fff", 12, "center", 3); }
          else if (poucas && a.tiros > 1) for (let i = 0; i < a.tiros; i++) { const x = cx - L / 2 + i * passo + 2; c.fillStyle = i < n ? "#D9A945" : "#ffffff2e"; c.fillRect(x, y - 8, 6, 10); c.fillStyle = i < n ? "#C77B45" : "#ffffff2e"; c.beginPath(); c.moveTo(x, y - 8); c.quadraticCurveTo(x + .4, y - 14, x + 3, y - 15); c.quadraticCurveTo(x + 5.6, y - 14, x + 6, y - 8); c.fill(); } else texto(`${n} / ${a.tiros}`, cx, y + 3, n > a.tiros * .25 ? "#fff" : "#FF9C90", 21, "center", 0);
          if (n <= 0 && mao.rec <= 0) texto("Sem bala", cx, y - 46, "#FF9C90", 16); else if (n <= a.tiros * .25 && mao.rec <= 0 && a.tiros > 5) texto("Recarregue", cx, y - 46, "#FFE1B0", 14); }
        /* mira */
        const mx = w / 2, my = h / 2, cor = olhar.alvo ? "#FF3B2E" : "#fff", px = Math.tan(olhar.abre) / Math.tan(cena.graus * .00873) * h / 2, fora = 1 - olhar.m;
        if (fora > .05) { const g = Math.max(4, px), L = 8; c.globalAlpha = fora; c.lineCap = "butt"; for (const [l, k] of [[4, "#0c1226b0"], [2, cor]]) { c.lineWidth = l; c.strokeStyle = k; c.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(mx + x * g, my + y * g); c.lineTo(mx + x * (g + L), my + y * (g + L)); } c.stroke(); } c.globalAlpha = 1; }
        if (olhar.m < .85 || !ARMAS[p.arma].luneta) { c.beginPath(); c.arc(mx, my, 1.7, 0, 7); c.fillStyle = olhar.m > .5 ? "#FF2A1C" : cor; c.fill(); }
        if (olhar.tapado) { c.lineWidth = 3; c.strokeStyle = "#FFC21A"; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(mx - 6, my - 6 * s); c.lineTo(mx + 6, my + 6 * s); } c.stroke(); texto("Parede na frente", mx, my + 40, "#FFE1B0", 13); } else if (olhar.alvo && pvp && !letreiros.length) texto(PARTES[olhar.alvo.parte], mx, my + 40 + px * fora * .4 + olhar.m * h * .15, olhar.alvo.parte <= 3 ? "#FF8A7A" : "#fff", 14);
        if (olhar.acerto > 0) { c.globalAlpha = Math.min(1, olhar.acerto * 1.6); const s = 7 + (1 - olhar.acerto) * 4; for (const [l, k] of [[5, "#0c1226a0"], [2.6, olhar.fatal ? "#FF3B2E" : "#fff"]]) { c.lineWidth = l; c.strokeStyle = k; c.beginPath(); for (const x of [-1, 1]) for (const y of [-1, 1]) { c.moveTo(mx + x * s, my + y * s); c.lineTo(mx + x * (s + 8), my + y * (s + 8)); } c.stroke(); } c.globalAlpha = 1; }
        const l = letreiros[0]; if (l) { if ((l.t -= dt) <= 0) letreiros.shift(); else { c.globalAlpha = Math.min(1, l.t * 3); if (l.grande) titulo(l.grande, mx, h * .27, "#FF4A3A", grande); texto(l.x, mx, my + 64, l.grande || /caiu/.test(l.x) ? "#FFE1B0" : "#fff", 17); c.globalAlpha = 1; } }
      }
    };
  }
  const eqMeu = () => juntarEq(carteira.eq.capacete, carteira.eq.colete, carteira.eq.calca);
  /* visão da luneta: tudo preto em volta, com as linhas da mira */
  function luneta(c, w, h) {
    const x = w / 2, y = h / 2, R = Math.min(w, h) * .46; c.fillStyle = "#000"; c.beginPath(); c.rect(0, 0, w, h); c.moveTo(x + R, y); c.arc(x, y, R, 0, Math.PI * 2, true); c.fill("evenodd"); const g = c.createRadialGradient(x, y, R * .72, x, y, R); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.85)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
    c.strokeStyle = "#0a0a0a"; c.lineCap = "butt"; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + i * 5, y + j * 5); c.lineTo(x + i * R, y + j * R); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(x + i * R * .55, y + j * R * .55); c.lineTo(x + i * R, y + j * R); c.stroke(); } c.lineWidth = 1.2; for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(x - 5, y + k * R * .09); c.lineTo(x + 5, y + k * R * .09); c.stroke(); } c.beginPath(); c.arc(x, y, 1.8, 0, 7); c.fillStyle = "#FF2A1C"; c.fill();
  }

  /* o jogo mudou para tiro entre soldados: na primeira vez, abre em time contra time (dá para voltar para os robôs de aço) */
  try { if (!localStorage.getItem("jogos.tiro.real")) { const g = JSON.parse(localStorage.getItem("jogos.tiro.config") || "{}"); localStorage.setItem("jogos.tiro.config", JSON.stringify({ ...g, modo: "times" })); localStorage.setItem("jogos.tiro.real", "1"); } } catch (e) { /* sem armazenamento: vale o padrão */ }
  window.jogo = Motor.criar({
    id: "tiro", nome: "Tiro", fundo: "#6F8FB0", tres: true, max: 5,
    ajustes: [{ id: "camera", nome: "Câmera", padrao: "olhos", itens: [["olhos", "Nos olhos"], ["atras", "Por trás"]] }, { id: "mira", nome: "Velocidade da mira", padrao: 5 }, { id: "zoom", nome: "Velocidade mirando de perto", padrao: 5 }, { id: "ajuda", nome: "Ajuda para mirar no celular", padrao: "leve", itens: [["nao", "Desligada"], ["leve", "Leve"], ["forte", "Forte"]] }, { id: "vertical", nome: "Subir e descer a mira", padrao: 0, itens: [[0, "Normal"], [1, "Invertido"]] }, { id: "sangue", nome: "Sangue", padrao: 1, itens: [[1, "Ligado"], [0, "Desligado"]] }],
    ajustar(v) { ajuste = { ...v }; if (cena) cena.sangue(!!ajuste.sangue); },
    preparar(arena) { cena = criarCena(arena, { ARMAS, ROBOS, ALTO }); },
    loja: (t, refazer) => vitrineDaLoja(t, cena, refazer),
    resumo: "Time contra time com armas de verdade. Mire com calma: cabeça e coração derrubam na hora. Ganhe moedas e compre armas, capacete, colete e calça na loja.",
    controles: {
      teclado: [["WASD", "andar"], ["Mouse", "mirar; botão esquerdo atira"], ["Botão direito", "segure para olhar pela mira"], ["R", "recarregar"], ["Setas e espaço", "mirar e atirar sem mouse"], ["P ou Esc", "pausar"]],
      toque: [["Círculo da esquerda", "andar"], ["Arrastar na tela", "mirar"], ["Mirar", "olhar pela mira da arma: o tiro sai mais certeiro"], ["Atirar", "um toque, um tiro. Nas automáticas, segure"], ["Recarregar", "põe balas na arma"]]
    },
    config: { mapa: "deserto", modo: "times", tamanho: 3, segundos: 180, meta: 20 },
    lados: c => c.modo === "times" ? LADOS.map(l => { const m = el("span", "bolinha"); m.style.background = l.cor; return { nome: l.nome, marca: m, vagas: c.tamanho }; }) : null,
    opcoes(c, mudar, { souDono }) {
      const d = el("div"); d.append(escolha("Modo", [["times", "Time contra time"], ["juntos", "Todos contra os robôs"]], c.modo, v => mudar("modo", v), souDono));
      const m = escolha("Mapa", MAPAS.map(m => [m.id, m.nome]), mapaDe(c.mapa).id, v => mudar("mapa", v), souDono); m.classList.add("mapas"); m.querySelectorAll(".op").forEach((b, i) => b.prepend(miniatura(MAPAS[i]))); d.append(m);
      if (c.modo === "times") d.append(escolha("Jogadores de cada lado", [1, 2, 3, 4, 5].map(n => [n, `${n} contra ${n}`]), c.tamanho, v => mudar("tamanho", v), souDono), escolha("Ganha quem derrubar primeiro", [[10, "10"], [20, "20"], [30, "30"]], c.meta, v => mudar("meta", v), souDono));
      return d;
    },
    partida,
    resultado(f, id, elenco) {
      const n = receberMoedas(id), moedas = n ? ` Você ganhou ${n} moedas.` : "";
      const lista = f.feitos.length > 1 ? " " + f.feitos.sort((a, b) => b[2] - a[2]).map(([, n, q]) => `${n}: ${q}`).join(", ") + "." : "";
      if (!f.pvp) return { titulo: "Fim de jogo", texto: `Chegou à onda ${f.onda} com ${f.pontos} pontos.` + (lista && " Robôs de cada um:" + lista) + moedas, pontos: f.pontos };
      const l = (elenco.find(e => e.id === id) || { lado: 0 }).lado, a = f.mortes[l], b = f.mortes[1 - l]; return { titulo: a > b ? "Vitória!" : a < b ? "Derrota" : "Empate", texto: `${LADOS[0].nome} ${f.mortes[0]} x ${f.mortes[1]} ${LADOS[1].nome}.` + (lista && " Derrubados:" + lista) + moedas, pontos: 0 };
    }
  });
  if (cena) cena.sangue(!!ajuste.sangue); document.getElementById("ja")?.remove();
}
