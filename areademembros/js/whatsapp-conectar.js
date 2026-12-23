/* CRM · Conectar WhatsApp pelo Meta (cadastro incorporado, Embedded Signup v4).
   Cartão no alto da Configuração, só para o dono de uma conta de cliente.
   O botão só aparece quando o servidor diz que a conexão automática está liberada (config_publica "meta_embedded_config_id");
   antes disso o cartão mostra "Em breve" e o passo a passo manual continua valendo.
   O código que o Meta devolve vai direto para o servidor (função whatsapp, ação conectar_meta): o token nunca passa pela tela. */
(function () {
  "use strict";
  function iniciar() {
    var P = window.WaPainel; if (!P || !P.$("cmCartao")) return;
    var $ = P.$, esc = P.esc, aviso = P.aviso;
    var info = null;            // o que o servidor informou: { disponivel, app_id, config_id, api_versao, principal }
    var cfg = {};               // wa_config da conta (vem da tela de Configuração)
    var recarregar = null;      // redesenha a Configuração depois de conectar
    var sdk = "";               // "", "carregando", "pronto" ou "falhou"
    var sessao = null;          // { waba_id, phone_number_id, business_id, evento } que o Meta manda quando a pessoa conclui
    var codigo = "";            // código de conexão (vale 5 minutos, usado uma vez)
    var esperando = false, relogio = null, ocupado = false;

    function conta() { return window.CrmConta || {}; }
    function dono() { return conta().papel === "dono"; }
    function pinOk() { return /^\d{6}$/.test($("cmPin").value.trim()); }
    function linha(ok, txt, pend) { return '<div class="wa-check"><span class="selo ' + (ok ? "ok" : "pendente") + '">' + (ok ? "feito" : pend ? "falta" : "não deu") + "</span> " + esc(txt) + "</div>"; }
    function mostrarPassos(passos) {
      $("cmPassos").innerHTML = (passos || []).map(function (p) { return linha(!!p.ok, p.msg || "", !!p.pendente); }).join("");
    }
    function recado(txt, erro) {
      var el = $("cmRecado");
      el.hidden = !txt; el.textContent = txt || ""; el.className = "aviso " + (erro ? "erro" : "ok");
    }

    /* ---------- o que mostrar ---------- */
    function pintar() {
      var cartao = $("cmCartao"), selo = $("cmSelo"), texto = $("cmTexto"), form = $("cmForm"), deNovo = $("cmDeNovo"), alerta = $("cmAlerta");
      // a conta principal é ligada pelo modo manual; atendente não mexe na conexão
      if (!dono() || conta().principal === true || (info && info.principal)) { cartao.hidden = true; return; }
      cartao.hidden = false;
      alerta.hidden = true; deNovo.hidden = true; $("cmConectar").hidden = false;
      var liberado = !!(info && info.disponivel);
      var peloMeta = cfg.conexao_tipo === "meta" && !!cfg.phone_number_id;
      // aviso do Meta sobre a conta do WhatsApp (desconectada, banida, restrita)
      if (peloMeta && cfg.meta_situacao && cfg.meta_situacao !== "ok" && cfg.meta_situacao_msg) {
        alerta.hidden = false; alerta.textContent = cfg.meta_situacao_msg;
      }
      if (!liberado && !peloMeta) {
        selo.className = "selo"; selo.textContent = "Em breve";
        texto.textContent = "Logo você vai poder ligar o WhatsApp em poucos toques, entrando com a sua conta do Facebook. Essa conexão automática está em análise no Meta. Enquanto isso, use o passo a passo logo abaixo.";
        form.hidden = true; return;
      }
      if (peloMeta && cfg.conexao_situacao === "ok" && (!cfg.meta_situacao || cfg.meta_situacao === "ok")) {
        selo.className = "selo ok"; selo.textContent = "Conectado" + (cfg.numero_exibicao ? " · " + cfg.numero_exibicao : "");
        texto.textContent = "O seu WhatsApp está ligado pelo Meta. Se trocar de número, toque em Conectar de novo.";
        form.hidden = !liberado; $("cmConectar").textContent = "Conectar de novo";
        return;
      }
      if (peloMeta && (cfg.conexao_situacao === "pendente" || cfg.conexao_situacao === "conectando")) {
        selo.className = "selo pendente"; selo.textContent = "Falta um passo";
        texto.textContent = cfg.conexao_msg || "A conexão começou, mas ainda falta um passo. Informe o PIN e toque em Tentar de novo.";
        form.hidden = false; deNovo.hidden = false; $("cmConectar").hidden = !liberado; $("cmConectar").textContent = "Conectar de novo";
        return;
      }
      selo.className = "selo pendente"; selo.textContent = peloMeta ? "Precisa conectar de novo" : "Não conectado";
      texto.textContent = "Ligue o WhatsApp oficial da sua empresa entrando com a sua conta do Facebook. O Meta mostra as telas, você escolhe a empresa e o número, e o CRM faz o resto. Leva uns 5 minutos.";
      form.hidden = false; $("cmConectar").textContent = "Conectar WhatsApp";
    }

    /* ---------- SDK do Facebook: só é carregado quando a conexão automática está liberada para esta conta ---------- */
    function carregarSdk() {
      if (sdk || !info || !info.disponivel) return;
      sdk = "carregando";
      window.fbAsyncInit = function () {
        try {
          window.FB.init({ appId: String(info.app_id), autoLogAppEvents: true, xfbml: true, version: String(info.api_versao || "v23.0") });
          sdk = "pronto";
        } catch (e) { sdk = "falhou"; }
      };
      var s = document.createElement("script");
      s.async = true; s.defer = true; s.crossOrigin = "anonymous";
      s.src = "https://connect.facebook.net/pt_BR/sdk.js";
      s.onerror = function () { sdk = "falhou"; };
      document.head.appendChild(s);
    }
    function doFacebook(origem) {
      try { var u = new URL(origem); return u.protocol === "https:" && (u.hostname === "facebook.com" || /\.facebook\.com$/.test(u.hostname)); }
      catch (e) { return false; }
    }
    /* o Meta avisa a janela que abriu o fluxo: IDs quando a pessoa conclui, a etapa quando ela sai antes, ou o erro */
    window.addEventListener("message", function (ev) {
      if (!esperando || !doFacebook(ev.origin)) return;
      var d = null;
      try { d = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data; } catch (e) { return; }
      if (!d || d.type !== "WA_EMBEDDED_SIGNUP") return;
      var x = d.data || {};
      if (d.event === "FINISH" || d.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING") {
        sessao = { waba_id: String(x.waba_id || ""), phone_number_id: String(x.phone_number_id || ""), business_id: String(x.business_id || ""), evento: d.event };
        enviarSePronto();
      } else if (d.event === "CANCEL") {
        fim("Você saiu antes de terminar. Quando quiser, toque em Conectar WhatsApp e vá até o fim.", true);
      } else if (d.event === "ERROR") {
        fim("O Meta mostrou um erro" + (x.error_message ? ": " + String(x.error_message).slice(0, 200) : "") + ". Tente de novo.", true);
      }
    });
    function fim(txt, erro) {
      esperando = false; clearTimeout(relogio); codigo = ""; sessao = null; ocupado = false;
      $("cmConectar").disabled = false; $("cmDeNovo").disabled = false;
      if (txt) recado(txt, erro);
    }
    /* resposta do FB.login: o código só vem quando a pessoa toca em Concluir. Função comum (o SDK não aceita função async aqui). */
    function respostaLogin(resp) {
      if (!esperando) return;
      var c = resp && resp.authResponse && resp.authResponse.code;
      if (!c) { if (!sessao) fim("A conexão não foi concluída no Meta. Toque em Conectar WhatsApp e vá até o fim, no botão Concluir.", true); return; }
      codigo = String(c);
      enviarSePronto();
      // o código chegou e os IDs não: espera um pouco pelo aviso do Meta antes de desistir
      clearTimeout(relogio);
      relogio = setTimeout(function () { if (esperando && codigo && !sessao) fim("O Meta não informou o número escolhido. Toque em Conectar WhatsApp de novo.", true); }, 8000);
    }
    function enviarSePronto() {
      if (!esperando || !codigo || !sessao || ocupado) return;
      if (!sessao.waba_id || !sessao.phone_number_id) return fim("O Meta não informou o número escolhido. Toque em Conectar WhatsApp de novo.", true);
      clearTimeout(relogio);
      enviar(false).catch(function () { fim("Não consegui falar com o servidor. Toque em Conectar WhatsApp de novo.", true); });
    }
    async function enviar(trocar) {
      ocupado = true;
      recado("Quase lá: ligando o seu número ao CRM...", false);
      var corpo = { acao: "conectar_meta", code: codigo, waba_id: sessao.waba_id, phone_number_id: sessao.phone_number_id, business_id: sessao.business_id, evento: sessao.evento, pin: $("cmPin").value.trim() };
      if (trocar) corpo.trocar = true;
      var r = await P.wa(corpo);
      if (!r.ok && r.codigo === "confirmar_troca" && !trocar) {
        if (confirm((r.erro || "Esta conta já está ligada.") + "\n\nQuer continuar?")) { ocupado = false; return enviar(true); }
        return fim("Nada foi alterado.", false);
      }
      terminar(r);
    }
    async function terminar(r) {
      mostrarPassos(r.passos);
      var passos = r.passos || [];
      fim(r.ok ? "Pronto! O seu WhatsApp está ligado ao CRM" + (r.numero ? " (" + r.numero + ")" : "") + "." : (r.erro || "Não consegui concluir a conexão."), !r.ok);
      if (r.ok) $("cmPin").value = "";
      if (r.ok || passos.length) { try { if (recarregar) await recarregar(); } catch (e) { /* a tela continua com o que já mostrou */ } }
    }

    $("cmConectar").addEventListener("click", function () {
      if (!dono()) return aviso("Só o dono da conta pode ligar o WhatsApp.", true);
      if (!info || !info.disponivel) return aviso("A conexão automática ainda não está liberada.", true);
      if (!pinOk()) { $("cmPin").focus(); return aviso("Crie um PIN de 6 números e anote em lugar seguro.", true); }
      if (sdk !== "pronto" || !window.FB) { carregarSdk(); return aviso(sdk === "falhou" ? "Não consegui abrir o Meta. Confira se o navegador não está bloqueando o Facebook e atualize a página." : "Preparando a conexão com o Meta. Toque de novo em alguns segundos.", true); }
      recado("", false); $("cmPassos").innerHTML = "";
      codigo = ""; sessao = null; ocupado = false; esperando = true;
      this.disabled = true; $("cmDeNovo").disabled = true;
      // precisa ser chamado direto no clique, senão o navegador bloqueia a janela do Meta
      try {
        window.FB.login(respostaLogin, { config_id: String(info.config_id), response_type: "code", override_default_response_type: true, extras: { setup: {} } });
      } catch (e) { fim("Não consegui abrir a janela do Meta. Libere as janelas pop-up para este site e tente de novo.", true); }
    });
    /* falta só um passo (quase sempre o PIN): continua de onde parou, sem abrir o Meta de novo */
    $("cmDeNovo").addEventListener("click", async function () {
      if (!pinOk()) { $("cmPin").focus(); return aviso("Informe o PIN de 6 números.", true); }
      var b = this; b.disabled = true; recado("Tentando de novo...", false);
      try { await terminar(await P.wa({ acao: "conectar_meta_continuar", pin: $("cmPin").value.trim() })); }
      catch (e) { recado("Não consegui falar com o servidor. Tente de novo.", true); }
      b.disabled = false;
    });
    $("cmPin").addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); });

    /* chamado pela tela de Configuração toda vez que ela abre */
    async function abrir(cfgAtual, aoMudar) {
      cfg = cfgAtual || {}; recarregar = aoMudar || recarregar;
      if (!dono() || conta().principal === true) { $("cmCartao").hidden = true; return; }
      if (!info) {
        // servidor antigo (sem a conexão automática) responde "ação desconhecida": fica como "Em breve"
        try { var r = await P.wa({ acao: "conectar_meta_info" }); info = r && r.ok ? r : { disponivel: false }; }
        catch (e) { info = { disponivel: false }; }
      }
      pintar();
      carregarSdk();
    }
    window.WaConectar = { abrir: abrir };
  }
  if (window.WaPainel) iniciar(); else document.addEventListener("wa-painel-pronto", iniciar, { once: true });
})();
