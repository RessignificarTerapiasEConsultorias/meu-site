/* Funções de login/logout usadas por todas as páginas.
   Depende de: config.js (carregado antes) e do script do
   Supabase (carregado antes deste arquivo, em cada HTML). */

const PAINEL_DO_PAPEL = {
  master: "painel-master.html",
  suporte: "painel-suporte.html",
  cliente: "painel-cliente.html",
  vendedor: "painel-vendedor.html",
  profissional: "painel-profissional.html",
  paciente: "painel-paciente.html"
};

/* SEGURANÇA: o login fica guardado só na aba aberta (sessionStorage).
   Ao fechar a aba ou o navegador, o login é apagado e a pessoa precisa
   entrar de novo. Também apaga qualquer login antigo que tenha ficado
   salvo no armazenamento permanente (localStorage) por versões antigas. */
(function limparLoginAntigo() {
  try {
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf("sb-") === 0) localStorage.removeItem(k);
    });
  } catch (e) {}
})();

/* versão nova publicada? O celular às vezes guarda a página antiga por alguns minutos.
   Compara a cópia guardada com a do site e, se mudou, atualiza a página uma vez (sem perder o login). */
(async function atualizarSeVelha() {
  try {
    const chave = "atu_" + location.pathname;
    if (sessionStorage.getItem(chave)) return;
    const [guardada, nova] = await Promise.all([fetch(location.pathname, { cache: "force-cache" }), fetch(location.pathname, { cache: "no-store" })]);
    const a = guardada.headers.get("etag") || guardada.headers.get("last-modified"), b = nova.headers.get("etag") || nova.headers.get("last-modified");
    sessionStorage.setItem(chave, "1");
    if (!a || !b || a === b) return;
    const arquivos = [location.pathname].concat([].slice.call(document.querySelectorAll('link[rel="stylesheet"][href^="css/"], script[src^="js/"]')).map(function (el) { return el.getAttribute("href") || el.getAttribute("src"); }));
    await Promise.all(arquivos.map(function (u) { return fetch(u, { cache: "reload" }).catch(function () {}); }));
    location.reload();
  } catch (e) {}
})();

/* APLICATIVO instalado (celular ou computador): só dentro dele o login fica guardado, para não pedir a senha a cada abertura.
   No navegador continua como sempre: fechou, apagou. As cópias usam o prefixo "rsapp:" e a mais nova é a que vale. */
const NO_APP = (function () { try { return (window.matchMedia("(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)").matches || window.navigator.standalone === true) && !/\/whatsapp\.html$/.test(location.pathname); } catch (e) { return false; } })();
const guardaLogin = {
  getItem: function (k) {
    const s = window.sessionStorage.getItem(k); let l = null; try { l = localStorage.getItem("rsapp:" + k); } catch (e) {}
    const val = function (x) { try { return JSON.parse(x).expires_at || 0; } catch (e) { return 0; } };
    if (!l || (s && val(s) >= val(l))) return s;
    window.sessionStorage.setItem(k, l); return l;   // a sala e a área dos mapas leem daqui
  },
  setItem: function (k, v) { window.sessionStorage.setItem(k, v); try { localStorage.setItem("rsapp:" + k, v); } catch (e) {} },
  removeItem: function (k) { window.sessionStorage.removeItem(k); try { localStorage.removeItem("rsapp:" + k); } catch (e) {} }
};
/* instalação, avisos no aparelho e sininho: js/aplicativo.js, em todas as páginas da área (o CRM tem o próprio) */
(function () {
  if (NO_APP) document.documentElement.classList.add("rs-app");
  if (location.pathname.indexOf("/areademembros/") !== 0 || /\/whatsapp\.html$/.test(location.pathname)) return;
  if (!document.querySelector('link[rel="manifest"]')) { const m = document.createElement("link"); m.rel = "manifest"; m.href = "app.webmanifest"; document.head.appendChild(m); }
  const c = document.createElement("link"); c.rel = "stylesheet"; c.href = "css/aplicativo.css?v=20270101c"; document.head.appendChild(c);
  const s = document.createElement("script"); s.src = "js/aplicativo.js?v=20270101c"; document.head.appendChild(s);
})();

let _cliente = null;
function supa() {
  if (!_cliente) {
    _cliente = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: NO_APP ? guardaLogin : window.sessionStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    });
  }
  return _cliente;
}

async function buscarPerfilLogado() {
  const { data: { user } } = await supa().auth.getUser();
  if (!user) return null;
  const { data, error } = await supa().from("perfis").select("id,nome,email,papel,ativo").eq("id", user.id).single();
  if (error || !data) return null;
  return data;
}

