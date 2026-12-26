/* Regras do futebol. O campo fica no chão em x (comprimento) e y (largura) e a bola tem altura (z).
   Este arquivo não desenha nada: roda igual no jogo, na sala online e nos testes.
   Ajustes gerais em CONFIG; níveis dos robôs em NIVEIS; esquemas em ESQUEMAS. */
export const CONFIG = {
  velocidade: 430,              // corrida de um jogador comum, em unidades por segundo (62 unidades = 1 metro)
  gravidade: 900,
  forcaChute: 1250, forcaPasse: 1150,
  roubo: 2.4,                   // desarmes por segundo de um robô encostado na bola
  rouboPessoa: 3.5,              // vale o do nível (NIVEIS.pessoa)
  trave: 172                    // altura do gol
};
export const NIVEIS = {
  facil: { nome: "Fácil", vel: .78, pensa: .42, erro: 1.9, roubo: .3, goleiro: .5, chuta: .3, carrinho: .1, premio: 1, pessoa: 5, conduz: .97, descanso: 5, mira: .8 },
  medio: { nome: "Médio", vel: .99, pensa: .22, erro: 1.1, roubo: 1.25, goleiro: .92, chuta: 1.1, carrinho: .5, premio: 1.5, pessoa: 1.9, conduz: .92, descanso: 4, mira: 1.3 },
  dificil: { nome: "Difícil", vel: 1.04, pensa: .15, erro: .75, roubo: 1.5, goleiro: 1, chuta: 1.3, carrinho: .7, premio: 2.5, pessoa: 1.7, conduz: .9, descanso: 3.5, mira: 1.45 }
};
/* [setor, avanço a partir do próprio gol, posição na largura]. O primeiro é sempre o goleiro. */
export const ESQUEMAS = {
  5: [["G", .03, .5], ["D", .2, .5], ["M", .42, .2], ["M", .42, .8], ["A", .64, .5]],
  7: [["G", .03, .5], ["D", .2, .3], ["D", .2, .7], ["M", .4, .14], ["M", .36, .5], ["M", .4, .86], ["A", .62, .5]],
  11: [["G", .03, .5], ["D", .23, .12], ["D", .18, .37], ["D", .18, .63], ["D", .23, .88], ["M", .42, .1], ["M", .37, .37], ["M", .37, .63], ["M", .42, .9], ["A", .6, .36], ["A", .6, .64]]
};
const NUMEROS = { 5: [1, 4, 8, 7, 9], 7: [1, 3, 4, 7, 5, 11, 9], 11: [1, 6, 3, 4, 2, 11, 5, 8, 7, 9, 10] };
export const HABILIDADES = [["vel", "Velocidade"], ["chu", "Chute"], ["pas", "Passe"], ["dri", "Drible"], ["def", "Defesa"]];
/* estados do jogador, usados também no desenho */
export const E = { LIVRE: 0, CHUTE: 1, CARRINHO: 2, CAIDO: 3, MERGULHO: 4, CABECA: 5, ARREMESSO: 6 };
const FASES = ["jogo", "parado", "gol", "intervalo", "fim"];
const TIPOS = ["saida", "lateral", "escanteio", "tirometa", "falta", "penalti"];

const lim = (v, a, b) => Math.max(a, Math.min(b, v)), sorteio = (a, b) => a + Math.random() * (b - a), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
export const tamanho = f => (f >= 11 ? 11 : f >= 7 ? 7 : 5);

export function medidas(formato) {
  const n = tamanho(formato), k = n === 11 ? 1 : n === 7 ? .7 : .5, L = Math.round(5600 * k), H = Math.round(3600 * k), M = 300;
  return { n, k, L, H, w: L + M * 2, h: H + M * 2, x1: M, x2: M + L, y1: M, y2: M + H, cx: M + L / 2, meio: M + H / 2, gol: Math.round(230 * (.4 + .6 * k)),
    area: { fundo: Math.round(1020 * (.45 + .55 * k)), lado: Math.round(1250 * (.4 + .6 * k)) }, pequena: { fundo: Math.round(340 * (.5 + .5 * k)), lado: Math.round(570 * (.4 + .6 * k)) },
    penalti: Math.round(680 * (.5 + .5 * k)), circulo: Math.round(567 * (.45 + .55 * k)) };
}

/* extras.escalacoes[time] = lista de { setor: "G" | "D" | "M" | "A", nome, atr: { vel, chu, pas, dri, def }, visual }: entram no lugar dos jogadores comuns
   extras.nomes = nomes dos dois times */
