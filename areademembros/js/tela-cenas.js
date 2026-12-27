/* Tela da cliente: as cenas que quem atende projeta durante a sessão.
   capa · evolução (o tempo anda: 1 segundo por sessão ou por dia) · roda da vida em colunas 3D · ações · plano · mapa.
   Este arquivo só DESENHA o que recebe: não lê o banco e não tem login. Quem monta e manda os dados é a tela da sessão
   (casa-sessao.js), que nunca manda notas privadas nem valores. As cores vêm do tema (--t-*), a paleta de quem atende. */
window.TelaCenas = (function () {
  "use strict";
  const SANS = "Karla, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const DIA = 864e5;
  const limita = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const suave = function (t) { return 1 - Math.pow(1 - limita(t, 0, 1), 3); };
  const degrau = function (a, b, x) { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const num = function (v) { return (Math.round(v * 10) / 10).toFixed(1).replace(".", ","); };
  const nota = function (v) { return Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : num(v); };
  const dm = function (iso) { return String(iso).slice(8, 10) + "/" + String(iso).slice(5, 7); };
  const meio = function (iso) { return new Date(String(iso).slice(0, 10) + "T12:00:00").getTime(); };
  const rgb = function (c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a == null ? 1 : a) + ")"; };
  const mist = function (a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; };
  const BRANCO = [255, 255, 255], PRETO = [0, 0, 0];

  /* ---------- cores do tema (lidas de novo quando o tema muda) ---------- */
  let K = null;
  function hexRgb(h, padrao) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h || "").trim()); if (!m) return padrao;
    let x = m[1]; if (x.length === 3) x = x.split("").map(function (c) { return c + c; }).join("");
    const n = parseInt(x, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function cores() {
    if (K) return K;
    const css = getComputedStyle(document.documentElement), v = function (n) { return css.getPropertyValue(n); }, claro = document.documentElement.classList.contains("dia");
    const ouro = hexRgb(v("--t-ouro-bruto"), [201, 162, 74]), acao = hexRgb(v("--t-acao"), [168, 131, 47]);
    K = { claro: claro, ouro: ouro, acao: acao, linha: claro ? acao : mist(ouro, BRANCO, 0.22),
      texto: hexRgb(v("--t-texto"), claro ? [22, 32, 58] : [237, 231, 216]), suave: hexRgb(v("--t-suave"), claro ? [76, 86, 112] : [174, 184, 203]),
      fundo: hexRgb(v("--t-fundo"), claro ? [244, 239, 229] : [6, 14, 28]), medio: hexRgb(v("--t-medio"), [11, 31, 58]),
      ok: hexRgb(v("--t-ok"), claro ? [29, 122, 70] : [111, 215, 154]), erro: hexRgb(v("--t-erro"), claro ? [179, 38, 30] : [255, 138, 122]) };
    return K;
  }
  /* as faixas dos Mapas, com as cores dos próprios Mapas (teste/mapas-nucleo.js) */
  const FAIXA = { tranquilo: ["Tranquilo", [94, 158, 122]], leve: ["Leve", [94, 158, 122]], atencao: ["Atenção", [217, 169, 58]], prioridade: ["Prioridade", [200, 85, 61]] };

  /* ajusta o canvas ao tamanho na tela (nítido em telas de alta densidade) */
  function tela(cv) {
    const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width), h = Math.round(r.height);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }
  function caixa(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  /* ================= Evolução: a linha anda no tempo ================= */
  function Evolucao(cv) { this.cv = cv; this.u = 0; this.S = []; this.L = []; this.E = []; this.N = 0; }
  Evolucao.prototype.dados = function (d) {
    this.S = d.sessoes || []; this.N = this.S.length; this.E = d.eventos || [];
    this.T = this.S.map(function (s) { return meio(s.data); });
    /* a linha: quem ainda não tem valor no começo fica sem ponto; no fim, vale a última nota */
    const M = this.M = this.S.map(function (s) { return s.linha == null ? null : Number(s.linha); });
    this.L = M.map(function (v, i) {   /* entre duas notas, a linha vai direto de uma à outra */
      if (v != null) return v;
      let a = i - 1, b = i + 1; while (a >= 0 && M[a] == null) a--; while (b < M.length && M[b] == null) b++;
      return a < 0 ? null : b >= M.length ? M[a] : M[a] + (M[b] - M[a]) * (i - a) / (b - a);
    });
    this.pri = this.L.findIndex(function (v) { return v != null; });
  };
  /* posição de uma data na escala das sessões (0 = 1ª sessão, N-1 = a última) */
  Evolucao.prototype.posData = function (t) {
    const T = this.T; if (!T.length || t <= T[0]) return 0;
    for (let i = 0; i < T.length - 1; i++) { if (t <= T[i + 1]) return T[i + 1] === T[i] ? i + 1 : i + (t - T[i]) / (T[i + 1] - T[i]); }
    return T.length - 1;
  };
  Evolucao.prototype.cabeca = function () { return limita(this.u - 1, 0, Math.max(0, this.N - 1)); };
  Evolucao.prototype.valorEm = function (h) {
    const L = this.L, i = Math.floor(h), j = Math.min(L.length - 1, i + 1);
    if (L[i] == null) return L[j] == null ? null : L[j];
    return L[i] + ((L[j] == null ? L[i] : L[j]) - L[i]) * (h - i);
  };
  Evolucao.prototype.desenhar = function () {
    const t = tela(this.cv), ctx = t.ctx, w = t.w, h = t.h; ctx.clearRect(0, 0, w, h);
    if (w < 120 || h < 100 || !this.N) return;
    const c = cores(), S = this.S, N = this.N, u = this.u, L = this.L, eu = this;
    const fs = limita(w / 62, 12, 21), ML = fs * 2.6, MR = fs * 2.2, MT = fs * 3, MB = fs * 3.6, W = w - ML - MR, H = h - MT - MB;
    const dx = Math.min(fs * 2.1, W / Math.max(1, N - 1) * 0.3), X = function (i) { return ML + dx + (N === 1 ? W / 2 - dx : i / (N - 1) * (W - 2 * dx)); }, Y = function (v) { return MT + (1 - v / 10) * H; };
    /* grade e notas */
    ctx.textBaseline = "middle"; ctx.textAlign = "right"; ctx.font = "500 " + fs * 0.92 + "px " + SANS; ctx.lineWidth = 1;
    for (let v = 0; v <= 10; v += 2) {
      ctx.strokeStyle = rgb(c.texto, v === 0 ? 0.32 : 0.1); ctx.beginPath(); ctx.moveTo(ML, Math.round(Y(v)) + 0.5); ctx.lineTo(w - MR, Math.round(Y(v)) + 0.5); ctx.stroke();
      ctx.fillStyle = rgb(c.suave); ctx.fillText(String(v), ML - fs * 0.6, Y(v));
    }
    /* sessões no eixo de baixo */
    const passo = W / Math.max(1, N - 1), cadaQuantos = Math.max(1, Math.ceil(fs * 3.4 / Math.max(1, passo)));
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let i = 0; i < N; i++) {
      if (i % cadaQuantos !== 0 && i !== N - 1) continue;
      ctx.font = "700 " + fs + "px " + SANS; ctx.fillStyle = rgb(u >= i ? c.texto : c.suave, u >= i ? 1 : 0.55);
      ctx.fillText(S[i].hoje ? "hoje" : "S" + S[i].n, X(i), h - MB + fs * 0.7);
      if (passo >= fs * 4.2 || N <= 8) { ctx.font = "400 " + fs * 0.86 + "px " + SANS; ctx.fillStyle = rgb(c.suave, u >= i ? 1 : 0.55); ctx.fillText(dm(S[i].data), X(i), h - MB + fs * 2); }
    }
    /* como chegou (bolinha vazada) e como saiu (bolinha cheia) de cada sessão */
    for (let i = 0; i < N; i++) {
      const r = suave(u - i); if (r <= 0 || S[i].antes == null) continue;
      const tem = S[i].depois != null, x = tem ? X(i) - dx : X(i), xd = x + dx * 2 * r, ya = Y(S[i].antes), yd = tem ? Y(S[i].antes + (S[i].depois - S[i].antes) * r) : ya;
      if (tem) { ctx.strokeStyle = rgb(c.texto, 0.28); ctx.lineWidth = fs * 0.5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, ya); ctx.lineTo(xd, yd); ctx.stroke(); }
      ctx.globalAlpha = r; ctx.fillStyle = rgb(c.fundo); ctx.strokeStyle = rgb(c.texto, 0.85); ctx.lineWidth = Math.max(1.5, fs * 0.13);
      ctx.beginPath(); ctx.arc(x, ya, fs * 0.36, 0, 7); ctx.fill(); ctx.stroke();
      if (tem) { ctx.fillStyle = rgb(c.texto, 0.95); ctx.beginPath(); ctx.arc(xd, yd, fs * 0.4, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (u <= 0 || this.pri < 0) return;
    /* a linha, até onde o tempo chegou */
    const cab = this.cabeca(), cheio = Math.floor(cab + 1e-9), pts = [];
    for (let i = this.pri; i <= cheio; i++) pts.push([X(i), Y(L[i]), this.M[i] == null ? -1 : i]);
    if (cab - cheio > 1e-6 && cab > this.pri) pts.push([X(cab), Y(this.valorEm(cab)), -1]);
    if (!pts.length) return;
    if (u < 1 && this.pri === 0) pts[0][1] = Y(L[0] * suave(u));
    if (pts.length > 1) {
      const g = ctx.createLinearGradient(0, MT, 0, MT + H); g.addColorStop(0, rgb(c.ouro, c.claro ? 0.3 : 0.36)); g.addColorStop(1, rgb(c.ouro, 0));
      ctx.beginPath(); ctx.moveTo(pts[0][0], Y(0)); pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.lineTo(pts[pts.length - 1][0], Y(0)); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.shadowColor = rgb(c.ouro, 0.6); ctx.shadowBlur = c.claro ? 0 : fs; ctx.strokeStyle = rgb(c.linha); ctx.lineWidth = Math.max(3, fs * 0.3); ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath(); pts.forEach(function (p, k) { if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); ctx.restore();
    }
    pts.forEach(function (p) { if (p[2] < 0) return; ctx.fillStyle = rgb(c.fundo); ctx.strokeStyle = rgb(c.linha); ctx.lineWidth = Math.max(2, fs * 0.16); ctx.beginPath(); ctx.arc(p[0], p[1], fs * 0.34, 0, 7); ctx.fill(); ctx.stroke(); });
    const pc = pts[pts.length - 1];
    ctx.fillStyle = rgb(c.ouro, 0.24); ctx.beginPath(); ctx.arc(pc[0], pc[1], fs * 1.05, 0, 7); ctx.fill();
    ctx.fillStyle = rgb(c.linha); ctx.beginPath(); ctx.arc(pc[0], pc[1], fs * 0.5, 0, 7); ctx.fill();
    /* etiqueta com o valor na ponta da linha */
    const va = u < 1 && this.pri === 0 ? L[0] * suave(u) : this.valorEm(cab);
    if (va != null) {
      const txt = num(va); ctx.font = "700 " + fs * 1.15 + "px " + SANS;
      const lw = ctx.measureText(txt).width + fs * 1.3, lh = fs * 1.9, lx = limita(pc[0] - lw / 2, ML, w - lw - 2); let ly = Math.max(2, pc[1] - lh - fs * 1.1);
      /* se a etiqueta cairia em cima da bolinha de como chegou ou saiu desta sessão, ela vai para baixo da ponta */
      const perto = Math.round(cab), sp = S[perto];
      if (sp && Math.abs(cab - perto) < 0.35 && [sp.antes, sp.depois].some(function (v) { if (v == null) return false; const y = Y(v); return y > ly - fs * 0.5 && y < ly + lh + fs * 0.5 && Math.abs(y - pc[1]) > fs * 0.7; })) ly = Math.min(h - MB - lh - 2, pc[1] + fs * 1.1);
      caixa(ctx, lx, ly, lw, lh, fs * 0.6); ctx.fillStyle = rgb(c.linha); ctx.fill();
      ctx.fillStyle = c.claro ? "#fff" : "#1A1405"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, lx + lw / 2, ly + lh / 2 + 1);
    }
    /* entre as sessões: ação feita (círculo) e ação que passou do prazo (triângulo), na linha de baixo */
    if (u >= 1) this.E.forEach(function (ev) {
      const he = eu.posData(meio(ev.data)); if (he > cab + 1e-6) return;
      const x = X(he), y = Y(0), k = fs * 0.5;
      if (ev.tipo === "feita") { ctx.fillStyle = rgb(c.ok); ctx.beginPath(); ctx.arc(x, y, k * 0.85, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = rgb(c.erro); ctx.beginPath(); ctx.moveTo(x, y - k); ctx.lineTo(x + k, y + k * 0.8); ctx.lineTo(x - k, y + k * 0.8); ctx.closePath(); ctx.fill(); }
    });
  };

  /* ================= Colunas 3D: a roda da vida e os mapas ================= */
  const CURTO = { "Saúde emocional": "Emocional", "Saúde física": "Saúde", "Espiritualidade": "Espiritual", "Relacionamento amoroso": "Amor", "Foco e produtividade": "Foco", "Família e filhos": "Família", "Perdas e transições": "Perdas", "Relações e limites": "Limites", "Saúde e hábitos": "Hábitos", "Sentido de vida": "Sentido" };
  function Colunas(cv) {
    const eu = this;
    this.cv = cv; this.A = []; this.giro = -0.42; this.sobe = 0; this.muda = 0; this.arrasto = null; this.tocado = 0;
    cv.addEventListener("pointerdown", function (e) { eu.arrasto = { x: e.clientX, giro: eu.giro }; eu.tocado = performance.now(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} cv.style.cursor = "grabbing"; });
    cv.addEventListener("pointermove", function (e) { if (!eu.arrasto) return; eu.giro = eu.arrasto.giro + (e.clientX - eu.arrasto.x) * 0.011; eu.tocado = performance.now(); });
    const solta = function () { eu.arrasto = null; cv.style.cursor = "grab"; };
    cv.addEventListener("pointerup", solta); cv.addEventListener("pointercancel", solta); cv.style.cursor = "grab";
  }
  Colunas.prototype.dados = function (itens) { this.A = itens || []; };
  /* sobe: 0→1 as colunas sobem até o valor do início; muda: 0→1 vão do início ao de agora */
  Colunas.prototype.valor = function (a, i) { const ini = a.ini == null ? a.agora : a.ini; return ini * suave(this.sobe * 1.2 - i * 0.03) + (a.agora - ini) * suave(this.muda * 1.25 - i * 0.02); };
  Colunas.prototype.media = function () { const eu = this; return this.A.length ? this.A.reduce(function (s, a, i) { return s + eu.valor(a, i); }, 0) / this.A.length : 0; };
  Colunas.prototype.desenhar = function () {
    const t = tela(this.cv), ctx = t.ctx, w = t.w, h = t.h; ctx.clearRect(0, 0, w, h);
    const A = this.A, n = A.length; if (w < 140 || h < 120 || !n) return;
    const c = cores(), eu = this, estreito = w < 620, fs = limita(w / 58, 12, 20);
    const SEN = 0.46, COS = 0.888, ALT = 1.5, PISO = 1.2;               /* inclinação da câmera e proporções da cena */
    const teto = A.reduce(function (m, a) { return Math.max(m, a.ini == null ? 0 : a.ini, a.agora); }, 1) / 10 * ALT;
    const margem = estreito ? fs * 4 : fs * 9, cima = fs * 2.4, baixo = fs * 3;
    const altura = PISO * SEN + SEN + teto * COS;
    const s = Math.max(40, Math.min((w - 2 * margem) / (2 * PISO), (h - cima - baixo) / altura));
    const cx = w / 2, cy = (h - cima - baixo - altura * s) / 2 + cima + (SEN + teto * COS) * s;
    /* piso */
    const gp = ctx.createRadialGradient(cx, cy, 0, cx, cy, PISO * s);
    gp.addColorStop(0, rgb(mist(c.medio, c.claro ? BRANCO : c.suave, c.claro ? 0.55 : 0.25), c.claro ? 0.55 : 0.5)); gp.addColorStop(1, rgb(c.medio, c.claro ? 0.1 : 0.18));
    ctx.beginPath(); ctx.ellipse(cx, cy, PISO * s, PISO * s * SEN, 0, 0, 7); ctx.fillStyle = gp; ctx.fill();
    ctx.strokeStyle = rgb(c.texto, 0.2); ctx.lineWidth = 1; ctx.stroke();
    ctx.setLineDash([4, 7]); ctx.beginPath(); ctx.ellipse(cx, cy, s, s * SEN, 0, 0, 7); ctx.strokeStyle = rgb(c.texto, 0.16); ctx.stroke(); ctx.setLineDash([]);
    /* colunas, das mais distantes para as mais próximas */
    const rc = Math.min(0.16, 1.7 / n) * s, ry = rc * SEN;
    const cols = A.map(function (a, i) {
      const ang = i / n * Math.PI * 2 + eu.giro, x = Math.cos(ang), z = Math.sin(ang), v = eu.valor(a, i), Yb = cy + z * s * SEN, ini = a.ini == null ? a.agora : a.ini;
      return { a: a, i: i, x: x, z: z, v: v, X: cx + x * s, Yb: Yb, Yt: Yb - v / 10 * ALT * s * COS, Yi: Yb - ini / 10 * ALT * s * COS, ini: ini };
    }).sort(function (p, q) { return p.z - q.z; });
    cols.forEach(function (o) {
      const base = o.a.cor || c.ouro, claro = mist(base, BRANCO, 0.28), escuro = mist(base, PRETO, 0.45), topo = mist(base, BRANCO, 0.55);
      const g = ctx.createLinearGradient(o.X - rc, 0, o.X + rc, 0); g.addColorStop(0, rgb(escuro)); g.addColorStop(0.42, rgb(claro)); g.addColorStop(1, rgb(escuro));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(o.X - rc, o.Yt); ctx.lineTo(o.X - rc, o.Yb); ctx.ellipse(o.X, o.Yb, rc, ry, 0, Math.PI, 0, true); ctx.lineTo(o.X + rc, o.Yt); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(o.X, o.Yt, rc, ry, 0, 0, 7); ctx.fillStyle = rgb(topo); ctx.fill(); ctx.strokeStyle = rgb(c.fundo, 0.4); ctx.lineWidth = 1; ctx.stroke();
      /* anel tracejado: onde estava antes (só quando mudou) */
      if (o.a.ini != null && o.a.agora !== o.a.ini && eu.sobe >= 1) {
        ctx.setLineDash([3, 3]); ctx.strokeStyle = rgb(c.texto, 0.9); ctx.lineWidth = 1.5; ctx.beginPath();
        if (o.Yt < o.Yi - 1) ctx.ellipse(o.X, o.Yi, rc + 3, ry + 1.5, 0, 0, Math.PI); else ctx.ellipse(o.X, o.Yi, rc + 3, ry + 1.5, 0, 0, 7);
        ctx.stroke(); ctx.setLineDash([]);
      }
    });
    /* notas e nomes por cima de tudo: da frente para trás, pulando o que ficaria escondido ou embolado */
    const postos = [], cruza = function (r) { return postos.some(function (o) { return r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h; }); };
    const tn = fs * 1.1;
    cols.slice().reverse().forEach(function (o) {
      const txt = nota(o.v); ctx.font = "700 " + tn + "px " + SANS;
      const lw = ctx.measureText(txt).width, r = { x: o.X - lw / 2 - 3, y: o.Yt - ry - tn - 5, w: lw + 6, h: tn + 4 };
      const tapada = cols.some(function (q) { return q.z > o.z + 1e-6 && r.x < q.X + rc && q.X - rc < r.x + r.w && r.y < q.Yb + ry && q.Yt - ry < r.y + r.h; });
      if (tapada || cruza(r)) return;
      postos.push(r); ctx.globalAlpha = 0.62 + 0.38 * (o.z + 1) / 2; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = rgb(c.fundo, 0.85);
      ctx.strokeText(txt, o.X, o.Yt - ry - 3); ctx.fillStyle = rgb(c.texto); ctx.fillText(txt, o.X, o.Yt - ry - 3); ctx.globalAlpha = 1;
      /* coluna do fundo: o nome vai em cima da nota (o nome no piso ficaria escondido atrás das outras) */
      const af = 1 - degrau(-0.35, -0.05, o.z); if (af <= 0.05) return;
      const nome = CURTO[o.a.nome] || o.a.nome; ctx.font = "500 " + fs * 0.86 + "px " + SANS;
      const nw = ctx.measureText(nome).width, r2 = { x: o.X - nw / 2 - 3, y: r.y - fs * 1.05, w: nw + 6, h: fs * 1.05 };
      if (r2.y < 2 || r2.x < 2 || r2.x + r2.w > w - 2 || cruza(r2)) return;
      postos.push(r2); ctx.globalAlpha = af * 0.9; ctx.fillStyle = rgb(o.a.forte ? c.linha : c.suave); ctx.fillText(nome, o.X, r.y - 1); ctx.globalAlpha = 1;
    });
    cols.slice().reverse().forEach(function (o) {
      const a = degrau(-0.22, 0.22, o.z); if (a <= 0.02) return;
      const nome = estreito || n > 8 ? (CURTO[o.a.nome] || o.a.nome) : o.a.nome;
      ctx.font = (o.a.forte ? "700 " : "500 ") + fs * 0.95 + "px " + SANS;
      const lw = ctx.measureText(nome).width, alt = fs * 1.15; let nx = cx + o.x * (PISO + 0.1) * s, ny = cy + o.z * (PISO + 0.1) * s * SEN + 6, alinha = "center";
      if (o.x > 0.3) alinha = "left"; else if (o.x < -0.3) alinha = "right";
      if (alinha === "left") nx = Math.min(nx, w - lw - 4); else if (alinha === "right") nx = Math.max(nx, lw + 4); else nx = limita(nx, lw / 2 + 4, w - lw / 2 - 4);
      const r = { x: (alinha === "left" ? nx : alinha === "right" ? nx - lw : nx - lw / 2) - 4, y: ny, w: lw + 8, h: alt };
      let volta = 0; while (cruza(r) && volta < 3) { r.y += alt; ny += alt; volta++; }
      if (cruza(r) || r.y + alt > h) return;
      postos.push(r); ctx.globalAlpha = a; ctx.fillStyle = rgb(o.a.forte ? c.linha : c.suave); ctx.textAlign = alinha; ctx.textBaseline = "top"; ctx.fillText(nome, nx, ny); ctx.globalAlpha = 1;
    });
  };

  /* ================= o palco ================= */
  let P = null;                         /* { raiz, cena, titulo, olho, pe, quem } */
  let atual = "", pacote = null, quadro = 0, antes = 0;
  let evo = null, col = null;           /* gráficos da cena atual */
  const relogio = { r: 0, tocando: false, ritmo: "sessao", espera: 0 };

  function montar(partes) { P = partes; window.addEventListener("resize", function () { desenhar(); }); }
  function tema() { K = null; desenhar(); }
  const TITULO = { capa: "", evolucao: "Sua evolução", roda: "Sua roda da vida", acoes: "Suas ações", plano: "Seu plano", jornada: "Sessão a sessão" };

  /* o tempo da evolução: 1 segundo por sessão, ou 1 segundo por dia */
  function uDoRelogio() {
    if (!evo) return 0; const N = evo.N, r = relogio.r;
    if (relogio.ritmo !== "dia") return Math.min(N, r);
    return r < 1 ? r : Math.min(N, 1 + evo.posData(evo.T[0] + (r - 1) * DIA));
  }
  function passo(agora) {
    quadro = requestAnimationFrame(passo);
    const dt = Math.min(0.25, Math.max(0, (agora - antes) / 1000)); antes = agora;
    if (atual === "evolucao" && evo) {
      if (relogio.espera > 0) relogio.espera -= dt;
      else if (relogio.tocando) { relogio.r += dt; evo.u = uDoRelogio(); if (evo.u >= evo.N) { evo.u = evo.N; relogio.tocando = false; } pintarEvolucao(); }
      evo.desenhar();
    } else if ((atual === "roda" || atual === "mapa") && col) {
      if (relogio.espera > 0) relogio.espera -= dt;
      else if (relogio.tocando) {
        if (col.sobe < 1) col.sobe = Math.min(1, col.sobe + dt / 1.1);
        else if (col.muda < 1) col.muda = Math.min(1, col.muda + dt / 2.2);
        else relogio.tocando = false;
        pintarRoda();
      }
      if (!col.arrasto && performance.now() - col.tocado > 3000) col.giro += dt * 0.1;   /* gira devagar, a não ser que alguém esteja arrastando */
      col.desenhar();
    }
  }
  function desenhar() { if (atual === "evolucao" && evo) evo.desenhar(); else if (col) col.desenhar(); }
  function ligarQuadros(liga) { cancelAnimationFrame(quadro); quadro = 0; if (liga) { antes = performance.now(); quadro = requestAnimationFrame(passo); } }

  /* ---------- cada cena ---------- */
  const prim = function () { return (pacote && pacote.quem && pacote.quem.cliente) || ""; };
  function capa(d) {
    P.cena.innerHTML = '<div class="tl-capa"><p class="tl-olho-g">' + esc(d.linha1 || "") + "</p><h2>" + esc(prim() || "Sessão") + "</h2>" + (d.linha2 ? "<p>" + esc(d.linha2) + "</p>" : "") + "</div>";
  }
  function evolucao(d, mesma) {
    if (!mesma || !evo) {
      P.cena.innerHTML = '<div class="tl-duas tl-evo"><aside class="tl-lado"><p class="tl-rot" id="evRot"></p><p class="tl-grande"><b id="evDe">–</b><span>→</span><b class="o" id="evPara">–</b></p><p class="tl-delta" id="evDelta"></p>' +
        '<p class="tl-passo" id="evPasso"></p><ul class="tl-leg"><li><i class="l-linha"></i><span id="evLegLinha"></span></li><li><i class="l-vazia"></i>Como você chegou</li><li><i class="l-cheia"></i>Como você saiu</li><li><i class="l-feita"></i>Ação feita</li><li><i class="l-atraso"></i>Ação que passou do prazo</li></ul></aside>' +
        '<div class="tl-palco"><canvas id="evCv" role="img" aria-label="Gráfico da evolução, sessão a sessão"></canvas></div></div>';
      evo = new Evolucao(P.cena.querySelector("#evCv")); evo.dados(d);
      relogio.r = 0; relogio.espera = 0.7; relogio.tocando = true; evo.u = 0;
    } else { const u = evo.u, fim = u >= evo.N; evo.dados(d); evo.u = fim ? evo.N : Math.min(u, evo.N); }
    P.cena.querySelector("#evRot").textContent = d.rotulo || "Média das áreas"; P.cena.querySelector("#evLegLinha").textContent = d.rotulo || "Média das áreas";
    if (!d.eventos || !d.eventos.length) P.cena.querySelectorAll(".l-feita,.l-atraso").forEach(function (i) { i.parentNode.hidden = true; });
    else { P.cena.querySelector(".l-feita").parentNode.hidden = !d.eventos.some(function (e) { return e.tipo === "feita"; }); P.cena.querySelector(".l-atraso").parentNode.hidden = !d.eventos.some(function (e) { return e.tipo !== "feita"; }); }
    pintarEvolucao();
  }
  function pintarEvolucao() {
    if (!evo || !P.cena.querySelector("#evPara")) return;
    const pri = evo.pri, N = evo.N, cab = evo.cabeca(), i = Math.round(Math.min(N - 1, Math.max(0, cab))), de = pri >= 0 ? evo.L[pri] : null;
    const agora = evo.u <= 0 || pri < 0 || cab < pri ? null : evo.valorEm(cab);
    P.cena.querySelector("#evDe").textContent = de == null ? "–" : num(de);
    P.cena.querySelector("#evPara").textContent = agora == null ? "–" : num(agora);
    const dl = P.cena.querySelector("#evDelta"), dif = de != null && agora != null ? agora - de : null;
    dl.textContent = dif == null || Math.abs(dif) < 0.05 ? "" : (dif > 0 ? "▲ " : "▼ ") + num(Math.abs(dif)) + " desde o início"; dl.className = "tl-delta" + (dif > 0 ? " sobe" : dif < 0 ? " desce" : "");
    const s = evo.S[i]; P.cena.querySelector("#evPasso").textContent = evo.u <= 0 || !s ? "" : (s.hoje ? "Hoje" : "Sessão " + s.n + " de " + evo.S.filter(function (x) { return !x.hoje; }).length) + " · " + dm(s.data);
  }
  function listaAreas(itens, comFaixa) {
    return '<ul class="tl-areas' + (itens.length > 8 ? " muitas" : "") + '">' + itens.map(function (a) {
      const mudou = a.ini != null && a.ini !== a.agora, f = comFaixa && FAIXA[a.faixa];
      return "<li><span>" + (f ? '<i style="background:' + rgb(f[1]) + '"></i>' : "") + esc(a.nome) + "</span><b>" + (mudou ? "<small>" + nota(a.ini) + " → </small>" : "") + nota(a.agora) + (mudou ? '<em class="' + ((a.agora > a.ini) === !comFaixa ? "sobe" : "desce") + '">' + (a.agora > a.ini ? "▲" : "▼") + nota(Math.abs(a.agora - a.ini)) + "</em>" : "") + "</b></li>";
    }).join("") + "</ul>";
  }
  function roda(d, mesma, mapa) {
    const c = cores(), itens = (d.areas || []).map(function (a) {
      const f = FAIXA[a.faixa];
      return { nome: a.nome, ini: a.ini == null ? null : Number(a.ini), agora: Number(a.agora), faixa: a.faixa, forte: !!a.foco, cor: mapa ? (f ? f[1] : mist(c.suave, c.medio, 0.3)) : c.ouro };
    });
    const comAntes = itens.some(function (a) { return a.ini != null && a.ini !== a.agora; });
    if (!mesma || !col) {
      P.cena.innerHTML = '<div class="tl-duas tl-roda"><div class="tl-palco"><canvas id="rdCv" role="img" aria-label="' + (mapa ? "As áreas do mapa em colunas" : "Roda da vida em colunas") + '"></canvas></div>' +
        '<aside class="tl-lado"><p class="tl-rot" id="rdRot"></p><p class="tl-grande"><b class="o" id="rdMedia">–</b></p><p class="tl-delta" id="rdDelta"></p><div id="rdLista"></div><p class="tl-nota" id="rdNota"></p></aside></div>';
      col = new Colunas(P.cena.querySelector("#rdCv")); col.dados(itens); col.sobe = 0; col.muda = 0; relogio.espera = 0.5; relogio.tocando = true;
    } else { col.dados(itens); col.sobe = 1; col.muda = 1; }
    P.cena.querySelector("#rdRot").textContent = mapa ? (d.rotuloGeral || "Média do mapa") : "Média das áreas";
    P.cena.querySelector("#rdLista").innerHTML = listaAreas(itens, mapa);
    P.cena.querySelector("#rdNota").innerHTML = mapa ? esc(d.legenda || "") : (comAntes ? "Anel tracejado: onde a área estava no início." : "");
    P.cena.dataset.antes = comAntes ? "1" : "";
    pintarRoda();
  }
  function pintarRoda() {
    if (!col || !P.cena.querySelector("#rdMedia")) return;
    const A = col.A; if (!A.length) return;
    const m = col.media(), ini = A.reduce(function (s, a) { return s + (a.ini == null ? a.agora : a.ini); }, 0) / A.length, fim = A.reduce(function (s, a) { return s + a.agora; }, 0) / A.length;
    P.cena.querySelector("#rdMedia").textContent = num(m);
    const dl = P.cena.querySelector("#rdDelta"), dif = fim - ini, acabou = col.muda >= 1, mapa = atual === "mapa";
    dl.textContent = !acabou || Math.abs(dif) < 0.05 ? "" : (dif > 0 ? "▲ " : "▼ ") + num(Math.abs(dif)) + (mapa ? " desde a aplicação anterior" : " desde o início");
    dl.className = "tl-delta" + (!acabou || Math.abs(dif) < 0.05 ? "" : (dif > 0) === !mapa ? " sobe" : " desce");
  }
  const cartao = function (a, extra) { return '<li><b>' + esc(a.titulo) + "</b><small>" + [a.area ? esc(a.area) : "", extra ? esc(extra) : ""].filter(Boolean).join(" · ") + "</small></li>"; };
  function acoes(d, mesma) {
    const antes = mesma && P.cena._chaves ? P.cena._chaves : null, chaves = {};
    const cabe = d.soma && innerWidth > 820 ? 3 : 6, col3 = function (cls, titulo, lista, extra, vazio) {
      return '<section class="' + cls + '"><h3>' + titulo + " <em>" + lista.length + "</em></h3>" + (lista.length ? "<ul>" + lista.slice(0, cabe).map(function (a) { const k = cls + "|" + a.titulo; chaves[k] = 1; return cartao(a, extra(a)).replace("<li>", antes && !antes[k] ? '<li class="novo">' : "<li>"); }).join("") + "</ul>" + (lista.length > cabe ? '<p class="tl-mais">e mais ' + (lista.length - cabe) + "</p>" : "") : '<p class="tl-vazio">' + vazio + "</p>") + "</section>";
    };
    const graf = d.soma && d.soma.length > 1, h = (graf ? '<div class="tl-ac"><div class="tl-ac-g">' + Diagonal.acoes(d.soma, innerWidth <= 820 ? { w: 520, h: 260, f: 17 } : { w: 1180, h: 205, f: 15 }) + "</div>" : "") + '<div class="tl-acoes' + (mesma ? " parada" : "") + '">' +
      col3("c-and", "Em andamento", d.andamento || [], function (a) { return a.prazo ? "até " + dm(a.prazo) : ""; }, "Nada em andamento agora.") +
      col3("c-atraso", "Passaram do prazo", d.atrasadas || [], function (a) { return a.prazo ? "era até " + dm(a.prazo) : ""; }, "Nenhuma passou do prazo.") +
      col3("c-feitas", "Feitas", d.feitas || [], function (a) { return a.em ? "em " + dm(a.em) : ""; }, "As ações feitas aparecem aqui.") + "</div>" + (graf ? "</div>" : "");
    const marca = h.replace(/ class="novo"| parada/g, "");
    if (mesma && P.cena._h === marca) return;      /* nada mudou: não mexe na tela */
    P.cena._h = marca; P.cena._chaves = chaves; P.cena.innerHTML = h;
  }
  function plano(d, mesma) {
    const l = d.areas || [];
    const h = l.length ? '<div class="tl-plano' + (l.length > 5 ? " muitas" : "") + (mesma ? " parada" : "") + '">' + l.map(function (a) {
      const tem = a.agora != null, mudou = tem && a.ini != null && a.ini !== a.agora;
      return '<div class="tl-pl"><div class="tl-pl-n"><b>' + esc(a.nome) + "</b>" + (a.meta ? "<small>Meta: " + esc(a.meta) + "</small>" : "") + "</div>" +
        '<div class="tl-pl-b"><i style="width:' + (tem ? a.agora * 10 : 0) + '%"></i>' + (mudou ? '<u style="left:' + a.ini * 10 + '%"></u>' : "") + "</div>" +
        '<div class="tl-pl-v">' + (tem ? "<b>" + nota(a.agora) + "</b>" + (mudou ? '<em class="' + (a.agora > a.ini ? "sobe" : "desce") + '">' + (a.agora > a.ini ? "▲" : "▼") + nota(Math.abs(a.agora - a.ini)) + "</em>" : "") : "<small>sem nota</small>") + "</div>" +
        '<div class="tl-pl-a">' + ((a.acoes || []).length ? a.acoes.slice(0, 2).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + (a.acoes.length > 2 ? "<small>e mais " + (a.acoes.length - 2) + "</small>" : "") : "<small>sem ação aberta</small>") + "</div></div>";
    }).join("") + "</div>" : '<div class="tl-capa"><p>O plano aparece aqui quando as áreas forem escolhidas.</p></div>';
    const marca = h.replace(" parada", "");
    if (mesma && P.cena._h === marca) return;
    P.cena._h = marca; P.cena.innerHTML = h;
  }

  /* cada sessão é uma linha na diagonal: de onde chegou até onde saiu */
  function jornada(d, mesma) {
    const todas = d.sessoes || [], l = todas.slice(-20), com = l.filter(function (s) { return s.antes != null || s.depois != null; }), pri1 = com[0], ult = com[com.length - 1];
    const de = pri1 ? (pri1.antes != null ? pri1.antes : pri1.depois) : null, ate = ult ? (ult.depois != null ? ult.depois : ult.antes) : null;
    const h = '<div class="tl-jor' + (l.length > 8 ? " muitas" : "") + (mesma ? " parada" : "") + '"><p class="tl-jor-r">' + (com.length ? "Você chegou com <b>" + nota(de) + "</b> na sessão " + pri1.n + (ult === pri1 ? "" : " e saiu com <b class=\"o\">" + nota(ate) + "</b> na sessão " + ult.n) + "." : "As notas de chegada e de saída aparecem aqui.") + "</p>" +
      '<div class="tl-jor-c">' + Diagonal.sessoes(l, innerWidth <= 820 ? { w: Math.max(420, l.length * 90), h: 420, f: 17 } : { w: 1180, h: 450, f: 17, tema: true }) + '</div><p class="tl-jor-l"><span><i></i>como chegou</span><span><i class="o"></i>como saiu</span><span><i class="p"></i>entre uma sessão e outra</span></p></div>';
    const marca = h.replace(" parada", ""); if (mesma && P.cena._h === marca) return;
    P.cena._h = marca; P.cena.innerHTML = h;
    P.pe.textContent = "De 0 a 10, a nota de como você chegou e de como saiu." + (todas.length > l.length ? " Aqui estão as " + l.length + " sessões mais recentes do período." : "");
  }

  /* troca a cena (ou atualiza a mesma, sem recomeçar a animação) */
  function mostrar(m) {
    if (!P || !m || !m.cena) return;
    const mesma = m.cena === atual && !m.recomecar && (m.cena !== "mapa" || (pacote && pacote.dados && m.dados && pacote.dados.id === m.dados.id));
    pacote = m; const d = m.dados || {};
    if (!mesma) { evo = null; col = null; P.cena._h = ""; P.cena._chaves = null; P.raiz.classList.remove("entrou"); void P.raiz.offsetWidth; P.raiz.classList.add("entrou"); }
    atual = m.cena; P.raiz.dataset.cena = atual;
    const nome = prim();
    P.titulo.textContent = atual === "mapa" ? "Seu " + (d.nome || "mapa") : atual === "evolucao" && nome ? "Sua evolução, " + nome : TITULO[atual] || "";
    P.olho.textContent = atual === "jornada" ? (d.periodo || "") : atual === "capa" ? "" : atual === "mapa" ? (d.em ? "Respondido em " + dm(d.em) + "/" + String(d.em).slice(0, 4) : "") : (d.olho || "");
    P.pe.textContent = atual === "mapa" ? "Este resultado não é um diagnóstico e não define quem você é: é um retrato de agora." : (d.pe || "");
    if (P.quem) P.quem.innerHTML = m.quem && m.quem.terapeuta ? (m.quem.foto ? '<img alt="" src="' + esc(m.quem.foto) + '">' : "") + "<span>" + esc(m.quem.terapeuta) + "</span>" : "";
    if (atual === "capa") capa(d); else if (atual === "evolucao") evolucao(d, mesma); else if (atual === "roda") roda(d, mesma, false); else if (atual === "mapa") roda(d, mesma, true); else if (atual === "acoes") acoes(d, mesma); else if (atual === "plano") plano(d, mesma); else if (atual === "jornada") jornada(d, mesma);
    ligarQuadros(atual === "evolucao" || atual === "roda" || atual === "mapa");
    desenhar();
  }
  /* comandos de quem atende: tocar, pausar, repetir e o ritmo da evolução */
  function comando(m) {
    if (!m) return;
    if (m.ritmo === "sessao" || m.ritmo === "dia") { const u = evo ? evo.u : 0; relogio.ritmo = m.ritmo; if (evo) relogio.r = u < 1 ? u : m.ritmo === "dia" ? 1 + (evo.T[Math.min(evo.N - 1, Math.floor(u - 1))] - evo.T[0]) / DIA : u; }
    if (m.comando === "pausar") relogio.tocando = false;
    else if (m.comando === "tocar") { if (atual === "evolucao" && evo && evo.u >= evo.N) { relogio.r = 0; evo.u = 0; } if ((atual === "roda" || atual === "mapa") && col && col.muda >= 1) { col.sobe = 0; col.muda = 0; } relogio.tocando = true; }
    else if (m.comando === "repetir") { relogio.r = 0; relogio.espera = 0.4; relogio.tocando = true; if (evo) { evo.u = 0; pintarEvolucao(); } if (col) { col.sobe = 0; col.muda = 0; pintarRoda(); } }
    else if (m.comando === "fim") { relogio.tocando = false; if (evo) { evo.u = evo.N; relogio.r = evo.N; pintarEvolucao(); } if (col) { col.sobe = 1; col.muda = 1; pintarRoda(); } desenhar(); }
  }
  function estado() {
    const anima = atual === "evolucao" || atual === "roda" || atual === "mapa";
    return { cena: atual, mapa: atual === "mapa" && pacote && pacote.dados ? pacote.dados.id || "" : "", tocando: anima && relogio.tocando, ritmo: relogio.ritmo,
      fim: atual === "evolucao" ? !!evo && evo.u >= evo.N : (atual === "roda" || atual === "mapa") ? !!col && col.muda >= 1 : true,
      passo: atual === "evolucao" && evo ? Math.round(evo.cabeca()) + 1 : 0, total: atual === "evolucao" && evo ? evo.N : 0 };
  }
  return { montar: montar, mostrar: mostrar, comando: comando, estado: estado, tema: tema };
})();
