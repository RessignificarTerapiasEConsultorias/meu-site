/* Futebol: regras e telas. Mude os números de CONFIG para ajustar a partida; os times ficam em times.js e o desenho em 3D, em cena.js. */
import { criarCena } from "./cena.js";
{
  const CONFIG = {
    velocidade: 320, velocidadeRobo: 285, velocidadeGoleiro: 225,
    forcaChute: 1050, forcaPasse: 720,
    roubo: 2.2,                   // facilidade dos robôs para tomar a bola (maior = mais difícil)
    rouboPessoa: 6,               // facilidade de uma pessoa tomar a bola de outra
    gol: 130                      // metade da largura do gol
  };
  const { el, escolha, dist, limitar, sorteio, bola: circulo, caixa, seguirAlvo } = Motor, T = window.TIMES;
  let cena = null, ajuste = { camera: "media" }; const GOLEIROS = ["#FF9F1C", "#B388FF"];
  /* posição de cada jogador de linha: [quanto avança, altura no campo] */
  const FORMACAO = { 1: [[.42, .5]], 2: [[.3, .35], [.58, .65]], 3: [[.26, .5], [.55, .24], [.55, .76]], 4: [[.24, .5], [.45, .2], [.45, .8], [.68, .5]] };
  const LETRAS = Object.keys(T), time = id => T[id] || T.nautico;

  /* camisas */
  const media = t => { const s = [0, 0, 0], l = t.tipo === "peito" || t.tipo === "faixa" ? [t.cores[0], t.cores[0], t.cores[1]] : t.cores; for (const c of l) for (let i = 0; i < 3; i++) s[i] += parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) / l.length; return s; };
  const contraste = (a, b) => { const x = media(a), y = media(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  function uniformes(c) {        // se as cores se confundem, o segundo time usa a camisa reserva que mais se destaca
    const a = time(c.time0), b = time(c.time1); if (contraste(a, b) >= 90) return [a, b];
    return [a, ["#ffffff", "#FFD23F", "#151515"].map(k => ({ ...b, tipo: "lisa", cores: [k] })).reduce((x, y) => contraste(a, y) > contraste(a, x) ? y : x)];
  }
  const NS = "http://www.w3.org/2000/svg";
  function camisa(t) {
    const s = document.createElementNS(NS, "svg"), id = "c" + Math.random().toString(36).slice(2); s.setAttribute("viewBox", "0 0 40 40"); s.setAttribute("class", "camisa"); s.setAttribute("aria-hidden", "true");
    const f = "M12 4 2 11l5 9 4-2v18h18V18l4 2 5-9-10-7q-8 7-16 0z", n = t.cores.length; let g = `<path d="M0 0h40v40H0z" fill="${t.cores[0]}"/>`;
    if (t.tipo === "vertical") for (let i = 0; i < 10; i++) g += `<path d="M${i * 4} 0h4v40h-4z" fill="${t.cores[i % n]}"/>`;
    if (t.tipo === "horizontal") for (let i = 0; i < 8; i++) g += `<path d="M0 ${i * 5}h40v5H0z" fill="${t.cores[i % n]}"/>`;
    if (t.tipo === "faixa") g += `<path d="M8 4l8-4 18 34-8 6z" fill="${t.cores[1]}"/>`;
    if (t.tipo === "peito") g += `<path d="M0 14h40v5H0z" fill="${t.cores[1]}"/><path d="M0 21h40v5H0z" fill="${t.cores[2]}"/>`;
    s.innerHTML = `<clipPath id="${id}"><path d="${f}"/></clipPath><g clip-path="url(#${id})">${g}</g><path d="${f}" fill="none" stroke="#14204A" stroke-width="2.5" stroke-linejoin="round"/>`; return s;
  }
  const medidas = n => { const w = 1700 + n * 190, h = Math.round(w * .6); return { w, h, x1: 130, x2: w - 130, y1: 150, y2: h - 90, cx: w / 2, meio: (h + 60) / 2, gol: CONFIG.gol }; };

  function partida(config, elenco, api) {
    const n = limitar(config.formato | 0, 1, 5), C = medidas(n), linhaN = n >= 3 ? n - 1 : n, roupas = uniformes(config), nomes = [time(config.time0).nome, time(config.time1).nome];
    const gols = [0, 0], gente = [], pessoas = elenco.map(e => ({ ...e, p: -1 })), bola = { x: C.cx, y: C.meio, vx: 0, vy: 0, dono: null };
    let tempo = config.segundos, espera = 1, festa = false, ultimoGol = 0, relogio = 0;
    const golX = t => t ? C.x1 : C.x2, lado = t => t ? -1 : 1, linha = t => gente.filter(p => p.time === t && !p.goleiro), dono = p => pessoas.find(h => h.p === p.i);
    for (const t of [0, 1]) {
      for (let k = -1; k < linhaN; k++) gente.push({ i: gente.length, time: t, k: Math.max(k, 0), goleiro: k < 0, x: 0, y: 0, ax: 1, ay: 0, trava: 0, guarda: 0, mexe: false, passada: 0 });
      const vagas = [...linha(t).reverse(), gente.find(p => p.time === t && p.goleiro)]; pessoas.filter(h => h.lado === t).forEach((h, i) => { h.p = vagas[i] ? vagas[i].i : -1; });
    }

    function saida(t) {
      for (const p of gente) {
        const [fx, fy] = p.goleiro ? [0, .5] : FORMACAO[linhaN][p.k], s = lado(p.time), base = golX(1 - p.time), abre = !p.goleiro && p.time === t && p.k === linhaN - 1;
        p.x = abre ? C.cx - s * 62 : base + s * (p.goleiro ? 46 : Math.min(fx * .72, .4) * (C.x2 - C.x1)); p.y = abre ? C.meio : C.y1 + (C.y2 - C.y1) * fy; p.ax = s; p.ay = 0; p.trava = 0; p.guarda = 0; p.mexe = false;
      }
      Object.assign(bola, { x: C.cx, y: C.meio, vx: 0, vy: 0, dono: null }); espera = 1; festa = false;
    }
    saida(0);

    function chutar(p, x, y, forca, som) {
      const d = Math.hypot(x - p.x, y - p.y) || 1; p.ax = (x - p.x) / d; p.ay = (y - p.y) / d; p.trava = .35;
      Object.assign(bola, { dono: null, x: p.x + p.ax * 44, y: p.y + p.ay * 44, vx: p.ax * forca, vy: p.ay * forca }); api.evento(som);
    }
    const aoGol = (p, y) => chutar(p, golX(p.time), y, CONFIG.forcaChute, "chute");
    function passar(p) {
      let melhor = null, nota = -1e9;
      for (const q of linha(p.time)) if (q !== p) { const d = dist(p, q) || 1, dir = ((q.x - p.x) * p.ax + (q.y - p.y) * p.ay) / d, livre = gente.some(r => r.time !== p.time && dist(r, q) < 120) ? 0 : 120, v = dir * 420 - d * .35 + livre; if (v > nota) { nota = v; melhor = q; } }
      if (!melhor) return false; chutar(p, melhor.x + lado(p.time) * 50, melhor.y, limitar(dist(p, melhor) * 1.6, 440, CONFIG.forcaPasse), "passe"); return true;
    }
    function andar(p, x, y, vel, dt) {
      p.x = limitar(p.x + x * vel * dt, C.x1 + 24, C.x2 - 24); p.y = limitar(p.y + y * vel * dt, C.y1 + 24, C.y2 - 24);
      const d = Math.hypot(x, y); p.mexe = d > .1; if (p.mexe) { p.ax = x / d; p.ay = y / d; }
    }
    const ir = (p, x, y, vel, dt) => { const d = Math.hypot(x - p.x, y - p.y); if (d > 10) andar(p, (x - p.x) / d, (y - p.y) / d, vel * Math.min(1, d / 40 + .3), dt); else p.mexe = false; };
    const maisPerto = (l, o) => l.reduce((a, b) => !a || dist(b, o) < dist(a, o) ? b : a, null);

    function robo(p, dt) {
      const t = p.time, s = lado(t), v = CONFIG.velocidadeRobo, com = bola.dono;
      if (com === p) {
        const falta = Math.abs(golX(t) - p.x), perto = gente.find(q => q.time !== t && !q.goleiro && dist(p, q) < 115);
        if (falta < 470 && Math.random() < dt * 3) return aoGol(p, C.meio + sorteio(-1.15, 1.15) * C.gol);
        if (Math.random() < dt * (perto ? 1.9 : .3) && passar(p)) return;
        return ir(p, golX(t) - s * 170, limitar(p.y * .6 + C.meio * .4 + (perto ? Math.sign(p.y - perto.y || 1) * 140 : 0), C.y1 + 60, C.y2 - 60), v * .93, dt);
      }
      const nosso = com && com.time === t, robos = linha(t).filter(q => !dono(q));
      if (!nosso && maisPerto(robos, bola) === p && !(com && com.goleiro)) { const h = linha(t).filter(q => dono(q)); if (!h.some(q => dist(q, bola) < Math.min(dist(p, bola), 90))) return ir(p, bola.x + bola.vx * .15, bola.y + bola.vy * .15, v, dt); }
      const [fx, fy] = FORMACAO[linhaN][p.k], L = C.x2 - C.x1, bx = Math.abs(bola.x - golX(1 - t)) / L, x = limitar(fx + (bx - .5) * .62 + (nosso ? .12 : -.06), .07, .9);
      ir(p, golX(1 - t) + s * x * L, (C.y1 + (C.y2 - C.y1) * fy) * .7 + bola.y * .3, v, dt);
    }
    function goleiro(p, dt) {
      if (bola.dono === p) { p.mexe = false; if ((p.guarda -= dt) <= 0) { const q = maisPerto(linha(p.time).filter(a => !gente.some(r => r.time !== p.time && dist(r, a) < 130)), p) || linha(p.time)[0]; chutar(p, q.x, q.y, 860, "passe"); } return; }
      const solta = !bola.dono && dist(p, bola) < 190 && Math.hypot(bola.vx, bola.vy) < 260;
      if (solta) ir(p, bola.x, bola.y, CONFIG.velocidadeGoleiro, dt); else ir(p, golX(1 - p.time) + lado(p.time) * 46, limitar(bola.y, C.meio - C.gol + 15, C.meio + C.gol - 15), CONFIG.velocidadeGoleiro, dt);
      p.ax = lado(p.time); p.ay = 0;
    }
    function pessoa(h, p, c, dt) {
      andar(p, c.x, c.y, (p.goleiro ? CONFIG.velocidadeGoleiro * 1.25 : CONFIG.velocidade) * (bola.dono === p ? .92 : 1), dt); const sozinho = pessoas.filter(o => o.lado === h.lado && o.p >= 0).length === 1;
      if (bola.dono === p) {
        if (p.goleiro && (p.guarda -= dt) < -2.5) return void passar(p);
        if (c.chute) { if (p.ax * lado(p.time) > -.3 && Math.abs(golX(p.time) - p.x) < (C.x2 - C.x1) * .45) aoGol(p, C.meio + limitar(c.y * 1.25, -1, 1) * (C.gol - 26)); else chutar(p, p.x + p.ax, p.y + p.ay, CONFIG.forcaChute, "chute"); }
        else if (c.passe) { passar(p); if (sozinho && !p.goleiro) { const q = maisPerto(linha(p.time).filter(o => o !== p), { x: bola.x + bola.vx * .5, y: bola.y + bola.vy * .5 }); if (q) h.p = q.i; } }
      } else if (c.chute && !p.goleiro) { const q = maisPerto(linha(p.time).filter(o => o !== p && !dono(o)), bola); if (q) h.p = q.i; }
      else if (sozinho && !p.goleiro && bola.dono && bola.dono.time === p.time && !bola.dono.goleiro) h.p = bola.dono.i;
    }
    function moverBola(dt) {
      if (bola.dono) { const p = bola.dono; bola.x = p.x + p.ax * 42; bola.y = p.y + p.ay * 42; bola.vx = bola.vy = 0; } else { bola.x += bola.vx * dt; bola.y += bola.vy * dt; const a = Math.exp(-.8 * dt); bola.vx *= a; bola.vy *= a; }
      const naBoca = Math.abs(bola.y - C.meio) < C.gol - 8;
      if (!bola.dono && naBoca && (bola.x < C.x1 - 14 || bola.x > C.x2 + 14)) { const t = bola.x > C.cx ? 0 : 1; gols[t]++; ultimoGol = t; festa = true; espera = 1.8; api.evento("gol", "Gol do " + nomes[t] + "!"); return; }
      if (!naBoca || bola.dono) { if (bola.x < C.x1 + 14) { bola.x = C.x1 + 14; bola.vx = Math.abs(bola.vx) * .7; } if (bola.x > C.x2 - 14) { bola.x = C.x2 - 14; bola.vx = -Math.abs(bola.vx) * .7; } }
      if (bola.y < C.y1 + 14) { bola.y = C.y1 + 14; bola.vy = Math.abs(bola.vy) * .7; } if (bola.y > C.y2 - 14) { bola.y = C.y2 - 14; bola.vy = -Math.abs(bola.vy) * .7; }
    }
    function disputar(dt) {
      const perto = gente.filter(p => p.trava <= 0 && bola.dono !== p && dist(p, bola) < (p.goleiro ? 54 : 46)).sort((a, b) => dist(a, bola) - dist(b, bola));
      for (const p of perto) {
        const d = bola.dono;
        if (d) { if (d.time === p.time || d.goleiro) continue; const taxa = !dono(p) ? CONFIG.roubo : dono(d) ? CONFIG.rouboPessoa : 60; if (Math.random() > taxa * dt) continue; d.trava = .7; }
        else if (p.goleiro && Math.hypot(bola.vx, bola.vy) > 800 && Math.random() < .5) { bola.vx = lado(p.time) * sorteio(260, 420); bola.vy = sorteio(-420, 420); p.trava = .5; api.evento("passe"); return; }
        bola.dono = p; p.guarda = .8; p.trava = p.goleiro ? 0 : .15; return;
      }
    }

    const r = v => Math.round(v);
    return {
      mundo: C, gols, bola, pessoas, gente,
      passo(dt, ctl) {
        if (espera > 0) { espera -= dt; if (festa) { bola.x += limitar(bola.vx, -120, 120) * dt; if (espera <= 0) saida(1 - ultimoGol); } return; }
        tempo -= dt; for (const h of pessoas) if (!ctl[h.id]) h.p = -1; // saiu da sala: vira robô
        for (const p of gente) p.trava = Math.max(0, p.trava - dt);
        const mandados = new Set(); for (const h of pessoas) { const p = gente[h.p]; if (p) { mandados.add(p); pessoa(h, p, ctl[h.id], dt); } }
        for (const p of gente) if (!mandados.has(p)) p.goleiro ? goleiro(p, dt) : robo(p, dt);
        for (let i = 0; i < gente.length; i++) for (let j = i + 1; j < gente.length; j++) { const a = gente[i], b = gente[j], d = dist(a, b) || 1; if (d < 56) { const f = (56 - d) / 2 / d, x = (a.x - b.x) * f, y = (a.y - b.y) * f; a.x += x; a.y += y; b.x -= x; b.y -= y; } }
        moverBola(dt); if (!festa) disputar(dt);
        for (const p of gente) if (p.mexe) p.passada += dt * 14;
        if (tempo <= 0) { tempo = 0; api.evento("apito"); api.fim({ gols: [...gols], nomes }); }
      },
      foto: () => [r(tempo * 10), gols, [r(bola.x), r(bola.y), r(bola.vx), r(bola.vy), bola.dono ? bola.dono.i : -1], gente.map(p => [r(p.x), r(p.y), r(Math.atan2(p.ay, p.ax) * 100), +p.mexe]), pessoas.map(h => h.p)],
      aplicar([t, g, b, ps, hs]) {
        tempo = t / 10; gols[0] = g[0]; gols[1] = g[1]; bola.tx = b[0]; bola.ty = b[1]; bola.vx = b[2]; bola.vy = b[3]; bola.dono = gente[b[4]] || null;
        ps.forEach(([x, y, a, mexe], i) => { const p = gente[i]; if (p) { p.tx = x; p.ty = y; p.ax = Math.cos(a / 100); p.ay = Math.sin(a / 100); p.mexe = !!mexe; } }); hs.forEach((p, i) => { if (pessoas[i]) pessoas[i].p = p; });
      },
      suavizar(dt) {
        for (const p of gente) { seguirAlvo(p, dt); if (p.mexe) p.passada += dt * 14; }
        if (bola.dono) { bola.x = bola.dono.x + bola.dono.ax * 42; bola.y = bola.dono.y + bola.dono.ay * 42; } else { if (bola.tx != null) { bola.tx += bola.vx * dt; bola.ty += bola.vy * dt; } seguirAlvo(bola, dt, 20); }
      },
      camera(id) { const h = pessoas.find(h => h.id === id), p = h && gente[h.p]; return p ? { x: bola.x * .6 + p.x * .4, y: bola.y * .6 + p.y * .4 } : { x: bola.x, y: bola.y }; },
      placar() { const s = Math.ceil(tempo); return `${nomes[0]} ${gols[0]} x ${gols[1]} ${nomes[1]}  |  ${s / 60 | 0}:${String(s % 60).padStart(2, "0")}`; },
      desenho(c, id, v, dt) {
        const eu = pessoas.find(h => h.id === id), meu = eu && gente[eu.p], joga = v.estado === "jogando" || v.estado === "pausa", w = v.w, h = v.h; relogio += dt;
        cena.desenhar({ C, gente, bola, gols, chave: elenco, roupas, goleiros: GOLEIROS, joga, relogio, camera: ajuste.camera, donoDe: dono, meu }, w, h, dt); if (!joga) return;
        const texto = (t, x, y, cor, tam) => { c.font = `800 ${tam}px Nunito,system-ui,sans-serif`; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 4; c.strokeStyle = "#14204A"; c.strokeText(t, x, y); c.fillStyle = cor; c.fillText(t, x, y); };
        for (const p of gente) { const d = dono(p); if (!d) continue; const o = cena.ponto(p.x, 138, p.y, w, h); if (!o) continue; const sou = p === meu; texto(d.nome, o.x, o.y - (sou ? 10 : 0), sou ? "#FFC21A" : "#fff", 15); if (sou) { c.beginPath(); c.moveTo(o.x - 8, o.y - 5); c.lineTo(o.x + 8, o.y - 5); c.lineTo(o.x, o.y + 6); c.closePath(); c.fillStyle = "#FFC21A"; c.strokeStyle = "#14204A"; c.lineWidth = 3; c.lineJoin = "round"; c.stroke(); c.fill(); } }
        if (w < h) return;   // celular em pé: sem espaço para o mapa
        /* mapa do campo, embaixo */
        const mw = Math.min(150, w * .19), k = mw / C.w, mh = C.h * k, mx = w / 2 - mw / 2, my = h - mh - 10; c.globalAlpha = .65; caixa(c, mx, my, mw, mh, 6, "#14204A", 0);
        for (const p of gente) circulo(c, mx + p.x * k, my + p.y * k, p === meu ? 4.5 : 3, p === meu ? "#FFC21A" : p.time ? "#FF6B6B" : "#6EC6FF", 0); circulo(c, mx + bola.x * k, my + bola.y * k, 2.6, "#fff", 0); c.globalAlpha = 1;
      }
    };
  }

  const vagas = c => c.formato, rolagens = {};   // guarda a posição das listas de times
  window.jogo = Motor.criar({
    id: "futebol", nome: "Futebol", fundo: "#1E9450", max: 10, cena3d: true,
    preparar(arena) { cena = criarCena(arena); },
    ajustes: [{ id: "camera", nome: "Câmera", padrao: "media", itens: [["perto", "Perto"], ["media", "Média"], ["longe", "Longe"]] }], ajustar(v) { ajuste = { ...v }; },
    resumo: "Escolha seu time e faça mais gols até o tempo acabar. Jogue contra os robôs ou chame os amigos.",
    controles: {
      teclado: [["Setas ou WASD", "andar"], ["Espaço", "chutar, ou trocar de jogador sem a bola"], ["X", "passar"], ["P", "pausar"]],
      toque: [["Círculo da esquerda", "andar"], ["Chutar", "chuta, ou troca de jogador sem a bola"], ["Passar", "toca para o colega"]]
    },
    acoes: [{ id: "passe", nome: "Passar", teclas: ["KeyX", "KeyK"] }, { id: "chute", nome: "Chutar", teclas: ["Space", "KeyJ"] }],
    config: { formato: 5, segundos: 120, time0: "nautico", time1: "sport" },
    lados: c => [0, 1].map(i => ({ nome: time(c["time" + i]).nome, marca: camisa(uniformes(c)[i]), vagas: vagas(c) })),
    opcoes(c, mudar, { souDono, lado, sozinho }) {
      const d = el("div"), regras = [escolha("Jogadores de cada lado", [1, 2, 3, 4, 5].map(n => [n, `${n} contra ${n}`]), c.formato, v => mudar("formato", v), souDono), escolha("Tempo", [[60, "1 minuto"], [120, "2 minutos"], [180, "3 minutos"], [300, "5 minutos"]], c.segundos, v => mudar("segundos", v), souDono)];
      for (const i of sozinho ? [0, 1] : [lado]) {
        const f = el("fieldset", "escolha"), g = el("div", "times"); f.append(el("legend", "", sozinho ? (i ? "Time adversário" : "Seu time") : "Time do seu lado"));
        for (const id of LETRAS) { const b = el("button", c["time" + i] === id ? "op sim" : "op"); b.type = "button"; b.setAttribute("aria-pressed", c["time" + i] === id); b.append(camisa(T[id]), T[id].nome); b.onclick = () => { rolagens[i] = g.scrollTop; mudar("time" + i, id); }; g.append(b); }
        g.onscroll = () => { rolagens[i] = g.scrollTop; }; requestAnimationFrame(() => { g.scrollTop = rolagens[i] || 0; }); f.append(g); d.append(f);
      }
      d.append(...regras); return d;
    },
    partida,
    resultado({ gols, nomes }, id, elenco) { const l = (elenco.find(e => e.id === id) || { lado: 0 }).lado, a = gols[l], b = gols[1 - l]; return { titulo: a > b ? "Vitória!" : a < b ? "Derrota" : "Empate", texto: `${nomes[0]} ${gols[0]} x ${gols[1]} ${nomes[1]}`, pontos: a }; }
  });
  document.getElementById("ja")?.remove();
}
