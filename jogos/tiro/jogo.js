/* Tiro em 3D, com a câmera atrás do jogador. Aqui ficam as regras; o desenho 3D está em cena.js. Modos: todos juntos contra robôs, ou time contra time.
   Para mudar armas ou robôs, mexa nas listas. */
import { criarCena } from "./cena.js";
import { MAPAS, mapaDe, miniatura, ALTO } from "./mapas.js";
import { ARMAS, carteira, ganhar, vitrineDaLoja } from "./loja.js";
{
  const CONFIG = { vidas: 5, velocidade: 330, intervaloEntreOndas: 2.5, chanceDePremio: .2, volta: 2.5, moedasPorRival: 25 };
  const ROBOS = [       // desdeOnda: em que onda começa a aparecer
    { nome: "Comum",  desdeOnda: 1, vida: 2, vel: 125, raio: 36, alt: 112, cor: "#D9203A", pontos: 10, moedas: 10 },
    { nome: "Veloz",  desdeOnda: 2, vida: 1, vel: 225, raio: 28, alt: 88, cor: "#FF8A1F", pontos: 15, moedas: 15 },
    { nome: "Tanque", desdeOnda: 4, vida: 9, vel: 80,  raio: 54, alt: 166, cor: "#23C26B", pontos: 40, moedas: 40 }
  ];
  const robosNaOnda = (onda, pessoas) => Math.round((4 + onda * 2) * (1 + (pessoas - 1) * .6));
  const LADOS = [{ nome: "Azul", cor: "#1B5FE0" }, { nome: "Laranja", cor: "#FF8A1F" }], CORES = ["#1B5FE0", "#23C26B", "#FF7AC8", "#FF8A1F", "#F3F6FF"];

  const { el, escolha, dist, limitar, sorteio, caixa, seguirAlvo } = Motor;
  const CANO = 66, ALTGENTE = 112;      // altura do cano da arma e das pessoas
  /* mapa em uso: B = limites, PNEUS = redondos, BLOCOS = paredes e caixas */
  let mapa, B, PNEUS, BLOCOS, PORTAS; const usarMapa = id => { mapa = mapaDe(id); B = mapa.B; PNEUS = mapa.pneus; BLOCOS = mapa.blocos; PORTAS = mapa.portas; };
  usarMapa("deserto"); let receberMoedas = () => 0;
  /* ajustes da mira: nível 5 é o normal; 1 vira 3 vezes mais devagar e 10 vira 4 vezes mais rápido */
  const forca = n => 2 ** ((n - 5) / 2.5), AJUDA = { nao: { freio: 1, puxa: 0 }, leve: { freio: .75, puxa: 2.2 }, forte: { freio: .5, puxa: 5 } }; let ajuste = { mira: 5, zoom: 5, ajuda: "leve", vertical: 0 };
  let cena = null; const olhar = { yaw: 0, pitch: -.1, alvo: false, dado: 0, dor: 0, acerto: 0 };
  /* trecho [entra, sai] de uma reta dentro de um bloco, ou null */
  const cruza = (b, x, y, ux, uy, m = 0) => {
    let a = -1e9, z = 1e9; for (const [o, u, p, q] of [[x, ux, b.x1 - m, b.x2 + m], [y, uy, b.y1 - m, b.y2 + m]]) { if (Math.abs(u) < 1e-9) { if (o < p || o > q) return null; continue; } const c = (p - o) / u, d = (q - o) / u; a = Math.max(a, Math.min(c, d)); z = Math.min(z, Math.max(c, d)); } return a < z && z > 0 ? [a, z] : null; };
  const caminhoLivre = (p, q, alt) => { const d = dist(p, q) || 1, ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, sobe = (alt - CANO) / d; for (let k = 40; k < d; k += 14) { const f = k / d, x = p.x + (q.x - p.x) * f, y = p.y + (q.y - p.y) * f; if (CANO + (alt - CANO) * f < ALTO && PNEUS.some(o => Math.hypot(o.x - x, o.y - y) < o.raio)) return false; }
    return !BLOCOS.some(b => { const t = cruza(b, p.x, p.y, ux, uy, 2); return t && t[0] < d && Math.min(CANO + sobe * Math.max(0, t[0]), CANO + sobe * Math.min(d, t[1])) < b.alt; }); };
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

  function partida(config, elenco, api) {
    usarMapa(config.mapa); if (cena) cena.montar(mapa); let ganhas = 0, moedasVistas = 0, subiu = { n: 0, t: 0 };
    const pvp = config.modo === "times", gente = [], mortes = [0, 0]; let balas = [], robos = [], premios = [], faiscas = [], fila = [], onda = 0, pontos = 0, pausaOnda = .8, relogio = 0, tempo = config.segundos, serie = 0;
    const novo = (id, nome, lado, robo) => gente.push({ i: gente.length, id, nome, lado, robo, raio: 32, ang: lado ? Math.PI : 0, inc: 0, tiros: 0, acertos: 0, x: 0, y: 0, vida: CONFIG.vidas, salvo: 1.5, recarga: 0, arma: 0, base: 0, temp: 0, armaT: 0, moedas: 0, passada: 0, mexe: false, volta: 0, feitos: 0, giro: 1, muda: 0, cor: pvp ? LADOS[lado].cor : CORES[gente.length % 5] });
    let relogio3d = 0, meu = null, vidaVista = 0, acertosVistos = 0;
    if (pvp) { for (const l of [0, 1]) { const h = elenco.filter(e => e.lado === l); h.forEach(e => novo(e.id, e.nome, l, false)); for (let i = h.length; i < config.tamanho; i++) novo("r" + l + i, "Robô " + (i + 1), l, true); } } else elenco.forEach(e => novo(e.id, e.nome, 0, false));
    const nascer = p => { const n = gente.filter(q => q.lado === p.lado).indexOf(p); const l = pvp ? mapa.nasce[p.lado] : mapa.juntos; [p.x, p.y] = l[n % l.length]; p.vida = CONFIG.vidas; p.salvo = 1.8; p.armaT = 0; p.arma = p.base; p.volta = 0; };
    gente.forEach(nascer);
    const vivos = l => gente.filter(p => p.vida > 0 && (l == null || p.lado === l)), estourar = (x, y, cor, n) => { for (let i = 0; i < n && faiscas.length < 160; i++) { const a = sorteio(0, 6.3), v = sorteio(80, 360); faiscas.push({ x, y, z: sorteio(40, 90), vz: sorteio(20, 260), vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: sorteio(.2, .5), cor }); } };
    const soltarPremio = (x, y) => premios.push({ s: ++serie, x, y, raio: 26, t: 10, a: Math.random() < .35 ? 0 : 1 + Math.random() * 2 | 0 });      // a 0 = coração
    const ferir = (p, dano = 1) => { p.vida = Math.max(0, p.vida - dano); p.salvo = pvp ? .12 : 1.4;  estourar(p.x, p.y, "#fff", 12); if (p.vida <= 0) { estourar(p.x, p.y, p.cor, 22); p.volta = CONFIG.volta; } };

    function atirar(p) {
      const a = ARMAS[p.arma]; p.recarga = a.intervalo; p.tiros = (p.tiros + 1) % 100;
      for (let i = 0; i < a.balas; i++) { const g = p.ang + (a.balas > 1 ? (i / (a.balas - 1) - .5) * a.abertura : sorteio(-.5, .5) * a.abertura); balas.push({ s: ++serie, de: p, x: p.x + Math.cos(g) * 40, y: p.y + Math.sin(g) * 40, z: CANO + Math.tan(p.inc) * 40, vz: Math.tan(p.inc) * a.vel, vx: Math.cos(g) * a.vel, vy: Math.sin(g) * a.vel, a: p.arma, raio: 8 }); }
    }
    function pensar(p, dt) {     // robô soldado do time contra time
      const alvo = perto(vivos(1 - p.lado), p); if ((p.muda -= dt) <= 0) { p.muda = sorteio(.7, 1.8); p.giro = Math.random() < .5 ? 1 : -1; p.erro = sorteio(-.16, .16); }
      if (!alvo) return { x: 0, y: 0, ang: p.ang, mirando: true, fogo: 0 };
      const d = dist(p, alvo), ux = (alvo.x - p.x) / d, uy = (alvo.y - p.y) / d, ve = livre(p, alvo);
      if (!ve && mapa.campo) { const [x, y] = rumo(p, alvo), a = Math.atan2(y, x), g = Math.atan2(Math.sin(a - p.ang), Math.cos(a - p.ang)); p.viu = .35; return { x: x * .8, y: y * .8, ang: p.ang + g * Math.min(1, dt * 8), mirando: true, fogo: 0 }; }
      p.viu = Math.max(0, (p.viu || 0) - dt); const f = !ve || d > 520 ? 1 : d < 300 ? -.8 : 0, [x, y] = contornar(p, ux * f - uy * p.giro * .8, uy * f + ux * p.giro * .8, p.giro);
      return { x: x * .8, y: y * .8, ang: Math.atan2(uy, ux) + (p.erro || 0), mirando: true, fogo: +(ve && !p.viu && d < 900 && Math.random() < .35) };      // leva um instante para reagir
    }
    function novaOnda() {
      onda++; for (const p of gente) if (p.vida <= 0 && !p.fora) nascer(p);
      fila = Array.from({ length: robosNaOnda(onda, gente.filter(p => !p.fora).length) }, () => { const t = ROBOS.filter(r => r.desdeOnda <= onda); return Math.random() * Math.random() * t.length | 0; }); relogio = 0; api.evento("onda", "Onda " + onda);
    }
    /* tiro que pegou em alguém: tira vida e, se derrubar, conta ponto e moeda para quem atirou */
    function acertar(b, q, dano) {
      if (q.vida <= 0 || (pvp && q.salvo > 0)) return; const de = b.de; de.acertos = (de.acertos + 1) % 100;
      if (pvp) { ferir(q, Math.min(3, dano)); if (q.vida <= 0) { mortes[de.lado]++; de.feitos++; de.moedas += CONFIG.moedasPorRival; api.evento("explode"); } return; }
      q.vida -= dano; q.pisca = .08; if (q.vida > 0) return; const r = ROBOS[q.t]; pontos += r.pontos; de.feitos++; de.moedas += r.moedas; api.evento("explode"); estourar(q.x, q.y, r.cor, 18); if (Math.random() < CONFIG.chanceDePremio) soltarPremio(q.x, q.y);
    }
    function explodir(b) { const a = ARMAS[b.a]; api.evento("explode"); estourar(b.x, b.y, a.cor, 34); estourar(b.x, b.y, "#FFE66B", 20); for (const q of pvp ? vivos(1 - b.de.lado) : [...robos]) { const d = dist(q, b) - q.raio; if (d < a.area && livre({ x: b.x - b.vx * .05, y: b.y - b.vy * .05 }, q, 0)) acertar(b, q, d < a.area * .5 ? a.dano : 2); } }
    const moverFaiscas = dt => { for (const f of faiscas) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vz -= 620 * dt; } faiscas = faiscas.filter(f => f.t > 0); };
    /* moedas novas vão para a carteira de quem joga neste aparelho */
    const contarMoedas = p => { if (!p || p.moedas === moedasVistas) return; const n = p.moedas - moedasVistas; moedasVistas = p.moedas; if (n <= 0 || !elenco.some(e => e.id === p.id)) return; ganhar(n); ganhas += n; subiu = { n: subiu.t > 0 ? subiu.n + n : n, t: 1.4 }; Som.tocar("moeda", .8); };
    receberMoedas = id => { contarMoedas(eu(id)); return ganhas; };
    const eu = id => gente.find(p => p.id === id), r = Math.round;

    return {
      mundo: { w: B.x2, h: B.y2 }, mapa, gente, mortes, get premios() { return premios; }, get moedas() { return ganhas; }, get robos() { return robos; }, get onda() { return onda; },
      passo(dt, ctl) {
        const inimigosDe = p => pvp ? vivos(1 - p.lado) : robos;
        for (const p of gente) {
          if (!p.robo && !ctl[p.id]) { if (pvp) p.robo = true; else { p.fora = true; p.vida = 0; } }       // saiu da sala
          if (p.vida <= 0) { if (pvp && (p.volta -= dt) <= 0) nascer(p); continue; }
          const c = p.robo ? pensar(p, dt) : ctl[p.id]; let fogo = c.fogo; p.x += c.x * CONFIG.velocidade * dt; p.y += c.y * CONFIG.velocidade * dt; tirarDosPneus(p); dentro(p);
          p.mexe = Math.hypot(c.x, c.y) > .1; if (p.mexe) p.passada += dt * 14; p.salvo = Math.max(0, p.salvo - dt); p.recarga -= dt; if (!p.robo) p.base = ARMAS[c.arma] ? c.arma : 0; p.armaT = Math.max(0, p.armaT - dt); p.arma = p.armaT > 0 ? p.temp : p.base;
          p.inc = limitar(c.inc || 0, -.9, .9); if (c.mirando) p.ang = c.ang; else if (p.mexe) p.ang = Math.atan2(c.y, c.x);
                    if (fogo && p.recarga <= 0) atirar(p);
        }
        for (let i = 0; i < gente.length; i++) for (let j = i + 1; j < gente.length; j++) { const a = gente[i], b = gente[j], d = dist(a, b) || 1; if (a.vida > 0 && b.vida > 0 && d < 60) { const f = (60 - d) / 2 / d, x = (a.x - b.x) * f, y = (a.y - b.y) * f; a.x += x; a.y += y; b.x -= x; b.y -= y; } }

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
            tirarDosPneus(o); dentro(o); for (const q of vivos()) if (q.salvo <= 0 && dist(o, q) < o.raio + q.raio + 2) ferir(q);
          }
        }

        for (const b of balas) {
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.z < 0 || b.z > 600 || b.x < B.x1 || b.x > B.x2 || b.y < B.y1 || b.y > B.y2 || (b.z < ALTO && PNEUS.some(p => dist(p, b) < p.raio)) || BLOCOS.some(q => b.z < q.alt && b.x > q.x1 && b.x < q.x2 && b.y > q.y1 && b.y < q.y2)) { b.fim = true; if (ARMAS[b.a].area) explodir(b); if (b.z < 600) estourar(b.x, b.y, ARMAS[b.a].cor, 3); continue; }
          const q = pvp ? vivos(1 - b.de.lado).find(q => b.z < ALTGENTE + 8 && dist(q, b) < q.raio + b.raio) : robos.find(o => o.vida > 0 && b.z < ROBOS[o.t].alt + 8 && dist(o, b) < o.raio + b.raio); if (!q) continue;
          b.fim = true; if (ARMAS[b.a].area) explodir(b); else acertar(b, q, ARMAS[b.a].dano);
        }
        for (const o of premios) { o.t -= dt; const p = vivos().find(p => dist(p, o) < p.raio + o.raio); if (!p) continue; o.t = 0; api.evento("premio"); if (o.a > p.base) { p.temp = o.a; p.armaT = ARMAS[o.a].dura; } else p.vida = Math.min(CONFIG.vidas, p.vida + 1); }
        balas = balas.filter(b => !b.fim); robos = robos.filter(o => o.vida > 0); premios = premios.filter(o => o.t > 0); moverFaiscas(dt);
        const feitos = gente.filter(p => !p.robo).map(p => [p.id, p.nome, p.feitos]);
        if (pvp ? tempo <= 0 || Math.max(...mortes) >= config.meta : !vivos().length) api.fim({ pvp, mortes: [...mortes], onda, pontos, feitos });
      },
      foto: () => [[r(tempo * 10), onda, pontos, mortes[0], mortes[1]], gente.map(p => [r(p.x), r(p.y), r(p.ang * 100), p.vida, +(p.salvo > 0), p.arma, +p.mexe, r(p.inc * 100), p.tiros, p.acertos, p.moedas]), balas.map(b => [b.s, r(b.x), r(b.y), r(b.vx), r(b.vy), b.a, r(b.z), r(b.vz)]), robos.map(o => [o.s, r(o.x), r(o.y), r(o.ang * 100), o.t, +(o.pisca > 0)]), premios.map(o => [o.s, r(o.x), r(o.y), o.a, r(o.t)])],
      aplicar([g, ps, bs, os, es]) {
        tempo = g[0] / 10; onda = g[1]; pontos = g[2]; mortes[0] = g[3]; mortes[1] = g[4];
        ps.forEach(([x, y, a, vida, salvo, arma, mexe, inc, tiros, acertos, moedas], i) => { const p = gente[i]; if (!p) return; if (vida < p.vida) estourar(p.x, p.y, vida ? "#fff" : p.cor, 14); if (p.vida <= 0 && vida > 0) { p.x = x; p.y = y; } if (p !== meu) { p.ang = a / 100; p.inc = inc / 100; } /* veio de outro aparelho: arma que não existe vira pistola, e moeda estragada não chega na carteira */ if (!ARMAS[arma]) arma = 0; if (!Number.isInteger(moedas) || moedas < p.moedas || moedas > 50000) moedas = p.moedas; Object.assign(p, { tx: x, ty: y, tiros, acertos, moedas, vida, arma, mexe: !!mexe, salvo: salvo ? p.salvo || 1 : 0 }); });
        const casar = (velhos, novos, f) => { const m = new Map(velhos.map(o => [o.s, o])); return novos.map(n => { const o = m.get(n[0]) || { s: n[0], x: n[1], y: n[2] }; f(o, n); o.tx = n[1]; o.ty = n[2]; return o; }); };
        balas = casar(balas, bs, (o, n) => { o.vx = n[3]; o.vy = n[4]; o.a = n[5]; if (o.z == null) o.z = n[6]; o.vz = n[7]; }); const antes = robos; robos = casar(robos, os, (o, n) => { o.ang = n[3] / 100; o.t = n[4]; o.raio = ROBOS[n[4]].raio; o.pisca = n[5]; });
        for (const o of antes) if (!robos.includes(o)) estourar(o.x, o.y, ROBOS[o.t].cor, 14); premios = casar(premios, es, (o, n) => { o.a = n[3]; o.t = n[4]; });
      },
      suavizar(dt, c, id) {        // quem entrou na sala: o próprio personagem anda na hora e vai sendo corrigido
        meu = eu(id); for (const p of gente) {
          if (p === meu && p.vida > 0 && c) { p.x += c.x * CONFIG.velocidade * dt; p.y += c.y * CONFIG.velocidade * dt; tirarDosPneus(p); dentro(p); if (p.tx != null) { const d = Math.hypot(p.tx - p.x, p.ty - p.y), k = d > 260 ? 1 : 1 - Math.exp(-(c.x || c.y ? 2 : 7) * dt); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; } p.ang = c.ang; p.inc = c.inc; } else seguirAlvo(p, dt); if (p.mexe) p.passada += dt * 14; if (p.salvo > 0) { p.salvo -= dt; if (p.salvo <= 0) p.salvo = 1; } } for (const o of robos) seguirAlvo(o, dt); for (const b of balas) { b.tx += b.vx * dt; b.ty += b.vy * dt; seguirAlvo(b, dt, 30); b.z += b.vz * dt; } moverFaiscas(dt); },
      camera(id, exato) { const p = eu(id) || gente[0]; if (exato || p.vida > 0) return p; return perto(vivos(p.lado), p) || p; },
      placar(id) { const s = Math.max(0, Math.ceil(tempo)), p = eu(id); return pvp ? `${LADOS[0].nome} ${mortes[0]} x ${mortes[1]} ${LADOS[1].nome}  |  ${s / 60 | 0}:${String(s % 60).padStart(2, "0")}` : `Onda ${Math.max(onda, 1)}  |  ${pontos} pontos` + (p && p.armaT > 0 ? `  |  ${ARMAS[p.arma].nome}` : ""); },
      girar(dx, dy, toque) {        // no dedo: devagar é preciso, rápido vira mais
        const solta = toque ? 1 + Math.min(1, Math.max(0, Math.hypot(dx, dy) - 5) / 25) : 1, k = (toque ? .0072 : .0027) * solta * forca(olhar.zoom ? ajuste.zoom : ajuste.mira) * (olhar.zoom ? .5 : 1) * (toque && olhar.alvo ? AJUDA[ajuste.ajuda].freio : 1);
        olhar.yaw += dx * k; olhar.pitch = limitar(olhar.pitch - dy * k * (toque ? .7 : 1) * (ajuste.vertical ? -1 : 1), -.8, .38);
      },
      /* transforma o controle da tela (frente, lado, fogo) em direção no chão e ângulo do tiro */
      controle(e, id, dt) {
        const p = eu(id); if (!p) return [0, 0, 0, 0, 0, 0]; olhar.zoom = e.zoom; if (olhar.de !== p) { olhar.de = p; olhar.yaw = p.ang; olhar.pitch = -.1; vidaVista = p.vida; acertosVistos = p.acertos; }
        const c = Math.cos(olhar.yaw), s = Math.sin(olhar.yaw), { o, d, perna } = cena.olho(p, olhar.yaw, olhar.pitch, e.zoom, dt, ARMAS[p.arma].zoom), h = Math.hypot(d.x, d.z) || 1e-6, ux = d.x / h, uy = d.z / h, sl = d.y / h;
        /* onde a mira toca: inimigo, pneus, muro ou chão (com uma folga para ajudar a acertar) */
        const min = perna * h + 10; let t = 2800, foi = null; if (sl < 0) t = Math.min(t, -o.y / sl);
        if (ux) t = Math.min(t, ((ux > 0 ? B.x2 : B.x1) - o.x) / ux); if (uy) t = Math.min(t, ((uy > 0 ? B.y2 : B.y1) - o.z) / uy);
        const toca = (q, raio, alt) => { const a = (q.x - o.x) * ux + (q.y - o.z) * uy, l = Math.abs(-(q.x - o.x) * uy + (q.y - o.z) * ux); if (l > raio) return 1e9; const k = a - Math.sqrt(raio * raio - l * l), y = o.y + sl * k; return k > min && y > -4 && y < alt ? k : 1e9; };
        for (const q of PNEUS) { const k = toca(q, q.raio, ALTO); if (k < t) t = k; }
        for (const b of BLOCOS) { const z = cruza(b, o.x, o.z, ux, uy); if (!z || z[1] < min) continue; const a = Math.max(z[0], min), y = o.y + sl * a; if (y < b.alt) t = Math.min(t, a); else if (sl < 0) { const k = (b.alt - o.y) / sl; if (k < z[1]) t = Math.min(t, k); } }
        const folga = e.toque ? 16 : 7, inimigos = pvp ? vivos(1 - p.lado).map(q => [q, ALTGENTE]) : robos.map(q => [q, ROBOS[q.t].alt]); for (const [q, alt] of inimigos) { const k = toca(q, q.raio + folga, alt + folga * 2); if (k < t) { t = k; foi = q; } }
        olhar.alvo = !!foi && caminhoLivre(p, foi, (pvp ? ALTGENTE : ROBOS[foi.t].alt) * .6); let ax = o.x + ux * t, ay = o.z + uy * t, az = o.y + sl * t; if (foi) { ax = foi.x; ay = foi.y; az = limitar(az, 14, (pvp ? ALTGENTE : ROBOS[foi.t].alt) - 8); }
        /* ajuda no celular: a mira escorrega devagar para o inimigo que está bem perto dela */
        if (e.toque && AJUDA[ajuste.ajuda].puxa && (e.fogo || e.girando)) { let m = null, md = .13; for (const [q, alt] of inimigos) { const a = Math.atan2(q.y - o.z, q.x - o.x), dif = Math.atan2(Math.sin(a - olhar.yaw), Math.cos(a - olhar.yaw)), dp = Math.atan2(alt * .6 - o.y, Math.hypot(q.x - o.x, q.y - o.z)) - olhar.pitch; if (Math.hypot(dif, dp) < md && livre(p, q)) { md = Math.hypot(dif, dp); m = [dif, dp]; } } if (m) { const k = 1 - Math.exp(-AJUDA[ajuste.ajuda].puxa * dt); olhar.yaw += m[0] * k; olhar.pitch += m[1] * k; } }
        const dd = Math.max(30, Math.hypot(ax - p.x, ay - p.y)), perto1 = dd < 90 && !foi, ang = perto1 ? olhar.yaw : Math.atan2(ay - p.y, ax - p.x), inc = perto1 ? olhar.pitch : Math.atan2(az - CANO, dd);
        return [+(c * -e.y - s * e.x).toFixed(2), +(s * -e.y + c * e.x).toFixed(2), +ang.toFixed(3), 1, +!!e.fogo, +limitar(inc, -.9, .9).toFixed(3), carteira.usa];
      },
      desenho(c, id, v, dt) {
        const p = eu(id), w = v.w, h = v.h, joga = v.estado === "jogando" || v.estado === "pausa"; relogio3d += dt; const foco = p && p.vida > 0 ? p : perto(vivos(p && p.lado), p || gente[0]) || p || gente[0];
        if (!joga) { const a = cena.vitrine(foco, relogio3d); if (v.estado !== "fim" && !v.sala) foco.ang = a; } else if (!p || p.vida <= 0) cena.olho(foco, foco.ang, -.08, false, dt); else cena.olho(p, olhar.yaw, olhar.pitch, olhar.zoom, dt, ARMAS[p.arma].zoom);
        cena.desenhar({ gente, robos, balas, premios, faiscas, pvp, foco, relogio: relogio3d, jogando: joga, chave: elenco }, id, w, h, dt);
        /* tiros: os seus soam altos e os dos outros, conforme a distância */
        for (const q of gente) { if (q.tiros !== q.ouvidos && q.ouvidos != null && joga) Som.tocar("tiro" + q.arma, q === p ? .8 : .45 * Math.max(0, 1 - dist(q, foco) / 1300) ** 1.5); q.ouvidos = q.tiros; }
        if (!joga || !p) return; contarMoedas(p);
        const topo = h > w ? 44 : 0; const coracao = (x, y, s, cor) => { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.7, y - s * .2, x - s * .8, y - s * 1.3, x, y - s * .4); c.bezierCurveTo(x + s * .8, y - s * 1.3, x + s * 1.7, y - s * .2, x, y + s); c.fillStyle = cor; c.fill(); c.lineWidth = 3; c.strokeStyle = "#14204A"; c.stroke(); };
        const texto = (t, x, y, cor, tam = 15) => { c.font = `800 ${tam}px Nunito,system-ui,sans-serif`; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 4; c.strokeStyle = "#14204A"; c.strokeText(t, x, y); c.fillStyle = cor; c.fillText(t, x, y); };
        for (const q of gente) { if (q === p || q.vida <= 0 || (pvp && q.lado !== p.lado && !livre(p, q))) continue; const o = cena.ponto(q.x, 136, q.y, w, h); if (!o || o.x < -60 || o.x > w + 60) continue; const rival = pvp && q.lado !== p.lado; texto(q.nome, o.x, o.y - 6, rival ? "#FFB3B3" : "#fff"); caixa(c, o.x - 24, o.y, 48, 7, 3, "#14204A", 0); caixa(c, o.x - 22, o.y + 1.5, 44 * q.vida / CONFIG.vidas, 4, 2, rival ? "#FF6B6B" : "#5BE08F", 0); }
        if (p.vida < vidaVista) { olhar.dor = 1; Som.tocar("dano"); } if (p.vida > 0 && vidaVista <= 0) { if (pvp) olhar.yaw = p.lado ? Math.PI : 0; olhar.pitch = -.1; } vidaVista = p.vida; if (p.acertos !== acertosVistos) { acertosVistos = p.acertos; olhar.acerto = 1; Som.tocar("acerto", .7); } olhar.dor = Math.max(0, olhar.dor - dt * 1.8); olhar.acerto = Math.max(0, olhar.acerto - dt * 5);
        if (olhar.dor > 0) { const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .65); g.addColorStop(0, "#e8283f00"); g.addColorStop(1, `rgba(232,40,63,${olhar.dor * .65})`); c.fillStyle = g; c.fillRect(0, 0, w, h); }
        for (let i = 0; i < CONFIG.vidas; i++) coracao(28 + i * 30, 30 + topo, 10, i < p.vida ? "#E8283F" : "#8E9AC8");
        /* radar: o que está na sua frente fica em cima */
        const R = Math.min(48, h * .13), rx = 22 + R, ry = 58 + R + topo * 1.5, al = 900, cy = Math.cos(olhar.yaw), sy = Math.sin(olhar.yaw), marca = (q, cor, s) => { const dx = q.x - p.x, dy = q.y - p.y, f = dx * cy + dy * sy, l = -dx * sy + dy * cy, d = Math.hypot(f, l), k = Math.min(1, al / (d || 1)) * R * .9 / al; c.beginPath(); c.arc(rx + l * k, ry - f * k, s, 0, 7); c.fillStyle = cor; c.fill(); };
        c.beginPath(); c.arc(rx, ry, R, 0, 7); c.fillStyle = "#14204ab8"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#fff"; c.stroke(); c.beginPath(); c.moveTo(rx, ry); c.arc(rx, ry, R - 2, -Math.PI / 2 - .6, -Math.PI / 2 + .6); c.fillStyle = "#ffffff2e"; c.fill();
        /* paredes no radar */
        c.save(); c.beginPath(); c.arc(rx, ry, R - 1.5, 0, 7); c.clip(); c.fillStyle = "#7f94d8"; const e1 = R * .9 / al; for (const b of BLOCOS) { if (b.x1 > p.x + al || b.x2 < p.x - al || b.y1 > p.y + al || b.y2 < p.y - al) continue; c.beginPath(); for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y1], [b.x2, b.y2], [b.x1, b.y2]]) { const dx = x - p.x, dy = y - p.y; c.lineTo(rx + (-dx * sy + dy * cy) * e1, ry - (dx * cy + dy * sy) * e1); } c.fill(); } c.restore();
        /* carteira */
        { const x = 30, y = ry + R + 22; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fillStyle = "#FFC21A"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#14204A"; c.stroke(); c.font = "800 17px Nunito,system-ui,sans-serif"; const t = String(carteira.moedas), l = c.measureText(t).width / 2; texto(t, x + 16 + l, y + 6, "#fff", 17); if ((subiu.t -= dt) > 0) { c.globalAlpha = Math.min(1, subiu.t * 2); texto(`+${subiu.n} moedas`, w / 2, h / 2 + 64 - (1.4 - subiu.t) * 14, "#FFE66B", 20); c.globalAlpha = 1; } }
        /* no time contra time, o radar só mostra rival que você ou um aliado está vendo */
        for (const o of premios) marca(o, "#FFC21A", 3); for (const o of robos) marca(o, "#FF5A5F", o.raio > 50 ? 5 : 3.5); const vistos = q => !pvp || q.lado === p.lado || vivos(p.lado).some(a => livre(a, q)); for (const q of gente) if (q !== p && q.vida > 0 && vistos(q)) marca(q, pvp && q.lado !== p.lado ? "#FF5A5F" : "#5BE08F", 4); c.beginPath(); c.moveTo(rx, ry - 6); c.lineTo(rx + 5, ry + 5); c.lineTo(rx - 5, ry + 5); c.fillStyle = "#fff"; c.fill();
        if (p.vida <= 0) return texto(pvp ? "Você volta já já" : "Você volta na próxima onda", w / 2, h * .3, "#fff", 22);
        /* mira */
        const mx = w / 2, my = h / 2, abre = (olhar.zoom ? 5 : 9) + (p.mexe ? 3 : 0), cor = olhar.alvo ? "#FF3B4E" : "#fff"; for (const [l, k] of [[7, "#14204A"], [3.5, cor]]) { c.lineWidth = l; c.strokeStyle = k; c.lineCap = "round"; c.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(mx + x * abre, my + y * abre); c.lineTo(mx + x * (abre + 9), my + y * (abre + 9)); } c.stroke(); } c.beginPath(); c.arc(mx, my, 2.6, 0, 7); c.fillStyle = cor; c.fill();
        if (olhar.alvo) { c.lineWidth = 3; c.strokeStyle = cor; c.beginPath(); c.arc(mx, my, abre + 14, 0, 7); c.stroke(); }
        if (olhar.acerto > 0) { c.globalAlpha = olhar.acerto; for (const [l, k] of [[7, "#14204A"], [4, "#FFE66B"]]) { c.lineWidth = l; c.strokeStyle = k; c.beginPath(); for (const x of [-1, 1]) for (const y of [-1, 1]) { c.moveTo(mx + x * 8, my + y * 8); c.lineTo(mx + x * 18, my + y * 18); } c.stroke(); } c.globalAlpha = 1; }
      }
    };
  }

  window.jogo = Motor.criar({
    id: "tiro", nome: "Tiro", fundo: "#1E8CF0", tres: true, max: 5,
    ajustes: [{ id: "mira", nome: "Velocidade da mira", padrao: 5 }, { id: "zoom", nome: "Velocidade com zoom", padrao: 5 }, { id: "ajuda", nome: "Ajuda para mirar no celular", padrao: "leve", itens: [["nao", "Desligada"], ["leve", "Leve"], ["forte", "Forte"]] }, { id: "vertical", nome: "Subir e descer a mira", padrao: 0, itens: [[0, "Normal"], [1, "Invertido"]] }],
    ajustar(v) { ajuste = { ...v }; },
    preparar(arena) { cena = criarCena(arena, { ARMAS, ROBOS, ALTO }); },
    loja: (t, refazer) => vitrineDaLoja(t, cena, refazer),
    resumo: "Enfrente ondas de robôs ou jogue time contra time. Ganhe moedas e compre armas novas na loja.",
    controles: {
      teclado: [["WASD", "andar"], ["Mouse", "virar e mirar; botão esquerdo atira"], ["Botão direito", "aproximar a mira"], ["Setas e espaço", "virar e atirar sem mouse"], ["P ou Esc", "pausar"]],
      toque: [["Círculo da esquerda", "andar"], ["Arrastar na tela", "virar e mirar"], ["Atirar", "segure e arraste para mirar atirando"], ["Zoom", "aproxima a mira"]]
    },
    config: { mapa: "deserto", modo: "juntos", tamanho: 3, segundos: 180, meta: 20 },
    lados: c => c.modo === "times" ? LADOS.map(l => { const m = el("span", "bolinha"); m.style.background = l.cor; return { nome: l.nome, marca: m, vagas: c.tamanho }; }) : null,
    opcoes(c, mudar, { souDono }) {
      const d = el("div"); d.append(escolha("Modo", [["juntos", "Todos contra os robôs"], ["times", "Time contra time"]], c.modo, v => mudar("modo", v), souDono));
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
  document.getElementById("ja")?.remove();
}
