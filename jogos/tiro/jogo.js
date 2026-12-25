/* Tiro: arena vista de cima. Modos: todos juntos contra robôs, ou time contra time.
   Para criar armas ou robôs, acrescente linhas nas listas. */
{
  const CONFIG = { vidas: 5, velocidade: 330, intervaloEntreOndas: 2.5, chanceDePremio: .2, volta: 2.5 };
  const ARMAS = [       // intervalo entre tiros (s), balas por tiro, abertura (radianos), dano, velocidade, duração (s)
    { nome: "Pistola",       intervalo: .24, balas: 1, abertura: 0,   dano: 1, vel: 950,  dura: Infinity, cor: "#FFC21A" },
    { nome: "Metralhadora",  intervalo: .09, balas: 1, abertura: .14, dano: 1, vel: 1050, dura: 9,        cor: "#37E0FF" },
    { nome: "Espalha-tiros", intervalo: .42, balas: 5, abertura: .5,  dano: 1, vel: 880,  dura: 10,       cor: "#FF7AC8" }
  ];
  const ROBOS = [       // desdeOnda: em que onda começa a aparecer
    { nome: "Comum",  desdeOnda: 1, vida: 2, vel: 125, raio: 36, cor: "#D9203A", pontos: 10 },
    { nome: "Veloz",  desdeOnda: 2, vida: 1, vel: 225, raio: 28, cor: "#FF8A1F", pontos: 15 },
    { nome: "Tanque", desdeOnda: 4, vida: 9, vel: 80,  raio: 54, cor: "#23C26B", pontos: 40 }
  ];
  const robosNaOnda = (onda, pessoas) => Math.round((4 + onda * 2) * (1 + (pessoas - 1) * .6));
  const LADOS = [{ nome: "Azul", cor: "#1B5FE0" }, { nome: "Laranja", cor: "#FF8A1F" }], CORES = ["#1B5FE0", "#23C26B", "#FF7AC8", "#FF8A1F", "#F3F6FF"];

  const { el, escolha, dist, limitar, sorteio, bola: circulo, caixa, sombra, nome: escrever, fundoPronto, seguirAlvo } = Motor;
  const M = { w: 2300, h: 1380 }, B = { x1: 70, x2: 2230, y1: 100, y2: 1310 }, CX = 1150, CY = 705, PORTAS = [[CX, B.y1], [CX, B.y2], [B.x1, CY], [B.x2, CY]];
  const PNEUS = [[480, 400], [1820, 400], [480, 1010], [1820, 1010], [CX, CY], [820, CY], [1480, CY], [CX, 380], [CX, 1030]].map(([x, y]) => ({ x, y, raio: 62 }));
  let fundo = null;
  const chao = () => fundo = fundo || fundoPronto(M.w, M.h, c => {
    c.fillStyle = "#2B1F7A"; c.fillRect(0, 0, M.w, M.h); const k = 108, q = (B.y2 - B.y1) / 11;
    for (let x = 0; x < 20; x++) for (let y = 0; y < 11; y++) { c.fillStyle = (x + y) % 2 ? "#8F7BFF" : "#8570FA"; c.fillRect(B.x1 + x * k, B.y1 + y * q, k, q + 1); }
    c.lineWidth = 16; c.strokeStyle = "#14204A"; c.strokeRect(B.x1 - 8, B.y1 - 8, B.x2 - B.x1 + 16, B.y2 - B.y1 + 16);
    for (const [x, y] of PORTAS) { const v = x === CX; c.fillStyle = "#14204A"; v ? c.fillRect(x - 80, y - 22, 160, 44) : c.fillRect(x - 22, y - 80, 44, 160); c.fillStyle = "#FFC21A"; for (let i = 0; i < 5; i++) v ? c.fillRect(x - 72 + i * 32, y - 14, 16, 28) : c.fillRect(x - 14, y - 72 + i * 32, 28, 16); }
    PNEUS.forEach((p, i) => { sombra(c, p.x + 6, p.y + 8, p.raio + 2); circulo(c, p.x, p.y, p.raio, i % 2 ? "#F3F6FF" : "#D9203A", 7); circulo(c, p.x, p.y, 43, "#2A3566", 7); circulo(c, p.x, p.y, 21, "#8570FA", 6); });
  });
  const tirarDosPneus = o => { for (const p of PNEUS) { const d = dist(o, p) || 1, r = p.raio + o.raio; if (d < r) { o.x = p.x + (o.x - p.x) / d * r; o.y = p.y + (o.y - p.y) / d * r; } } };
  const dentro = o => { o.x = limitar(o.x, B.x1 + o.raio, B.x2 - o.raio); o.y = limitar(o.y, B.y1 + o.raio, B.y2 - o.raio); };
  const livre = (a, b) => { const d = dist(a, b) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; return !PNEUS.some(p => { const t = (p.x - a.x) * ux + (p.y - a.y) * uy; return t > 0 && t < d && Math.hypot(a.x + ux * t - p.x, a.y + uy * t - p.y) < p.raio + 6; }); };
  const contornar = (o, x, y, giro) => { for (const p of PNEUS) { const k = dist(o, p) || 1; if (k < p.raio + o.raio + 28 && (p.x - o.x) * x + (p.y - o.y) * y > 0) { x += -(o.y - p.y) / k * giro * 1.4; y += (o.x - p.x) / k * giro * 1.4; } } const n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
  const perto = (l, o) => l.reduce((a, b) => !a || dist(b, o) < dist(a, o) ? b : a, null);

  function partida(config, elenco, api) {
    const pvp = config.modo === "times", gente = [], mortes = [0, 0]; let balas = [], robos = [], premios = [], faiscas = [], fila = [], onda = 0, pontos = 0, pausaOnda = .8, relogio = 0, tempo = config.segundos, serie = 0;
    const novo = (id, nome, lado, robo) => gente.push({ i: gente.length, id, nome, lado, robo, raio: 32, ang: lado ? Math.PI : 0, x: 0, y: 0, vida: CONFIG.vidas, salvo: 1.5, recarga: 0, arma: 0, armaT: 0, passada: 0, mexe: false, volta: 0, feitos: 0, giro: 1, muda: 0, cor: pvp ? LADOS[lado].cor : CORES[gente.length % 5] });
    if (pvp) { for (const l of [0, 1]) { const h = elenco.filter(e => e.lado === l); h.forEach(e => novo(e.id, e.nome, l, false)); for (let i = h.length; i < config.tamanho; i++) novo("r" + l + i, "Robô " + (i + 1), l, true); } } else elenco.forEach(e => novo(e.id, e.nome, 0, false));
    const nascer = p => { const n = gente.filter(q => q.lado === p.lado).indexOf(p); if (pvp) { p.x = p.lado ? B.x2 - 130 : B.x1 + 130; p.y = CY - 260 + n * 130; } else { p.x = CX - 200 + n * 100; p.y = 560; } p.vida = CONFIG.vidas; p.salvo = 1.8; p.arma = 0; p.volta = 0; };
    gente.forEach(nascer);
    const vivos = l => gente.filter(p => p.vida > 0 && (l == null || p.lado === l)), estourar = (x, y, cor, n) => { for (let i = 0; i < n && faiscas.length < 160; i++) { const a = sorteio(0, 6.3), v = sorteio(80, 360); faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: sorteio(.2, .5), cor }); } };
    const soltarPremio = (x, y) => premios.push({ s: ++serie, x, y, raio: 26, t: 10, a: Math.random() < .3 ? 0 : 1 + Math.random() * (ARMAS.length - 1) | 0 });      // a 0 = coração
    const ferir = p => { p.vida--; p.salvo = pvp ? .12 : 1.4; api.evento("dano"); estourar(p.x, p.y, "#fff", 12); if (p.vida <= 0) { estourar(p.x, p.y, p.cor, 22); p.volta = CONFIG.volta; } };

    function atirar(p) {
      const a = ARMAS[p.arma]; p.recarga = a.intervalo; api.evento("tiro");
      for (let i = 0; i < a.balas; i++) { const g = p.ang + (a.balas > 1 ? (i / (a.balas - 1) - .5) * a.abertura : sorteio(-.5, .5) * a.abertura); balas.push({ s: ++serie, de: p, x: p.x + Math.cos(g) * 62, y: p.y + Math.sin(g) * 62, vx: Math.cos(g) * a.vel, vy: Math.sin(g) * a.vel, a: p.arma, raio: 8 }); }
    }
    function pensar(p, dt) {     // robô soldado do time contra time
      const alvo = perto(vivos(1 - p.lado), p); if ((p.muda -= dt) <= 0) { p.muda = sorteio(.7, 1.8); p.giro = Math.random() < .5 ? 1 : -1; p.erro = sorteio(-.16, .16); }
      if (!alvo) return { x: 0, y: 0, ang: p.ang, mirando: true, fogo: 0 };
      const d = dist(p, alvo), ux = (alvo.x - p.x) / d, uy = (alvo.y - p.y) / d, ve = livre(p, alvo), f = !ve || d > 520 ? 1 : d < 300 ? -.8 : 0; let [x, y] = contornar(p, ux * f - uy * p.giro * .8, uy * f + ux * p.giro * .8, p.giro);
      return { x: x * .8, y: y * .8, ang: Math.atan2(uy, ux) + (p.erro || 0), mirando: true, fogo: +(ve && d < 760 && Math.random() < .35) };
    }
    function novaOnda() {
      onda++; for (const p of gente) if (p.vida <= 0 && !p.fora) nascer(p);
      fila = Array.from({ length: robosNaOnda(onda, gente.filter(p => !p.fora).length) }, () => { const t = ROBOS.filter(r => r.desdeOnda <= onda); return Math.random() * Math.random() * t.length | 0; }); relogio = 0; api.evento("premio", "Onda " + onda);
    }
    const moverFaiscas = dt => { for (const f of faiscas) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; } faiscas = faiscas.filter(f => f.t > 0); };
    const eu = id => gente.find(p => p.id === id), r = Math.round;

    return {
      mundo: M, gente, mortes, get robos() { return robos; }, get onda() { return onda; },
      passo(dt, ctl) {
        const inimigosDe = p => pvp ? vivos(1 - p.lado) : robos;
        for (const p of gente) {
          if (!p.robo && !ctl[p.id]) { if (pvp) p.robo = true; else { p.fora = true; p.vida = 0; } }       // saiu da sala
          if (p.vida <= 0) { if (pvp && (p.volta -= dt) <= 0) nascer(p); continue; }
          const c = p.robo ? pensar(p, dt) : ctl[p.id]; let fogo = c.fogo; p.x += c.x * CONFIG.velocidade * dt; p.y += c.y * CONFIG.velocidade * dt; tirarDosPneus(p); dentro(p);
          p.mexe = Math.hypot(c.x, c.y) > .1; if (p.mexe) p.passada += dt * 14; p.salvo = Math.max(0, p.salvo - dt); p.recarga -= dt; if (p.arma && (p.armaT -= dt) <= 0) p.arma = 0;
          if (c.mirando) p.ang = c.ang; else if (p.mexe) p.ang = Math.atan2(c.y, c.x);
          if (fogo === 2) { const a = perto(inimigosDe(p), p); if (a) p.ang = Math.atan2(a.y - p.y, a.x - p.x); }
          if (fogo && p.recarga <= 0) atirar(p);
        }
        for (let i = 0; i < gente.length; i++) for (let j = i + 1; j < gente.length; j++) { const a = gente[i], b = gente[j], d = dist(a, b) || 1; if (a.vida > 0 && b.vida > 0 && d < 60) { const f = (60 - d) / 2 / d, x = (a.x - b.x) * f, y = (a.y - b.y) * f; a.x += x; a.y += y; b.x -= x; b.y -= y; } }

        if (pvp) { tempo -= dt; if ((relogio -= dt) <= 0) { relogio = 7; if (premios.length < 4) { const o = { x: sorteio(400, 1900), y: sorteio(250, 1160), raio: 30 }; tirarDosPneus(o); soltarPremio(o.x, o.y); } } }
        else {
          if (!fila.length && !robos.length && (pausaOnda -= dt) <= 0) { novaOnda(); pausaOnda = CONFIG.intervaloEntreOndas; }
          if (fila.length && (relogio -= dt) <= 0) {
            relogio = Math.max(.3, 1.1 - onda * .06) / (1 + (gente.length - 1) * .3); const t = fila.pop(), v = vivos(), l = PORTAS.filter(([x, y]) => !v.some(p => Math.hypot(x - p.x, y - p.y) < 280)), [x, y] = (l.length ? l : PORTAS)[Math.random() * (l.length || 4) | 0];
            robos.push({ s: ++serie, t, x, y, raio: ROBOS[t].raio, vida: ROBOS[t].vida, pisca: 0, giro: Math.random() < .5 ? 1 : -1, ang: 0 });
          }
          for (const o of robos) {
            const p = perto(vivos(), o); if (!p) break; const d = dist(o, p) || 1; o.ang = Math.atan2(p.y - o.y, p.x - o.x); o.pisca -= dt; const [x, y] = contornar(o, (p.x - o.x) / d, (p.y - o.y) / d, o.giro), v = ROBOS[o.t].vel; o.x += x * v * dt; o.y += y * v * dt;
            for (const q of robos) if (q !== o) { const k = dist(o, q) || 1, s = o.raio + q.raio; if (k < s) { o.x += (o.x - q.x) / k * (s - k) * .5; o.y += (o.y - q.y) / k * (s - k) * .5; } }
            tirarDosPneus(o); dentro(o); for (const q of vivos()) if (q.salvo <= 0 && dist(o, q) < o.raio + q.raio + 2) ferir(q);
          }
        }

        for (const b of balas) {
          b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < B.x1 || b.x > B.x2 || b.y < B.y1 || b.y > B.y2 || PNEUS.some(p => dist(p, b) < p.raio)) { b.fim = true; estourar(b.x, b.y, ARMAS[b.a].cor, 3); continue; }
          if (pvp) { const q = vivos(1 - b.de.lado).find(q => dist(q, b) < q.raio + b.raio); if (!q) continue; b.fim = true; if (q.salvo > 0) continue; ferir(q); if (q.vida <= 0) { mortes[b.de.lado]++; b.de.feitos++; api.evento("explode"); } continue; }
          const o = robos.find(o => o.vida > 0 && dist(o, b) < o.raio + b.raio); if (!o) continue; b.fim = true; o.vida -= ARMAS[b.a].dano; o.pisca = .08; api.evento("acerto");
          if (o.vida <= 0) { pontos += ROBOS[o.t].pontos; b.de.feitos++; api.evento("explode"); estourar(o.x, o.y, ROBOS[o.t].cor, 18); if (Math.random() < CONFIG.chanceDePremio) soltarPremio(o.x, o.y); }
        }
        for (const o of premios) { o.t -= dt; const p = vivos().find(p => dist(p, o) < p.raio + o.raio); if (!p) continue; o.t = 0; api.evento("premio"); if (o.a) { p.arma = o.a; p.armaT = ARMAS[o.a].dura; } else p.vida = Math.min(CONFIG.vidas, p.vida + 1); }
        balas = balas.filter(b => !b.fim); robos = robos.filter(o => o.vida > 0); premios = premios.filter(o => o.t > 0); moverFaiscas(dt);
        const feitos = gente.filter(p => !p.robo).map(p => [p.id, p.nome, p.feitos]);
        if (pvp ? tempo <= 0 || Math.max(...mortes) >= config.meta : !vivos().length) api.fim({ pvp, mortes: [...mortes], onda, pontos, feitos });
      },
      foto: () => [[r(tempo * 10), onda, pontos, mortes[0], mortes[1]], gente.map(p => [r(p.x), r(p.y), r(p.ang * 100), p.vida, +(p.salvo > 0), p.arma, +p.mexe]), balas.map(b => [b.s, r(b.x), r(b.y), r(b.vx), r(b.vy), b.a]), robos.map(o => [o.s, r(o.x), r(o.y), r(o.ang * 100), o.t, +(o.pisca > 0)]), premios.map(o => [o.s, r(o.x), r(o.y), o.a, r(o.t)])],
      aplicar([g, ps, bs, os, es]) {
        tempo = g[0] / 10; onda = g[1]; pontos = g[2]; mortes[0] = g[3]; mortes[1] = g[4];
        ps.forEach(([x, y, a, vida, salvo, arma, mexe], i) => { const p = gente[i]; if (!p) return; if (vida < p.vida) estourar(p.x, p.y, vida ? "#fff" : p.cor, 14); if (p.vida <= 0 && vida > 0) { p.x = x; p.y = y; } Object.assign(p, { tx: x, ty: y, ang: a / 100, vida, arma, mexe: !!mexe, salvo: salvo ? p.salvo || 1 : 0 }); });
        const casar = (velhos, novos, f) => { const m = new Map(velhos.map(o => [o.s, o])); return novos.map(n => { const o = m.get(n[0]) || { s: n[0], x: n[1], y: n[2] }; f(o, n); o.tx = n[1]; o.ty = n[2]; return o; }); };
        balas = casar(balas, bs, (o, n) => { o.vx = n[3]; o.vy = n[4]; o.a = n[5]; }); const antes = robos; robos = casar(robos, os, (o, n) => { o.ang = n[3] / 100; o.t = n[4]; o.raio = ROBOS[n[4]].raio; o.pisca = n[5]; });
        for (const o of antes) if (!robos.includes(o)) estourar(o.x, o.y, ROBOS[o.t].cor, 14); premios = casar(premios, es, (o, n) => { o.a = n[3]; o.t = n[4]; });
      },
      suavizar(dt) { for (const p of gente) { seguirAlvo(p, dt); if (p.mexe) p.passada += dt * 14; if (p.salvo > 0) { p.salvo -= dt; if (p.salvo <= 0) p.salvo = 1; } } for (const o of robos) seguirAlvo(o, dt); for (const b of balas) { b.tx += b.vx * dt; b.ty += b.vy * dt; seguirAlvo(b, dt, 30); } moverFaiscas(dt); },
      camera(id, exato) { const p = eu(id) || gente[0]; if (exato || p.vida > 0) return p; return perto(vivos(p.lado), p) || p; },
      placar(id) { const s = Math.max(0, Math.ceil(tempo)), p = eu(id); return pvp ? `${LADOS[0].nome} ${mortes[0]} x ${mortes[1]} ${LADOS[1].nome}  |  ${s / 60 | 0}:${String(s % 60).padStart(2, "0")}` : `Onda ${Math.max(onda, 1)}  |  ${pontos} pontos` + (p && p.arma ? `  |  ${ARMAS[p.arma].nome}` : ""); },
      desenho(c, id, v) {
        const coracao = (x, y, s, cor) => { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.7, y - s * .2, x - s * .8, y - s * 1.3, x, y - s * .4); c.bezierCurveTo(x + s * .8, y - s * 1.3, x + s * 1.7, y - s * .2, x, y + s); c.fillStyle = cor; c.fill(); c.lineWidth = 4; c.strokeStyle = "#14204A"; c.stroke(); };
        c.drawImage(chao(), 0, 0);
        for (const o of premios) if (o.t > 2 || performance.now() % 300 > 120) { sombra(c, o.x, o.y, 26); circulo(c, o.x, o.y, 26, "#fff"); if (o.a) { caixa(c, o.x - 14, o.y - 8, 28, 9, 3, ARMAS[o.a].cor, 3); caixa(c, o.x - 11, o.y, 9, 13, 2, ARMAS[o.a].cor, 3); } else coracao(o.x, o.y, 13, "#D9203A"); }
        for (const b of balas) { c.beginPath(); c.moveTo(b.x - b.vx * .025, b.y - b.vy * .025); c.lineTo(b.x, b.y); c.lineCap = "round"; c.lineWidth = 18; c.strokeStyle = "#14204A"; c.stroke(); c.lineWidth = 10; c.strokeStyle = ARMAS[b.a].cor; c.stroke(); }
        for (const o of robos) {
          const s = o.raio, t = ROBOS[o.t]; sombra(c, o.x, o.y, s); c.save(); c.translate(o.x, o.y); c.rotate(o.ang); caixa(c, -s * .8, -s * 1.15, s * 1.6, s * .4, 5, "#2A3566", 4); caixa(c, -s * .8, s * .75, s * 1.6, s * .4, 5, "#2A3566", 4);
          caixa(c, -s, -s * .85, s * 2, s * 1.7, s * .4, o.pisca > 0 ? "#fff" : t.cor); caixa(c, s * .15, -s * .6, s * .55, s * 1.2, s * .2, "#14204A", 0); for (const y of [-.3, .3]) circulo(c, s * .45, y * s, s * .16, "#FFE66B", 0); circulo(c, -s * .45, 0, s * .22, "#F3F6FF", 4); c.restore();
        }
        for (const p of gente) {
          if (p.vida <= 0) continue; const meu = p.id === id;
          if (p.salvo <= 0 || p.salvo * 8 % 1 > .4) {
            const b = p.mexe ? Math.sin(p.passada) * 9 : 0; sombra(c, p.x, p.y, 34); if (meu) { c.beginPath(); c.arc(p.x, p.y, 50, 0, 7); c.strokeStyle = "#FFC21A"; c.lineWidth = 6; c.stroke(); }
            c.save(); c.translate(p.x, p.y); c.rotate(p.ang); c.scale(1.35, 1.35); caixa(c, -8 + b, -18, 26, 12, 6, "#14204A", 0); caixa(c, -8 - b, 6, 26, 12, 6, "#14204A", 0);
            caixa(c, -15, -27, 28, 54, 13, p.cor); caixa(c, 16, 4, 34, 13, 5, ARMAS[p.arma].cor); circulo(c, 18, 14, 8, "#F2C79B", 4); circulo(c, 22, -4, 8, "#F2C79B", 4); circulo(c, 0, 0, 17, "#F2C79B"); c.beginPath(); c.arc(0, 0, 16, .95, 5.33); c.fillStyle = p.cor; c.fill(); caixa(c, 7, -12, 9, 24, 4, "#FFC21A", 3); c.restore();
          }
          if (gente.length > 1) { escrever(c, p.x, p.y - 66, p.nome, meu ? "#FFC21A" : "#fff"); caixa(c, p.x - 32, p.y - 60, 64, 9, 4, "#14204A", 0); caixa(c, p.x - 30, p.y - 58, 60 * p.vida / CONFIG.vidas, 5, 2, pvp && p.lado !== (eu(id) || p).lado ? "#FF6B6B" : "#5BE08F", 0); }
        }
        for (const f of faiscas) circulo(c, f.x, f.y, 3 + f.t * 12, f.cor, 0);
        const p = eu(id); if (p) { for (let i = 0; i < CONFIG.vidas; i++) coracao(v.x + 34 + i * 44, v.y + 38, 15, i < p.vida ? "#D9203A" : "#4A3D9E"); if (p.vida <= 0) escrever(c, v.x + v.w / 2, v.y + 130, pvp ? "Você volta já já" : "Você volta na próxima onda"); }
      }
    };
  }

  window.jogo = Motor.criar({
    id: "tiro", nome: "Tiro", fundo: "#2B1F7A", mira: true, max: 5,
    resumo: "Enfrente ondas de robôs ou jogue time contra time. Dá para jogar agora ou chamar os amigos.",
    controles: {
      teclado: [["Setas ou WASD", "andar"], ["Mouse", "mirar; segure o botão para atirar"], ["Espaço", "atirar no inimigo mais perto"], ["P", "pausar"]],
      toque: [["Círculo da esquerda", "andar"], ["Círculo da direita", "mirar e atirar"]]
    },
    config: { modo: "juntos", tamanho: 3, segundos: 180, meta: 20 },
    lados: c => c.modo === "times" ? LADOS.map(l => { const m = el("span", "bolinha"); m.style.background = l.cor; return { nome: l.nome, marca: m, vagas: c.tamanho }; }) : null,
    opcoes(c, mudar, { souDono }) {
      const d = el("div"); d.append(escolha("Modo", [["juntos", "Todos contra os robôs"], ["times", "Time contra time"]], c.modo, v => mudar("modo", v), souDono));
      if (c.modo === "times") d.append(escolha("Jogadores de cada lado", [1, 2, 3, 4, 5].map(n => [n, `${n} contra ${n}`]), c.tamanho, v => mudar("tamanho", v), souDono), escolha("Ganha quem derrubar primeiro", [[10, "10"], [20, "20"], [30, "30"]], c.meta, v => mudar("meta", v), souDono));
      return d;
    },
    partida,
    resultado(f, id, elenco) {
      const lista = f.feitos.length > 1 ? " " + f.feitos.sort((a, b) => b[2] - a[2]).map(([, n, q]) => `${n}: ${q}`).join(", ") + "." : "";
      if (!f.pvp) return { titulo: "Fim de jogo", texto: `Chegou à onda ${f.onda} com ${f.pontos} pontos.` + (lista && " Robôs de cada um:" + lista), pontos: f.pontos };
      const l = (elenco.find(e => e.id === id) || { lado: 0 }).lado, a = f.mortes[l], b = f.mortes[1 - l]; return { titulo: a > b ? "Vitória!" : a < b ? "Derrota" : "Empate", texto: `${LADOS[0].nome} ${f.mortes[0]} x ${f.mortes[1]} ${LADOS[1].nome}.` + (lista && " Derrubados:" + lista), pontos: 0 };
    }
  });
}
