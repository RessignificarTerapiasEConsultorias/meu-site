/* Teste da transcrição no próprio computador, só para o master. Grava ou abre um arquivo, transcreve com js/transcrever.js
   e mostra quanto demorou. Nada sai do navegador nem fica guardado. */
(async function () {
  const eu = await protegerPagina("master");
  if (!eu) return;
  const $ = function (id) { return document.getElementById(id); }, T = window.Transcrever, MAX = 120;
  const relogio = function (s) { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const tempo = function (s) { s = Math.round(s); if (s < 60) return s + " s"; const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h ? h + " h " + m + " min" : m + " min" + (s < 600 && s % 60 ? " (" + s + " s)" : ""); };
  const aviso = function (t) { $("ttAviso").textContent = t || ""; $("ttAviso").hidden = !t; };
  const barra = function (v) { $("ttBarra").hidden = v == null; if (v != null) $("ttBarra").firstElementChild.style.width = Math.round(v * 100) + "%"; };
  let ap = await T.aparelho(), som = null, dur = 0, motor = null, preparado = "", ocupado = false, gravando = null, vez = 0;
  /* ?motor=cpu testa sem a placa de vídeo */
  if (new URLSearchParams(location.search).get("motor") === "cpu") ap = { gpu: false };

  const versao = function () { return (document.querySelector("[name=ttVersao]:checked") || {}).value; };
  function mostrarVersoes() {
    $("ttAparelho").textContent = ap.gpu ? "Este computador tem placa de vídeo que ajuda a IA" + (ap.nome ? " (" + ap.nome + ")" : "") + ". As duas versões podem ser testadas." : "O navegador não encontrou uma placa de vídeo que ajude a IA. Dá para testar só a versão mais leve, e ela pode ser lenta.";
    [["melhor", "Erra menos. "], ["leve", "Baixa menos e pede menos do computador, mas erra mais. "]].forEach(function (v) {
      const p = T.plano(v[0], ap); document.querySelector("[data-tam=" + v[0] + "]").textContent = p ? v[1] + "Baixa cerca de " + p.mb + " MB na primeira vez." : "Precisa de uma placa de vídeo compatível.";
      const r = document.querySelector("[name=ttVersao][value=" + v[0] + "]"); r.disabled = !p || ocupado; if (!p) r.checked = false;
    });
    if (!versao()) document.querySelector("[name=ttVersao][value=" + (ap.gpu ? "melhor" : "leve") + "]").checked = true;
  }
  function botoes() {
    $("ttTranscrever").disabled = ocupado || !som || !!gravando; $("ttParar").hidden = !ocupado; $("ttGravar").disabled = ocupado;
    $("ttArquivo").disabled = ocupado || !!gravando; $("ttArquivoBotao").style.opacity = $("ttArquivo").disabled ? ".5" : ""; $("ttApagar").disabled = ocupado; mostrarVersoes();
  }
  async function abrirSom(blob) {
    som = null; $("ttEstado").textContent = "Abrindo o som…"; botoes();
    const a = $("ttSom"); if (a.src) URL.revokeObjectURL(a.src); a.src = URL.createObjectURL(blob); a.hidden = false;
    try { som = await T.lerAudio(blob); dur = som.length / T.HZ; $("ttEstado").textContent = "Pronto: " + relogio(dur) + " de som."; }
    catch (e) { a.hidden = true; $("ttEstado").textContent = "Não consegui abrir o som deste arquivo."; }
    botoes();
  }
  $("ttGravar").addEventListener("click", async function () {
    if (gravando) { gravando.stop(); return; }
    let f; try { f = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { $("ttEstado").textContent = "O navegador não liberou o microfone. Clique no cadeado ao lado do endereço, permita e tente de novo."; return; }
    const g = new MediaRecorder(f), partes = [], t0 = Date.now(); gravando = g;
    const rel = setInterval(function () { const s = (Date.now() - t0) / 1000; $("ttEstado").textContent = "Gravando " + relogio(s) + " de 2:00"; if (s >= MAX && g.state === "recording") g.stop(); }, 250);
    g.ondataavailable = function (e) { if (e.data.size) partes.push(e.data); };
    g.onstop = function () { clearInterval(rel); f.getTracks().forEach(function (t) { t.stop(); }); gravando = null; $("ttGravar").textContent = "Gravar de novo"; abrirSom(new Blob(partes, { type: g.mimeType })); };
    g.start(1000); $("ttGravar").textContent = "Parar de gravar"; $("ttEstado").textContent = "Gravando 0:00 de 2:00"; botoes();
  });
  $("ttArquivo").addEventListener("change", function () { const a = this.files[0]; this.value = ""; if (a) abrirSom(a); });

  async function rodar() {
    const minha = ++vez, v = versao(), p = T.plano(v, ap), nome = v === "melhor" ? "Melhor qualidade" : "Mais leve", chave = v + p.motor;
    ocupado = true; botoes(); $("ttTexto").textContent = ""; barra(0);
    let etapa = "preparar", tPrep = 0;
    try {
      const jaTinha = !!motor && preparado === chave;
      if (!jaTinha) {
        if (motor) motor.parar(); preparado = "";
        aviso("Baixando a IA…");
        motor = new T.Motor(p, function (x) { if (minha !== vez) return; barra(x); aviso(x > .98 ? "Preparando a IA. Pode levar um minuto…" : "Baixando a IA: " + Math.round(x * 100) + "%"); });
        const a = performance.now(); await motor.preparar(); tPrep = (performance.now() - a) / 1000; preparado = chave;
      }
      etapa = "transcrever";
      const l = T.trechos(som), b = performance.now(); let letras = 0;
      if (!l.length) { aviso("Não encontrei fala neste som. Grave de novo, mais perto do microfone."); return; }
      for (let i = 0; i < l.length; i++) {
        barra(i / l.length); aviso("Transcrevendo: " + relogio(l[i].de) + " de " + relogio(dur));
        const t = await motor.trecho(som, l[i]); if (minha !== vez) return;
        if (!t) continue;
        letras += t.length; const par = document.createElement("p"), h = document.createElement("time"), tx = document.createElement("span"); h.textContent = relogio(l[i].de); tx.textContent = t; par.append(h, tx); $("ttTexto").appendChild(par);
      }
      const gasto = (performance.now() - b) / 1000, em50 = 3000 * gasto / dur;
      aviso("Pronto. " + relogio(dur) + " de som em " + tempo(gasto) + ". Uma sessão de 50 minutos levaria cerca de " + tempo(em50) + " neste computador. Leia o texto e veja se está bom.");
      $("ttResumo").value = ["Teste da transcrição, " + new Date().toLocaleDateString("pt-BR"), "Versão: " + nome + " · " + (p.motor === "gpu" ? "com placa de vídeo" + (ap.nome ? " (" + ap.nome + ")" : "") + (ap.f16 ? ", f16" : "") : "sem placa de vídeo"),
        "Navegador: " + navigator.userAgent, "Som: " + tempo(dur) + " em " + l.length + " trechos, " + letras + " letras", "Preparar a IA: " + (jaTinha ? "já estava pronta" : tempo(tPrep)), "Transcrever: " + gasto.toFixed(1).replace(".", ",") + " s", "Sessão de 50 min: cerca de " + tempo(em50)].join("\n");
    } catch (e) {
      if (minha !== vez) return;
      if (motor) motor.parar(); motor = null; preparado = "";
      aviso((etapa === "preparar" ? "A IA não abriu. Confira a internet e tente de novo" : "A transcrição parou no meio") + (v === "melhor" ? ", ou teste a versão mais leve." : "."));
      $("ttResumo").value = "Teste da transcrição\nVersão: " + nome + " · " + p.motor + (ap.nome ? " " + ap.nome : "") + "\nFalhou ao " + etapa + ": " + e.message + "\nNavegador: " + navigator.userAgent;
    } finally { if (minha === vez) { ocupado = false; barra(null); botoes(); } }
  }
  $("ttTranscrever").addEventListener("click", rodar);
  $("ttParar").addEventListener("click", function () { vez++; if (motor) motor.parar(); motor = null; preparado = ""; ocupado = false; barra(null); aviso("Parado."); botoes(); });
  $("ttCopiar").addEventListener("click", async function () { const c = $("ttResumo"); try { await navigator.clipboard.writeText(c.value); $("ttCopiado").textContent = "Copiado."; } catch (e) { c.focus(); c.select(); $("ttCopiado").textContent = "Selecionei o texto: copie com Ctrl+C."; } });
  $("ttApagar").addEventListener("click", async function () { if (motor) motor.parar(); motor = null; preparado = ""; try { await caches.delete("transformers-cache"); $("ttCopiado").textContent = "A IA foi apagada deste navegador."; } catch (e) { $("ttCopiado").textContent = "Não consegui apagar."; } });
  window.addEventListener("beforeunload", function (e) { if (ocupado) { e.preventDefault(); e.returnValue = ""; } });
  botoes();
})();
