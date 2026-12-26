/* Teste da sala de sessão (Fase 0), só para o master.
   Liga a câmera e o microfone, grava um trecho em áudio e outro em vídeo com o mesmo motor que a sala vai usar
   (js/sessao-gravador.js) e mostra o tamanho do arquivo. Nada sai do navegador, a não ser o envio ao Drive do
   passo 4, que só acontece com clique e depois de ligar a conta Google. No passo 4 o arquivo nasce protegido
   (só o dono baixa) e dá para ver o vídeo tocando aqui, pelo player do Drive, como a cliente vai ver. */
(async function () {
  const eu = await protegerPagina("master");
  if (!eu) return;

  /* identificador público do aplicativo no Google (não é segredo). Vazio = passo 4 fechado. */
  const GOOGLE_CLIENT_ID = window.GOOGLE_CLIENT_ID_SESSAO || "291456655235-brr2quadkhdh6rgco978td5kv4kt2r8j.apps.googleusercontent.com";
  const $ = function (id) { return document.getElementById(id); };
  const consulta = new URLSearchParams(location.search);
  const SEG = Math.max(5, Math.min(180, Number(consulta.get("seg")) || 30));
  /* ?formato=webm ou ?formato=mp4 força um formato, para comparar os dois no mesmo aparelho */
  const PREF = (function (v) { return v === "webm" || v === "mp4" ? v : ""; })(String(consulta.get("formato") || "").toLowerCase());
  document.querySelectorAll("[data-ts-seg]").forEach(function (e) { e.textContent = SEG; });

  const num = function (v, casas) { return Number(v).toFixed(casas == null ? 1 : casas).replace(".", ","); };
  const tam = function (b) { return b < 1e6 ? Math.round(b / 1000) + " KB" : b < 1e9 ? num(b / 1e6) + " MB" : num(b / 1e9, 2) + " GB"; };
  const curto = function (m) { return /mp4/.test(m) ? "MP4" : /webm/.test(m) ? "WebM" : /ogg/.test(m) ? "Ogg" : String(m).split(";")[0]; };
  const abre = function (r) { return r.universal ? "abre em qualquer aparelho" : /webm/.test(r.mime) ? "o iPhone só abre pelo navegador" : "pode não abrir em todo aparelho"; };
  const item = function (ul, rotulo, valor, classe) { const li = document.createElement("li"), a = document.createElement("span"), b = document.createElement("b"); a.textContent = rotulo; b.textContent = valor; if (classe) b.className = classe; li.appendChild(a); li.appendChild(b); ul.appendChild(li); };
  const aviso = function (id, texto) { const e = $(id); e.textContent = texto || ""; e.hidden = !texto; };

  /* ---------- o navegador dá conta? ---------- */
  const sup = SessaoGravador.suporte();
  const nav = (function () {
    const ua = navigator.userAgent, v = /Edg(?:iOS|A)?\/(\d+)/.exec(ua) || /OPR\/(\d+)/.exec(ua) || /CriOS\/(\d+)/.exec(ua) || /FxiOS\/(\d+)/.exec(ua) || /Chrome\/(\d+)/.exec(ua) || /Firefox\/(\d+)/.exec(ua) || /Version\/(\d+)/.exec(ua);
    const nome = /Edg(?:iOS|A)?\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /CriOS\/|Chrome\//.test(ua) ? "Chrome" : /FxiOS\/|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
    const celular = /Android|iPhone|iPad|Mobile/.test(ua);
    const so = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone ou iPad" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "sistema não identificado";
    return { nome: nome + (v ? " " + v[1] : ""), so: so, celular: celular };
  })();
  const escolha = function (tipo) { return (PREF && SessaoGravador.formato(tipo, PREF)) || sup[tipo]; };
  const ulNav = $("tsNavegador");
  item(ulNav, "Navegador", nav.nome + " no " + nav.so);
  item(ulNav, "Grava áudio", sup.audio ? "sim" : "não", sup.audio ? "ts-ok" : "ts-nao");
  item(ulNav, "Grava vídeo", sup.video ? "sim" : "não", sup.video ? "ts-ok" : "ts-nao");
  if (sup.video) item(ulNav, "Formato do vídeo", curto(escolha("video")) + (SessaoGravador.universal(escolha("video")) ? ", abre em qualquer aparelho" : ""));
  if (nav.celular) item(ulNav, "No celular", "a gravação para se a tela apagar", "ts-nao");

  /* ---------- passo 1: câmera e microfone ---------- */
  let fluxo = null, temCamera = false, medidor = null, gravando = false, ultimo = null;
  const feito = { audio: null, video: null }, aparelhos = { mic: "", cam: "" };
  const podeGravar = function () {
    $("tsGravarAudio").disabled = !fluxo || gravando || !sup.audio;
    $("tsGravarVideo").disabled = !fluxo || gravando || !sup.video || !temCamera;
  };
  function ligarMedidor() {
    const Contexto = window.AudioContext || window.webkitAudioContext, ctx = new Contexto(), analisa = ctx.createAnalyser(); analisa.fftSize = 512;
    ctx.createMediaStreamSource(new MediaStream([fluxo.getAudioTracks()[0]])).connect(analisa);
    const dados = new Uint8Array(analisa.fftSize), barra = $("tsNivel"); let vivo = true;
    const volta = function () {
      if (!vivo) return;
      analisa.getByteTimeDomainData(dados);
      let soma = 0; for (let i = 0; i < dados.length; i++) { const x = (dados[i] - 128) / 128; soma += x * x; }
      barra.style.width = Math.min(100, Math.round(Math.sqrt(soma / dados.length) * 320)) + "%";
      requestAnimationFrame(volta);
    };
    volta();
    medidor = { parar: function () { vivo = false; try { ctx.close(); } catch (e) {} barra.style.width = "0"; } };
  }
  async function ligar() {
    aviso("tsAvisoLigar", "");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { aviso("tsAvisoLigar", "Este navegador não deixa o site usar câmera e microfone. Use o Chrome ou o Edge no computador."); return; }
    try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: { width: { ideal: 1280 }, height: { ideal: 720 } } }); temCamera = true; }
    catch (e1) {
      try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: true }); temCamera = false; }
      catch (e2) {
        aviso("tsAvisoLigar", e2 && e2.name === "NotAllowedError" ? "O navegador bloqueou a câmera e o microfone. Clique no cadeado ao lado do endereço do site, permita os dois e tente de novo."
          : e2 && e2.name === "NotFoundError" ? "Não encontrei microfone neste aparelho." : "Não consegui ligar o microfone. Feche outros programas que estejam usando a câmera e tente de novo.");
        return;
      }
    }
    const som = fluxo.getAudioTracks()[0], imagem = fluxo.getVideoTracks()[0], ul = $("tsAparelhos"); ul.textContent = "";
    aparelhos.mic = som ? som.label || "microfone" : "";
    const aj = imagem && imagem.getSettings ? imagem.getSettings() : {};
    aparelhos.cam = imagem ? (imagem.label || "câmera") + (aj.width ? " " + aj.width + "x" + aj.height : "") : "";
    item(ul, "Microfone", aparelhos.mic || "não encontrado", som ? "" : "ts-nao");
    item(ul, "Câmera", aparelhos.cam || "não encontrada", imagem ? "" : "ts-nao");
    const v = $("tsVideo"); v.srcObject = fluxo; const toca = v.play(); if (toca && toca.catch) toca.catch(function () {});
    $("tsPalco").hidden = false; $("tsLigar").hidden = true; $("tsDesligar").hidden = false;
    if (!temCamera) aviso("tsAvisoLigar", "Não encontrei câmera. Dá para testar só o áudio.");
    ligarMedidor(); podeGravar();
  }
  function desligar() {
    if (medidor) { medidor.parar(); medidor = null; }
    if (fluxo) fluxo.getTracks().forEach(function (t) { t.stop(); });
    fluxo = null; $("tsVideo").srcObject = null;
    $("tsPalco").hidden = true; $("tsLigar").hidden = false; $("tsDesligar").hidden = true; podeGravar();
  }
  $("tsLigar").addEventListener("click", ligar);
  $("tsDesligar").addEventListener("click", function () { if (!gravando) desligar(); });

  /* ---------- passos 2 e 3: gravar ---------- */
  async function gravar(tipo) {
    if (gravando || !fluxo) return;
    gravando = true; podeGravar();
    const estado = $(tipo === "audio" ? "tsEstadoAudio" : "tsEstadoVideo"), caixa = $(tipo === "audio" ? "tsResAudio" : "tsResVideo");
    const pedacos = [], g = new SessaoGravador.Gravador({ tipo: tipo, fontes: [{ rotulo: "terapeuta", stream: fluxo }], pedacoSeg: 5, mime: PREF ? SessaoGravador.formato(tipo, PREF) : "", aoPedaco: function (b) { pedacos.push(b); } });
    estado.hidden = false; estado.className = "ts-estado gravando"; estado.textContent = "Preparando…";
    try { await g.iniciar(); }
    catch (e) { estado.className = "ts-estado"; estado.textContent = e.message || "Não consegui gravar."; gravando = false; podeGravar(); return; }
    await new Promise(function (ok) {
      const t = setInterval(function () {
        const s = g.segundos(); estado.textContent = "Gravando: " + Math.min(SEG, Math.floor(s)) + " de " + SEG + " segundos";
        if (s >= SEG) { clearInterval(t); ok(); }
      }, 200);
    });
    const r = await g.parar();
    estado.className = "ts-estado"; estado.textContent = "Pronto";
    const blob = new Blob(pedacos, { type: String(r.mime).split(";")[0] }), porSegundo = r.bytes / Math.max(1, r.segundos);
    const res = { tipo: tipo, mime: r.mime, ext: r.ext, universal: r.universal, bytes: r.bytes, segundos: r.segundos, kbps: r.kbps, pedacos: r.pedacos, em50: porSegundo * 3000, em3h: porSegundo * 10800 };
    feito[tipo] = res; ultimo = { tipo: tipo, pedacos: pedacos, mime: r.mime, ext: r.ext };
    caixa.textContent = ""; caixa.hidden = false;
    const ul = document.createElement("ul"); ul.className = "ts-lista";
    item(ul, "Arquivo deste trecho", tam(res.bytes) + " em " + Math.round(res.segundos) + " segundos");
    item(ul, "Formato", curto(res.mime) + ", " + abre(res));
    item(ul, "Pedaços entregues", String(res.pedacos));
    item(ul, "Numa sessão de 50 minutos", "cerca de " + tam(res.em50));
    item(ul, "Numa sessão de 3 horas", "cerca de " + tam(res.em3h));
    caixa.appendChild(ul);
    const url = URL.createObjectURL(blob), toca = document.createElement(tipo === "audio" ? "audio" : "video"); toca.controls = true; toca.src = url; if (tipo === "video") toca.playsInline = true;
    caixa.appendChild(toca);
    const baixar = document.createElement("a"); baixar.href = url; baixar.download = "teste-" + tipo + "." + res.ext; baixar.textContent = "Baixar este trecho";
    const p = document.createElement("p"); p.className = "ajuda"; p.style.margin = "0"; p.appendChild(document.createTextNode("Ouça e veja se ficou bom. ")); p.appendChild(baixar);
    p.appendChild(document.createTextNode(". Só você vê este botão: a cliente não baixa a gravação.")); caixa.appendChild(p);
    gravando = false; podeGravar(); resumir();
    if (conta && conta.ligada()) $("tsDriveEnviar").disabled = false;
  }
  $("tsGravarAudio").addEventListener("click", function () { gravar("audio"); });
  $("tsGravarVideo").addEventListener("click", function () { gravar("video"); });

  /* ---------- resultado para copiar ---------- */
  let textoDrive = GOOGLE_CLIENT_ID ? "ainda não enviado" : "passo fechado (falta ligar a conta Google)";
  function resumir() {
    const hoje = new Date(), d = String(hoje.getDate()).padStart(2, "0") + "/" + String(hoje.getMonth() + 1).padStart(2, "0") + "/" + hoje.getFullYear();
    const um = function (r, nome) { return nome + ": " + (r ? tam(r.bytes) + " em " + num(r.segundos) + " s · " + Math.round(r.kbps) + " kbps · " + curto(r.mime) + (r.universal ? " universal" : "") + " · " + r.pedacos + " pedaços · 50 min: " + tam(r.em50) + " · 3 h: " + tam(r.em3h) : "não testado"); };
    $("tsResumo").value = [
      "Teste da sala de sessão, " + d,
      "Navegador: " + nav.nome + " no " + nav.so,
      "Grava áudio: " + (sup.audio ? "sim" : "não") + " · grava vídeo: " + (sup.video ? "sim" : "não") + " · MP4 que abre em qualquer aparelho: " + (sup.mp4 ? "sim" : "não") + (PREF ? " · formato forçado: " + PREF : ""),
      "Microfone: " + (aparelhos.mic || "não encontrado") + " · câmera: " + (aparelhos.cam || "não encontrada"),
      um(feito.audio, "Áudio"), um(feito.video, "Vídeo"),
      "Drive: " + textoDrive
    ].join("\n");
  }
  $("tsCopiar").addEventListener("click", function () {
    const campo = $("tsResumo"), dizer = function (t) { $("tsCopiado").textContent = t; };
    const pelaSelecao = function () { campo.focus(); campo.select(); try { dizer(document.execCommand("copy") ? "Copiado." : "Selecionei o texto: copie com Ctrl+C."); } catch (e) { dizer("Selecionei o texto: copie com Ctrl+C."); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(campo.value).then(function () { dizer("Copiado."); }, pelaSelecao); else pelaSelecao();
  });

  /* ---------- passo 4: Google Drive (abre quando o site estiver ligado à conta Google) ---------- */
  let conta = null, arquivoId = "", enviado = "";
  function quemVe(protegido, aberto) {
    const ul = $("tsProtecao"); ul.textContent = "";
    item(ul, "Quem baixa", protegido ? "só você, pelo seu Drive" : "a proteção não foi aplicada", protegido ? "ts-ok" : "ts-nao");
    item(ul, "Quem assiste", aberto ? "quem tiver o endereço, sem baixar" : "só você", aberto ? "" : "ts-ok");
    $("tsLiberar").hidden = aberto; $("tsFechar").hidden = !aberto; $("tsRecarregar").hidden = !aberto;
    $("tsPlayerCaixa").hidden = !aberto; $("tsAssistirAjuda").hidden = !aberto;
    if (aberto) { $("tsPlayer").src = SessaoDrive.player(arquivoId); $("tsAbrirFora").href = SessaoDrive.pagina(arquivoId); } else $("tsPlayer").removeAttribute("src");
    textoDrive = enviado + " · " + (protegido ? "protegido contra download" : "SEM a proteção contra download") + " · " + (aberto ? "liberado para assistir" : "fechado, só o dono vê"); resumir();
  }
  if (GOOGLE_CLIENT_ID) {
    conta = new SessaoDrive.Conta(GOOGLE_CLIENT_ID);
    $("tsDriveTexto").textContent = "O último trecho gravado aqui vai para a pasta Sessões Ressignificar, Testes, no seu Drive, em pedaços, como vai acontecer na sessão. O site só enxerga o que ele mesmo cria no seu Drive. Depois do envio você vê o vídeo tocar aqui, como a cliente vai ver.";
    $("tsDriveBotoes").hidden = false;
    $("tsDriveLigar").addEventListener("click", async function () {
      aviso("tsDriveAviso", "Abrindo a janela do Google…");
      try { await conta.entrar(); aviso("tsDriveAviso", "Drive ligado. Grave um trecho e clique em enviar."); $("tsDriveEnviar").disabled = !ultimo; }
      catch (e) { aviso("tsDriveAviso", e.message || "Não consegui ligar o Drive."); }
    });
    $("tsDriveEnviar").addEventListener("click", async function () {
      if (!ultimo) return;
      const botao = $("tsDriveEnviar"); botao.disabled = true; $("tsAssistir").hidden = true;
      try {
        aviso("tsDriveAviso", "Preparando a pasta no seu Drive…");
        const token = function () { return conta.token(); }, pastaId = await SessaoDrive.caminho(await conta.token(), ["Sessões Ressignificar", "Testes"]);
        const agora = new Date(), marca = agora.getFullYear() + "-" + String(agora.getMonth() + 1).padStart(2, "0") + "-" + String(agora.getDate()).padStart(2, "0") + " " + String(agora.getHours()).padStart(2, "0") + "h" + String(agora.getMinutes()).padStart(2, "0");
        let pedidos = 0;
        const envio = new SessaoDrive.Envio({ token: token, nome: "Teste " + (ultimo.tipo === "video" ? "vídeo" : "áudio") + " " + marca + "." + ultimo.ext, mime: ultimo.mime, pasta: pastaId, lote: 1,
          aoProgresso: function (p) { pedidos++; aviso("tsDriveAviso", "Enviando: " + tam(p.enviado) + " já no Drive…"); } });
        await envio.abrir();
        for (let i = 0; i < ultimo.pedacos.length; i++) await envio.acrescentar(ultimo.pedacos[i]);
        const arq = await envio.fechar();
        const e = $("tsDriveAviso"); e.hidden = false; e.textContent = "Enviado: " + tam(envio.enviado) + " em " + pedidos + " pedaços. ";
        if (arq && arq.webViewLink) { const a = document.createElement("a"); a.href = arq.webViewLink; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Abrir no Drive"; e.appendChild(a); }
        enviado = "enviado, " + tam(envio.enviado) + " em " + pedidos + " pedaços"; arquivoId = (arq && arq.id) || "";
        if (arquivoId) { aviso("tsAssistirAviso", ""); $("tsAssistir").hidden = false; quemVe(envio.protegido, false); } else { textoDrive = enviado; resumir(); }
      } catch (e) { aviso("tsDriveAviso", "O envio não terminou: " + (e.message || "erro desconhecido") + "."); textoDrive = "falhou: " + (e.message || "erro"); resumir(); }
      botao.disabled = false;
    });
    const acesso = async function (abrir) {
      const b1 = $("tsLiberar"), b2 = $("tsFechar"); b1.disabled = b2.disabled = true; aviso("tsAssistirAviso", abrir ? "Liberando no Drive…" : "Fechando o acesso…");
      try {
        const tk = await conta.token();
        if (abrir) await SessaoDrive.liberar(tk, arquivoId); else await SessaoDrive.fechar(tk, arquivoId);
        const s = await SessaoDrive.situacao(tk, arquivoId);
        quemVe(s.protegido, s.aberto);
        aviso("tsAssistirAviso", s.aberto ? "Liberado. O vídeo toca no player acima, sem botão de baixar." : "Acesso fechado. Agora só você vê, pelo seu Drive.");
      } catch (e) { aviso("tsAssistirAviso", "Não consegui " + (abrir ? "liberar" : "fechar") + ": " + (e.message || "erro desconhecido") + "."); }
      b1.disabled = b2.disabled = false;
    };
    $("tsLiberar").addEventListener("click", function () { acesso(true); });
    $("tsFechar").addEventListener("click", function () { acesso(false); });
    $("tsRecarregar").addEventListener("click", function () { if (arquivoId) $("tsPlayer").src = SessaoDrive.player(arquivoId); });
  }
  podeGravar();
})();