async function fazerLogin(email, senha) {
  const { error } = await supa().auth.signInWithPassword({ email, password: senha });
  if (error) {
    const msg = error.message.includes("Invalid login") ? "E-mail ou senha incorretos." : "Não foi possível entrar agora. Tente de novo em instantes.";
    return { ok: false, erro: msg };
  }
  const perfil = await buscarPerfilLogado();
  if (!perfil || !perfil.ativo) {
    await supa().auth.signOut({ scope: "local" });
    return { ok: false, erro: "Este acesso ainda não foi liberado. Fale com o Mauricio." };
  }
  return { ok: true, papel: perfil.papel };
}

async function sair() {
  if (NO_APP && window.Aplicativo) await Aplicativo.esquecerAparelho();   // quem saiu não recebe mais avisos neste aparelho
  await supa().auth.signOut({ scope: "local" });   // sai só daqui: o aplicativo e os outros aparelhos continuam
  location.href = NO_APP ? "index.html" : "/";   // no site, Sair leva para a página inicial
}

/* Chame isto no topo de cada painel-*.html, passando o papel
   que aquela página espera. Redireciona sozinho se a pessoa não
   estiver logada ou se o papel for outro. */
async function protegerPagina(papelEsperado) {
  const permitidos = Array.isArray(papelEsperado) ? papelEsperado : [papelEsperado];
  const { data: { session } } = await supa().auth.getSession();
  if (!session) { location.href = "index.html" + (NO_APP ? "?ir=" + encodeURIComponent(location.pathname.split("/").pop() + location.hash) : ""); return null; }
  const perfil = await buscarPerfilLogado();
  if (!perfil || !perfil.ativo) { await sair(); return null; }
  if (permitidos.indexOf(perfil.papel) === -1) {
    location.href = PAINEL_DO_PAPEL[perfil.papel] || "index.html";
    return null;
  }
  document.querySelectorAll("[data-nome-usuario]").forEach(el => el.textContent = perfil.nome);
  document.querySelectorAll("[data-papel-usuario]").forEach(el => el.textContent = rotuloPapel(perfil.papel));
  document.querySelectorAll("[data-sair]").forEach(el => el.addEventListener("click", sair));
  document.getElementById("carregando")?.setAttribute("hidden", "");
  document.getElementById("painel")?.removeAttribute("hidden");
  await botaoMeusTestes(perfil, session.user && session.user.email);
  return perfil;
}

/* terapeuta com página de teste: botão "Meus mapas" no topo de todas as páginas, para voltar à área do teste */
async function botaoMeusTestes(perfil, emailDeAcesso) {
  try {
    const caixa = document.querySelector(".topo-painel .usuario");
    const { data } = await supa().from("travas_paginas").select("slug,dados").eq("terapeuta_id", perfil.id).maybeSingle();
    // nome de exibição: o cadastro guarda o nome completo; no topo e no "Olá" vale o nome que a terapeuta usa na página do teste
    const nomePagina = data && data.dados && String(data.dados.nome || "").trim();
    if (nomePagina && nomePagina !== perfil.nome) {
      perfil.nome_exibicao = nomePagina;
      document.querySelectorAll("[data-nome-usuario]").forEach(el => el.textContent = nomePagina);
      const ola = document.getElementById("ola");
      if (ola && /^Olá, /.test(ola.textContent)) ola.textContent = "Olá, " + nomePagina.split(" ")[0] + "!";
    }
    /* [23/12] a dona de uma página de mapas: o e-mail de acesso fica lembrado neste aparelho (só o endereço),
       para a entrada da área dos mapas já vir com ele preenchido (teste/index.html lê a mesma chave) */
    if (data && data.slug) { try { const em = String(emailDeAcesso || perfil.email || "").trim().toLowerCase(); const j = JSON.parse(localStorage.getItem("rs_email_acesso") || "{}") || {};
      if (em && j[data.slug] !== em) { j[data.slug] = em; localStorage.setItem("rs_email_acesso", JSON.stringify(j)); } } catch (e) {} }
    /* [23/12] nas páginas que já têm o quadro "Meus mapas" (painel master e Minha Área) o botão do topo seria repetido: fica só o quadro */
    if (/\/painel-(master|cliente)\.html$/.test(location.pathname)) return;
    if (!caixa || !data || !data.slug || document.getElementById("btnMeusTestes")) return;
    const a = document.createElement("a");
    a.id = "btnMeusTestes"; a.className = "btn peq"; a.href = "/teste/?t=" + encodeURIComponent(data.slug) + "#admin";
    a.textContent = "Meus mapas"; a.title = "Voltar para a área dos seus mapas";
    a.style.cssText = "background:#C9A24A;color:#06142A;white-space:nowrap";
    caixa.insertBefore(a, caixa.firstChild);
  } catch (e) {}
}

function rotuloPapel(papel) {
  return { master: "Master", suporte: "Suporte", cliente: "Cliente", vendedor: "Vendedor(a)", paciente: "Paciente" }[papel] || papel;
}
