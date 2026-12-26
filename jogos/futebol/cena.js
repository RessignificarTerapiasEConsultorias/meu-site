/* Cena 3D do futebol: estádio, gramado, jogadores, juízes e bola. As regras (regras.js) usam o chão em x e y; aqui o y do campo vira a profundidade (z). */
import * as T from "../comum/three/three.module.min.js";
import { Peca, bolaG, tubo, cubo, tela } from "../comum/pecas.js";
import { criarBoneco, visualPadrao } from "./boneco.js";

const TINTA = 0x14204a, V = (x, y, z) => new T.Vector3(x, y, z), limitar = (v, a, b) => Math.max(a, Math.min(b, v)), TRAVE = 172;
const CAMERAS = { perto: .66, media: .92, longe: 1.25 };

/* camisa: metade esquerda da textura é a frente, a direita são as costas, com o número */
export function pintarCamisa(t, numero, nome) {
  return tela(256, 128, c => {
    const n = t.cores.length;
    for (const x of [0, 128]) {
      c.save(); c.beginPath(); c.rect(x, 0, 128, 128); c.clip(); c.translate(x, 0); c.fillStyle = t.cores[0]; c.fillRect(0, 0, 128, 128);
      if (t.tipo === "vertical") for (let i = -5; i <= 5; i++) { c.fillStyle = t.cores[(i + n * 9) % n]; c.fillRect(55 + i * 18, 0, 18.5, 128); }
      if (t.tipo === "horizontal") for (let i = 0; i < 6; i++) { c.fillStyle = t.cores[i % n]; c.fillRect(0, i * 22, 128, 22.5); }
      if (t.tipo === "faixa") { c.strokeStyle = t.cores[1]; c.lineWidth = 24; c.beginPath(); c.moveTo(14, -4); c.lineTo(114, 132); c.stroke(); }
      if (t.tipo === "peito") { c.fillStyle = t.cores[1]; c.fillRect(0, 34, 128, 16); c.fillStyle = t.cores[2]; c.fillRect(0, 56, 128, 16); }
      c.fillStyle = "#00000022"; c.fillRect(0, 118, 128, 10); c.restore();
    }
    const v = parseInt(t.cores[0].slice(1), 16), claro = (v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11 > 150 && n < 3, a = claro ? "#14204A" : "#ffffff", b = claro ? "#ffffff" : "#14204A"; c.textAlign = "center"; c.lineJoin = "round"; c.strokeStyle = b; c.fillStyle = a;
    c.font = "italic 900 58px Kanit,system-ui,sans-serif"; c.lineWidth = 10; c.strokeText(numero, 192, 92); c.fillText(numero, 192, 92);
    c.font = "italic 900 26px Kanit,system-ui,sans-serif"; c.lineWidth = 6; c.strokeText(numero, 84, 52); c.fillText(numero, 84, 52);
    if (nome) { c.font = "800 15px Nunito,system-ui,sans-serif"; c.lineWidth = 4; const s = nome.toUpperCase().slice(0, 12); c.strokeText(s, 192, 36); c.fillText(s, 192, 36); }
  });
}
const grama = () => { const t = tela(256, 256, c => { c.fillStyle = "#3FA447"; c.fillRect(0, 0, 128, 256); c.fillStyle = "#35933E"; c.fillRect(128, 0, 128, 256); c.fillStyle = "#00000010"; c.fillRect(0, 0, 256, 128); for (let i = 0; i < 3200; i++) { c.fillStyle = i % 2 ? "#ffffff0c" : "#0000000e"; c.fillRect(Math.random() * 256, Math.random() * 256, 1, 3); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

export function criarCena(arena) {
  const leve = matchMedia("(pointer:coarse)").matches, r3 = new T.WebGLRenderer({ antialias: !leve || devicePixelRatio < 2.5, powerPreference: "high-performance" }), cena = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 20, 30000);
  let nitidez = Math.min(devicePixelRatio || 1, leve ? 1.6 : 2); r3.setPixelRatio(nitidez); r3.domElement.className = "tela3d"; arena.prepend(r3.domElement);
  cena.background = tela(4, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#1A78E0"); g.addColorStop(.6, "#7CC4FF"); g.addColorStop(1, "#DDF2FF"); c.fillStyle = g; c.fillRect(0, 0, 4, 256); });
  cena.fog = new T.Fog(0xcfe8ff, 9000, 26000);
  r3.toneMapping = T.ACESFilmicToneMapping; r3.toneMappingExposure = 1.12;
  cena.add(new T.HemisphereLight(0xdfefff, 0x7a9a80, 1.5)); const sol = new T.DirectionalLight(0xfff1d6, 2.7); sol.position.set(-1200, 2200, 900); cena.add(sol);
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), M4 = new T.Matrix4(), cor = new T.Color(), P3 = V(0, 0, 0), branco = new T.MeshBasicMaterial({ color: 0xffffff });
  let olhar = 0, estadio = null, chaveEstadio = "", publico = [], jogadores = [], juizes = [], chave = null, wAnt = 0, hAnt = 0, lento = 0, quadros = 0, redes = [];

  /* bola branca com gomos escuros */
  const pb = new Peca().por(new T.SphereGeometry(1, 20, 14), 0xffffff), ico = new T.IcosahedronGeometry(1, 0).attributes.position, vistos = new Set(), q0 = new T.Quaternion(), e0 = new T.Euler();
  for (let i = 0; i < ico.count; i++) { P3.fromBufferAttribute(ico, i); const k = P3.toArray().map(n => n.toFixed(2)).join(); if (vistos.has(k)) continue; vistos.add(k); q0.setFromUnitVectors(V(0, 1, 0), P3); e0.setFromQuaternion(q0); pb.por(new T.CylinderGeometry(.27, .36, .14, 5), TINTA, P3.x * .95, P3.y * .95, P3.z * .95, e0.x, e0.y, e0.z); }
  const RAIO = 14, bola3 = new T.Mesh(pb.pronta(), mat); bola3.scale.setScalar(RAIO); cena.add(bola3); const giro = new T.Quaternion(), eixo = V(0, 0, 0); let bx = 0, by = 0;
  const sombraBola = new T.Mesh(new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x0a2a14, transparent: true, opacity: .4, depthWrite: false })); sombraBola.renderOrder = 1; cena.add(sombraBola);
  const gAro = new T.RingGeometry(34, 42, 28).rotateX(-Math.PI / 2), foco = { x: 0, y: 0, pronto: false }, festa = { t: 0, time: 0, gols: [0, 0] };
  const seta = new T.Mesh(new T.ConeGeometry(11, 20, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0xffc21a })); seta.visible = false; cena.add(seta);

  function montar(C, roupas) {
    if (estadio) { cena.remove(estadio); estadio.traverse(o => { if (o.geometry && o.geometry !== bolaG) o.geometry.dispose(); if (o.material && o.material !== mat && o.material !== branco) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); }
    estadio = new T.Group(); cena.add(estadio); foco.pronto = false; redes = []; const por = (g, m = mat) => { const o = new T.Mesh(g, m); estadio.add(o); return o; };
    const tg = grama(); tg.repeat.set(C.L / (C.L / 14), 4); const g = por(new T.PlaneGeometry(C.L + 240, C.H + 240).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: tg })); g.position.set(C.cx, 0, C.meio);
    const fora = por(new T.PlaneGeometry(C.w + 2400, C.h + 2400).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x2a7a3a })); fora.position.set(C.cx, -2, C.meio);
    const luz = por(new T.PlaneGeometry(C.L + 240, C.H + 240).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tela(128, 128, c => { const q = c.createRadialGradient(64, 64, 8, 64, 64, 90); q.addColorStop(0, "#ffffff1c"); q.addColorStop(.6, "#ffffff00"); q.addColorStop(1, "#00000038"); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }) })); luz.position.set(C.cx, .6, C.meio);
    /* linhas: peças brancas, para ficarem nítidas de longe */
    const li = new Peca(), E = 9, reta = (x1, z1, x2, z2) => li.por(cubo, 0xffffff, (x1 + x2) / 2, 1, (z1 + z2) / 2, 0, 0, 0, Math.abs(x2 - x1) + E, 1, Math.abs(z2 - z1) + E), caixa = (x, s, f, l) => { reta(x, C.meio - l, x + s * f, C.meio - l); reta(x, C.meio + l, x + s * f, C.meio + l); reta(x + s * f, C.meio - l, x + s * f, C.meio + l); };
    const arco = (x, z, r, a0, a1) => { const a = new T.RingGeometry(r - E / 2, r + E / 2, 48, 1, a0, a1 - a0).rotateX(-Math.PI / 2); li.por(a, 0xffffff, x, 1, z); }, ponto = (x, z) => li.por(new T.CircleGeometry(9, 12).rotateX(-Math.PI / 2), 0xffffff, x, 1.2, z);
    reta(C.x1, C.y1, C.x2, C.y1); reta(C.x1, C.y2, C.x2, C.y2); reta(C.x1, C.y1, C.x1, C.y2); reta(C.x2, C.y1, C.x2, C.y2); reta(C.cx, C.y1, C.cx, C.y2); arco(C.cx, C.meio, C.circulo, 0, Math.PI * 2); ponto(C.cx, C.meio);
    for (const [x, s] of [[C.x1, 1], [C.x2, -1]]) {
      caixa(x, s, C.area.fundo, C.area.lado); caixa(x, s, C.pequena.fundo, C.pequena.lado); ponto(x + s * C.penalti, C.meio);
      const r = C.circulo, d = C.area.fundo - C.penalti, a = Math.acos(Math.min(1, d / r)); arco(x + s * C.penalti, C.meio, r, s > 0 ? -a : Math.PI - a, s > 0 ? a : Math.PI + a);
      for (const z of [C.y1, C.y2]) arco(x, z, 40, s > 0 ? (z === C.y1 ? -Math.PI / 2 : 0) : (z === C.y1 ? Math.PI : Math.PI / 2), s > 0 ? (z === C.y1 ? 0 : Math.PI / 2) : (z === C.y1 ? Math.PI * 1.5 : Math.PI));
    }
    por(li.pronta(), branco);
    const p = new Peca(), linhas = [], G = C.gol, cores = [0xffc21a, 0xd9203a, 0x1b5fe0, 0xffffff, 0x23c26b, 0x6b4dff];
    /* gols com rede */
    for (const [x, s] of [[C.x1, -1], [C.x2, 1]]) {
      for (const d of [-1, 1]) p.por(tubo, 0xffffff, x, TRAVE / 2, C.meio + d * G, 0, 0, 0, 7, TRAVE, 7).por(tubo, 0xdfe5f5, x + s * 96, TRAVE * .36, C.meio + d * G, 0, 0, 0, 4, TRAVE * .72, 4);
      p.por(tubo, 0xffffff, x, TRAVE, C.meio, Math.PI / 2, 0, 0, 7, G * 2 + 14, 7).por(tubo, 0xdfe5f5, x + s * 96, TRAVE * .72, C.meio, Math.PI / 2, 0, 0, 4, G * 2, 4);
      const a = (t, y, z) => [x + s * 96 * t, y, C.meio + z], rt = (u, v) => linhas.push(...u, ...v), ALTO = t => TRAVE * (1 - .28 * t), nz = Math.round(G / 11);
      for (let i = 0; i <= nz * 2; i++) { const z = -G + i * G / nz; rt(a(1, 0, z), a(1, ALTO(1), z)); rt(a(0, ALTO(0), z), a(1, ALTO(1), z)); }
      for (let i = 0; i <= 8; i++) { const y = ALTO(1) * i / 8; rt(a(1, y, -G), a(1, y, G)); const t = i / 8; rt(a(t, ALTO(t), -G), a(t, ALTO(t), G)); for (const d of [-G, G]) { rt(a(t, 0, d), a(t, ALTO(t), d)); rt(a(0, TRAVE * i / 8, d), a(1, ALTO(1) * i / 8, d)); } }
    }
    const rede = new T.BufferGeometry(); rede.setAttribute("position", new T.Float32BufferAttribute(linhas, 3)); estadio.add(new T.LineSegments(rede, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 })));
    /* bandeirinhas, bancos, placas e arquibancadas (o lado da câmera fica aberto) */
    for (const x of [C.x1, C.x2]) for (const z of [C.y1, C.y2]) p.por(tubo, 0xffffff, x, 45, z, 0, 0, 0, 3, 90, 3).por(cubo, 0xffc21a, x + (x < C.cx ? 16 : -16), 78, z, 0, 0, 0, 30, 22, 3);
    for (const s of [-1, 1]) { const x = C.cx + s * 520 * C.k - 0; p.por(cubo, 0xf3f6ff, x, 56, C.y1 - 230, 0, 0, 0, 420 * C.k + 80, 6, 90).por(cubo, 0x2c62cf, x, 28, C.y1 - 268, 0, 0, 0, 420 * C.k + 80, 56, 12).por(cubo, 0x14204a, x, 16, C.y1 - 225, 0, 0, 0, 400 * C.k + 60, 16, 44); }
    const placas = [], gente = [], RECUO = 420, lados = [[C.cx, C.y1 - RECUO, C.L + 900, 0, -1], [C.x1 - RECUO - 60, C.meio, C.H + 300, -1, 0], [C.x2 + RECUO + 60, C.meio, C.H + 300, 1, 0]], FILAS = leve ? 12 : 16;
    lados.forEach(([x, z, comp, nx, nz], l) => {
      const ry = nx ? Math.PI / 2 : 0, n = Math.round(comp / 260), L = comp / n; for (let i = 0; i < n; i++) { const d = -comp / 2 + L * (i + .5); placas.push([nx ? x + nx * -60 : x + d, nx ? z + d : z + nz * -60, ry, L - 8, i + l * 2]); }
      for (let k = 0; k < FILAS; k++) {
        const alto = k >= FILAS / 2 ? 150 : 0, d = k * 74 + (alto ? 90 : 0), y = 70 + k * 52 + alto, c2 = comp + (nx ? 0 : k * 30); p.por(cubo, k % 2 ? 0x3f7bea : 0x2c62cf, x + nx * d, y / 2, z + nz * d, 0, ry, 0, c2, y, 74);
        for (let q = -c2 / 2 + 30; q < c2 / 2 - 20; q += leve ? 66 : 46) if (Math.random() < .88) gente.push([nx ? x + nx * d : x + q + Math.random() * 12, y + 22, nx ? z + q + Math.random() * 12 : z + nz * d]);
      }
      const d = FILAS * 74 + 130, alt = 70 + FILAS * 52 + 330; p.por(cubo, 0xf3f6ff, x + nx * (d - 330), alt, z + nz * (d - 330), nz * -.1, ry, nx * -.1, comp + 260, 18, 760); p.por(cubo, 0x1b3f96, x + nx * d, alt / 2, z + nz * d, 0, ry, 0, comp + 260, alt, 30);
      for (let q = -comp / 2; q <= comp / 2 + 1; q += comp / 6) p.por(cubo, 0xdfe5f5, nx ? x + nx * (d - 30) : x + q, alt / 2, nx ? z + q : z + nz * (d - 30), 0, 0, 0, 26, alt, 26);
    });
    /* placas de propaganda: uma textura só, com marcas inventadas */
    { const marcas = [["GOL+", "#FFC21A", "#14204A"], ["KART ONLINE", "#D9203A", "#ffffff"], ["SUPER BOLA", "#1B5FE0", "#ffffff"], ["JOGOS", "#ffffff", "#14204A"], ["ARENA", "#23C26B", "#14204A"], ["CRAQUE", "#6B4DFF", "#ffffff"]], tp = tela(1536, 64, c => marcas.forEach(([t, f, l], i) => { c.fillStyle = f; c.fillRect(i * 256, 0, 256, 64); c.fillStyle = l; c.font = "italic 900 40px Kanit,system-ui,sans-serif"; c.textAlign = "center"; c.fillText(t, i * 256 + 128, 46, 236); })), pos = [], uv = [], idx = [];
      placas.forEach(([x, z, ry, L, i], n) => { const cx = Math.cos(ry), sz = -Math.sin(ry), u0 = (i % 6) / 6, fz = ry ? 0 : 7, fx = ry ? (x < C.cx ? 7 : -7) : 0; for (const [a, y] of [[-1, 0], [1, 0], [1, 60], [-1, 60]]) { pos.push(x + cx * a * L / 2 + fx, y, z + sz * a * L / 2 + fz); uv.push(u0 + (a * (ry && x > C.cx ? -1 : 1) > 0 ? 1 / 6 : 0), y ? 1 : 0); } idx.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3); });
      const gp = new T.BufferGeometry(); gp.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); gp.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); gp.setIndex(idx); por(gp, new T.MeshBasicMaterial({ map: tp, side: T.DoubleSide })); }
    /* refletores e telão */
    for (const s of [-1, 1]) { const x = C.cx + s * (C.L / 2 + 700), z = C.y1 - RECUO - FILAS * 74 - 220; p.por(tubo, 0xdfe5f5, x, 900, z, 0, 0, 0, 22, 1800, 22).por(cubo, TINTA, x, 1840, z + 16, 0, 0, 0, 340, 190, 28); for (let i = 0; i < 10; i++) p.por(bolaG, 0xfff6cf, x - 130 + (i % 5) * 65, 1800 + (i >> 2 & 1) * 76, z + 34, 0, 0, 0, 26, 26, 10); }
    por(p.pronta());
    const nuvens = new Peca(); for (let i = 0; i < 9; i++) { const x = C.cx - 7600 + i * 1900, y = 3200 + i % 3 * 500, z = -7000 - i % 2 * 1300; for (let k = -2; k < 3; k++) nuvens.por(bolaG, 0xffffff, x + k * 340, y - Math.abs(k) * 50, z, 0, 0, 0, 360 - Math.abs(k) * 70, 210 - Math.abs(k) * 46, 280); } const nv = por(nuvens.pronta(), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x667788, fog: false }));
    /* torcida: metade com as cores de cada time */
    const corpo = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshLambertMaterial(), gente.length), cabeca = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshLambertMaterial(), gente.length);
    gente.forEach(([x, y, z], i) => { const t = roupas[x > C.cx ? 1 : 0]; corpo.setMatrixAt(i, M4.makeScale(13, 18, 12).setPosition(x, y - 3, z)); corpo.setColorAt(i, cor.set(i % 7 ? t.cores[i * 5 % t.cores.length] : 0xffc21a)); cabeca.setMatrixAt(i, M4.makeScale(9, 10, 9).setPosition(x, y + 21, z)); cabeca.setColorAt(i, cor.set([0xf2c79b, 0x8a5a3b, 0xc98b5e, 0x5e3b28][i * 5 % 4])); });
    estadio.add(corpo, cabeca); publico = [corpo, cabeca]; for (const m of publico) m.frustumCulled = false;
  }
  function escalar(e) {
    for (const j of [...jogadores, ...juizes]) { cena.remove(j.b.raiz); j.b.soltar(); j.tex.dispose(); if (j.aro) j.aro.material.dispose(); }
    jogadores = e.gente.map(p => {
      const t = p.goleiro ? { tipo: "lisa", cores: [e.goleiros[p.time]], calcao: e.goleiros[p.time], meiao: e.goleiros[p.time] } : e.roupas[p.time], tex = pintarCamisa(t, String(p.numero), p.camisa || p.nome);
      const b = criarBoneco(p.visual || visualPadrao(p.i * 3 + p.time * 5), { camisa: tex, manga: t.cores[0], calcao: t.calcao || "#ffffff", meiao: t.meiao || t.cores[t.cores.length > 1 && t.tipo !== "peito" ? 1 : 0], luva: p.goleiro ? "#f4f6fb" : null, chuteira: p.craque ? "#F2C230" : null });
      const aro = new T.Mesh(gAro, new T.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: .95, depthWrite: false })); aro.position.y = 2.5; aro.renderOrder = 2; b.raiz.add(aro); cena.add(b.raiz); return { b, tex, aro, x: p.x, y: p.y, vel: 0, ang: p.ang, lado: 1 };
    });
    juizes = [0, 1, 2].map(i => { const tex = pintarCamisa({ tipo: "lisa", cores: ["#F5E11B"] }, ""), b = criarBoneco(visualPadrao(i * 4 + 2), { camisa: tex, manga: "#F5E11B", calcao: "#15171C", meiao: "#15171C" }); cena.add(b.raiz);
      const item = new T.Mesh(cubo, new T.MeshBasicMaterial({ color: i ? 0xff3b30 : 0xffd400 })); item.scale.set(i ? .02 : .1, i ? .2 : .26, i ? .26 : .1); item.position.set(i ? 0 : .02, i ? -.72 : -.42, i ? .13 : 0); if (i) { const haste = new T.Mesh(tubo, new T.MeshBasicMaterial({ color: 0x15171c })); haste.scale.set(.012, .5, .012); haste.position.y = -.55; b.mao.add(haste); const am = new T.Mesh(cubo, new T.MeshBasicMaterial({ color: 0xffd400 })); am.scale.set(.022, .1, .13); am.position.set(0, -.77, .065); b.mao.add(am); } b.mao.add(item); item.visible = !!i; return { b, tex, item, x: e.C.cx + (i - 1) * 400, y: i === 1 ? e.C.y1 - 60 : i === 2 ? e.C.y2 + 60 : e.C.meio + 200, vel: 0, ang: 0 }; });
    festa.t = 0; festa.gols = [...e.gols]; bx = e.bola.x; by = e.bola.y; foco.pronto = false;
  }

  return {
    cam, get jogadores() { return jogadores; },
    ponto(x, alt, y, w, h) { P3.set(x, alt, y).project(cam); return P3.z < 1 ? { x: (P3.x + 1) / 2 * w, y: (1 - P3.y) / 2 * h } : null; },
    /* e = { C, gente, bola, gols, chave, roupas, goleiros, joga, relogio, camera, donoDe, meu, fase, parado, cartao, rumo } */
    desenhar(e, w, h, dt) {
      const { C, bola } = e, ch = C.n + e.roupas.map(r => r.nome + r.cores).join(); if (ch !== chaveEstadio) { chaveEstadio = ch; montar(C, e.roupas); } if (e.chave !== chave) { chave = e.chave; escalar(e); }
      if (w !== wAnt || h !== hAnt) { wAnt = w; hAnt = h; r3.setSize(w, h, false); cam.aspect = w / h; }
      for (const t of [0, 1]) if (e.gols[t] > festa.gols[t]) { festa.t = 3; festa.time = t; } festa.gols = [...e.gols]; festa.t = Math.max(0, festa.t - dt);
      const mx = bola.x - bx, my = bola.y - by, anda = Math.hypot(mx, my); if (anda > .01 && anda < 300) bola3.quaternion.premultiply(giro.setFromAxisAngle(eixo.set(my / anda, 0, -mx / anda), anda / RAIO)); bx = bola.x; by = bola.y;
      bola3.position.set(bola.x, RAIO + bola.z, bola.y); const sb = Math.max(.35, 1 - bola.z / 700); sombraBola.position.set(bola.x + bola.z * .12, 1.4, bola.y + bola.z * .1); sombraBola.scale.setScalar(RAIO * 1.15 * sb + bola.z * .02); sombraBola.material.opacity = .42 * sb;

      seta.visible = false;
      e.gente.forEach((p, i) => {
        const j = jogadores[i]; if (!j) return; if (dt > 0) { const v = Math.min(560, Math.hypot(p.x - j.x, p.y - j.y) / dt); j.vel += (v - j.vel) * Math.min(1, dt * 10); if (p.est === 4 && Math.abs(p.y - j.y) > .5) j.lado = Math.sign(p.y - j.y) * (Math.cos(p.ang) > 0 ? 1 : -1); } j.x = p.x; j.y = p.y;
        const d = Math.atan2(Math.sin(p.ang - j.ang), Math.cos(p.ang - j.ang)); j.ang += d * Math.min(1, dt * 16);
        j.b.raiz.visible = !p.fora || Math.abs(p.y - C.y1) < 400; j.b.raiz.position.set(p.x, 0, p.y); j.b.raiz.rotation.y = -j.ang;
        const comemora = festa.t > 0 && e.fase === "gol", arremesso = e.parado && e.parado.tipo === "lateral" && e.parado.cobra === p;
        j.b.animar(dt, { vel: j.vel, est: p.est, festa: comemora && festa.time === p.time, triste: comemora && festa.time !== p.time && !p.goleiro, segura: p.goleiro && bola.dono === p && bola.z > 40, lado: j.lado, arremesso });
        const d2 = e.joga && e.donoDe(p); j.aro.visible = !!d2; if (d2) j.aro.material.color.set(p === e.meu ? 0xffc21a : 0xffffff);
        if (p === e.meu && e.joga) { seta.visible = true; seta.position.set(p.x, 196 + Math.sin(e.relogio * 6) * 6, p.y); seta.rotation.y = e.relogio * 3; }
      });
      if (arremessoBola(e)) { const c = e.parado.cobra; bola3.position.set(c.x - Math.cos(c.ang) * 10, 196, c.y - Math.sin(c.ang) * 10); }
      /* juiz perto do lance; bandeirinhas nas laterais */
      juizes.forEach((j, i) => {
        const s = e.cartao && e.relogio - e.cartao[2] < 2.6 && e.cartao[2] <= e.relogio && i === 0 ? e.cartao : null, autor = s && e.gente[s[0]];
        let tx, ty; if (i === 0) { const a = autor || bola; tx = limitar(a.x - 190 + (bola.y > C.meio ? 60 : -60), C.x1 + 60, C.x2 - 60); ty = limitar(a.y + (bola.y > C.meio ? -230 : 230), C.y1 + 60, C.y2 - 60); } else { tx = limitar(bola.x, i === 1 ? C.x1 : C.cx, i === 1 ? C.cx : C.x2); ty = i === 1 ? C.y1 - 55 : C.y2 + 55; }
        const dx = tx - j.x, dy = ty - j.y, d = Math.hypot(dx, dy), v = d < 30 ? 0 : Math.min(400, d * 2.2); if (dt > 0 && v) { j.x += dx / d * v * dt; j.y += dy / d * v * dt; } j.vel += (v - j.vel) * Math.min(1, dt * 8);
        const olha = v > 40 ? Math.atan2(dy, dx) : Math.atan2((autor || bola).y - j.y, (autor || bola).x - j.x), g = Math.atan2(Math.sin(olha - j.ang), Math.cos(olha - j.ang)); j.ang += g * Math.min(1, dt * 8);
        j.b.raiz.position.set(j.x, 0, j.y); j.b.raiz.rotation.y = -j.ang; if (i === 0) { j.item.visible = !!s; if (s) j.item.material.color.set(s[1] === 2 ? 0xff2d2d : 0xffd400); }
        j.b.animar(dt, { vel: j.vel, est: 0, braco: i === 0 ? (s ? Math.min(1, (e.relogio - s[2]) * 4) : 0) : e.fase === "parado" && e.parado && (e.parado.tipo === "lateral" || e.parado.tipo === "escanteio") ? 1 : 0 });
      });
      if (publico.length) { const y = festa.t > 0 ? Math.abs(Math.sin(e.relogio * 11)) * 24 : Math.abs(Math.sin(e.relogio * 2.4)) * 3; for (const m of publico) m.position.y = y; }

      const em = w < h, k = (CAMERAS[e.camera] || 1) * (.62 + .38 * C.k) * (em ? 1.25 : 1); cam.fov = em ? 46 : 32;
      if (e.joga) {
        /* segue a bola, sem deixar o seu jogador sair da tela; no gol, mostra a rede */
        const dist = 1760 * k, frente = bola.dono && e.rumo ? e.rumo(bola.dono.time) : 0; olhar += (frente - olhar) * Math.min(1, dt * 1.5); const vista = dist * Math.tan(cam.fov * Math.PI / 360) * cam.aspect, eu = festa.t > 0 ? null : e.meu; let ax = bola.x, ay = bola.y;
        ax += olhar * vista * .22; if (eu) { ax = bola.x * .7 + eu.x * .3 + olhar * vista * .22; ay = bola.y * .65 + eu.y * .35; ax = limitar(ax, eu.x - vista * .95, eu.x + vista * .95); ay = limitar(ay, eu.y - 420 * k, eu.y + 360 * k); }
        const meia = em ? 60 : festa.t > 0 ? vista * .45 : Math.max(200, vista * .7); ax = limitar(ax, Math.min(C.cx, C.x1 + meia), Math.max(C.cx, C.x2 - meia)); ay = limitar(ay, C.y1 + 120 * k, C.y2 - 300 * k);
        const s = foco.pronto ? 1 - Math.exp(-4.5 * dt) : 1; foco.x += (ax - foco.x) * s; foco.y += (ay - foco.y) * s; foco.pronto = true;
        const perto = festa.t > 0 ? .85 : 1; cam.position.set(foco.x, 620 * k * perto, foco.y + 1650 * k * perto); cam.lookAt(foco.x, 60, foco.y - 160);
      } else { const a = .75 + Math.sin(e.relogio * .2) * .4, r = 900; cam.fov = 38; cam.position.set(C.cx + Math.cos(a) * r, 330, C.meio + Math.sin(a) * r); const lado = cam.aspect > 1.2 ? 260 : 0; cam.lookAt(C.cx - 40 + Math.sin(a) * lado, cam.aspect > 1.2 ? 150 : 40, C.meio - Math.cos(a) * lado); foco.pronto = false; }
      cam.updateProjectionMatrix(); r3.render(cena, cam);
      /* aparelho lento: baixa a nitidez */
      if (dt > 0 && dt < .1 && e.joga) { lento += dt; if (++quadros === 90) { if (lento / 90 > .027 && nitidez > 1) { nitidez = Math.max(1, nitidez - .3); r3.setPixelRatio(nitidez); wAnt = 0; } lento = quadros = 0; } }
    }
  };
  function arremessoBola(e) { return e.parado && e.parado.tipo === "lateral" && e.fase === "parado" && e.parado.cobra && Math.hypot(e.parado.cobra.x - e.bola.x, e.parado.cobra.y - e.bola.y) < 80; }
}
