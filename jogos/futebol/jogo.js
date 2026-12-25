/* Futebol. Mude os números de CONFIG para ajustar a partida. */
{
  const CONFIG = {
    segundos: 90,
    jogadoresPorTime: 2,          // sem contar o goleiro (de 1 a 4)
    velocidade: 300,              // seu time
    velocidadeRival: 262,         // maior = mais difícil
    velocidadeGoleiro: 215,
    forcaChute: 980, forcaPasse: 640,
    roubo: 1.6,                   // facilidade do rival para tomar a bola de você (maior = mais difícil)
    nos:   { nome: "Azul",     cor: "#1B5FE0", goleiro: "#FFC21A" },
    rival: { nome: "Vermelho", cor: "#D9203A", goleiro: "#23C26B" }
  };
  const { dist, limitar, sorteio, bola: circulo, caixa, sombra, fundoPronto } = Motor;
  const C = { x1: 130, x2: 1470, y1: 110, y2: 830, meio: 470, gol: 115 };
  const PELES = ["#F2C79B", "#8A5A3B", "#C98B5E", "#5E3B28"], CABELOS = ["#3B2417", "#14204A", "#7A3E12", "#1E1511"];
  let gente, bola, gols, tempo, espera, aviso, meu, festa;

  const fundo = fundoPronto(c => {
    c.fillStyle = "#0F7A41"; c.fillRect(0, 0, 1600, 900);
    /* arquibancada */
    const cores = ["#FFC21A", "#D9203A", "#fff", "#37B6FF", "#6B4DFF"];
    c.fillStyle = "#14204A"; c.fillRect(0, 0, 1600, 78);
    for (let l = 0; l < 3; l++) for (let x = 12 + l * 9; x < 1600; x += 26) { c.fillStyle = cores[(x * 7 + l * 3) % 5 | 0]; c.beginPath(); c.arc(x, 16 + l * 21, 8, 0, 7); c.fill(); }
    for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? "#2DBB66" : "#27AD5D"; c.fillRect(C.x1 + i * 134, C.y1, 134, C.y2 - C.y1); }
    c.strokeStyle = "#fff"; c.lineWidth = 6; c.strokeRect(C.x1, C.y1, C.x2 - C.x1, C.y2 - C.y1);
    c.beginPath(); c.moveTo(800, C.y1); c.lineTo(800, C.y2); c.stroke();
    c.beginPath(); c.arc(800, C.meio, 105, 0, 7); c.stroke(); c.beginPath(); c.arc(800, C.meio, 9, 0, 7); c.fillStyle = "#fff"; c.fill();
    for (const [x, w] of [[C.x1, 190], [C.x2, -190]]) c.strokeRect(x, C.meio - 210, w, 420);
    for (const x of [C.x1 - 66, C.x2]) {
      c.fillStyle = "#ffffff40"; c.fillRect(x, C.meio - C.gol, 66, C.gol * 2); c.lineWidth = 2; c.beginPath();
      for (let i = 0; i <= 66; i += 13) { c.moveTo(x + i, C.meio - C.gol); c.lineTo(x + i, C.meio + C.gol); }
      for (let i = 0; i <= C.gol * 2; i += 14) { c.moveTo(x, C.meio - C.gol + i); c.lineTo(x + 66, C.meio - C.gol + i); }
      c.stroke(); c.lineWidth = 8; c.strokeRect(x, C.meio - C.gol, 66, C.gol * 2); c.lineWidth = 6;
    }
  });

  const linha = t => gente.filter(p => p.time === t && !p.goleiro);
  const golX = t => t ? C.x1 : C.x2;         // gol que o time ataca
  const lado = t => t ? -1 : 1;

  function saida(time) {                       // posições para dar a saída
    for (const p of gente) {
      const n = CONFIG.jogadoresPorTime, i = p.n;
      p.x = p.goleiro ? golX(1 - p.time) + lado(p.time) * 42 : 800 - lado(p.time) * (i === 0 && p.time === time ? 60 : 250 + (i % 2) * 90);
      p.y = p.goleiro ? C.meio : i === 0 && p.time === time ? C.meio : C.y1 + (C.y2 - C.y1) * (i + 1) / (n + 1);
      p.ax = lado(p.time); p.ay = 0; p.trava = 0; p.guarda = 0;
    }
    bola = { x: 800, y: C.meio, vx: 0, vy: 0, dono: null }; meu = linha(0)[0]; espera = 1; festa = false;
  }

  function chutar(p, x, y, forca, m, nome) {
    const d = Math.hypot(x - p.x, y - p.y) || 1;
    p.ax = (x - p.x) / d; p.ay = (y - p.y) / d; p.trava = .35;
    bola.dono = null; bola.x = p.x + p.ax * 44; bola.y = p.y + p.ay * 44; bola.vx = p.ax * forca; bola.vy = p.ay * forca; m.som(nome);
  }
  const chuteAoGol = (p, m, y) => chutar(p, golX(p.time), y, CONFIG.forcaChute, m, "chute");
  function passar(p, m) {
    let melhor = null, nota = -1e9;
    for (const q of linha(p.time)) if (q !== p) {
      const d = dist(p, q) || 1, dir = ((q.x - p.x) * p.ax + (q.y - p.y) * p.ay) / d;
      const n = dir * 300 - d * .4; if (n > nota) { nota = n; melhor = q; }
    }
    if (!melhor) return;
    chutar(p, melhor.x + lado(p.time) * 50, melhor.y, limitar(dist(p, melhor) * 1.6, 420, CONFIG.forcaPasse), m, "passe");
    if (p.time === 0) meu = melhor;
  }

  function andar(p, x, y, vel, dt) {           // x,y: direção de 0 a 1
    p.x = limitar(p.x + x * vel * dt, C.x1 + 24, C.x2 - 24); p.y = limitar(p.y + y * vel * dt, C.y1 + 24, C.y2 - 24);
    const d = Math.hypot(x, y); p.mexe = d > .1; if (p.mexe) { p.ax = x / d; p.ay = y / d; p.passada += dt * 14; }
  }
  const ir = (p, x, y, vel, dt) => { const d = Math.hypot(x - p.x, y - p.y); if (d > 8) andar(p, (x - p.x) / d, (y - p.y) / d, vel, dt); else p.mexe = false; };

  function computador(p, dt, m) {
    const t = p.time, vel = t ? CONFIG.velocidadeRival : CONFIG.velocidade * .9, com = bola.dono, s = lado(t);
    if (com === p) {
      const falta = Math.abs(golX(t) - p.x), perto = gente.find(q => q.time !== t && !q.goleiro && dist(p, q) < 105);
      if (falta < 430 && Math.random() < dt * 3) return chuteAoGol(p, m, C.meio + sorteio(-1.15, 1.15) * C.gol);
      if (perto && Math.random() < dt * 1.6 && linha(t).length > 1) return passar(p, m);
      const desvio = perto ? Math.sign(p.y - perto.y || 1) * 130 : 0;
      return ir(p, golX(t) - s * 150, limitar(p.y * .6 + C.meio * .4 + desvio, C.y1 + 60, C.y2 - 60), vel * .93, dt);
    }
    const colegas = linha(t).filter(q => q !== meu || t), maisPerto = colegas.reduce((a, b) => dist(a, bola) < dist(b, bola) ? a : b, p);
    const y = C.y1 + (C.y2 - C.y1) * (p.n + 1) / (CONFIG.jogadoresPorTime + 1);
    if (com && com.time === t) return ir(p, limitar(com.x + s * 210, C.x1 + 90, C.x2 - 90), com.y < C.meio ? Math.max(y, C.meio + 130) : Math.min(y, C.meio - 130), vel, dt);
    if (maisPerto === p && (t || !com)) return ir(p, bola.x + bola.vx * .15, bola.y + bola.vy * .15, vel, dt);
    ir(p, (bola.x + golX(1 - t)) / 2, (bola.y + y) / 2, vel, dt);
  }

  function goleiro(p, dt, m) {
    if (bola.dono === p) {
      p.guarda -= dt; p.mexe = false;
      if (p.guarda <= 0) { const q = linha(p.time).reduce((a, b) => a.x * lado(p.time) > b.x * lado(p.time) ? a : b); chutar(p, q.x, q.y, 820, m, "passe"); if (!p.time) meu = q; }
      return;
    }
    const base = golX(1 - p.time) + lado(p.time) * 42, solta = !bola.dono && dist(p, bola) < 170 && Math.hypot(bola.vx, bola.vy) < 260;
    if (solta) ir(p, bola.x, bola.y, CONFIG.velocidadeGoleiro, dt);
    else ir(p, base, limitar(bola.y, C.meio - C.gol + 15, C.meio + C.gol - 15), CONFIG.velocidadeGoleiro, dt);
    p.ax = lado(p.time); p.ay = 0;
  }

  function moverBola(dt, m) {
    if (bola.dono) { const p = bola.dono; bola.x = p.x + p.ax * 42; bola.y = p.y + p.ay * 42; bola.vx = bola.vy = 0; }
    else { bola.x += bola.vx * dt; bola.y += bola.vy * dt; const a = Math.exp(-.85 * dt); bola.vx *= a; bola.vy *= a; }
    const naBoca = Math.abs(bola.y - C.meio) < C.gol - 8;
    if (!bola.dono && naBoca && (bola.x < C.x1 - 14 || bola.x > C.x2 + 14)) {
      const t = bola.x > 800 ? 0 : 1; gols[t]++; m.som("gol"); festa = true; espera = 1.6;
      aviso = { texto: t ? "Gol do " + CONFIG.rival.nome : "Gooool!", t: 1.6 }; return;
    }
    if (!naBoca || bola.dono) {
      if (bola.x < C.x1 + 14) { bola.x = C.x1 + 14; bola.vx = Math.abs(bola.vx) * .7; }
      if (bola.x > C.x2 - 14) { bola.x = C.x2 - 14; bola.vx = -Math.abs(bola.vx) * .7; }
    }
    if (bola.y < C.y1 + 14) { bola.y = C.y1 + 14; bola.vy = Math.abs(bola.vy) * .7; }
    if (bola.y > C.y2 - 14) { bola.y = C.y2 - 14; bola.vy = -Math.abs(bola.vy) * .7; }
  }

  function disputar(dt, m) {
    for (const p of gente) {
      if (p.trava > 0 || bola.dono === p || dist(p, bola) > (p.goleiro ? 52 : 46)) continue;
      const d = bola.dono;
      if (d) { if (d.time === p.time || d.goleiro || (p !== meu && Math.random() > CONFIG.roubo * dt)) continue; d.trava = .7; }
      else if (p.goleiro && Math.hypot(bola.vx, bola.vy) > 760 && Math.random() < .5) {   // espalma
        bola.vx = lado(p.time) * sorteio(260, 420); bola.vy = sorteio(-420, 420); p.trava = .5; m.som("passe"); return;
      }
      bola.dono = p; p.guarda = .8; p.trava = p.goleiro ? 0 : .15; if (p.time === 0 && !p.goleiro) meu = p; return;
    }
  }

  window.partida = Motor.criar({
    id: "futebol", nome: "Futebol", fundo: "#0F7A41",
    resumo: "Você é o time azul e ataca para a direita. Faça mais gols até o tempo acabar.",
    controles: {
      teclado: [["Setas ou WASD", "andar"], ["Espaço", "chutar, ou trocar de jogador sem a bola"], ["X", "passar"], ["P", "pausar"]],
      toque: [["Círculo da esquerda", "andar"], ["Chutar", "chuta, ou troca de jogador sem a bola"], ["Passar", "toca para o colega"]]
    },
    acoes: [{ id: "passe", nome: "Passar", teclas: ["KeyX", "KeyK"] }, { id: "chute", nome: "Chutar", teclas: ["Space", "KeyJ"] }],
    comecar(m) {
      gols = [0, 0]; tempo = CONFIG.segundos; aviso = null; gente = [];
      for (const time of [0, 1]) for (let n = -1; n < CONFIG.jogadoresPorTime; n++)
        gente.push({ time, n: Math.max(n, 0), goleiro: n < 0, passada: 0, pele: PELES[(n + 1 + time) % 4], cabelo: CABELOS[(n + 2 + time * 2) % 4] });
      saida(0); this.mostrar(m); if (m.estado !== "inicio") m.som("apito");
    },
    mostrar(m) { const s = Math.ceil(tempo); m.placar(`${CONFIG.nos.nome} ${gols[0]} x ${gols[1]} ${CONFIG.rival.nome}  |  ${s / 60 | 0}:${String(s % 60).padStart(2, "0")}`); },
    passo(dt, m) {
      if (aviso && (aviso.t -= dt) <= 0) aviso = null;
      if (espera > 0) {
        espera -= dt; if (festa) { bola.x += limitar(bola.vx, -120, 120) * dt; if (espera <= 0) saida(bola.x > 800 ? 1 : 0); }
        this.mostrar(m); return;
      }
      tempo -= dt;
      for (const p of gente) p.trava = Math.max(0, p.trava - dt);
      const com = bola.dono;
      if (com === meu) {
        if (m.acao("chute")) {
          const mirandoGol = meu.ax > -.3;
          if (mirandoGol) chuteAoGol(meu, m, C.meio + limitar(m.eixo.y * 1.25, -1, 1) * (C.gol - 26)); else chutar(meu, meu.x + meu.ax, meu.y + meu.ay, CONFIG.forcaChute, m, "chute");
        } else if (m.acao("passe")) passar(meu, m);
      } else if (m.acao("chute") && linha(0).length > 1) {
        meu = linha(0).filter(p => p !== meu).reduce((a, b) => dist(a, bola) < dist(b, bola) ? a : b);
      }
      for (const p of gente) {
        if (p.goleiro) goleiro(p, dt, m);
        else if (p === meu) andar(p, m.eixo.x, m.eixo.y, CONFIG.velocidade * (bola.dono === p ? .92 : 1), dt);
        else computador(p, dt, m);
      }
      for (let i = 0; i < gente.length; i++) for (let j = i + 1; j < gente.length; j++) {   // não atravessar
        const a = gente[i], b = gente[j], d = dist(a, b) || 1; if (d < 56) { const f = (56 - d) / 2 / d, x = (a.x - b.x) * f, y = (a.y - b.y) * f; a.x += x; a.y += y; b.x -= x; b.y -= y; }
      }
      moverBola(dt, m); if (!festa) disputar(dt, m);
      this.mostrar(m);
      if (tempo <= 0) {
        tempo = 0; this.mostrar(m); m.som("apito"); const [a, b] = gols;
        m.fim({ titulo: a > b ? "Vitória!" : a < b ? "Derrota" : "Empate", texto: `${CONFIG.nos.nome} ${a} x ${b} ${CONFIG.rival.nome}`, pontos: a });
      }
    },
    desenho(c) {
      c.drawImage(fundo, 0, 0);
      for (const p of [...gente].sort((a, b) => a.y - b.y)) {
        const t = p.time ? CONFIG.rival : CONFIG.nos, cor = p.goleiro ? t.goleiro : t.cor, b = p.mexe ? Math.sin(p.passada) * 9 : 0;
        sombra(c, p.x, p.y, 36);
        if (p === meu) { c.beginPath(); c.arc(p.x, p.y, 54, 0, 7); c.strokeStyle = "#FFC21A"; c.lineWidth = 7; c.stroke(); }
        c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.ay, p.ax)); c.scale(1.4, 1.4);
        caixa(c, -6 + b, -17, 24, 12, 6, "#14204A", 0); caixa(c, -6 - b, 5, 24, 12, 6, "#14204A", 0);      // chuteiras
        caixa(c, -17, -27, 32, 54, 13, cor); circulo(c, b * .5, -28, 7, p.pele, 4); circulo(c, -b * .5, 28, 7, p.pele, 4);
        circulo(c, 4, 0, 12, p.pele, 4); c.beginPath(); c.arc(4, 0, 11, 1.1, 5.18); c.fillStyle = p.cabelo; c.fill();
        c.restore();
      }
      sombra(c, bola.x, bola.y, 13); circulo(c, bola.x, bola.y, 14, "#fff", 4);
      const g = (bola.x + bola.y) / 22; c.fillStyle = "#14204A";
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(bola.x + Math.cos(g + i * 2.1) * 8, bola.y + Math.sin(g + i * 2.1) * 8, 3.6, 0, 7); c.fill(); }
      if (aviso) { c.font = "italic 900 130px Kanit,system-ui,sans-serif"; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 28; c.strokeStyle = "#14204A"; c.strokeText(aviso.texto, 800, 500); c.fillStyle = "#FFC21A"; c.fillText(aviso.texto, 800, 500); }
    }
  });
}
