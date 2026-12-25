/* Salas online. O aparelho de quem criou a sala calcula a partida; os outros mandam controles e recebem "fotos" do jogo.
   A sala fica no Firebase (caminho jogos/CODIGO). As fotos vão direto de aparelho para aparelho (WebRTC);
   quando a rede não deixa, vão pelo Firebase, com um pouco mais de atraso. Regras do banco: ../regras-firebase.json */
window.Rede = (() => {
  const CONFIG = {            // dados públicos do projeto do Kart Online (não são senha)
    apiKey: "AIzaSyAV8UcNfYumENUKTCfcop3IQQgpPnJMWDg", authDomain: "projetoderua-48941.firebaseapp.com",
    databaseURL: "https://projetoderua-48941-default-rtdb.firebaseio.com", projectId: "projetoderua-48941", appId: "1:968955878174:web:6a578ff68d32ebe62c870f"
  };
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/firebase-", GELO = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname), porta = local && new URLSearchParams(location.search).get("emulador");
  const semP2P = local && new URLSearchParams(location.search).has("semp2p");
  const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const sortear = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => LETRAS[b % 32]).join("");
  const erro = t => Object.assign(new Error(t), { paraPessoa: true });
  const prazo = (p, ms, t) => Promise.race([p, new Promise((_, nao) => setTimeout(() => nao(erro(t)), ms))]);
  let banco = null;

  const script = u => new Promise((sim, nao) => { const s = document.createElement("script"); s.src = u; s.onload = sim; s.onerror = () => { s.remove(); nao(erro("Não deu para ligar as salas online. Confira a internet e tente de novo.")); }; document.head.append(s); });
  async function ligar() {
    if (banco) return banco;
    if (!window.firebase) await script(SDK + "app-compat.js");
    if (!firebase.database) await script(SDK + "database-compat.js");
    if (!firebase.apps.length) firebase.initializeApp(porta ? { projectId: "demo-kart", databaseURL: "http://127.0.0.1:" + porta + "?ns=demo-kart" } : CONFIG);
    return banco = firebase.database();
  }
  const juntar = pc => new Promise(ok => { if (pc.iceGatheringState === "complete") return ok(); pc.addEventListener("icegatheringstatechange", () => pc.iceGatheringState === "complete" && ok()); setTimeout(ok, 2000); });

  function montar(ref, cod, eu, nome, souDono, base) {
    const sala = { cod, eu, souDono, dono: souDono ? eu : null, gente: {}, config: base ? base.config : {}, inicio: null, aoMudar() {}, aoFoto() {}, aoControle() {}, aoFechar() {}, ligados: 0 };
    const canais = {}, ouvintes = []; let pc = null, canal = null, vivo = true, vazio = 0, ultFoto = 0, ultCtl = 0, meuLado = 0, fimMandado = false;
    const ouvir = (r, tipo, f) => { r.on(tipo, f, () => {}); ouvintes.push(() => r.off(tipo, f)); };
    const quieto = p => p && p.catch && p.catch(() => {});
    const mudou = () => { if (vivo) sala.aoMudar(); };
    const fechar = motivo => { if (!vivo) return; vivo = false; clearTimeout(vazio); ouvintes.forEach(f => f()); if (pc) pc.close(); for (const c of Object.values(canais)) c.pc.close(); if (motivo) sala.aoFechar(motivo); };

    ouvir(ref.child("gente"), "value", s => {
      sala.gente = s.val() || {}; if (sala.gente[eu]) meuLado = sala.gente[eu].lado;
      for (const id in canais) if (!sala.gente[id]) { canais[id].pc.close(); delete canais[id]; }
      mudou();
    });
    ouvir(ref.child("config"), "value", s => { if (s.exists()) { sala.config = s.val(); mudou(); } });
    ouvir(ref.child("dono"), "value", s => {
      if (s.exists()) { sala.dono = s.val(); clearTimeout(vazio); vazio = 0; }
      else if (!souDono && !vazio) vazio = setTimeout(() => fechar("Quem criou a sala saiu."), 9000);   // espera: pode ser só a internet piscando
    });
    ouvir(ref.child("inicio"), "value", s => { if (!s.exists()) return; const i = JSON.parse(s.val()); if (!sala.inicio || i.n !== sala.inicio.n) { sala.inicio = i; mudou(); } });

    /* entra (ou volta) na sala toda vez que a internet conecta */
    let primeira = true;
    ouvir(ref.root.child(".info/connected"), "value", async s => {
      if (!s.val() || !vivo) return;
      const pessoa = { nome, lado: meuLado, t: firebase.database.ServerValue.TIMESTAMP };
      try {
        if (souDono) {
          await ref.onDisconnect().remove();
          if (!primeira) await ref.update({ jogo: base.jogo, dono: eu, criado: firebase.database.ServerValue.TIMESTAMP, config: sala.config, ["gente/" + eu]: pessoa });
        } else {
          await ref.child("gente/" + eu).onDisconnect().remove();
          for (let i = 0; !primeira && vivo && i < 8; i++) { try { await ref.child("gente/" + eu).set(pessoa); break; } catch (e) { await new Promise(r => setTimeout(r, 1000)); } }
        }
      } catch (e) { /* tenta de novo na próxima conexão */ }
      primeira = false;
    });

    const p2p = typeof RTCPeerConnection === "function" && !semP2P;
    if (souDono) {
      ouvir(ref.child("c"), "child_added", s => sala.aoControle(s.key, JSON.parse(s.val())));
      ouvir(ref.child("c"), "child_changed", s => sala.aoControle(s.key, JSON.parse(s.val())));
      const responder = async s => {
        const id = s.key, o = s.child("o").val(); if (!p2p || !o || (canais[id] && canais[id].o === o)) return;
        if (canais[id]) canais[id].pc.close();
        const c = canais[id] = { pc: new RTCPeerConnection({ iceServers: porta ? [] : GELO }), o, dc: null };
        c.pc.ondatachannel = e => { c.dc = e.channel; c.dc.onmessage = m => { try { sala.aoControle(id, JSON.parse(m.data)); } catch (x) { /* mensagem ruim */ } }; };
        try { await c.pc.setRemoteDescription({ type: "offer", sdp: o }); await c.pc.setLocalDescription(await c.pc.createAnswer()); await juntar(c.pc); await ref.child("sinais/" + id + "/r").set(c.pc.localDescription.sdp); } catch (e) { /* segue pelo Firebase */ }
      };
      ouvir(ref.child("sinais"), "child_added", responder); ouvir(ref.child("sinais"), "child_changed", responder);
    } else {
      ouvir(ref.child("e"), "value", s => { if (!s.exists()) return; const f = JSON.parse(s.val()); if (f.fim || !(canal && canal.readyState === "open")) sala.aoFoto(f); });
      if (p2p) (async () => {
        try {
          pc = new RTCPeerConnection({ iceServers: porta ? [] : GELO }); canal = pc.createDataChannel("jogo", { ordered: false, maxRetransmits: 0 });
          canal.onmessage = m => { try { sala.aoFoto(JSON.parse(m.data)); } catch (x) { /* mensagem ruim */ } };
          await pc.setLocalDescription(await pc.createOffer()); await juntar(pc);
          ouvir(ref.child("sinais/" + eu + "/r"), "value", s => { if (s.exists() && pc.signalingState === "have-local-offer") quieto(pc.setRemoteDescription({ type: "answer", sdp: s.val() })); });
          await ref.child("sinais/" + eu + "/o").set(pc.localDescription.sdp);
        } catch (e) { /* segue pelo Firebase */ }
      })();
    }

    sala.direto = () => souDono ? Object.values(canais).filter(c => c.dc && c.dc.readyState === "open").length : +!!(canal && canal.readyState === "open");
    sala.mandarFoto = foto => {
      const t = JSON.stringify(foto); let falta = false;
      for (const id in sala.gente) if (id !== eu) { const d = canais[id] && canais[id].dc; if (d && d.readyState === "open") { if (d.bufferedAmount < 60000) d.send(t); } else falta = true; }
      const agora = performance.now(); if (foto.fim ? !fimMandado : falta && agora - ultFoto > 110) { ultFoto = agora; fimMandado = !!foto.fim; quieto(ref.child("e").set(t)); }
    };
    sala.mandarControle = c => {
      const t = JSON.stringify(c); if (canal && canal.readyState === "open") return canal.send(t);
      const agora = performance.now(); if (agora - ultCtl > 90) { ultCtl = agora; quieto(ref.child("c/" + eu).set(t)); }
    };
    sala.lado = l => { meuLado = l; quieto(ref.child("gente/" + eu + "/lado").set(l)); };
    sala.mudarConfig = (k, v) => { sala.config = { ...sala.config, [k]: v }; quieto(ref.child("config/" + k).set(v)); mudou(); };
    sala.comecar = i => { fimMandado = false; const n = (sala.inicio ? sala.inicio.n : 0) + 1; quieto(ref.update({ inicio: JSON.stringify({ ...i, n }), e: null, c: null })); };
    sala.sair = () => { if (!vivo) return; fechar(); if (souDono) { quieto(ref.onDisconnect().cancel()); quieto(ref.remove()); } else { quieto(ref.child("gente/" + eu).remove()); quieto(ref.child("c/" + eu).remove()); quieto(ref.child("sinais/" + eu).remove()); } };
    return sala;
  }

  const SEM = "As salas online não responderam. Confira a internet e tente de novo.";
  async function criar(jogo, nome, config) {
    const db = await prazo(ligar(), 12000, SEM), eu = sortear(10), cod = sortear(6), ref = db.ref("jogos/" + cod);
    const base = { jogo, dono: eu, criado: firebase.database.ServerValue.TIMESTAMP, config, gente: { [eu]: { nome, lado: 0, t: firebase.database.ServerValue.TIMESTAMP } } };
    try { await prazo(ref.set(base), 9000, SEM); } catch (e) { throw e.paraPessoa ? e : erro("As salas online ainda não estão liberadas para este jogo."); }
    return montar(ref, cod, eu, nome, true, base);
  }
  async function entrar(jogo, cod, nome, max) {
    cod = String(cod).toUpperCase().replace(/[^A-Z0-9]/g, ""); if (cod.length !== 6) throw erro("O código tem 6 letras ou números.");
    const db = await prazo(ligar(), 12000, SEM), ref = db.ref("jogos/" + cod); let d;
    try { d = (await prazo(ref.once("value"), 9000, SEM)).val(); } catch (e) { throw e.paraPessoa ? e : erro("As salas online ainda não estão liberadas para este jogo."); }
    if (!d) throw erro("Não achei essa sala. Confira o código com seu amigo.");
    if (d.jogo !== jogo) throw erro("Esse código é de outro jogo.");
    const gente = Object.values(d.gente || {}); if (gente.length >= max) throw erro("Essa sala já está cheia.");
    const l1 = gente.filter(g => g.lado === 1).length, lado = l1 < gente.length - l1 ? 1 : 0, eu = sortear(10);
    await prazo(ref.child("gente/" + eu).set({ nome, lado, t: firebase.database.ServerValue.TIMESTAMP }), 9000, SEM);
    const s = montar(ref, cod, eu, nome, false); s.dono = d.dono; s.config = d.config; s.gente = { ...d.gente, [eu]: { nome, lado, t: 9e15 } };
    if (d.inicio) s.inicio = JSON.parse(d.inicio);
    s.lado(lado); return s;
  }
  return { criar, entrar };
})();
