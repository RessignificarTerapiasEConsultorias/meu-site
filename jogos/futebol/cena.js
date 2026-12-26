/* Cena 3D do futebol: gramado, gols, estádio, jogadores e bola. As regras (jogo.js) usam o chão em x e y; aqui o y do campo vira a profundidade (z).
   A altura da bola é só desenho: não muda a partida. */
import * as T from "../comum/three/three.module.min.js";
import { criarBoneco } from "../tiro/bonecos.js";
import { Peca, bolaG, tubo, cubo, tela } from "../comum/pecas.js";

const TINTA = 0x14204a, V = (x, y, z) => new T.Vector3(x, y, z), limitar = (v, a, b) => Math.max(a, Math.min(b, v)), TRAVE = 158;
const CAMERAS = { perto: .72, media: .9, longe: 1.2 };

/* camisa: metade esquerda da textura é a frente, a direita são as costas, com o número */
function pintarCamisa(t, numero) {
  return tela(256, 128, c => {
    const n = t.cores.length;
    for (const x of [0, 128]) {
      c.save(); c.beginPath(); c.rect(x, 0, 128, 128); c.clip(); c.translate(x, 0); c.fillStyle = t.cores[0]; c.fillRect(0, 0, 128, 128);
      if (t.tipo === "vertical") for (let i = -5; i <= 5; i++) { c.fillStyle = t.cores[(i + n * 9) % n]; c.fillRect(57.5 + i * 13, 0, 13.5, 128); }
      if (t.tipo === "horizontal") for (let i = 0; i < 7; i++) { c.fillStyle = t.cores[i % n]; c.fillRect(0, i * 18.5, 128, 19); }
      if (t.tipo === "faixa") { c.strokeStyle = t.cores[1]; c.lineWidth = 20; c.beginPath(); c.moveTo(20, -4); c.lineTo(108, 132); c.stroke(); }
      if (t.tipo === "peito") { c.fillStyle = t.cores[1]; c.fillRect(0, 42, 128, 15); c.fillStyle = t.cores[2]; c.fillRect(0, 62, 128, 15); }
      c.restore();
    }
    const v = parseInt(t.cores[0].slice(1), 16), claro = (v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11 > 150 && n < 3; c.font = "italic 900 62px Kanit,system-ui,sans-serif"; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 12; c.strokeStyle = claro ? "#ffffff" : "#14204A"; c.fillStyle = claro ? "#14204A" : "#ffffff"; c.strokeText(numero, 190, 84); c.fillText(numero, 190, 84);
  });
}
function gramado(C) {
  const k = Math.min(1, 2048 / C.w), t = tela(Math.round(C.w * k), Math.round(C.h * k), c => {
    c.scale(k, k); const L = C.x2 - C.x1, H = C.y2 - C.y1; c.fillStyle = "#1F9A52"; c.fillRect(0, 0, C.w, C.h);
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? "#34C06C" : "#29AC5D"; c.fillRect(C.x1 + i * L / 14, C.y1, L / 14 + 1, H); }
    c.strokeStyle = c.fillStyle = "#fff"; c.lineWidth = 8; c.strokeRect(C.x1, C.y1, L, H); c.beginPath(); c.moveTo(C.cx, C.y1); c.lineTo(C.cx, C.y2); c.stroke(); c.beginPath(); c.arc(C.cx, C.meio, 150, 0, 7); c.stroke(); c.beginPath(); c.arc(C.cx, C.meio, 11, 0, 7); c.fill();
    for (const [x, s] of [[C.x1, 1], [C.x2, -1]]) {
      c.strokeRect(x, C.meio - H * .32, s * 270, H * .64); c.strokeRect(x, C.meio - 190, s * 110, 380); c.beginPath(); c.arc(x + s * 190, C.meio, 9, 0, 7); c.fill();
      c.save(); c.beginPath(); c.rect(s > 0 ? x + 270 : x - 470, C.meio - 200, 200, 400); c.clip(); c.beginPath(); c.arc(x + s * 190, C.meio, 130, 0, 7); c.stroke(); c.restore();
      c.save(); c.beginPath(); c.rect(C.x1, C.y1, L, H); c.clip(); for (const y of [C.y1, C.y2]) { c.beginPath(); c.arc(x, y, 30, 0, 7); c.stroke(); } c.restore();
    }
  }); return t;
}

