/* Videochamada na hora, na tela de Terapia do master (em teste: só ele vê).
   Cria a sala pela função "sala", mostra o link para mandar e lista as salas abertas.
   O botão de entrar abre a sala nesta mesma aba, de propósito: é nela que o login está, e é pelo login que a sala
   reconhece quem atende. O endereço da sala é igual para todo mundo, então copiar e mandar é sempre seguro. */
(function () {
  "use strict";
  const $ = function (id) { return document.getElementById(id); };
  if (!$("salaCartao") || typeof supa !== "function") return;
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const SEGREDOS = "https://supabase.com/dashboard/project/gobjhepmnijoceirwgow/functions/secrets";

  async function funcao(corpo) {
    let tk = SUPABASE_ANON_KEY;
    try { const s = await supa().auth.getSession(); if (s.data && s.data.session) tk = s.data.session.access_token; } catch (e) {}
    let r;
    try { r = await fetch(SUPABASE_URL + "/functions/v1/sala", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + tk }, body: JSON.stringify(corpo) }); }
    catch (e) { return { erro: "Sem conexão. Confira a internet e tente de novo.", motivo: "rede" }; }
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!j || typeof j !== "object") j = {};
    if (!r.ok && !j.erro) j.erro = r.status === 404 ? "A função da sala ainda não está no ar." : "A sala não respondeu agora.";
    return j;
  }
  const hora = function (iso) { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
  function ate(iso) {
    const d = new Date(iso); if (isNaN(d)) return "";
    const hoje = new Date(), amanha = new Date(Date.now() + 864e5);
    const dia = d.toDateString() === hoje.toDateString() ? "hoje" : d.toDateString() === amanha.toDateString() ? "amanhã" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return dia + ", " + hora(iso);
  }
  const zap = function (link) { return "https://wa.me/?text=" + encodeURIComponent("Oi! Para a nossa sessão por vídeo, toque neste link e permita a câmera e o microfone: " + link); };
  const caixa = "display:grid;gap:10px;margin-top:14px;padding:14px;border:1px solid var(--line);border-radius:12px";
  const fila = "display:flex;flex-wrap:wrap;gap:8px;align-items:center";

  function passos(detalhe) {
    return '<div style="' + caixa + '"><b>' + esc(detalhe || "Falta ligar a conta da Daily, o serviço que faz o vídeo. São dois passos, uma vez só:") + "</b>" +
      '<ol style="margin:0;padding-left:20px;display:grid;gap:6px">' +
      '<li>Crie a conta gratuita em <a href="https://dashboard.daily.co/u/signup" target="_blank" rel="noopener">dashboard.daily.co</a>.</li>' +
      '<li>No painel da Daily, abra <a href="https://dashboard.daily.co/developers" target="_blank" rel="noopener">Developers</a> e copie a API key. Depois abra <a href="' + SEGREDOS + '" target="_blank" rel="noopener">os segredos das funções no Supabase</a>, escreva <code>DAILY_API_KEY</code> em Key, cole a chave em Value e clique em Save.</li>' +
      "</ol><span>A chave é uma senha: cole só no Supabase, nunca em conversa. Depois, atualize esta página.</span>" +
      '<div><button class="btn peq contorno" type="button" data-sala-conferir>Conferir de novo</button></div></div>';
  }
  function bloco(s, nova) {
    return '<div style="' + caixa + '" data-sala="' + esc(s.codigo) + '">' +
      "<b>" + (nova ? "Sala criada. Mande o link e entre." : "Sala aberta" + (s.criada_em ? ", criada às " + hora(s.criada_em) : "")) + "</b>" +
      '<input readonly value="' + esc(s.link) + '" aria-label="Link da sala" data-sala-link>' +
      '<div style="' + fila + '"><button class="btn peq" type="button" data-sala-copiar>Copiar link</button>' +
      '<a class="btn peq contorno" target="_blank" rel="noopener" href="' + esc(zap(s.link)) + '">Mandar pelo WhatsApp</a>' +
      '<a class="btn peq contorno" href="' + esc(s.link.replace(/^https?:\/\/[^/]+/, "")) + '">Entrar na sala →</a>' +
      '<button class="btn peq contorno" type="button" data-sala-encerrar>Encerrar</button></div>' +
      '<span class="ajuda" style="margin:0">A pessoa entra sem login. O link vale até ' + esc(ate(s.expira_em)) + ".</span></div>";
  }

  async function conferir() {
    const e = $("salaEstado"), b = $("salaCriar");
    e.textContent = "Conferindo…"; b.disabled = true;
    const r = await funcao({ acao: "estado" });
    if (r.erro) { e.textContent = r.erro; return; }
    if (!r.configurada) { e.innerHTML = passos(""); return; }
    if (r.valida === false) { e.innerHTML = passos(r.detalhe || "A Daily não aceitou a chave."); return; }
    e.textContent = "Pronto para usar."; b.disabled = false;
    listar();
  }
  async function listar() {
    const r = await funcao({ acao: "listar" }), alvo = $("salaAbertas"), nova = $("salaNova").querySelector("[data-sala]"), jaTem = nova ? nova.dataset.sala : "";
    const l = (r.salas || []).filter(function (s) { return s.codigo !== jaTem; });
    alvo.hidden = !l.length;
    alvo.innerHTML = l.map(function (s) { return bloco(s, false); }).join("");
  }
  async function criar() {
    const b = $("salaCriar"), e = $("salaEstado");
    b.disabled = true; b.textContent = "Criando…";
    const r = await funcao({ acao: "criar" });
    b.disabled = false; b.textContent = "Criar sala agora";
    if (!r.ok) { if (r.motivo === "sem_chave" || r.motivo === "chave_recusada") e.innerHTML = passos(r.motivo === "chave_recusada" ? r.erro : ""); else e.textContent = r.erro || "Não consegui criar a sala. Tente de novo."; if (r.motivo === "sem_chave" || r.motivo === "chave_recusada") b.disabled = true; return; }
    e.textContent = "Pronto para usar.";
    const antiga = $("salaNova").querySelector("[data-sala]");
    $("salaNova").innerHTML = bloco(r, true); $("salaNova").hidden = false;
    if (antiga) listar();
  }
  $("salaCartao").addEventListener("click", async function (ev) {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.id === "salaCriar") return void criar();
    if (b.hasAttribute("data-sala-conferir")) return void conferir();
    const cx = b.closest("[data-sala]"); if (!cx) return;
    if (b.hasAttribute("data-sala-copiar")) {
      const campo = cx.querySelector("[data-sala-link]"), diz = function (t) { b.textContent = t; setTimeout(function () { b.textContent = "Copiar link"; }, 1800); };
      try { await navigator.clipboard.writeText(campo.value); diz("Copiado"); }
      catch (e) { campo.focus(); campo.select(); try { diz(document.execCommand("copy") ? "Copiado" : "Selecionei: copie"); } catch (e2) { diz("Selecionei: copie"); } }
      return;
    }
    if (b.hasAttribute("data-sala-encerrar")) {
      if (!b._certeza) { b._certeza = true; b.textContent = "Confirmar: encerrar"; setTimeout(function () { b._certeza = false; b.textContent = "Encerrar"; }, 5000); return; }
      b.disabled = true; b.textContent = "Encerrando…";
      const r = await funcao({ acao: "encerrar", codigo: cx.dataset.sala });
      if (!r.ok) { b.disabled = false; b.textContent = "Encerrar"; $("salaEstado").textContent = r.erro || "Não consegui encerrar a sala."; return; }
      const era = cx.parentNode; cx.remove(); if (era === $("salaNova")) era.hidden = true; if (!$("salaAbertas").children.length) $("salaAbertas").hidden = true;
    }
  });
  conferir();
})();
