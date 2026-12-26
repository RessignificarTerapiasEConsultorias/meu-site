/* Salas online. O aparelho de quem criou a sala calcula a partida; os outros mandam controles e recebem "fotos" do jogo.
   A sala fica no Firebase (caminho jogos/CODIGO). As fotos vão direto de aparelho para aparelho (WebRTC);
   quando a rede não deixa, vão pelo Firebase, com um pouco mais de atraso.
   Proteção (regras em nova/regras.json, conferidas por dev/nuvem_teste/jogos_regras.mjs): todo aparelho é identificado, e o id de cada pessoa
   começa com o código do aparelho dela. Cada um só escreve no que é seu; só quem criou a sala muda a partida; e os dados da ligação direta
   (jogosSinais, onde aparece o endereço de internet) só são lidos por quem os recebe.
   A conversa por voz (comum/voz.js) usa jogosVoz/CODIGO: em p, quem está na conversa; em i, a caixa de recados de cada um. O som vai direto de aparelho para aparelho. */
window.Rede = (() => {
  const BANCO = new URL("banco.js", document.currentScript.src).href, semP2P = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && new URLSearchParams(location.search).has("semp2p");
  const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", SEM = "As salas online não responderam. Confira a internet e tente de novo.";
  const sortear = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => LETRAS[b % 32]).join("");
  const erro = t => Object.assign(new Error(t), { paraPessoa: true });
  const prazo = (p, ms) => { let t; return Promise.race([p, new Promise((_, nao) => { t = setTimeout(() => nao(erro(SEM)), ms); })]).finally(() => clearTimeout(t)); };
  const quieto = p => p && p.catch && p.catch(() => {});
  const ler = (t, f) => { let v; try { v = JSON.parse(t); } catch (e) { return; } try { f(v); } catch (e) { /* recado ruim: fica de fora */ } };
  let B = null, falhas = 0;   // endereço diferente a cada falha: há navegador que guarda a falha de um arquivo

  /* quem está usando a ligação com o banco: uma tentativa antiga que termina não pode desligar a sala nova */
  let usos = 0; const soltar = () => { if (--usos < 1) { usos = 0; B.desliga(); } };

  async function ligar() {
    try { B = B || await prazo(import(BANCO + (falhas ? "?" + falhas : "")), 20000); } catch (e) { falhas++; throw erro("Não deu para ligar as salas online. Confira a internet e tente de novo."); }
    if (!B.LIGADA) throw erro("As salas online só funcionam no endereço do jogo.");
    usos++; try { return await prazo(B.liga(), 15000); } catch (e) { soltar(); throw erro(SEM); }
  }
  const juntar = pc => new Promise(ok => { if (pc.iceGatheringState === "complete") return ok(); pc.addEventListener("icegatheringstatechange", () => pc.iceGatheringState === "complete" && ok()); setTimeout(ok, 2000); });

  function montar(cod, eu, nome, souDono, base) {
    const raiz = B.ref(B.db), J = "jogos/" + cod + "/", S = "jogosSinais/" + cod + "/", V = "jogosVoz/" + cod + "/", em = c => B.child(raiz, c);
    const sala = { cod, eu, souDono, dono: base.dono, gente: base.gente, config: base.config || {}, inicio: null, aoMudar() {}, aoFoto() {}, aoControle() {}, aoFechar() {}, naVoz: {} };
    const canais = {}, ouvintes = [], pedidos = {}; let pc = null, canal = null, vivo = true, vazio = 0, ultFoto = 0, ultCtl = 0, meuLado = (base.gente[eu] || {}).lado || 0, meuTime = null, fimMandado = false, soltaE = null, volta = 0, tentativas = 0, tRefaz = 0, temDono = true, tNasce = 0, sumiuEm = 0, religar = () => {}, vz = null;
    const ouvir = (f, c, g) => ouvintes.push(f(em(c), g, () => {}));
    const mudou = () => { if (vivo) sala.aoMudar(); };
    const pessoa = () => ({ nome, lado: meuLado, t: B.serverTimestamp(), ...(meuTime ? { time: meuTime } : {}) });
    const fechar = motivo => { if (!vivo) return; vivo = false; if (vz) saiVoz(true); clearTimeout(vazio); clearTimeout(volta); clearTimeout(tRefaz); clearTimeout(tNasce); document.removeEventListener("visibilitychange", naFrente); ouvintes.forEach(f => f()); if (soltaE) soltaE(); if (pc) pc.close(); for (const c of Object.values(canais)) c.pc.close(); if (motivo) { quieto(limpar()); soltar(); sala.aoFechar(motivo); } };
    const vozMinha = () => ({ [V + "p/" + eu]: null, [V + "i/" + eu]: null });
    /* a voz é apagada à parte: se o banco recusar a voz, a sala some do mesmo jeito */
    const meus = () => souDono ? { ["jogos/" + cod]: null, [S + eu]: null } : { [J + "gente/" + eu]: null, [J + "c/" + eu]: null, [S + eu]: null, [S + sala.dono + "/" + eu]: null };
    const limpar = () => B.update(raiz, meus());
    /* a sala piscou (a internet de quem criou caiu e voltou): quem ainda está aqui põe o nome de novo */
    const voltar = () => { if (souDono || !vivo || volta || sala.gente[eu] || !temDono) return; volta = setTimeout(() => { volta = 0; if (vivo && !sala.gente[eu] && temDono) quieto(B.set(em(J + "gente/" + eu), pessoa())); }, 500); };

    /* a sala de quem criou sumiu do banco com a pessoa ainda aqui (aviso atrasado de uma ligação antiga, por exemplo): põe de novo */
    const nascer = () => B.update(em("jogos/" + cod), { jogo: base.jogo, dono: eu, criado: B.serverTimestamp(), config: sala.config, ["gente/" + eu]: pessoa() });
    const renascer = () => { if (souDono && vivo && !tNasce) tNasce = setTimeout(() => { tNasce = 0; if (vivo && !temDono) quieto(nascer()); }, 600); };
    /* voltou de outro aplicativo: confere se o banco ainda responde; se não, liga de novo */
    async function naFrente() {
      if (document.hidden) { sumiuEm = Date.now(); return; } if (!vivo || !sumiuEm || Date.now() - sumiuEm < 3000) return; sumiuEm = 0;
      try { const s = await prazo(B.get(em(J + "dono")), 4000); if (!s.exists()) { temDono = false; renascer(); } } catch (e) { if (vivo) B.religa(); }
    }
    document.addEventListener("visibilitychange", naFrente);

    ouvir(B.onValue, J + "gente", s => {
      sala.gente = s.val() || {}; if (sala.gente[eu]) meuLado = sala.gente[eu].lado;
      for (const id in canais) if (!sala.gente[id]) { canais[id].pc.close(); delete canais[id]; }
      if (souDono) for (const [id, g] of Object.entries(sala.gente)) if (id !== eu && g.time && pedidos[id] !== g.time) { pedidos[id] = g.time; if (sala.config["time" + g.lado] !== g.time) sala.mudarConfig("time" + g.lado, g.time); }   // o time de cada lado é escolhido por quem está nele
      voltar(); mudou();
    });
    ouvir(B.onValue, J + "config", s => { if (s.exists()) { sala.config = s.val(); mudou(); } });
    ouvir(B.onValue, J + "dono", s => {
      const faltava = !temDono; temDono = s.exists(); if (temDono) { sala.dono = s.val(); clearTimeout(vazio); vazio = 0; voltar(); if (faltava) religar(); }
      else if (!souDono && !vazio) vazio = setTimeout(() => fechar("Quem criou a sala saiu."), sala.inicio ? 9000 : 300000);   // espera: pode ser a internet piscando ou, antes da partida, quem criou mandando o convite em outro aplicativo
      if (!temDono) renascer(); mudou();
    });
    ouvir(B.onValue, J + "inicio", s => { if (s.exists()) ler(s.val(), i => { if (!sala.inicio || i.n !== sala.inicio.n) { sala.inicio = i; mudou(); } }); });

    /* conversa por voz. Todos na sala sabem quem está nela (sala.naVoz); só quem liga manda e recebe recados. A presença é gravada de novo se o banco recusar: a sala pode estar renascendo */
    const recadoVoz = (para, m) => quieto(B.set(B.push(em(V + "i/" + para)), { de: eu, ...m }));
    const gravaVoz = (v, resta) => B.set(em(V + "p/" + eu), v.pres).then(() => { if (vz === v) { v.ok = true; for (const [p, m] of v.fila.splice(0)) recadoVoz(p, m); } }, () => { if (vz === v && resta) setTimeout(() => { if (vz === v && !v.ok) gravaVoz(v, resta - 1); }, 2000); else if (vz === v) saiVoz(true); });
    const outrosVoz = () => { const g = { ...sala.naVoz }; delete g[eu]; return g; };
    function saiVoz(fim) { const v = vz; if (!v) return; vz = null; v.solta(); quieto(B.update(raiz, vozMinha())); if (fim && v.cb.aoFim) v.cb.aoFim(); }
    ouvir(B.onValue, V + "p", s => { sala.naVoz = s.val() || {}; const v = vz; if (v) { v.cb.aoGente(outrosVoz()); if (v.ok && vz === v && !sala.naVoz[eu]) { v.ok = false; v.cb.aoVoltar(); } } mudou(); });
    sala.voz = {
      entra(pres, cb) {
        if (!vivo) return false; const era = vz, v = vz = era || { solta: null }; Object.assign(v, { cb, pres, ok: false, fila: [] });
        if (!era) v.solta = B.onChildAdded(em(V + "i/" + eu), s => { const m = s.val(); quieto(B.set(s.ref, null)); if (vz === v && m && typeof m === "object") v.cb.aoSinal(m); }, () => {});
        gravaVoz(v, 40); setTimeout(() => { if (vz === v) v.cb.aoGente(outrosVoz()); }); return true;
      },
      muda(pres) { if (!vz) return; vz.pres = pres; if (vz.ok) quieto(B.set(em(V + "p/" + eu), pres)); },
      sinal(para, m) { if (!vz) return; if (vz.ok) recadoVoz(para, m); else if (vz.fila.length < 60) vz.fila.push([para, m]); },
      sai() { saiVoz(false); }
    };

    /* entra (ou volta) na sala toda vez que a internet conecta */
    let primeira = true;
    ouvir(B.onValue, ".info/connected", async s => {
      if (!s.val() && vz) vz.ok = false; if (!s.val() || !vivo) return; const ja = !primeira; primeira = false;
      try {
        for (const c of Object.keys(vozMinha())) quieto(B.onDisconnect(em(c)).remove()); await B.onDisconnect(raiz).update(meus()); if (!ja || !vivo) return; religar();
        if (souDono) await nascer();
        else for (let i = 0; vivo && i < 8; i++) { try { await B.set(em(J + "gente/" + eu), pessoa()); break; } catch (e) { await new Promise(r => setTimeout(r, 1000)); } }
        if (vz) vz.cb.aoVoltar();
      } catch (e) { /* tenta de novo na próxima conexão */ }
    });

    Object.defineProperty(sala, "temDono", { get: () => temDono });
    const p2p = typeof RTCPeerConnection === "function" && !semP2P;
    if (souDono) {
      const controle = s => ler(s.val(), c => sala.aoControle(s.key, c)); ouvir(B.onChildAdded, J + "c", controle); ouvir(B.onChildChanged, J + "c", controle);
      const responder = async s => {
        const id = s.key, o = s.val(); if (!p2p || typeof o !== "string" || (canais[id] && canais[id].o === o)) return;
        if (canais[id]) canais[id].pc.close();
        const c = canais[id] = { pc: new RTCPeerConnection({ iceServers: B.ICE }), o, dc: null };
        c.pc.ondatachannel = e => { c.dc = e.channel; c.dc.onmessage = m => ler(m.data, v => sala.aoControle(id, v)); };
        try { await c.pc.setRemoteDescription({ type: "offer", sdp: o }); await c.pc.setLocalDescription(await c.pc.createAnswer()); await juntar(c.pc); if (vivo && canais[id] === c) await B.set(em(S + id + "/" + eu), c.pc.localDescription.sdp); } catch (e) { /* segue pelo Firebase */ }
      };
      ouvir(B.onChildAdded, S + eu, responder); ouvir(B.onChildChanged, S + eu, responder);
    } else {
      const foto = s => { if (s.exists()) ler(s.val(), f => sala.aoFoto(f)); };
      ouvir(B.onValue, J + "f", foto);     // a foto do fim vai sempre por aqui também: a ligação direta pode perder a última
      /* as outras só vêm pelo Firebase enquanto a ligação direta não abre: poupa a internet da pessoa e a cota do banco */
      const caminho = () => { const direto = !!canal && canal.readyState === "open"; if (direto && soltaE) { soltaE(); soltaE = null; } if (!direto && !soltaE && vivo) soltaE = B.onValue(em(J + "e"), foto, () => {}); };
      const refaz = velho => { if (!vivo || pc !== velho || tRefaz || ++tentativas > 6) return; tRefaz = setTimeout(() => { tRefaz = 0; if (vivo && pc === velho && !/^connect/.test(velho.connectionState)) { velho.close(); oferecer(); } }, 1500 * tentativas); };
      const oferecer = async () => {
        try {
          const n = pc = new RTCPeerConnection({ iceServers: B.ICE }), d = canal = n.createDataChannel("jogo", { ordered: false, maxRetransmits: 0 });
          d.onmessage = m => ler(m.data, f => sala.aoFoto(f)); d.onopen = () => { tentativas = 0; caminho(); }; d.onclose = () => { caminho(); refaz(n); };
          n.onconnectionstatechange = () => { if (n.connectionState === "failed") { caminho(); refaz(n); } };
          await n.setLocalDescription(await n.createOffer()); await juntar(n); if (vivo && pc === n) await B.set(em(S + sala.dono + "/" + eu), n.localDescription.sdp);
          setTimeout(() => { if (canal === d && d.readyState !== "open") refaz(n); }, 12000);   // ninguém respondeu: o pedido se perdeu no caminho
        } catch (e) { /* segue pelo Firebase */ }
      };
      caminho();
      /* a internet voltou, ou quem criou a sala voltou: as tentativas recomeçam do zero */
      religar = () => { if (p2p && pc && canal.readyState !== "open") { tentativas = 0; refaz(pc); } };
      if (p2p) { ouvir(B.onChildAdded, S + eu, s => atender(s)); ouvir(B.onChildChanged, S + eu, s => atender(s)); oferecer(); }
      function atender(s) { if (s.key === sala.dono && pc && pc.signalingState === "have-local-offer") quieto(pc.setRemoteDescription({ type: "answer", sdp: s.val() })); }
    }

    sala.direto = () => souDono ? Object.values(canais).filter(c => c.dc && c.dc.readyState === "open").length : +!!(canal && canal.readyState === "open");
    sala.mandarFoto = foto => {
      const t = JSON.stringify(foto); let falta = false;
      for (const id in sala.gente) if (id !== eu) { const d = canais[id] && canais[id].dc; if (d && d.readyState === "open") { if (d.bufferedAmount < 60000) d.send(t); } else falta = true; }
      if (foto.fim) { if (!fimMandado) { fimMandado = true; quieto(B.set(em(J + "f"), t)); } return; }
      const agora = performance.now(); if (falta && agora - ultFoto > 110 && t.length <= 12000) { ultFoto = agora; quieto(B.set(em(J + "e"), t)); }
    };
    sala.mandarControle = c => {
      const t = JSON.stringify(c); if (canal && canal.readyState === "open") return canal.send(t);
      const agora = performance.now(); if (agora - ultCtl > 90) { ultCtl = agora; quieto(B.set(em(J + "c/" + eu), t)); }
    };
    sala.lado = l => { meuLado = l; quieto(B.set(em(J + "gente/" + eu + "/lado"), l)); };
    /* só quem criou grava as escolhas da partida; os outros pedem o time do próprio lado, e o aparelho de quem criou aplica */
    sala.mudarConfig = (k, v) => {
      if (!souDono) { if (k !== "time" + meuLado) return; meuTime = v; quieto(B.set(em(J + "gente/" + eu + "/time"), v)); }
      sala.config = { ...sala.config, [k]: v }; if (souDono) quieto(B.set(em(J + "config/" + k), v)); mudou();
    };
    sala.comecar = i => { fimMandado = false; const n = (sala.inicio ? sala.inicio.n : 0) + 1; quieto(B.update(em("jogos/" + cod), { inicio: JSON.stringify({ ...i, n }), e: null, f: null, c: null })); };
    sala.sair = () => { if (!vivo) return; fechar(); quieto(limpar()); quieto(B.onDisconnect(raiz).cancel()); soltar(); };
    return sala;
  }

  /* antigo: código de uma sala que este aparelho criou há pouco e quer reabrir */
  async function criar(jogo, nome, config, antigo) {
    const uid = await ligar(), eu = uid + "-0", cod = antigo || sortear(6), t = B.serverTimestamp(), base = { jogo, dono: eu, criado: t, config, gente: { [eu]: { nome, lado: 0, t } } };
    try { await prazo(B.set(B.ref(B.db, "jogos/" + cod), base), 9000); } catch (e) { soltar(); throw erro(SEM); }
    return montar(cod, eu, nome, true, base);
  }
  /* Se a sala não está lá, espera por ela: o celular de quem criou some da internet enquanto a pessoa manda o convite em outro aplicativo.
     espera(cod) mostra o aviso e diz se é para continuar esperando. */
  async function entrar(jogo, cod, nome, max, espera) {
    cod = String(cod).toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!cod) throw erro("Digite o código da sala, ou abra o link que seu amigo mandou."); if (cod.length !== 6 || /[IO01]/.test(cod)) throw erro(`"${cod}" não é um código de sala. O código é sorteado, tem 6 letras e números, como K8MPAV, e aparece no alto da tela de quem criou a sala. Peça para seu amigo tocar em Convidar e mandar o link.`);
    const uid = await ligar();
    try {
      const olhar = async () => { try { return (await prazo(B.get(B.ref(B.db, "jogos/" + cod)), 9000)).val(); } catch (e) { return null; } };
      let d = (await prazo(B.get(B.ref(B.db, "jogos/" + cod)), 9000)).val();
      for (let i = 0; !d || !d.dono; i++) {
        if (!espera || i > 150) throw erro("Não achei essa sala. Confira o código com seu amigo.");
        if (!espera(cod)) throw Object.assign(erro(""), { parou: true }); await new Promise(r => setTimeout(r, 2000)); if (!espera(cod)) throw Object.assign(erro(""), { parou: true }); d = await olhar();
      }
      if (d.jogo !== jogo) throw Object.assign(erro("Esse código é de outro jogo."), { jogo: ["futebol", "tiro"].includes(d.jogo) ? d.jogo : "" });
      const gente = Object.values(d.gente || {}); if (gente.length >= max) throw erro("Essa sala já está cheia.");
      const l1 = gente.filter(g => g.lado === 1).length, lado = l1 < gente.length - l1 ? 1 : 0, vaga = [..."0123456789"].find(n => !(d.gente || {})[uid + "-" + n]), eu = uid + "-" + (vaga || "9");
      await prazo(B.set(B.ref(B.db, "jogos/" + cod + "/gente/" + eu), { nome, lado, t: B.serverTimestamp() }), 9000);
      const s = montar(cod, eu, nome, false, { ...d, gente: { ...d.gente, [eu]: { nome, lado, t: 9e15 } } }); if (d.inicio) ler(d.inicio, i => { s.inicio = i; }); return s;
    } catch (e) { soltar(); throw e.paraPessoa ? e : erro(SEM); }
  }
  return { criar, entrar };
})();