export function criarCena(arena) {
  const leve = matchMedia("(pointer:coarse)").matches, r3 = new T.WebGLRenderer({ antialias: !leve || devicePixelRatio < 2.5, powerPreference: "high-performance" }), cena = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 10, 12000);
  let nitidez = Math.min(devicePixelRatio || 1, leve ? 1.6 : 2); r3.setPixelRatio(nitidez); r3.shadowMap.enabled = true; r3.shadowMap.type = T.PCFSoftShadowMap; r3.domElement.className = "tela3d"; arena.prepend(r3.domElement);
  cena.background = tela(4, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#1E8CF0"); g.addColorStop(.55, "#7CCBFF"); g.addColorStop(1, "#D8F1FF"); c.fillStyle = g; c.fillRect(0, 0, 4, 256); });
  cena.add(new T.HemisphereLight(0xe8f5ff, 0x7fb58c, 1.9)); const sol = new T.DirectionalLight(0xfff1d6, 2.4); sol.castShadow = true; sol.shadow.mapSize.setScalar(leve ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -1250, right: 1250, top: 900, bottom: -900, near: 100, far: 3600 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = 2; cena.add(sol, sol.target);
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), M4 = new T.Matrix4(), cor = new T.Color(), P3 = V(0, 0, 0);
  let estadio = null, chaveEstadio = "", publico = null, jogadores = [], chave = null, wAnt = 0, hAnt = 0, lento = 0, quadros = 0;

  /* bola branca com gomos escuros */
  const pb = new Peca().por(new T.SphereGeometry(1, 20, 14), 0xffffff), ico = new T.IcosahedronGeometry(1, 0).attributes.position, vistos = new Set(), q0 = new T.Quaternion(), e0 = new T.Euler();
  for (let i = 0; i < ico.count; i++) { P3.fromBufferAttribute(ico, i); const k = P3.toArray().map(n => n.toFixed(2)).join(); if (vistos.has(k)) continue; vistos.add(k); q0.setFromUnitVectors(V(0, 1, 0), P3); e0.setFromQuaternion(q0); pb.por(new T.CylinderGeometry(.27, .36, .14, 5), TINTA, P3.x * .95, P3.y * .95, P3.z * .95, e0.x, e0.y, e0.z); }
  const bola3 = new T.Mesh(pb.pronta(), mat), RAIO = 19; bola3.scale.setScalar(RAIO); bola3.castShadow = true; cena.add(bola3); const giro = new T.Quaternion(), eixo = V(0, 0, 0); let bx = 0, by = 0, alto = 0, sobe = 0, donoAntes = null;
  const gAro = new T.TorusGeometry(44, 5, 8, 36).rotateX(Math.PI / 2), foco = { x: 0, y: 0, pronto: false };

  function montar(C, roupas) {
    if (estadio) { cena.remove(estadio); estadio.traverse(o => { if (o.geometry && o.geometry !== bolaG) o.geometry.dispose(); if (o.material && o.material !== mat) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); }
    estadio = new T.Group(); cena.add(estadio); foco.pronto = false; const por = (g, m = mat, sombra = true) => { const o = new T.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; estadio.add(o); return o; };
    const g = por(new T.PlaneGeometry(C.w, C.h).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: gramado(C) }), false); g.position.set(C.w / 2, 0, C.h / 2);
    const f = por(new T.CircleGeometry(9000, 40).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x1f9a52 }), false); f.position.set(C.cx, -3, C.meio);
    const p = new Peca(), linhas = [], G = C.gol, cores = [0xffc21a, 0xd9203a, 0x1b5fe0, 0xffffff, 0x23c26b, 0x6b4dff];
    /* gols com rede */
    for (const [x, s] of [[C.x1, -1], [C.x2, 1]]) {
      for (const d of [-1, 1]) p.por(tubo, 0xffffff, x, TRAVE / 2, C.meio + d * G, 0, 0, 0, 7, TRAVE, 7).por(tubo, 0xdfe5f5, x + s * 78, TRAVE * .36, C.meio + d * G, 0, 0, 0, 4, TRAVE * .72, 4);
      p.por(tubo, 0xffffff, x, TRAVE, C.meio, Math.PI / 2, 0, 0, 7, G * 2 + 14, 7).por(tubo, 0xdfe5f5, x + s * 78, TRAVE * .72, C.meio, Math.PI / 2, 0, 0, 4, G * 2, 4);
      const a = (t, y, z) => [x + s * 78 * t, y, C.meio + z], reta = (u, v) => linhas.push(...u, ...v), ALTO = t => TRAVE * (1 - .28 * t);
      for (let i = 0; i <= 20; i++) { const z = -G + i * G / 10; reta(a(1, 0, z), a(1, ALTO(1), z)); reta(a(0, ALTO(0), z), a(1, ALTO(1), z)); }
      for (let i = 0; i <= 8; i++) { const y = ALTO(1) * i / 8; reta(a(1, y, -G), a(1, y, G)); const t = i / 8; reta(a(t, ALTO(t), -G), a(t, ALTO(t), G)); for (const d of [-G, G]) { reta(a(t, 0, d), a(t, ALTO(t), d)); reta(a(0, TRAVE * i / 8, d), a(1, ALTO(1) * i / 8, d)); } }
    }
    const rede = new T.BufferGeometry(); rede.setAttribute("position", new T.Float32BufferAttribute(linhas, 3)); estadio.add(new T.LineSegments(rede, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6 })));
    /* bandeirinhas, placas e arquibancada (o lado da câmera fica aberto) */
    for (const x of [C.x1, C.x2]) for (const z of [C.y1, C.y2]) p.por(tubo, 0xffffff, x, 45, z, 0, 0, 0, 3, 90, 3).por(cubo, 0xffc21a, x + 18, 78, z, 0, 0, 0, 34, 24, 3);
    const gente = [], lados = [[C.cx, C.y1 - 70, C.w + 260, 0, -1], [C.x1 - 165, C.meio, C.h - 60, -1, 0], [C.x2 + 165, C.meio, C.h - 60, 1, 0]];
    lados.forEach(([x, z, comp, nx, nz], l) => {
      const ry = nx ? Math.PI / 2 : 0, n = Math.round(comp / 220), L = comp / n; for (let i = 0; i < n; i++) { const d = -comp / 2 + L * (i + .5); p.por(cubo, cores[(i + l) % 6], nx ? x : x + d, 26, nx ? z + d : z, 0, ry, 0, L - 8, 52, 12); }
      for (let k = 0; k < 9; k++) { const d = 70 + k * 66, y = 50 + k * 48, c2 = comp + (nx ? 0 : k * 20); p.por(cubo, k % 2 ? 0x3f7bea : 0x2c62cf, x + nx * d, y / 2, z + nz * d, 0, ry, 0, c2, y, 66); for (let q = -c2 / 2 + 30; q < c2 / 2 - 20; q += 56) if (Math.random() < .84) gente.push([nx ? x + nx * d : x + q + Math.random() * 12, y + 22, nx ? z + q + Math.random() * 12 : z + nz * d]); }
      const d = 70 + 9 * 66 + 20; p.por(cubo, 0xf3f6ff, x + nx * (d - 190), 660, z + nz * (d - 190), nz * -.12, ry, nx * -.12, comp + 180, 16, 470); for (let q = -comp / 2 + 60; q <= comp / 2 - 40; q += (comp - 100) / 5) p.por(cubo, 0xdfe5f5, nx ? x + nx * d : x + q, 330, nx ? z + q : z + nz * d, 0, 0, 0, 22, 660, 22);
    });
    /* placar do estádio e refletores */
    for (const s of [-1, 1]) { const x = C.cx + s * (C.w / 2 + 330), z = C.y1 - 520; p.por(tubo, 0xdfe5f5, x, 520, z, 0, 0, 0, 18, 1040, 18).por(cubo, TINTA, x, 1060, z + 14, 0, 0, 0, 260, 150, 24); for (let i = 0; i < 8; i++) p.por(bolaG, 0xfff6cf, x - 90 + (i % 4) * 60, 1030 + (i >> 2) * 62, z + 30, 0, 0, 0, 24, 24, 10); }
    por(p.pronta());
    const nuvens = new Peca(); for (let i = 0; i < 9; i++) { const x = C.cx - 4200 + i * 1050, y = 1500 + i % 3 * 330, z = -3600 - i % 2 * 700; for (let k = -2; k < 3; k++) nuvens.por(bolaG, 0xffffff, x + k * 190, y - Math.abs(k) * 28, z, 0, 0, 0, 200 - Math.abs(k) * 38, 120 - Math.abs(k) * 26, 160); } por(nuvens.pronta(), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x667788 }), false);
    /* torcida: metade com as cores de cada time */
    const corpo = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshLambertMaterial(), gente.length), cabeca = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshLambertMaterial(), gente.length);
    gente.forEach(([x, y, z], i) => { const t = roupas[x > C.cx ? 1 : 0]; corpo.setMatrixAt(i, M4.makeScale(15, 20, 13).setPosition(x, y, z)); corpo.setColorAt(i, cor.set(i % 7 ? t.cores[i * 5 % t.cores.length] : 0xffc21a)); cabeca.setMatrixAt(i, M4.makeScale(12, 12, 12).setPosition(x, y + 26, z)); cabeca.setColorAt(i, cor.set([0xf2c79b, 0x8a5a3b, 0xc98b5e, 0x5e3b28][i * 5 % 4])); });
    estadio.add(corpo, cabeca); publico = [corpo, cabeca]; for (const m of publico) m.frustumCulled = false;
  }
  function escalar(e) {
    for (const j of jogadores) { cena.remove(j.b.raiz); j.b.raiz.userData.soltar?.(); j.tex.dispose(); j.aro.material.dispose(); }
    jogadores = e.gente.map(p => {
      const roupa = p.goleiro ? { tipo: "lisa", cores: [e.goleiros[p.time]], calcao: "#14204A" } : e.roupas[p.time], tex = pintarCamisa(roupa, p.goleiro ? "1" : String([10, 9, 7, 5][p.k] || p.k + 2)), b = criarBoneco((p.k + (p.goleiro ? 5 : 0) + p.time * 3 + (p.goleiro ? p.time : 0)) % 8, null, { camisa: tex, calcao: roupa.calcao || "#ffffff" });
      const aro = new T.Mesh(gAro, new T.MeshBasicMaterial({ color: 0xffc21a })); aro.position.y = 4; b.raiz.add(aro); cena.add(b.raiz); return { b, tex, aro, x: p.x, y: p.y, vel: 0, ang: Math.atan2(p.ay, p.ax), chute: 0 };
    });
    festa.t = 0; festa.gols = [...e.gols]; donoAntes = null; alto = sobe = 0; bx = e.bola.x; by = e.bola.y; foco.pronto = false;
  }
  const festa = { t: 0, time: 0, gols: [0, 0] };

  return {
    cam, get jogadores() { return jogadores; },
    ponto(x, alt, y, w, h) { P3.set(x, alt, y).project(cam); return P3.z < 1 ? { x: (P3.x + 1) / 2 * w, y: (1 - P3.y) / 2 * h } : null; },
    desenhar(e, w, h, dt) {
      const { C, bola } = e, ch = C.w + e.roupas.map(r => r.nome + r.cores).join(); if (ch !== chaveEstadio) { chaveEstadio = ch; montar(C, e.roupas); } if (e.chave !== chave) { chave = e.chave; escalar(e); }
      if (w !== wAnt || h !== hAnt) { wAnt = w; hAnt = h; r3.setSize(w, h, false); cam.aspect = w / h; }
      for (const t of [0, 1]) if (e.gols[t] > festa.gols[t]) { festa.t = 2.2; festa.time = t; } festa.gols = [...e.gols]; festa.t = Math.max(0, festa.t - dt);
      /* bola: altura só para enfeitar o chute */
      const vel = Math.hypot(bola.vx, bola.vy); if (bola.dono) { alto += ((bola.dono.goleiro ? 52 : 0) - alto) * Math.min(1, dt * 14); sobe = 0; } else { if (donoAntes && vel > 200) { sobe = vel * (vel > 900 ? .27 : .16); const j = jogadores[donoAntes.i]; if (j) j.chute = 1; } sobe -= 720 * dt; alto += sobe * dt; if (alto < 0) { alto = 0; sobe = sobe < -90 ? -sobe * .45 : 0; } } donoAntes = bola.dono;
      const mx = bola.x - bx, my = bola.y - by, anda = Math.hypot(mx, my); if (anda > .01 && anda < 200) bola3.quaternion.premultiply(giro.setFromAxisAngle(eixo.set(my / anda, 0, -mx / anda), anda / RAIO)); bx = bola.x; by = bola.y; bola3.position.set(bola.x, RAIO + alto, bola.y);

      e.gente.forEach((p, i) => {
        const j = jogadores[i]; if (!j) return; if (dt > 0) { const v = Math.min(400, Math.hypot(p.x - j.x, p.y - j.y) / dt); j.vel += (v - j.vel) * Math.min(1, dt * 10); } j.x = p.x; j.y = p.y; const a = Math.atan2(p.ay, p.ax), d = Math.atan2(Math.sin(a - j.ang), Math.cos(a - j.ang)); j.ang += d * Math.min(1, dt * 14); j.chute = Math.max(0, j.chute - dt * 2.6);
        j.b.raiz.position.set(p.x, 0, p.y); j.b.raiz.rotation.y = -j.ang; j.b.jogar(dt, j.vel / 300, j.chute, festa.t > 0 && festa.time === p.time, p.goleiro && bola.dono === p); j.aro.visible = e.joga && !!e.donoDe(p); j.aro.material.color.set(p === e.meu ? 0xffc21a : 0xffffff);
      });
      if (publico) { const y = festa.t > 0 ? Math.abs(Math.sin(e.relogio * 11)) * 22 : Math.abs(Math.sin(e.relogio * 2.4)) * 3; for (const m of publico) m.position.y = y; }

      const em = w < h, k = CAMERAS[e.camera] || 1; cam.fov = em ? 56 : 42;
      if (e.joga) {
        /* segue mais a bola, sem deixar o seu jogador sair da tela; no gol, mostra a rede */
        const vista = 760 * k * Math.tan(cam.fov * Math.PI / 360) * cam.aspect, meia = em ? 40 : Math.max(150, vista * .72), eu = festa.t > 0 ? null : e.meu; let mx2 = bola.x, my2 = bola.y; if (eu) { mx2 = bola.x * .72 + eu.x * .28; my2 = bola.y * .65 + eu.y * .35; mx2 = limitar(mx2, eu.x - vista * .75, eu.x + vista * .75); my2 = limitar(my2, eu.y - 300 * k, eu.y + 260 * k); }
        const ax = limitar(mx2, Math.min(C.cx, C.x1 + meia), Math.max(C.cx, C.x2 - meia)), ay = limitar(my2, C.y1 + 190, C.y2 - 150), s = foco.pronto ? 1 - Math.exp(-5 * dt) : 1; foco.x += (ax - foco.x) * s; foco.y += (ay - foco.y) * s; foco.pronto = true;
        cam.position.set(foco.x, 500 * k, foco.y + 760 * k); cam.lookAt(foco.x, 20, foco.y - 30);
      } else { const a = .75 + Math.sin(e.relogio * .25) * .35; cam.position.set(C.cx + Math.cos(a) * 430, 150, C.meio + Math.sin(a) * 430); const lado = cam.aspect > 1.2 ? 150 : 0; cam.lookAt(C.cx - 30 + Math.sin(a) * lado, cam.aspect > 1.2 ? 85 : 10, C.meio - Math.cos(a) * lado); foco.pronto = false; }
      cam.updateProjectionMatrix(); const fx = e.joga ? foco.x : C.cx, fy = e.joga ? foco.y : C.meio; sol.target.position.set(fx, 0, fy); sol.position.set(fx + 420, 1500, fy + 560); r3.render(cena, cam);
      /* aparelho lento: baixa a nitidez e, se precisar, tira as sombras */
      if (dt > 0 && dt < .1 && e.joga) { lento += dt; if (++quadros === 90) { if (lento / 90 > .027) { if (nitidez > 1) { nitidez = Math.max(1, nitidez - .4); r3.setPixelRatio(nitidez); wAnt = 0; } else if (sol.castShadow) sol.castShadow = false; } lento = quadros = 0; } }
    }
  };
}
