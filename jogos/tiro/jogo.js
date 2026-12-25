/* Tiro: arena vista de cima contra robôs. Para criar armas ou robôs, acrescente linhas nas listas. */
{
  const CONFIG = { vidas: 5, velocidade: 310, intervaloEntreOndas: 2, chanceDePremio: .2 };
  const ARMAS = [       // intervalo entre tiros (s), balas por tiro, abertura (radianos), dano, velocidade, duração (s)
    { nome: "Pistola",       intervalo: .24, balas: 1, abertura: 0,   dano: 1, vel: 950,  dura: Infinity, cor: "#FFC21A" },
    { nome: "Metralhadora",  intervalo: .09, balas: 1, abertura: .14, dano: 1, vel: 1050, dura: 9,        cor: "#37E0FF" },
    { nome: "Espalha-tiros", intervalo: .42, balas: 5, abertura: .5,  dano: 1, vel: 880,  dura: 10,       cor: "#FF7AC8" }
  ];
  const ROBOS = [       // desdeOnda: em que onda começa a aparecer
    { nome: "Comum",  desdeOnda: 1, vida: 2, vel: 120, raio: 36, cor: "#D9203A", pontos: 10 },
    { nome: "Veloz",  desdeOnda: 2, vida: 1, vel: 215, raio: 28, cor: "#FF8A1F", pontos: 15 },
    { nome: "Tanque", desdeOnda: 4, vida: 9, vel: 75,  raio: 54, cor: "#23C26B", pontos: 40 }
  ];
  const robosNaOnda = onda => 4 + onda * 2;

  const { dist, limitar, sorteio, bola: circulo, caixa, sombra, fundoPronto } = Motor;
  const B = { x1: 60, x2: 1540, y1: 60, y2: 840 }, PORTAS = [[800, 60], [800, 840], [60, 450], [1540, 450]];
  const PNEUS = [[420, 260], [1180, 260], [420, 640], [1180, 640], [800, 450]].map(([x, y]) => ({ x, y, raio: 58 }));
  let eu, balas, robos, premios, faiscas, onda, fila, pausaOnda, relogio, pontos, aviso;

  const fundo = fundoPronto(c => {
    c.fillStyle = "#2B1F7A"; c.fillRect(0, 0, 1600, 900);
    for (let x = 0; x < 20; x++) for (let y = 0; y < 11; y++) { c.fillStyle = (x + y) % 2 ? "#8F7BFF" : "#8570FA"; c.fillRect(B.x1 + x * 74, B.y1 + y * 71, 74, 71); }
    c.lineWidth = 16; c.strokeStyle = "#14204A"; c.strokeRect(B.x1 - 8, B.y1 - 8, B.x2 - B.x1 + 16, B.y2 - B.y1 + 16);
    for (const [x, y] of PORTAS) { const v = x === 800; c.fillStyle = "#14204A"; v ? c.fillRect(x - 80, y - 22, 160, 44) : c.fillRect(x - 22, y - 80, 44, 160); c.fillStyle = "#FFC21A"; for (let i = 0; i < 5; i++) v ? c.fillRect(x - 72 + i * 32, y - 14, 16, 28) : c.fillRect(x - 14, y - 72 + i * 32, 28, 16); }
    PNEUS.forEach((p, i) => { sombra(c, p.x + 6, p.y + 8, p.raio + 2); circulo(c, p.x, p.y, p.raio, i % 2 ? "#F3F6FF" : "#D9203A", 7); circulo(c, p.x, p.y, 40, "#2A3566", 7); circulo(c, p.x, p.y, 20, "#8570FA", 6); });
  });

  const tirarDosPneus = o => { for (const p of PNEUS) { const d = dist(o, p) || 1, r = p.raio + o.raio; if (d < r) { o.x = p.x + (o.x - p.x) / d * r; o.y = p.y + (o.y - p.y) / d * r; } } };
  const dentro = o => { o.x = limitar(o.x, B.x1 + o.raio, B.x2 - o.raio); o.y = limitar(o.y, B.y1 + o.raio, B.y2 - o.raio); };
  const estourar = (x, y, cor, n) => { for (let i = 0; i < n; i++) { const a = sorteio(0, 6.3), v = sorteio(80, 360); faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: sorteio(.2, .5), cor }); } };

  function novaOnda() {
    onda++; fila = Array.from({ length: robosNaOnda(onda) }, () => { const tipos = ROBOS.filter(r => r.desdeOnda <= onda); return tipos[Math.random() * Math.random() * tipos.length | 0]; });
    relogio = 0; aviso = { texto: "Onda " + onda, t: 1.4 };
  }
  function atirar(m) {
    const a = eu.arma; eu.recarga = a.intervalo; m.som("tiro");
    for (let i = 0; i < a.balas; i++) {
      const ang = eu.ang + (a.balas > 1 ? (i / (a.balas - 1) - .5) * a.abertura : sorteio(-.5, .5) * a.abertura);
      balas.push({ x: eu.x + Math.cos(ang) * 62, y: eu.y + Math.sin(ang) * 62, vx: Math.cos(ang) * a.vel, vy: Math.sin(ang) * a.vel, dano: a.dano, cor: a.cor, raio: 8 });
    }
  }

  window.partida = Motor.criar({
    id: "tiro", nome: "Tiro", fundo: "#2B1F7A", mira: true,
    resumo: "Os robôs entram pelas quatro portas. Acabe com cada onda sem deixar que encostem em você.",
    controles: {
      teclado: [["Setas ou WASD", "andar"], ["Mouse", "mirar; segure o botão para atirar"], ["Espaço", "atirar no robô mais perto"], ["P", "pausar"]],
      toque: [["Círculo da esquerda", "andar"], ["Círculo da direita", "mirar e atirar"]]
    },
    comecar(m) {
      eu = { x: 800, y: 330, raio: 32, ang: 0, vida: CONFIG.vidas, salvo: 0, recarga: 0, arma: ARMAS[0], armaT: 0, passada: 0 };
      balas = []; robos = []; premios = []; faiscas = []; fila = []; onda = 0; pontos = 0; pausaOnda = .6; aviso = null; this.mostrar(m);
    },
    mostrar(m) { m.placar(`Onda ${Math.max(onda, 1)}  |  ${pontos} pontos  |  ${eu.arma.nome}`); },
    passo(dt, m) {
      if (aviso && (aviso.t -= dt) <= 0) aviso = null;
      /* você */
      eu.x += m.eixo.x * CONFIG.velocidade * dt; eu.y += m.eixo.y * CONFIG.velocidade * dt; tirarDosPneus(eu); dentro(eu);
      if (Math.hypot(m.eixo.x, m.eixo.y) > .1) eu.passada += dt * 14;
      eu.salvo = Math.max(0, eu.salvo - dt); eu.recarga -= dt;
      if (eu.arma !== ARMAS[0] && (eu.armaT -= dt) <= 0) eu.arma = ARMAS[0];
      const mi = m.mira; let fogo = mi.fogo;
      if (mi.ativa) eu.ang = mi.toque ? Math.atan2(mi.y, mi.x) : Math.atan2(mi.y - eu.y, mi.x - eu.x);
      if (m.segurando("Space") && robos.length) { const r = robos.reduce((a, b) => dist(a, eu) < dist(b, eu) ? a : b); eu.ang = Math.atan2(r.y - eu.y, r.x - eu.x); fogo = true; }
      if (fogo && eu.recarga <= 0) atirar(m);

      /* ondas */
      if (!fila.length && !robos.length) { pausaOnda -= dt; if (pausaOnda <= 0) { novaOnda(); pausaOnda = CONFIG.intervaloEntreOndas; } }
      relogio -= dt;
      if (fila.length && relogio <= 0) {
        relogio = Math.max(.35, 1.1 - onda * .06); const t = fila.pop(), livres = PORTAS.filter(([x, y]) => Math.hypot(x - eu.x, y - eu.y) > 260), [x, y] = livres[Math.random() * livres.length | 0];
        robos.push({ t, x, y, raio: t.raio, vida: t.vida, pisca: 0, giro: Math.random() < .5 ? 1 : -1, ang: 0 });
      }

      /* robôs */
      for (const r of robos) {
        const d = dist(r, eu) || 1; let x = (eu.x - r.x) / d, y = (eu.y - r.y) / d; r.ang = Math.atan2(y, x); r.pisca -= dt;
        for (const p of PNEUS) { const k = dist(r, p) || 1; if (k < p.raio + r.raio + 26 && (p.x - r.x) * x + (p.y - r.y) * y > 0) { x += -(r.y - p.y) / k * r.giro * 1.4; y += (r.x - p.x) / k * r.giro * 1.4; } }   // contorna
        const n = Math.hypot(x, y) || 1; r.x += x / n * r.t.vel * dt; r.y += y / n * r.t.vel * dt;
        for (const q of robos) if (q !== r) { const k = dist(r, q) || 1, s = r.raio + q.raio; if (k < s) { r.x += (r.x - q.x) / k * (s - k) * .5; r.y += (r.y - q.y) / k * (s - k) * .5; } }
        tirarDosPneus(r); dentro(r);
        if (eu.salvo <= 0 && dist(r, eu) < r.raio + eu.raio + 2) { eu.vida--; eu.salvo = 1.4; m.som("dano"); estourar(eu.x, eu.y, "#fff", 14); }
      }

      /* balas */
      for (const b of balas) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < B.x1 || b.x > B.x2 || b.y < B.y1 || b.y > B.y2 || PNEUS.some(p => dist(p, b) < p.raio)) { b.fim = true; estourar(b.x, b.y, b.cor, 3); continue; }
        const r = robos.find(r => r.vida > 0 && dist(r, b) < r.raio + b.raio); if (!r) continue;
        b.fim = true; r.vida -= b.dano; r.pisca = .08; m.som("acerto");
        if (r.vida <= 0) {
          pontos += r.t.pontos; m.som("explode"); estourar(r.x, r.y, r.t.cor, 18);
          if (Math.random() < CONFIG.chanceDePremio) premios.push({ x: r.x, y: r.y, raio: 24, t: 9, arma: Math.random() < .3 ? null : ARMAS[1 + Math.random() * (ARMAS.length - 1) | 0] });
        }
      }
      for (const p of premios) {
        p.t -= dt; if (dist(p, eu) > p.raio + eu.raio) continue;
        p.t = 0; m.som("premio");
        if (p.arma) { eu.arma = p.arma; eu.armaT = p.arma.dura; aviso = { texto: p.arma.nome, t: 1 }; } else eu.vida = Math.min(CONFIG.vidas, eu.vida + 1);
      }
      for (const f of faiscas) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; }
      balas = balas.filter(b => !b.fim); robos = robos.filter(r => r.vida > 0); premios = premios.filter(p => p.t > 0); faiscas = faiscas.filter(f => f.t > 0);
      this.mostrar(m);
      if (eu.vida <= 0) m.fim({ titulo: "Fim de jogo", texto: `Você chegou à onda ${onda} e fez ${pontos} pontos.`, pontos });
    },
    desenho(c, m) {
      const coracao = (x, y, s, cor) => { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.7, y - s * .2, x - s * .8, y - s * 1.3, x, y - s * .4); c.bezierCurveTo(x + s * .8, y - s * 1.3, x + s * 1.7, y - s * .2, x, y + s); c.fillStyle = cor; c.fill(); c.lineWidth = 4; c.strokeStyle = "#14204A"; c.stroke(); };
      c.drawImage(fundo, 0, 0);
      for (const p of premios) if (p.t > 2 || p.t * 6 % 1 > .4) { sombra(c, p.x, p.y, 24); circulo(c, p.x, p.y, 24, "#fff"); if (p.arma) { caixa(c, p.x - 14, p.y - 8, 28, 9, 3, p.arma.cor, 3); caixa(c, p.x - 11, p.y, 9, 13, 2, p.arma.cor, 3); } else coracao(p.x, p.y, 12, "#D9203A"); }
      for (const b of balas) { c.beginPath(); c.moveTo(b.x - b.vx * .025, b.y - b.vy * .025); c.lineTo(b.x, b.y); c.lineCap = "round"; c.lineWidth = 18; c.strokeStyle = "#14204A"; c.stroke(); c.lineWidth = 10; c.strokeStyle = b.cor; c.stroke(); }
      for (const r of robos) {
        const s = r.raio; sombra(c, r.x, r.y, s); c.save(); c.translate(r.x, r.y); c.rotate(r.ang);
        caixa(c, -s * .8, -s * 1.15, s * 1.6, s * .4, 5, "#2A3566", 4); caixa(c, -s * .8, s * .75, s * 1.6, s * .4, 5, "#2A3566", 4);   // esteiras
        caixa(c, -s, -s * .85, s * 2, s * 1.7, s * .4, r.pisca > 0 ? "#fff" : r.t.cor);
        caixa(c, s * .15, -s * .6, s * .55, s * 1.2, s * .2, "#14204A", 0); for (const y of [-.3, .3]) circulo(c, s * .45, y * s, s * .16, "#FFE66B", 0);
        circulo(c, -s * .45, 0, s * .22, "#F3F6FF", 4); c.restore();
      }
      if (eu.salvo <= 0 || eu.salvo * 8 % 1 > .4) {
        const b = Math.hypot(m.eixo.x, m.eixo.y) > .1 ? Math.sin(eu.passada) * 9 : 0;
        sombra(c, eu.x, eu.y, 34); c.save(); c.translate(eu.x, eu.y); c.rotate(eu.ang); c.scale(1.35, 1.35);
        caixa(c, -8 + b, -18, 26, 12, 6, "#14204A", 0); caixa(c, -8 - b, 6, 26, 12, 6, "#14204A", 0);
        caixa(c, -15, -27, 28, 54, 13, "#1B5FE0"); caixa(c, 16, 4, 34, 13, 5, eu.arma.cor); circulo(c, 18, 14, 8, "#F2C79B", 4); circulo(c, 22, -4, 8, "#F2C79B", 4);
        circulo(c, 0, 0, 17, "#F2C79B"); c.beginPath(); c.arc(0, 0, 16, .95, 5.33); c.fillStyle = "#1B5FE0"; c.fill(); caixa(c, 7, -12, 9, 24, 4, "#FFC21A", 3); c.restore();
      }
      for (const f of faiscas) circulo(c, f.x, f.y, 3 + f.t * 12, f.cor, 0);
      for (let i = 0; i < CONFIG.vidas; i++) coracao(92 + i * 46, 32, 15, i < eu.vida ? "#D9203A" : "#4A3D9E");
      if (aviso) { c.font = "italic 900 120px Kanit,system-ui,sans-serif"; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 26; c.strokeStyle = "#14204A"; c.strokeText(aviso.texto, 800, 300); c.fillStyle = "#FFC21A"; c.fillText(aviso.texto, 800, 300); }
    }
  });
}