export function criarPartida(config, elenco, api, extras = {}) {
  const C = medidas(config.formato), n = C.n, esquema = ESQUEMAS[n], total = lim(+config.segundos || 180, 30, 1800), nivelBase = NIVEIS[config.modo] || NIVEIS.medio;
  const nomes = extras.nomes || ["Casa", "Visitante"], velK = .75 + .25 * C.k, G = CONFIG.gravidade;
  const gols = [0, 0], gente = [], pessoas = elenco.map(e => ({ ...e, p: -1, troca: 0, gols: 0 }));
  const bola = { x: C.cx, y: C.meio, z: 0, vx: 0, vy: 0, vz: 0, dono: null, ultimo: null, para: null, chute: 0, defendido: 0 };
  let relogio = 0, periodo = 1, fase = "parado", espera = 0, parado = null, saiu = 0, nChute = 0, donoAntes = null;
  const stats = { faltas: [0, 0], chutes: [0, 0], escanteios: [0, 0], amarelos: [0, 0], vermelhos: [0, 0], posse: [0, 0] };

  /* para onde cada time ataca: muda no segundo tempo */
  const rumo = t => (t === 0 ? 1 : -1) * (periodo === 1 ? 1 : -1);
  const golDe = t => (rumo(t) > 0 ? C.x1 : C.x2), golContra = t => (rumo(t) > 0 ? C.x2 : C.x1);
  const lugar = (t, fx, fy) => ({ x: golDe(t) + rumo(t) * fx * C.L, y: rumo(t) > 0 ? C.y1 + fy * C.H : C.y2 - fy * C.H });
  const avanco = (t, x) => (x - golDe(t)) * rumo(t) / C.L;                       // 0 no próprio gol, 1 no gol adversário
  const naArea = (t, o, folga = 0) => Math.abs(o.x - golDe(t)) < C.area.fundo + folga && Math.abs(o.y - C.meio) < C.area.lado + folga;
  const emCampo = t => gente.filter(p => p.time === t && !p.fora), linha = t => gente.filter(p => p.time === t && !p.fora && !p.goleiro);
  const pessoaDe = p => pessoas.find(h => h.p === p.i), temGente = t => pessoas.some(h => h.lado === t && h.p >= 0);
  const colegas = nivelBase === NIVEIS.dificil ? NIVEIS.facil : nivelBase === NIVEIS.medio ? { ...NIVEIS.medio, vel: .86, roubo: .5, goleiro: .66, chuta: .55 } : NIVEIS.medio, nivelDe = p => (temGente(p.time) && !temGente(1 - p.time) ? colegas : nivelBase);   // os robôs do seu time não jogam por você
  const velMax = p => CONFIG.velocidade * velK * (.78 + .0045 * p.atr.vel) * (pessoaDe(p) ? 1 : nivelDe(p).vel);
  const maisPerto = (l, o) => l.reduce((a, b) => (!a || dist(b, o) < dist(a, o) ? b : a), null);

  for (const t of [0, 1]) {
    const esc = (extras.escalacoes && extras.escalacoes[t] || []).slice(), usados = new Set();
    esquema.forEach(([setor, fx, fy], k) => {
      const i = esc.findIndex((c, j) => c && c.setor === setor && !usados.has(j)), c = i >= 0 ? esc[i] : null; if (i >= 0) usados.add(i);
      const b = setor === "G" ? { vel: 55, chu: 45, pas: 55, dri: 40, def: 62 } : setor === "D" ? { vel: 58, chu: 46, pas: 55, dri: 48, def: 64 } : setor === "M" ? { vel: 60, chu: 55, pas: 62, dri: 58, def: 52 } : { vel: 63, chu: 63, pas: 54, dri: 60, def: 38 };
      const atr = c ? { ...c.atr } : Object.fromEntries(Object.entries(b).map(([q, v]) => [q, Math.round(v + sorteio(-4, 4))]));
      gente.push({ i: gente.length, time: t, k, setor, goleiro: k === 0, fx, fy, numero: NUMEROS[n][k], nome: c ? c.nome : "", camisa: c ? c.camisa || c.nome : "", visual: c ? c.visual : null, craque: c ? c.id : null, atr,
        x: 0, y: 0, vx: 0, vy: 0, ang: 0, ax: 1, ay: 0, est: 0, tEst: 0, trava: 0, guarda: 0, pensa: Math.random() * .3, alvoX: 0, alvoY: 0, pressa: 1, mexe: false, amarelos: 0, fora: false, sx: 0, sy: 0, tocou: false, reage: 0, posse: 0, veioDe: null, veioT: -9, semCarrinho: 0 });
    });
    const vagas = [...linha(t)].reverse(); pessoas.filter(h => h.lado === t).forEach((h, i) => { h.p = vagas[i] ? vagas[i].i : -1; });
  }
  { /* craques comprados: os robôs do outro time sobem metade da diferença, para o jogo não ficar fácil demais */
    const media = t => { const l = gente.filter(p => p.time === t); return l.reduce((s, p) => s + Object.values(p.atr).reduce((a, b) => a + b, 0) / 5, 0) / l.length; }, dif = media(0) - media(1);
    if (nivelBase !== NIVEIS.facil && Math.abs(dif) > 1) for (const p of gente) if (p.time === (dif > 0 ? 1 : 0)) for (const k in p.atr) p.atr[k] = Math.min(99, Math.round(p.atr[k] + Math.abs(dif) * .5)); }
  const olhar = (p, a) => { p.ang = a; p.ax = Math.cos(a); p.ay = Math.sin(a); };

  function arrumar(t) {             // todos nos seus lugares para a saída de bola do time t
    for (const p of gente) {
      if (p.fora) continue; const abre = p.time === t && p.k === n - 1, apoio = p.time === t && p.k === n - 2 && n > 5, o = lugar(p.time, Math.min(p.fx * .8, .44), p.fy);
      if (abre) { o.x = C.cx - rumo(t) * 30; o.y = C.meio; } if (apoio) { o.x = C.cx - rumo(t) * 60; o.y = C.meio + 260 * C.k + 60; }
      if (p.time !== t && Math.hypot(o.x - C.cx, o.y - C.meio) < C.circulo + 40) o.x = C.cx - rumo(p.time) * (C.circulo + 60);
      Object.assign(p, { x: o.x, y: o.y, vx: 0, vy: 0, est: 0, tEst: 0, trava: 0, mexe: false, alvoX: o.x, alvoY: o.y }); olhar(p, rumo(p.time) > 0 ? 0 : Math.PI);
    }
  }
  function parar(tipo, t, x, y, texto) {
    fase = "parado"; const perto = l => maisPerto(l.length ? l : emCampo(t), { x, y }), bons = linha(t).length ? linha(t) : emCampo(t);
    const cobra = tipo === "tirometa" ? gente.find(p => p.time === t && p.goleiro && !p.fora) || perto(linha(t)) : tipo === "penalti" ? bons.reduce((a, b) => (b.atr.chu > a.atr.chu ? b : a)) : tipo === "saida" ? gente.find(p => p.time === t && p.k === n - 1 && !p.fora) || perto(linha(t)) : perto(linha(t));
    parado = { tipo, time: t, x, y, t: 0, cobra, limite: 5 };
    Object.assign(bola, { x, y, z: 0, vx: 0, vy: 0, vz: 0, dono: null, para: null, chute: 0, cruzou: null }); bola.ultimo = null;
    const h = pessoas.filter(q => q.lado === t && q.p >= 0).sort((a, b) => dist(gente[a.p], bola) - dist(gente[b.p], bola))[0];
    if (h && !cobra.goleiro && !pessoas.some(q => q !== h && q.p === cobra.i)) h.p = cobra.i;
    if (texto) api.evento("apito", texto);
  }
  function saida(t) { arrumar(t); parar("saida", t, C.cx, C.meio); espera = 1; }
  saida(0);

  /* ---------- bola ---------- */
  function soltar(p, ang, forca, sobe, som) {
    olhar(p, ang); p.est = E.CHUTE; p.tEst = .32; p.trava = .3;
    Object.assign(bola, { dono: null, x: p.x + p.ax * 40, y: p.y + p.ay * 40, vx: p.ax * forca, vy: p.ay * forca, vz: sobe, ultimo: p, para: null, chute: 0, quem: pessoaDe(p) || null, quemDe: p }); if (som) api.evento(som);
  }
  const apertado = p => gente.some(q => q.time !== p.time && !q.fora && dist(p, q) < 95);
  function aoGol(p, mira, rasteiro, penal, falta) {
    const gx = golContra(p.time), d = Math.abs(gx - p.x), q = p.atr.chu, nv = pessoaDe(p) ? nivelBase.mira : nivelDe(p).erro, forca = penal ? 1500 : (CONFIG.forcaChute + q * 5) * (rasteiro ? .92 : 1);
    const erro = gauss() * (.26 - .0015 * q) * (1 + d / 2500) * (penal ? .35 : falta ? .6 : 1) * (apertado(p) ? 1.5 : 1) * nv * (rasteiro ? 1.3 : 1), ty = C.meio + lim(mira, -1, 1) * (C.gol - (penal ? 20 : 34)), ang = Math.atan2(ty - p.y, gx - p.x) + erro;
    const t = d / forca, alto = rasteiro ? 14 : lim(sorteio(12, 150) + gauss() * d * .12 * (1.5 - q / 100) * nv, 6, 420);
    soltar(p, ang, forca, lim((alto + G / 2 * t * t) / Math.max(t, .05), 0, 620), "chute"); bola.chute = ++nChute; stats.chutes[p.time]++;
  }
  function tocar(p, q, alto, forcado) {       // passe para o companheiro q, na frente dele
    if (!q) return soltar(p, p.ang, 900, 200, "passe");
    const d0 = dist(p, q), tv = d0 / 900, alvo = { x: q.x + q.vx * tv * .8 + rumo(p.time) * (forcado ? 0 : 40), y: q.y + q.vy * tv * .8 }, d = dist(p, alvo) || 1, pas = p.atr.pas;
    const erro = gauss() * (.09 - .0006 * pas) * (pessoaDe(p) ? .7 : nivelDe(p).erro), ang = Math.atan2(alvo.y - p.y, alvo.x - p.x) + erro;
    if (alto) { const v = lim(d * .95, 620, 1500), t = d / v; soltar(p, ang, v, lim(G * t / 2, 150, 700), "passe"); }
    else soltar(p, ang, lim(d * 1.12 + 360, 600, CONFIG.forcaPasse * (.9 + .002 * pas)), 0, "passe");
    bola.para = q; q.veioDe = p; q.veioT = relogio; const h = pessoaDe(p); if (h && !q.goleiro && !pessoaDe(q)) { h.p = q.i; h.troca = 0; }      // quem passa segue jogando com quem recebe
  }
  const tapado = (p, q, folga = 70) => { const dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy || 1; return gente.some(o => { if (o.time === p.time || o.fora) return false; const u = ((o.x - p.x) * dx + (o.y - p.y) * dy) / l2; return u > .08 && u < .95 && Math.hypot(p.x + dx * u - o.x, p.y + dy * u - o.y) < folga + Math.sqrt(l2) * .03; }); };
  function melhorPasse(p, dir, semRuido) {
    let melhor = null, nota = -1e9, alto = false; const s = rumo(p.time), nv = nivelDe(p);
    for (const q of emCampo(p.time)) {
      if (q === p || q.est === E.CAIDO) continue; const d = dist(p, q); if (d < 130 || d > 2700) continue;
      const fecha = tapado(p, q), marca = Math.min(420, ...gente.filter(o => o.time !== p.time && !o.fora).map(o => dist(o, q)));
      let v = dir ? ((q.x - p.x) * dir.x + (q.y - p.y) * dir.y) / d * 1000 - d * .12 + marca * .2 - (fecha ? 300 : 0) - (q.goleiro ? 450 : 0) : (q.x - p.x) * s * .55 + marca * .55 - d * .12 - (fecha ? (d > 650 ? 260 : 520) : 0) + (naArea(1 - p.time, q) ? 140 : 0) - (q.goleiro ? 450 : 0);
      if (!dir && q === p.veioDe && relogio - p.veioT < 4) v -= 300; if (!dir && !semRuido) v += gauss() * 110 * nv.erro; if (v > nota) { nota = v; melhor = q; alto = (fecha && d > 900) || d > 2300; }
    }
    return melhor && { q: melhor, nota, alto };
  }

  /* ---------- jogadas ---------- */
  function carrinho(p, dx, dy) {
    if (p.est !== E.LIVRE && p.est !== E.CHUTE) return; const d = Math.hypot(dx, dy); if (d > .2) olhar(p, Math.atan2(dy, dx));
    if (bola.dono === p) { const perto = Math.abs(golContra(p.time) - p.x) < C.L * .3 && p.ax * rumo(p.time) > .2; if (perto) aoGol(p, lim((p.y - C.meio) / C.gol * -.4 + gauss() * .5, -1, 1), true); else soltar(p, p.ang, 900, 20, "chute"); }
    Object.assign(p, { est: E.CARRINHO, tEst: .55, sx: p.ax, sy: p.ay, tocou: false, trava: 0 }); api.evento("carrinho");
  }
  function derrubar(p, t) { p.est = E.CAIDO; p.tEst = t; p.vx *= .3; p.vy *= .3; }
  function falta(autor, vitima, deTras) {
    const t = vitima.time, x = lim(vitima.x, C.x1 + 20, C.x2 - 20), y = lim(vitima.y, C.y1 + 20, C.y2 - 20), penal = naArea(autor.time, { x, y }); stats.faltas[autor.time]++;
    derrubar(vitima, 1.1); let texto = penal ? "Pênalti!" : "Falta!";
    if (Math.random() < (deTras ? .75 : .22)) {
      autor.amarelos = Math.min(2, autor.amarelos + 1); if (autor.amarelos >= 2 && linha(autor.time).length <= 3) autor.amarelos = 1;          // time com pouca gente não perde mais ninguém
      if (autor.amarelos >= 2) { autor.fora = true; stats.vermelhos[autor.time]++; texto += " Cartão vermelho" + (autor.nome ? " para " + autor.nome : "") + "!"; for (const h of pessoas) if (h.p === autor.i) { const q = maisPerto(linha(autor.time).filter(o => !pessoaDe(o)), bola); h.p = q ? q.i : -1; } bola.cartao = [autor.i, 2, relogio]; }
      else { stats.amarelos[autor.time]++; texto += " Cartão amarelo" + (autor.nome ? " para " + autor.nome : "") + "."; bola.cartao = [autor.i, 1, relogio]; }
    }
    if (penal) parar("penalti", t, golDe(autor.time) + rumo(autor.time) * C.penalti, C.meio, texto); else parar("falta", t, x, y, texto);
  }
  function deslizar(p, dt) {
    const f = Math.max(0, p.tEst / .55), v = velMax(p) * 1.45 * (.25 + .75 * f); p.vx = p.sx * v; p.vy = p.sy * v; p.x = lim(p.x + p.vx * dt, C.x1 - 170, C.x2 + 170); p.y = lim(p.y + p.vy * dt, C.y1 - 170, C.y2 + 170); p.mexe = false;
    if (p.tocou || fase !== "jogo") return; const pe = { x: p.x + p.sx * 34, y: p.y + p.sy * 34 }, d = bola.dono;
    if (bola.z < 70 && dist(pe, bola) < 32 + p.atr.def * .14 && !(d && (d.time === p.time || (d.goleiro && naArea(d.time, d))))) {
      p.tocou = true; const perto = Math.abs(golContra(p.time) - p.x) < C.L * .24 && p.sx * rumo(p.time) > .25;
      if (d) { d.trava = .7; if (Math.random() < .2) derrubar(d, .7); }
      bola.dono = null; bola.ultimo = p; bola.para = null; bola.chute = 0; bola.quem = pessoaDe(p) || null; bola.quemDe = p;
      if (perto) { const a = Math.atan2(C.meio + lim(bola.y - C.meio, -C.gol * .7, C.gol * .7) - bola.y, golContra(p.time) - bola.x); bola.vx = Math.cos(a) * 1250; bola.vy = Math.sin(a) * 1250; bola.vz = 60; bola.chute = ++nChute; stats.chutes[p.time]++; api.evento("chute"); }
      else { bola.vx = p.sx * 520 + p.vx * .3; bola.vy = p.sy * 520 + p.vy * .3; bola.vz = 40; api.evento("passe"); }
      return;
    }
    for (const o of gente) {
      if (o.time === p.time || o.fora || o.est === E.CAIDO || (o.goleiro && bola.dono === o)) continue;
      if (dist(pe, o) < 46 && (bola.dono === o || dist(o, bola) < 130)) { p.tocou = true; return falta(p, o, p.sx * o.ax + p.sy * o.ay > .45); }
    }
  }
  function cabecear(p, c) {
    const s = rumo(p.time), gx = golContra(p.time), dg = Math.abs(gx - p.x); p.est = E.CABECA; p.tEst = .45; p.trava = .35; bola.quem = pessoaDe(p) || null; bola.quemDe = p; bola.ultimo = p; bola.para = null; bola.dono = null; bola.chute = 0;
    const manda = (tx, ty, v, vz) => { const a = Math.atan2(ty - p.y, tx - p.x) + gauss() * .09; olhar(p, a); bola.vx = Math.cos(a) * v; bola.vy = Math.sin(a) * v; bola.vz = vz; };
    if (dg < 900 * (.6 + .4 * C.k) && !(c && c.passe)) { manda(gx, C.meio + sorteio(-.8, .8) * C.gol, 880 + p.atr.chu * 4, -60); bola.chute = ++nChute; stats.chutes[p.time]++; api.evento("chute"); return; }
    const o = melhorPasse(p, c && Math.hypot(c.x, c.y) > .3 ? c : null); if (o && (avanco(p.time, p.x) > .3 || c)) { manda(o.q.x, o.q.y, lim(dist(p, o.q) * 1.1, 450, 900), 90); bola.para = o.q; const h = pessoaDe(p); if (h && !pessoaDe(o.q) && !o.q.goleiro) h.p = o.q.i; }
    else manda(p.x + s * 500, p.y + (p.y > C.meio ? 200 : -200), 820, 330);
    api.evento("passe");
  }

  /* ---------- robôs ---------- */
  function irPara(p, x, y, pressa = 1) { p.alvoX = x; p.alvoY = y; p.pressa = pressa; }
  function intercepta(p) {          // onde este jogador alcança a bola solta
    let x = bola.x, y = bola.y, vx = bola.vx, vy = bola.vy; const v = velMax(p);
    for (let t = 0; t <= 2.6; t += .13) { if (Math.hypot(x - p.x, y - p.y) <= v * t + 30) break; x += vx * .13; y += vy * .13; const a = Math.exp(-.55 * .13); vx *= a; vy *= a; }
    return { x: lim(x, C.x1 - 40, C.x2 + 40), y: lim(y, C.y1 - 40, C.y2 + 40) };
  }
  function comBola(p) {
    const t = p.time, s = rumo(t), gx = golContra(t), dg = Math.abs(gx - p.x), nv = nivelDe(p), rival = maisPerto(gente.filter(q => q.time !== t && !q.fora && !q.goleiro), p), aperto = rival ? dist(p, rival) : 999;
    const alcance = 1080 * (n === 5 ? .7 + .3 * C.k : .55 + .45 * C.k), fora = Math.abs(p.y - C.meio), humanoPerto = rival && pessoaDe(rival) && aperto < 200;
    if (dg < alcance && fora < dg * .85 + C.gol && relogio > (p.proxChute || 0) && (p.proxChute = relogio + .22) && Math.random() < (n === 7 ? .6 : 1) * (dg < alcance * .5 ? (aperto < 110 ? .16 : .36) : aperto > 200 ? .08 : .03) * nv.chuta) return aoGol(p, sorteio(-1.08, 1.08));
    const cedo = p.posse < (aperto > 150 ? .9 : .5) && aperto > 70;
    const o = melhorPasse(p);
    if (!cedo && fora > C.H * .27 && avanco(t, p.x) > .74 && Math.random() < .35) {              // cruzamento da ponta
      const na = linha(t).filter(q => q !== p && naArea(1 - t, q, 120)); if (na.length) return tocar(p, na[Math.random() * na.length | 0], true);
      const a = Math.atan2(C.meio - p.y, gx - s * C.penalti - p.x), d = Math.hypot(C.meio - p.y, gx - s * C.penalti - p.x), v = lim(d * .95, 620, 1500); return soltar(p, a, v, G * d / v / 2, "passe");
    }
    if (o && !cedo && (aperto < 125 || humanoPerto ? Math.random() < .5 : o.nota > 380 && Math.random() < .1)) return tocar(p, o.q, o.alto);
    if (!cedo && aperto < 80 && avanco(t, p.x) < .3 && Math.random() < .5) return soltar(p, Math.atan2(sorteio(-.5, .5), s), 1300, 420, "chute");   // bico para longe na defesa
    let ty = lim(p.y * .75 + C.meio * .25, C.y1 + 80, C.y2 - 80); if (rival && aperto < 260 && (rival.x - p.x) * s > -20) ty += (p.y >= rival.y ? 1 : -1) * 230;
    irPara(p, gx - s * 150, lim(ty, C.y1 + 60, C.y2 - 60), .97);
  }
  function pensar(p) {
    const t = p.time, s = rumo(t), com = bola.dono, nosso = com ? com.time === t : bola.ultimo && bola.ultimo.time === t, bp = avanco(t, bola.x), by = (bola.y - C.y1) / C.H;
    if (fase === "parado") return bolaParada(p);
    if (com === p) return comBola(p);
    if (bola.para === p && !com) { const o = intercepta(p); return irPara(p, o.x, o.y); }
    const bots = linha(t).filter(q => !pessoaDe(q) && q.est !== E.CAIDO);
    if (!com) {                                                         // bola solta: o mais perto corre nela
      const m = bots.reduce((a, b) => (!a || dist(b, bola) < dist(a, bola) ? b : a), null);
      if (m === p && !(bola.para && bola.para.time === t && dist(bola.para, bola) < dist(p, bola))) { const o = intercepta(p); return irPara(p, o.x, o.y); }
    } else if (com.time !== t && !(com.goleiro && naArea(com.time, com))) {                      // marcação: um aperta, outro cobre
      const ordem = bots.slice().sort((a, b) => dist(a, bola) - dist(b, bola)), humano = linha(t).some(q => pessoaDe(q) && dist(q, bola) < 260);
      if (ordem[0] === p && !humano) {
        const d = dist(p, com), nv = nivelDe(p), frente = (p.x - com.x) * com.ax + (p.y - com.y) * com.ay;
        if (d < 150 && d > 55 && p.est === E.LIVRE && frente > -20 && !naArea(t, p) && relogio > p.semCarrinho && Math.random() < nv.carrinho * 5 * nv.pensa) { p.semCarrinho = relogio + nv.descanso; return carrinho(p, bola.x - p.x, bola.y - p.y); }
        return irPara(p, bola.x + com.vx * .15, bola.y + com.vy * .15);
      }
      if (ordem[humano ? 0 : 1] === p && pessoaDe(com) && com.posse > 2) return irPara(p, bola.x, bola.y);
      if (ordem[humano ? 0 : 1] === p && bp < .6) { const gx = golDe(t), d = Math.hypot(bola.x - gx, bola.y - C.meio) || 1; return irPara(p, bola.x + (gx - bola.x) / d * 260, bola.y + (C.meio - bola.y) / d * 260); }
    }
    /* lugar no esquema, acompanhando a bola */
    const faixa = p.setor === "D" ? [.07, .6] : p.setor === "M" ? [.18, .82] : [.34, .93];
    let fx = lim(p.fx + (bp - .36) * .6 + (nosso ? .07 : -.05), faixa[0], faixa[1]), fy = lim(p.fy + (by * (s > 0 ? 1 : -1) + (s > 0 ? 0 : 1) - .5) * .34, .04, .96);
    if (!nosso && p.setor !== "A" && nivelDe(p) !== NIVEIS.facil) { const aperta = nivelDe(p) === NIVEIS.dificil ? .5 : .75; fy = lim(.5 + (p.fy - .5) * aperta + (by * (s > 0 ? 1 : -1) + (s > 0 ? 0 : 1) - .5) * (aperta < .6 ? .75 : .5), .04, .96); }
    if (nosso && p.setor === "A" && bp > .4) { fx = Math.min(.93, Math.max(fx, bp + .1)); fy = fy * .6 + .2; if (bp > .7 && (by < .22 || by > .78)) { fx = .93; fy = p.k % 2 ? .43 : .57; } }
    const o = lugar(t, fx, fy);
    if (!nosso && p.setor !== "A") {                                    // fica do lado do gol de quem está na sua zona
      const r = maisPerto(gente.filter(q => q.time !== t && !q.fora && !q.goleiro && Math.hypot(q.x - o.x, q.y - o.y) < 420), o);
      if (r) { o.x = o.x * .35 + (r.x - s * 85) * .65; o.y = o.y * .35 + (r.y + Math.sign(bola.y - r.y) * 25) * .65; }
    }
    irPara(p, o.x, o.y, dist(p, bola) > 900 && dist(p, o) < 500 ? .55 : nosso || bp < .45 ? 1 : .8);
  }
  function bolaParada(p) {
    const a = parado, t = p.time, meu = a.time === t, s = rumo(t);
    if (a.cobra === p) { const fora = a.tipo === "lateral" ? Math.sign(a.y - C.meio) * 30 : 0, tras = a.tipo === "lateral" ? 0 : rumo(t) * 36; return irPara(p, a.x - tras, a.y + fora, 1.25); }
    if (a.tipo === "saida") return irPara(p, p.x, p.y, 0);
    let fx = p.fx, fy = p.fy; const bp = avanco(t, a.x), by = ((a.y - C.y1) / C.H) * (s > 0 ? 1 : -1) + (s > 0 ? 0 : 1);
    fx = lim(p.fx + (bp - .36) * .6, .07, .93); fy = lim(p.fy + (by - .5) * .3, .05, .95);
    if (a.tipo === "escanteio" || (a.tipo === "falta" && (meu ? bp > .7 : bp < .3))) { const q = [[.93, .42], [.93, .58], [.88, .5], [.85, .4], [.85, .6], [.8, .5]][p.k % 6]; if (meu && p.setor !== "D") { fx = q[0]; fy = q[1]; } if (!meu && p.setor !== "A") { fx = 1 - q[0] - .02; fy = 1 - q[1] + (p.k % 2 ? .03 : -.03); } }
    if (a.tipo === "falta" && !meu && p.setor === "M") {                          // barreira
      const gx = golDe(t), dg = Math.hypot(gx - a.x, C.meio - a.y) || 1, m = linha(t).filter(q => q.setor === "M"), i = m.indexOf(p); if (dg < 1500 * (.55 + .45 * C.k) && i < 3) { const r = 430 * (.6 + .4 * C.k) + 20, ux = (gx - a.x) / dg, uy = (C.meio - a.y) / dg; return irPara(p, a.x + ux * r - uy * (i - 1) * 52, a.y + uy * r + ux * (i - 1) * 52); }
    }
    if (a.tipo === "penalti") { fx = meu ? .74 : .26; fx = lim(fx, .05, .95); }
    if (a.tipo === "tirometa") fx = meu ? lim(p.fx + .08, .2, .7) : lim(p.fx + .1, .3, .75);
    const o = lugar(t, fx, fy); if (a.tipo === "lateral" && meu && dist(o, a) > 900 && p.k % 3 === a.cobra.k % 3) { o.x = a.x + s * sorteio(-200, 420); o.y = a.y + Math.sign(C.meio - a.y) * sorteio(250, 500); }
    irPara(p, o.x, o.y);
  }
  function cobrar(c) {              // c = controle da pessoa, ou null para o robô decidir
    const a = parado, p = a.cobra, t = p.time, s = rumo(t), gx = golContra(t), dg = Math.hypot(gx - a.x, C.meio - a.y), dir = c && Math.hypot(c.x, c.y) > .3 ? c : null;
    bola.dono = p; fase = "jogo"; parado = null; const quer = c ? (c.chute ? "chute" : "passe") : null;
    if (a.tipo === "penalti") {                                           // o goleiro escolhe um canto antes do chute
      const m = c ? lim(c.y * .85 + gauss() * .12, -1, 1) : (Math.random() < .5 ? -1 : 1) * sorteio(.45, 1), g = gente.find(q => q.goleiro && q.time !== t && !q.fora); aoGol(p, m, false, true);
      if (g) { const certo = Math.random() < lim((nivelDe(g).goleiro - .1) * .5, .25, .5), lado = (Math.sign(m) || 1) * (certo ? 1 : -1); if (Math.random() < .25) g.viu = bola.chute; else Object.assign(g, { est: E.MERGULHO, tEst: .7, sy: lado, sx: 0, mergulho: 470, viu: bola.chute }); }
      return;
    }
    if (a.tipo === "tirometa") { const livre = !c && maisPerto(linha(t).filter(q => q.setor === "D" && !tapado(p, q, 160) && !gente.some(r => r.time !== t && dist(r, q) < 300)), p); if (livre) return tocar(p, livre, false); const o = melhorPasse(p, dir, true); if (quer !== "chute" && o && !tapado(p, o.q, 160) && dist(p, o.q) < 1800 && (c || nivelDe(p) !== NIVEIS.dificil || Math.random() < .6)) return tocar(p, o.q, false); const q = maisPerto(linha(t).filter(m => m.setor !== "D"), { x: C.cx, y: C.meio + sorteio(-400, 400) }) || linha(t)[0]; return tocar(p, q, true); }
    if (a.tipo === "escanteio" && quer !== "passe") { const alvo = { x: gx - s * sorteio(300, 520) * (.5 + .5 * C.k), y: C.meio + sorteio(-150, 150) }, d = dist(p, alvo), v = lim(d * .95, 620, 1500); soltar(p, Math.atan2(alvo.y - p.y, alvo.x - p.x) + gauss() * .04, v, G * d / v / 2 + 170 * v / d, "passe"); bola.para = maisPerto(linha(t).filter(q => q !== p), alvo); return; }
    if (a.tipo === "falta" && quer !== "passe" && dg < 1500 * (.55 + .45 * C.k) && (c || Math.random() < .7)) { aoGol(p, c ? lim(c.y * 1.3, -1, 1) : sorteio(-1, 1), false, false, true); bola.vz = Math.max(bola.vz, 330 + dg * .1); return; }
    if (a.tipo === "falta" && !c && avanco(t, a.x) > .62) { const na = linha(t).filter(q => q !== p && naArea(1 - t, q, 100)); if (na.length) return tocar(p, na[Math.random() * na.length | 0], true); }
    const o = melhorPasse(p, dir, true); if (o) { if (a.tipo === "lateral") { tocar(p, o.q, dist(p, o.q) > 650, true); p.est = E.ARREMESSO; bola.x = a.x; bola.y = a.y + Math.sign(C.meio - a.y) * 16; bola.z = 90; bola.vz = Math.min(Math.max(bola.vz, 40), dist(p, o.q) > 650 ? 500 : 60); return; } return tocar(p, o.q, quer === "chute" || o.alto); }
    soltar(p, Math.atan2(C.meio - p.y, s * 300), 800, 200, "passe"); if (a.tipo === "lateral") { bola.x = a.x; bola.y = a.y + Math.sign(C.meio - a.y) * 16; }
  }
  function goleiro(p, dt) {
    const t = p.time, s = rumo(t), gx = golDe(t), nv = nivelDe(p);
    if (fase === "parado") { if (parado.cobra === p) return bolaParada(p); return irPara(p, gx + s * 40, C.meio, .8); }
    if (bola.dono === p) {
      p.mexe = false; irPara(p, p.x, p.y, 0);
      if ((p.guarda -= dt) <= 0) { const o = melhorPasse(p, null, true); if (o && !tapado(p, o.q, 150) && Math.random() < .7) tocar(p, o.q, dist(p, o.q) > 900); else tocar(p, maisPerto(linha(t).filter(q => q.setor !== "D"), { x: C.cx, y: C.meio + sorteio(-500, 500) }) || linha(t)[0], true); }
      return;
    }
    /* chute vindo: calcula onde a bola cruza a linha e se joga */
    const vindo = !bola.dono && bola.vx * -s > 420, tg = vindo ? (gx + s * 30 - bola.x) / bola.vx : -1;
    if (vindo && tg > 0 && tg < 2 && p.est === E.LIVRE) {
      const yg = bola.y + bola.vy * tg, zg = bola.z + bola.vz * tg - G / 2 * tg * tg;
      if (Math.abs(yg - C.meio) < C.gol + 70 && zg < CONFIG.trave + 70) {
        if (bola.chute !== p.viu) { p.viu = bola.chute; p.reage = (.15 + .22 * (1 - p.atr.def / 100)) / nv.goleiro; }
        if ((p.reage -= dt) <= 0) { const falta = yg - p.y; if (Math.abs(falta) > 52 && tg > .55) return irPara(p, gx + s * 34, yg, 1.2); if (Math.abs(falta) > 52) { p.est = E.MERGULHO; p.tEst = lim(tg + .12, .3, .75); p.sy = Math.sign(falta); p.sx = 0; p.mergulho = Math.min(Math.abs(falta) / Math.max(tg, .12), 620 * (.72 + .005 * p.atr.def) * nv.goleiro); olhar(p, s > 0 ? 0 : Math.PI); return; } return irPara(p, gx + s * 34, yg, 1); }
        return irPara(p, gx + s * 38, p.y * .5 + yg * .5, 1);
      }
    }
    const d = Math.hypot(bola.x - gx, bola.y - C.meio) || 1, rival = bola.dono && bola.dono.time !== t ? bola.dono : null;
    const solta = !bola.dono && naArea(t, bola, -20) && Math.hypot(bola.vx, bola.vy) < 420 && !gente.some(q => q.time !== t && !q.fora && dist(q, bola) < dist(p, bola) - 60);
    if (solta) { const o = intercepta(p); return irPara(p, o.x, o.y, 1); }
    let r = lim(d * .11, 46, 300 * (.5 + .5 * C.k)); if (rival && naArea(t, rival, 40) && !linha(t).some(q => dist(q, rival) < 100)) r = Math.min(d - 90, d * .55);
    irPara(p, gx + (bola.x - gx) / d * r, C.meio + lim((bola.y - C.meio) / d * r, -C.gol + 20, C.gol - 20), .9);
  }

  /* ---------- pessoas ---------- */
  function pessoa(h, p, c, dt) {
    const t = p.time, s = rumo(t); h.troca = Math.max(0, h.troca - dt);
    if (c.trocar) {                                                     // passa para o companheiro mais perto da bola; apertando de novo, o seguinte
      const o = bola.dono && bola.dono.time !== t ? cobertura(t) : bola, l = linha(t).filter(q => q !== p && !pessoaDe(q) && q.est !== E.CAIDO).sort((a, b) => dist(a, o) - dist(b, o)), q = l[h.troca > 0 ? Math.min(1, l.length - 1) : 0];
      if (q && bola.dono !== p) { h.p = q.i; h.troca = 1.2; return true; }
    }
    if (fase === "parado") {
      if (parado.cobra !== p) { irPara(p, p.x + c.x * 200, p.y + c.y * 200, Math.hypot(c.x, c.y)); return; }
      bolaParada(p); if (parado.t > .9 && dist(p, bola) < 80 && (c.chute || c.passe || c.carrinho)) cobrar(c); return;
    }
    if (p.est === E.CARRINHO || p.est === E.CAIDO || p.est === E.MERGULHO) return;
    irPara(p, p.x + c.x * 300, p.y + c.y * 300, Math.min(1, Math.hypot(c.x, c.y)));
    if (c.carrinho && !p.goleiro) return void carrinho(p, c.x, c.y);
    if (bola.dono === p) {
      if (p.goleiro && (p.guarda -= dt) < -2.5) { const o = melhorPasse(p, null, true); if (o) tocar(p, o.q, dist(p, o.q) > 900); return; }
      if (c.chute) { if (p.ax * s > -.3 && Math.abs(golContra(t) - p.x) < C.L * .3) aoGol(p, lim(c.y * 1.25, -1, 1)); else soltar(p, p.ang, 1350, 380, "chute"); }
      else if (c.passe) { const o = melhorPasse(p, Math.hypot(c.x, c.y) > .3 ? c : null, true); if (o) tocar(p, o.q, o.alto); }
    }
  }

  /* ---------- física ---------- */
  function andar(p, dt) {
    if (p.est === E.CARRINHO) return deslizar(p, dt);
    if (p.est === E.MERGULHO) { p.vy = p.sy * p.mergulho; p.vx = 0; p.y = lim(p.y + p.vy * dt, C.meio - C.gol - 40, C.meio + C.gol + 40); p.mexe = false; return; }
    if (p.est === E.CAIDO) { p.vx *= .85; p.vy *= .85; p.x = lim(p.x + p.vx * dt, C.x1 - 170, C.x2 + 170); p.y = lim(p.y + p.vy * dt, C.y1 - 170, C.y2 + 170); p.mexe = false; return; }
    let dx = p.alvoX - p.x, dy = p.alvoY - p.y; const d = Math.hypot(dx, dy), vmax = velMax(p) * (bola.dono === p ? (pessoaDe(p) ? nivelBase.conduz + .0008 * p.atr.dri : .86 + .0012 * p.atr.dri) : 1) * Math.min(1.3, p.pressa);
    const quer = d < 6 ? 0 : Math.min(1, d / 50 + .15); dx = d ? dx / d * quer * vmax : 0; dy = d ? dy / d * quer * vmax : 0;
    const ex = dx - p.vx, ey = dy - p.vy, e = Math.hypot(ex, ey), freia = dx * p.vx + dy * p.vy < 0 || !quer, ac = (freia ? 2200 : bola.dono === p ? 1300 : 1600) * dt; if (e <= ac) { p.vx = dx; p.vy = dy; } else { p.vx += ex / e * ac; p.vy += ey / e * ac; }
    p.x = lim(p.x + p.vx * dt, C.x1 - 170, C.x2 + 170); p.y = lim(p.y + p.vy * dt, C.y1 - 170, C.y2 + 170);
    const v = Math.hypot(p.vx, p.vy); p.mexe = v > 35;
    if (v > 50 && p.est !== E.CHUTE) { const a = Math.atan2(p.vy, p.vx), g = Math.atan2(Math.sin(a - p.ang), Math.cos(a - p.ang)); olhar(p, p.ang + lim(g, -8 * dt, 8 * dt)); if (Math.abs(g) > 1.6) { p.vx *= 1 - 2.5 * dt; p.vy *= 1 - 2.5 * dt; } }
    else if (v <= 50 && p.est === E.LIVRE && fase === "jogo" && bola.dono !== p) { const a = Math.atan2(bola.y - p.y, bola.x - p.x), g = Math.atan2(Math.sin(a - p.ang), Math.cos(a - p.ang)); olhar(p, p.ang + lim(g, -6 * dt, 6 * dt)); }
  }
  function foraDeCampo() {
    const b = bola, u = b.ultimo ? b.ultimo.time : 0;
    if (b.y < C.y1 - 10 || b.y > C.y2 + 10) { parar("lateral", 1 - u, lim(b.x, C.x1 + 30, C.x2 - 30), b.y < C.meio ? C.y1 : C.y2, "Lateral"); return true; }
    if (b.x < C.x1 - 12 || b.x > C.x2 + 12) {
      const ladoX = b.x < C.cx ? C.x1 : C.x2, defende = golDe(0) === ladoX ? 0 : 1, dy = Math.abs((b.cruzou ?? b.y) - C.meio);
      if (dy < C.gol - 8 && b.z < CONFIG.trave - 6) {                    // gol
        const t = 1 - defende, autor = b.ultimo; gols[t]++; fase = "gol"; espera = 3; saiu = defende; b.vx *= .25; b.vy *= .25;
        const contra = autor && autor.time !== t, h = autor && !contra && b.quemDe === autor && b.quem && b.quem.lado === t ? b.quem : null; if (h) h.gols++;
        api.evento("gol", contra ? "Gol contra! Ponto do " + nomes[t] : autor && autor.nome ? `Gol de ${autor.nome}!` : "Gol do " + nomes[t] + "!"); bola.autor = autor ? autor.i : -1; return true;
      }
      if (u === defende) { stats.escanteios[1 - defende]++; parar("escanteio", 1 - defende, ladoX + (ladoX === C.x1 ? 14 : -14), b.y < C.meio ? C.y1 + 14 : C.y2 - 14, "Escanteio"); }
      else parar("tirometa", defende, ladoX + (ladoX === C.x1 ? 1 : -1) * C.pequena.fundo, C.meio + (b.y < C.meio ? -1 : 1) * C.pequena.lado * .5, "Tiro de meta");
      return true;
    }
    return false;
  }
  function moverBola(dt) {
    const b = bola; if (b.dono) { const p = b.dono, m = p.goleiro && naArea(p.time, p); const longe = m ? 26 : 34 + (p.mexe ? 16 * Math.abs(Math.sin(relogio * 9 + p.i)) : 0); b.x = p.x + p.ax * longe; b.y = p.y + p.ay * longe; b.z = m ? 78 : 0; b.vx = p.vx; b.vy = p.vy; b.vz = 0; return; }
    const ax = b.px = b.x, ay = b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= G * dt;
    if (b.z <= 0) { b.z = 0; if (b.vz < -150) { b.vz = -b.vz * .5; b.vx *= .82; b.vy *= .82; } else b.vz = 0; }
    const f = Math.exp(-(b.z > 0 ? .12 : .62) * dt); b.vx *= f; b.vy *= f; if (b.z === 0) { const v = Math.hypot(b.vx, b.vy); if (v > 0) { const r = Math.max(0, v - 55 * dt) / v; b.vx *= r; b.vy *= r; } }
    /* trave e travessão */
    for (const gx of [C.x1, C.x2]) if ((ax - gx) * (b.x - gx) <= 0 && ax !== b.x) {
      const u = (gx - ax) / (b.x - ax), y = b.cruzou = ay + (b.y - ay) * u, dy = Math.abs(y - C.meio), poste = Math.abs(dy - C.gol) < 13 && b.z < CONFIG.trave + 10, cima = dy < C.gol + 13 && Math.abs(b.z - CONFIG.trave) < 12;
      if (poste || cima) { b.x = gx + (ax < gx ? -6 : 6); b.vx = -b.vx * .55; b.cruzou = null; b.vy = b.vy * .7 + (poste ? Math.sign(y - C.meio) * 120 : 0); if (cima) b.vz = Math.abs(b.vz) * .5 + 80; b.chute = 0; api.evento("trave", "Na trave!"); }
    }
  }
  function disputar(dt) {
    const b = bola, v = Math.hypot(b.vx, b.vy);
    const perto = gente.filter(p => !p.fora && p.trava <= 0 && b.dono !== p && p.est !== E.CAIDO && p.est !== E.CARRINHO && dist(p, b) < (p.goleiro ? 70 : 48) + (p.est === E.MERGULHO ? 6 : 0)).sort((x, y) => dist(x, b) - dist(y, b));
    for (const p of perto) {
      const d = b.dono, maos = p.goleiro && naArea(p.time, p, 10), h = pessoaDe(p);
      if (d) {
        if (d.time === p.time || (d.goleiro && naArea(d.time, d))) continue; if (p.est !== E.LIVRE || dist(p, b) > 46) continue;
        const atras = (p.x - d.x) * d.ax + (p.y - d.y) * d.ay < -12, taxa = (h ? nivelBase.pessoa : CONFIG.roubo * nivelDe(p).roubo) * (.45 + p.atr.def / 100) / (.45 + d.atr.dri / 100) * (atras ? .25 : 1);
        if (Math.random() > taxa * dt) { if (atras && !h && Math.random() < 3 * dt) return falta(p, d, true); if (!atras && !h && Math.random() < .35 * dt) return falta(p, d, false); continue; } d.trava = .65; b.dono = p; b.ultimo = p; b.para = null; p.guarda = .9; p.trava = .12; assumir(p); return;
      }
      if (maos && b.z < 270) {                                           // goleiro: segura ou espalma
        const forte = v > 1250 + p.atr.def * 5 || p.est === E.MERGULHO && v > 1100;
        if (b.chute) { b.defendido = b.chute; b.chute = 0; }
        if (forte) { const s = rumo(p.time), lado = b.y >= p.y ? 1 : -1; if (Math.random() < .25) { b.vx = -s * sorteio(260, 340); b.vy = lado * sorteio(60, 220); b.vz = sorteio(600, 700); b.z = Math.max(b.z, 120); } else { b.vx = s * sorteio(160, 420); b.vy = lado * sorteio(260, 640); b.vz = sorteio(120, 330); } b.ultimo = p; p.trava = .25; api.evento("defesa", p.est === E.MERGULHO && v > 950 ? "Que defesa!" : 0); return; }
        b.dono = p; b.ultimo = p; b.para = null; p.guarda = 1.1; if (p.est === E.MERGULHO) { p.est = E.CAIDO; p.tEst = .5; } return;
      }
      if (b.z > 120) { if (b.z < 235 && !p.goleiro && p.est === E.LIVRE && v > 120 && b.ultimo !== p) { if (b.z < 175 && Math.abs(golContra(p.time) - p.x) > 900 && Math.abs(golDe(p.time) - p.x) > 700 && v < 900) { b.dono = p; b.ultimo = p; b.para = null; b.chute = 0; p.guarda = .9; assumir(p); return; } cabecear(p, h ? h.c : null); return; } continue; }
      if (p.est !== E.LIVRE && p.est !== E.CHUTE) continue;
      const rel = Math.hypot(b.vx - p.vx, b.vy - p.vy), domina = rel < 880 + p.atr.pas * 7 || Math.random() < .35;
      const era = b.chute; b.ultimo = p; b.para = null; if (b.chute) b.chute = 0;
      if (era && v > 900 && Math.random() < .6) { const a = Math.atan2(b.vy, b.vx) + (Math.random() < .5 ? 1 : -1) * sorteio(.7, 1.6); b.vx = Math.cos(a) * v * .45; b.vy = Math.sin(a) * v * .45; b.vz = sorteio(60, 260); p.trava = .3; api.evento("passe"); return; }
      if (!domina) { const a = Math.atan2(b.vy, b.vx) + Math.PI + gauss() * .9; b.vx = Math.cos(a) * rel * .3; b.vy = Math.sin(a) * rel * .3; b.vz = sorteio(40, 160); p.trava = .3; api.evento("passe"); return; }
      b.dono = p; p.guarda = .9; p.trava = p.goleiro ? 0 : .1;
      assumir(p); return;
    }
  }
  const cobertura = t => { const gx = golDe(t); return { x: bola.x * .7 + gx * .3, y: bola.y * .7 + C.meio * .3 }; };
  function assumir(p) {             // alguém dominou a bola: acerta quem cada pessoa controla
    const t = p.time, livres = q => !q.goleiro && !pessoaDe(q) && q.est !== E.CAIDO;
    if (!p.goleiro && !pessoaDe(p)) { const h = pessoas.filter(q => q.lado === t && q.p >= 0).sort((x, y) => dist(gente[x.p], p) - dist(gente[y.p], p))[0]; if (h) h.p = p.i; }        // do meu time: a pessoa mais perto assume
    for (const h of pessoas) { if (h.lado === t || h.p < 0 || dist(gente[h.p], bola) < 600 || relogio < (h.auto || 0)) continue; h.auto = relogio + 6; const o = cobertura(h.lado), q = maisPerto(linha(h.lado).filter(livres), o); if (q && dist(q, o) < dist(gente[h.p], o) - 120) h.p = q.i; }
  }
  function afastar() {              // bola parada: adversários longe da cobrança
    const a = parado, r = a.tipo === "lateral" ? 230 : a.tipo === "saida" ? 0 : 430 * (.6 + .4 * C.k);
    for (const p of gente) {
      if (p.fora || p === a.cobra) continue;
      if (a.tipo === "penalti" && !(p.goleiro && p.time !== a.time)) { if (naArea(1 - a.time, p, 30)) p.alvoX = golDe(1 - a.time) + rumo(1 - a.time) * (C.area.fundo + 70); }
      if (a.tipo === "penalti" && p.goleiro && p.time !== a.time) { p.alvoX = golDe(p.time) + rumo(p.time) * 20; p.alvoY = C.meio; }
      if (a.tipo === "tirometa" && p.time !== a.time && naArea(a.time, p, 20)) p.alvoX = golDe(a.time) + rumo(a.time) * (C.area.fundo + 80);
      if (p.time === a.time || !r) continue; const d = Math.hypot(p.alvoX - a.x, p.alvoY - a.y) || 1; if (d < r) { p.alvoX = a.x + (p.alvoX - a.x) / d * r; p.alvoY = a.y + (p.alvoY - a.y) / d * r; }
      const e = dist(p, a) || 1; if (e < r - 40) { p.x += (p.x - a.x) / e * 300 / 60; p.y += (p.y - a.y) / e * 300 / 60; }
    }
  }

  const r = v => Math.round(v);
  const partida = {
    mundo: C, gols, bola, pessoas, gente, stats, nomes, rumo, golDe, medidas: C,
    get fase() { return fase; }, get parado() { return parado; }, get periodo() { return periodo; }, get relogio() { return relogio; }, get total() { return total; },
    passo(dt, ctl) {
      for (const h of pessoas) {                                          // saiu da sala: vira robô; voltou: recebe um jogador livre
        if (!ctl[h.id]) h.p = -1; else if (h.p < 0 || !gente[h.p] || gente[h.p].fora) { const q = maisPerto(linha(h.lado).filter(o => !pessoaDe(o)), bola); h.p = q ? q.i : -1; }
        h.c = ctl[h.id] || null;
      }
      if (fase === "fim") return;
      if (fase === "gol" || fase === "intervalo") {
        moverBola(dt); bola.vx *= .9; bola.vy *= .9; for (const p of gente) { p.vx *= .9; p.vy *= .9; p.mexe = false; if (p.tEst > 0 && (p.tEst -= dt) <= 0) p.est = 0; }
        if ((espera -= dt) <= 0) { if (fase === "intervalo") { periodo = 2; saida(1); } else saida(saiu); } return;
      }
      relogio += dt; if (bola.dono !== donoAntes) { donoAntes = bola.dono; if (donoAntes) donoAntes.posse = 0; } if (bola.dono) { stats.posse[bola.dono.time] += dt; bola.dono.posse += dt; }
      for (const p of gente) { p.trava = Math.max(0, p.trava - dt); if (p.tEst > 0 && (p.tEst -= dt) <= 0) { p.est = p.est === E.CARRINHO || p.est === E.MERGULHO ? (p.tEst = .45, E.CAIDO) : E.LIVRE; } }
      const mandados = new Set();
      for (const h of pessoas) { const p = gente[h.p]; if (p && !p.fora && h.c) { mandados.add(p); if (pessoa(h, p, h.c, dt)) { mandados.delete(p); } } }
      for (const p of gente) {
        if (p.fora) { p.x += (C.cx + (p.time ? 200 : -200) - p.x) * dt; p.y += (C.y1 - 230 - p.y) * dt; continue; }
        if (!mandados.has(p) && p.est !== E.CARRINHO && p.est !== E.CAIDO && p.est !== E.MERGULHO) {
          if (p.goleiro) goleiro(p, dt); else if ((p.pensa -= dt) <= 0 || bola.dono === p && p.pensa < .08) { p.pensa = nivelDe(p).pensa * sorteio(.7, 1.3); pensar(p); if (fase === "jogo" && bola.dono === p) p.pensa *= .6; }
        }
      }
      if (fase === "parado") {
        const a = parado; a.t += dt; afastar(); if (espera > 0) espera -= dt;
        const c = a.cobra, h = pessoaDe(c); if (a.t > 2.4 && dist(c, bola) > 70) { c.x = a.x - (a.tipo === "lateral" ? 0 : rumo(c.time) * 36); c.y = a.y + (a.tipo === "lateral" ? Math.sign(a.y - C.meio) * 30 : 0); c.vx = c.vy = 0; }
        if (dist(c, bola) < 80) olhar(c, Math.atan2((a.tipo === "lateral" ? C.meio : a.y) - c.y + (h && h.c ? h.c.y * 300 : 0), (a.tipo === "lateral" ? c.x : golContra(c.time)) - c.x + (h && h.c ? h.c.x * 300 : 0)));
        if (espera <= 0 && dist(c, bola) < 80 && a.t > (h ? a.limite : a.tipo === "penalti" ? 2.2 : 1.5)) cobrar(null);
      }
      for (const p of gente) if (!p.fora) andar(p, dt);
      for (let i = 0; i < gente.length; i++) for (let j = i + 1; j < gente.length; j++) { const a = gente[i], b = gente[j]; if (a.fora || b.fora || a.est === E.CAIDO || b.est === E.CAIDO) continue; const d = dist(a, b) || 1; if (d < 44) { const f = (44 - d) / 2 / d, x = (a.x - b.x) * f, y = (a.y - b.y) * f; a.x += x; a.y += y; b.x -= x; b.y -= y; } }
      if (fase === "jogo") { moverBola(dt); if (!foraDeCampo()) disputar(dt); } else if (fase === "parado" && parado) { bola.x = parado.x; bola.y = parado.y; bola.z = 0; }
      if (fase === "jogo") {
        if (periodo === 1 && relogio >= total / 2) { fase = "intervalo"; espera = 3.2; api.evento("apito", "Fim do 1º tempo"); }
        else if (relogio >= total) { fase = "fim"; api.evento("apito", "Fim de jogo"); api.fim({ gols: [...gols], nomes, feitos: Object.fromEntries(pessoas.map(h => [h.id, h.gols])), nivel: config.modo, segundos: total, stats }); }
      }
    },
    foto: () => [r(relogio * 10), periodo, FASES.indexOf(fase), gols, [r(bola.x), r(bola.y), r(bola.z), r(bola.vx), r(bola.vy), r(bola.vz), bola.dono ? bola.dono.i : -1], gente.map(p => [r(p.x), r(p.y), r(p.ang * 100), p.est, +p.mexe + p.amarelos * 2 + (p.fora ? 8 : 0)]), pessoas.map(h => h.p), parado ? [TIPOS.indexOf(parado.tipo), parado.time, parado.cobra.i] : 0, bola.cartao || 0, pessoas.map(h => h.gols)],
    aplicar([t, per, f, g, b, ps, hs, pa, cartao, hg]) {
      relogio = t / 10; periodo = per; fase = FASES[f]; gols[0] = g[0]; gols[1] = g[1]; Object.assign(bola, { tx: b[0], ty: b[1], tz: b[2], vx: b[3], vy: b[4], vz: b[5], dono: gente[b[6]] || null, cartao: cartao || null });
      ps.forEach(([x, y, a, est, m], i) => { const p = gente[i]; if (!p) return; p.tx = x; p.ty = y; olhar(p, a / 100); if (est !== p.est) { p.est = est; p.tEst = .5; } p.mexe = !!(m & 1); p.amarelos = m >> 1 & 3; p.fora = !!(m & 8); });
      hs.forEach((p, i) => { if (pessoas[i]) { pessoas[i].p = p; pessoas[i].gols = hg ? hg[i] : 0; } }); parado = pa ? { tipo: TIPOS[pa[0]], time: pa[1], cobra: gente[pa[2]], x: b[0], y: b[1], t: 0 } : null;
    },
    suavizar(dt) {
      const k = Math.min(1, dt * 14); for (const p of gente) if (p.tx != null) { const ax = p.x, ay = p.y; p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.vx = (p.x - ax) / dt; p.vy = (p.y - ay) / dt; }
      const b = bola; if (b.dono) { const p = b.dono; b.x = p.x + p.ax * 38; b.y = p.y + p.ay * 38; b.z = p.goleiro && naArea(p.time, p) ? 78 : 0; }
      else if (b.tx != null) { if (fase === "jogo") { b.tx += b.vx * dt; b.ty += b.vy * dt; b.tz = Math.max(0, b.tz + b.vz * dt); b.vz -= G * dt; } const q = Math.min(1, dt * 20); b.x += (b.tx - b.x) * q; b.y += (b.ty - b.y) * q; b.z += (b.tz - b.z) * q; }
    },
    camera(id) { const h = pessoas.find(q => q.id === id), p = h && gente[h.p]; return p ? { x: bola.x * .6 + p.x * .4, y: bola.y * .6 + p.y * .4 } : { x: bola.x, y: bola.y }; },
    minuto() { return Math.min(90, Math.floor(relogio / total * 90)); },
    placar() { return `${nomes[0]} ${gols[0]} x ${gols[1]} ${nomes[1]}  |  ${periodo}ºT ${this.minuto()}'`; }
  };
  return partida;
}
