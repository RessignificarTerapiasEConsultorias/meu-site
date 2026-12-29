/* Minha Clínica · Áudio gravado pelo celular, passado para texto depois, no computador.
   No celular a sala grava só o áudio, que vai para o Drive. Aqui, no computador, o áudio volta em pedaços, é separado em fala de quem atende
   (canal esquerdo) e de quem é atendido (canal direito) e segue o mesmo caminho da transcrição ao vivo (casa-transcricao.js).
   Só entra o áudio em que todos autorizaram também a transcrição: a autorização leva a marca texto = true. */
(function (C) {
  "use strict";
  if (!C) return;
  const esc = C.esc, HZ = 16000, Q = HZ / 10, PAUSA = HZ / 2, MAX = 28 * HZ, BLOCO = 120;   /* BLOCO: quantos segundos de áudio abre por vez, para não encher a memória */
  const movel = /Android|iPhone|iPad/i.test(navigator.userAgent), espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  const rel = function (s) { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), z = function (n) { return String(n).padStart(2, "0"); }; return (h ? h + ":" : "") + z(m) + ":" + z(Math.floor(s % 60)); };
  let lista = [], lendo = null, fazendo = null;   /* fazendo: { sid, feito } */

  /* ---------- o que está esperando ---------- */
  C.audioServe = function (g) { const a = g.autorizacoes || []; return g.tipo === "audio" && a.length > 0 && a.every(function (x) { return x && x.texto === true; }); };
  async function procurar() {
    if (C.driveCasa === undefined && C.verDriveCasa) C.verDriveCasa();
    const r = await Promise.all([
      supa().from("terapia_gravacoes").select("sessao_id,drive_id,tipo,segundos,autorizacoes,criado_em").eq("tipo", "audio").order("criado_em"),
      supa().from("reunioes_avulsas").select("id,titulo,segundos,gravacoes").order("criado_em", { ascending: false }).limit(60)]);
    const out = [], por = {};
    (r[0].data || []).filter(C.audioServe).forEach(function (g) { (por[g.sessao_id] = por[g.sessao_id] || []).push({ drive: g.drive_id, segundos: g.segundos, autorizacoes: g.autorizacoes, em: g.criado_em }); });
    const ids = Object.keys(por);
    if (ids.length) {
      const t = await supa().from("terapia_transcricoes").select("sessao_id").in("sessao_id", ids); if (t.error) return lista;
      const tem = (t.data || []).map(function (x) { return x.sessao_id; });
      ids.forEach(function (id) { const s = C.d.sessoes.find(function (x) { return x.id === id; }); if (s && tem.indexOf(id) < 0) out.push({ sid: id, nome: C.nome(s.perfil_id) || "Sessão", quando: s.data, audios: por[id] }); });
    }
    (r[1].data || []).forEach(function (x) { const l = (x.gravacoes || []).filter(C.audioServe); if (l.length && !x.segundos) out.push({ sid: x.id, avulsa: true, nome: x.titulo || "Reunião sem nome", quando: String(l[0].em || "").slice(0, 10), audios: l }); });
    lista = out; return out;
  }
  C.audiosEsperando = function (denovo) { if (denovo) lendo = null; return lendo || (lendo = procurar().catch(function () { lendo = null; return []; })); };
  const dura = function (x) { return x.audios.reduce(function (t, a) { return t + (Number(a.segundos) || 0); }, 0); };
  C.botaoAudio = function (sid) {
    if (movel) return '<span class="t-selo">Áudio guardado. O texto sai no computador</span>';
    return '<button class="t-btn mini" type="button" data-audio-texto="' + esc(sid) + '"' + (fazendo ? " disabled" : "") + ">" + (fazendo && fazendo.sid === sid ? "Passando para texto…" : "Passar para texto") + "</button>";
  };
  /* o cartão de O meu dia */
  C.pintarAudios = async function () {
    if (!document.getElementById("kAudios")) return; await C.audiosEsperando(); const e = document.getElementById("kAudios"); if (!e) return;
    e.hidden = !lista.length; if (!lista.length) { e.innerHTML = ""; return; }
    e.innerHTML = '<section class="t-cartao" style="margin-bottom:14px"><h3 style="margin:0 0 4px">🎙️ Áudio do celular para virar texto</h3><p class="k-apoio" style="margin:0 0 10px">' +
      (movel ? "Está guardado no Drive. Abra a Clínica no computador para passar a conversa para texto." : "Toque no botão e deixe esta página aberta até terminar. A IA também escreve o resumo.") + "</p>" +
      lista.slice(0, 5).map(function (x) { return '<div style="display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--t-linha,rgba(128,128,128,.25))"><span style="flex:1 1 170px;min-width:0"><b>' + esc(x.nome) + '</b><br><small class="k-apoio">' + esc(C.data(x.quando)) + " · " + rel(dura(x)) + "</small></span>" + (movel ? "" : C.botaoAudio(x.sid)) + "</div>"; }).join("") + "</section>";
  };

  /* ---------- o arquivo em pedaços que abrem sozinhos ----------
     O navegador grava em blocos independentes: o começo do arquivo (cabeçalho) mais um bloco já forma um áudio completo. */
  function cortesMp4(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), c = []; let i = 0;
    while (i + 8 <= b.length) {
      let n = v.getUint32(i); const t = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
      if (n === 1 && i + 16 <= b.length) n = v.getUint32(i + 8) * 4294967296 + v.getUint32(i + 12); else if (n === 0) n = b.length - i;
      if (n < 8) break; if (t === "moof") c.push(i); i += n;
    }
    return c;
  }
  function cortesWebm(b) {
    const c = [], num = function (i, marca) { const p = b[i]; if (!p) return null; let n = 1, m = 128; while (!(p & m)) { m >>= 1; n++; } let x = marca ? p : p & (m - 1), cheio = !marca && x === m - 1; for (let k = 1; k < n; k++) { x = x * 256 + b[i + k]; if (b[i + k] !== 255) cheio = false; } return { n: n, x: x, semFim: cheio }; };
    let i = 0;
    while (i < b.length) {
      const id = num(i, true); if (!id || id.n > 4) break; const t = num(i + id.n, false); if (!t) break;
      if (id.x === 0x1F43B675) c.push(i);
      i += id.n + t.n; if (id.x !== 0x1F43B675 && id.x !== 0x18538067) { if (t.semFim) break; i += t.x; }   /* entra no segmento e nos blocos; o resto pula */
    }
    return c;
  }
  function pedacos(b, segundos) {
    const webm = b[0] === 0x1A && b[1] === 0x45, c = webm ? cortesWebm(b) : cortesMp4(b);
    if (c.length < 2) return [b];
    const alvo = (b.length - c[0]) / Math.max(1, segundos / BLOCO), out = []; let de = 0;
    for (let k = 1; k <= c.length; k++) {
      const fim = k < c.length ? c[k] : b.length; if (k < c.length && fim - c[de] < alvo) continue;
      const p = new Uint8Array(c[0] + fim - c[de]); p.set(b.subarray(0, c[0])); p.set(b.subarray(c[de], fim), c[0]); out.push(p); de = k;
    }
    return out;
  }
  C._audioPedacos = pedacos;

  /* ---------- separa a fala do silêncio, como a sala faz ao vivo (sala/ouvido.js) ---------- */
  function Voz(quem, nome, inicio, entrega) { Object.assign(this, { quem: quem, nome: nome, inicio: inicio, entrega: entrega, piso: 0.002, calado: 99, antes: [], partes: [], pecas: [], n: 0 }); }
  Voz.prototype.por = function (b, em, nova) {
    if (nova || !this.n) { if (this.n) { this.partes.push(new Float32Array(PAUSA)); this.n += PAUSA; } this.pecas.push({ de: this.n, em: this.inicio + em }); }
    this.partes.push(b); this.n += b.length;
  };
  Voz.prototype.quadro = function (b, em) {
    let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i]; const v = Math.sqrt(s / b.length), p = this;
    p.piso = v < p.piso ? Math.max(0.0004, v) : p.piso + (v - p.piso) * 0.002;
    if (v > Math.max(0.004, p.piso * 3)) {
      if (p.calado > 6) { p.antes.forEach(function (a, i) { p.por(a, Math.max(0, em - (p.antes.length - i) * 0.1), i === 0); }); p.por(b, em, !p.antes.length); p.antes = []; } else p.por(b, em, false);
      p.calado = 0;
    } else { p.calado++; if (p.calado <= 6 && p.n) p.por(b, em, false); else { p.antes.push(b); if (p.antes.length > 3) p.antes.shift(); } }
    if (p.n >= MAX || p.n > MAX * 0.75 && p.calado > 3) p.soltar();
  };
  Voz.prototype.soltar = function () {
    const n = this.n, partes = this.partes, pecas = this.pecas; this.partes = []; this.pecas = []; this.n = 0; if (n < HZ * 0.4) return;
    const som = new Int16Array(n); let i = 0; partes.forEach(function (b) { for (let k = 0; k < b.length; k++) som[i++] = Math.max(-1, Math.min(1, b[k])) * 32767; });
    this.entrega({ quem: this.quem, nome: this.nome, som: som, pecas: pecas });
  };

  async function passar(sid) {
    if (fazendo) return; const x = lista.find(function (y) { return y.sid === sid; }); if (!x) return;
    fazendo = { sid: sid }; marcar();
    let falas = 0;
    try {
      const T = C.transcricao; if (x.avulsa) T.avulsa(sid); T.inteira(sid);
      for (let k = 0; k < x.audios.length; k++) {
        const a = x.audios[k], bytes = new Uint8Array(await C.baixarAudio(a.drive));
        const quem = a.autorizacoes.map(function (y) { return y.nome; }).join(" e "), ini = Date.parse(a.em) / 1000 - (Number(a.segundos) || 0);
        const manda = function (t) { t.autorizacoes = a.autorizacoes; falas++; T.receber(sid, t); T.chamada(sid, false); };
        const vozes = [new Voz("T", "Terapeuta", ini, manda), new Voz("C", quem, ini, manda)], partes = pedacos(bytes, Number(a.segundos) || 1); let em = 0;
        for (let p = 0; p < partes.length; p++) {
          const som = await new OfflineAudioContext(2, HZ, HZ).decodeAudioData(partes[p].buffer.slice(partes[p].byteOffset, partes[p].byteOffset + partes[p].byteLength)); partes[p] = null;
          const E = som.getChannelData(0), D = som.numberOfChannels > 1 ? som.getChannelData(1) : null;
          for (let i = 0; i + Q <= E.length; i += Q) { vozes[0].quadro(E.slice(i, i + Q), em + i / HZ); if (D) vozes[1].quadro(D.slice(i, i + Q), em + i / HZ); }
          em += E.length / HZ;
          while (T.vivo(sid).falta > 6 && !T.vivo(sid).erro) await espera(300);   /* não acumula: espera o computador dar conta */
          if (T.vivo(sid).erro) throw new Error(T.vivo(sid).erro);
        }
        vozes.forEach(function (v) { v.soltar(); });
      }
      if (!falas) throw new Error("Não encontrei fala neste áudio.");
      const r = await T.resumir(sid);
      if (!r.ok && !(await guardou(x))) throw new Error(r.erro);
      C.toast(!r.ok ? r.erro : x.avulsa ? "Pronto: texto e resumo guardados em Reuniões guardadas." : "Pronto. A IA escreveu o rascunho da sessão. Falta você revisar.", !r.ok);
    } catch (e) { C.transcricao.esquecer(sid); C.toast(e && e.message && !/decode|fetch/i.test(e.message) ? e.message : "Não consegui passar este áudio para texto. Ele continua guardado no Drive.", true); }
    fazendo = null; await C.audiosEsperando(true); if (C.f) C.f.velho = true; marcar(); C.pintarAudios();
    if (!/^#\/sessao\//.test(location.hash) && !document.querySelector("#janelas .t-janela")) { C.mesmaTela = true; C.render(); }
  }
  async function guardou(x) { const q = x.avulsa ? ["reunioes_avulsas", "id"] : ["terapia_transcricoes", "sessao_id"], r = await supa().from(q[0]).select("texto").eq(q[1], x.sid).maybeSingle(); return !!(r.data && r.data.texto); }
  function marcar() { document.querySelectorAll("[data-audio-texto]").forEach(function (b) { b.disabled = !!fazendo; b.textContent = fazendo && fazendo.sid === b.dataset.audioTexto ? "Passando para texto…" : "Passar para texto"; }); }
  document.addEventListener("click", async function (e) {
    const b = e.target.closest("[data-audio-texto]"); if (!b || fazendo) return; b.disabled = true;
    try { await C.driveNoToque(); } catch (x) { b.disabled = false; return C.toast((x && x.message) || "Não consegui abrir o Drive.", true); }
    await C.audiosEsperando(); passar(b.dataset.audioTexto);
  });
  window.addEventListener("beforeunload", function (e) { if (fazendo) { e.preventDefault(); e.returnValue = ""; } });
})(window.Casa);
