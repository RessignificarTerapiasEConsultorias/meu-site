/* CRM · Instagram. Por enquanto ligado só à Prospecção: mostra a mensagem pronta de cada empresa, copia e abre a conversa. Quem envia é a pessoa.
   O Instagram não aceita texto preenchido por link, e o link direto da conversa (ig.me) só vale no celular: no computador abre o perfil.
   A Lia no Instagram nasce PAUSADA e só liga com três coisas: regras escritas, conta conectada e o dono tocando em Ligar (o banco também confere).
   Dados das empresas e limite do dia: os mesmos da Prospecção (window.WaProspeccao). Regras e conexão: crm-instagram/ (banco e servidor). */
(function () {
  "use strict";
  function iniciar() {
    var P = window.WaPainel, V = window.WaProspeccao, raiz = document.querySelector('[data-painel="instagram"]');
    if (!raiz || !V) return;
    function rpc(n, a) { return P.ler(P.supa().rpc(n, a || {})); }
    async function servidor(corpo) { var r = await P.supa().functions.invoke("instagram", { body: corpo }); if (r.error) { try { return await r.error.context.json(); } catch (e) { throw r.error; } } return r.data; }
    var D = window.InstagramDados || (P && { estado: function () { return rpc("instagram_estado"); }, salvar: function (t) { return rpc("instagram_regras_salvar", { p_regras: t }); }, ligar: function (x) { return rpc("instagram_lia", { p_ligar: x }); },
      resolvido: function (id) { return rpc("instagram_resolvido", { p_conversa: id }); }, preparar: function () { return servidor({ acao: "preparar" }); }, conectar: function (t, s) { return servidor({ acao: "conectar", token: t, segredo_app: s }); } });
    if (!D) return;
    var esc = P ? P.esc : window.esc, aviso = P ? P.aviso : window.aviso, $ = function (id) { return raiz.querySelector("#" + id); };
    var celular = window.matchMedia("(pointer:coarse)").matches, aberta = null, abriu = null, textos = {}, salvas = "", mexeu = false, estado = {};

    raiz.innerHTML =
      '<div class="ig-corpo"><section class="ig-fila"><div class="ig-cab"><h2>Mensagens para enviar</h2><p id="igConta"></p></div>' +
        '<ol class="ig-passos"><li>Toque em <b>Copiar e abrir</b>.</li><li>' + (celular ? "Na conversa, segure o campo e cole." : "No perfil, clique em Enviar mensagem e cole.") + "</li><li>Envie e volte aqui para marcar.</li></ol>" +
        '<div id="igLista"></div><div id="igFora"></div><div id="igEnviadas"></div></section>' +
      '<aside class="ig-lado"><section class="cartao ig-lia"><div class="ig-lia-cab"><h2>Lia no Instagram</h2><span class="selo" id="igSelo"></span></div><p id="igFrase"></p><div id="igEspera"></div>' +
          '<div class="f"><label for="igRegras">Regras da Lia no Instagram</label><textarea id="igRegras" rows="9" maxlength="12000" placeholder="Escreva aqui quando quiser"></textarea><small id="igSalvo"></small></div>' +
          '<div class="acoes"><button class="btn peq" type="button" id="igSalvar">Salvar regras</button></div>' +
          '<h3>Para ligar</h3><ul class="ig-falta" id="igFalta"></ul><div class="acoes" id="igChave"></div></section>' +
        '<section class="cartao ig-outras"><h2>Outras automações</h2><p>Nenhuma ainda. As próximas automações do Instagram vão ficar aqui.</p></section></aside></div>' +
      '<dialog class="janela" id="igDlg" aria-labelledby="igDlgT"><h2 id="igDlgT">Conectar o Instagram</h2><form id="igForm" class="f" autocomplete="off"><p>Os dados vêm do aplicativo na Meta. Eles vão direto para o servidor e não aparecem de novo. Conectar não liga a Lia.</p>' +
        '<div id="igPrep"></div><label for="igToken">Token da conta do Instagram</label><input id="igToken" type="password" autocomplete="off" spellcheck="false" required><label for="igSegredo">Chave secreta do aplicativo do Instagram</label><input id="igSegredo" type="password" autocomplete="off" spellcheck="false" required><small id="igErro" role="alert"></small>' +
        '<div class="acoes"><button class="btn auto" type="submit" id="igConectar">Conectar</button><button class="btn auto contorno" type="button" data-fecha>Fechar</button></div></form></dialog>';

    function link(e) { return celular ? "https://ig.me/m/" + e.instagram : "https://www.instagram.com/" + e.instagram + "/"; }
    function onde(e) { return [e.segmento, e.bairro || e.cidade].filter(Boolean).join(" · "); }
    function pintar() {
      var x = V.dados(), l = x.lista, resta = Math.max(0, x.placar.teto - x.placar.usadas);
      var fila = l.filter(function (e) { return e.instagram && e.status === "novo" && !V.barrada(e); }), fora = l.filter(function (e) { return !e.instagram && e.status === "novo" && !V.barrada(e); }),
        idas = l.filter(function (e) { return e.instagram && (e.status === "abordado" || e.status === "respondeu"); });
      if (!fila.some(function (e) { return e.id === aberta; })) aberta = fila.length ? fila[0].id : null;
      $("igConta").textContent = x.placar.usadas + " de " + x.placar.teto + " empresas hoje. " + (resta ? "A mesma empresa conta uma vez só no dia." : "Limite do dia atingido. Volta amanhã.");
      $("igLista").innerHTML = fila.length ? fila.map(function (e) {
        var on = e.id === aberta, trava = V.trava(e), t = textos[e.id] === undefined ? e.mensagem || "" : textos[e.id];
        var h = '<article class="ig-item' + (on ? " on" : "") + '"><button type="button" class="ig-nome" data-abre="' + esc(e.id) + '" aria-expanded="' + on + '"><span><b>' + esc(e.empresa) + "</b><small>" + esc(onde(e)) + "</small></span><em>@" + esc(e.instagram) + "</em></button>";
        if (!on) return h + "</article>";
        h += '<div class="ig-dentro">' + (e.cruzamento && e.cruzamento.acao === "avisa" ? '<div class="pp-marca atencao">' + esc(e.cruzamento.motivo) + "</div>" : "");
        if (abriu === e.id) h += '<div class="pp-registro" role="group" aria-label="Marcar o envio"><p><b>Você enviou a mensagem para ' + esc(e.empresa) + '?</b></p><div class="acoes"><button class="btn peq" type="button" data-a="mandei">Enviei</button><button class="btn peq contorno" type="button" data-a="nao">Não enviei</button></div></div>';
        else if ((e.gancho || "").trim().length < 10) h += '<p class="pp-trava">Falta o gancho: por que esta empresa, em uma frase.</p><div class="acoes"><button class="btn peq contorno" type="button" data-ficha="' + esc(e.id) + '">Completar na ficha</button></div>';
        else {
          h += '<div class="f"><label for="igTexto">Mensagem</label><textarea id="igTexto" rows="7" maxlength="900" placeholder="Escreva a mensagem para esta empresa">' + esc(t) + "</textarea></div>";
          h += trava ? '<p class="pp-trava">' + esc(trava) + "</p>" : '<div class="ig-acoes"><a class="btn ig-ir" data-a="ir" href="' + esc(link(e)) + '" target="_blank" rel="noopener">' + V.icone + "Copiar e abrir no Instagram</a>" + (celular ? '<a class="ig-perfil" href="https://www.instagram.com/' + esc(e.instagram) + '/" target="_blank" rel="noopener">Ver o perfil</a>' : "") + "</div>";
        }
        return h + "</div></article>";
      }).join("") : '<p class="vazio">Nenhuma mensagem esperando envio. Cadastre empresas com Instagram na Prospecção.</p>';
      $("igFora").innerHTML = fora.length ? '<div class="ig-aviso"><p><b>' + (fora.length === 1 ? "1 empresa está" : fora.length + " empresas estão") + ' sem Instagram.</b> ' + (fora.length === 1 ? "Ela fica" : "Elas ficam") + ' na Prospecção, para ligação. Se souber o @, inclua em “Editar dados”.</p><button class="btn peq contorno" type="button" data-ficha="' + esc(fora[0].id) + '">Ver na Prospecção</button></div>' : "";
      $("igEnviadas").innerHTML = idas.length ? "<h3>Já enviadas</h3><ul class=\"ig-idas\">" + idas.map(function (e) { return '<li><span><b>' + esc(e.empresa) + "</b><small>" + (e.status === "respondeu" ? "Respondeu" : "Esperando resposta") + '</small></span><button class="btn peq contorno" type="button" data-ficha="' + esc(e.id) + '">Abrir ficha</button></li>'; }).join("") + "</ul>" : "";
    }
    function pintarLia(c) {
      estado = c = c || {}; if (!mexeu) { salvas = c.regras || ""; $("igRegras").value = salvas; }
      var on = !!c.lia_ativa, tem = salvas.length >= 40, pronta = tem && c.conectado && !c.conexao_erro, dono = c.dono !== false;
      $("igSelo").textContent = on ? "Ligada" : "Pausada"; $("igSelo").className = "selo " + (on ? "ok" : "off");
      $("igFrase").textContent = on ? "Ela responde quem escreve no Instagram, só com as regras abaixo. O que não estiver nelas fica esperando você." : "Ela não responde ninguém por aqui até você escrever as regras e ligar. No WhatsApp, a Lia continua como está.";
      $("igRegras").readOnly = !dono; $("igSalvar").hidden = !dono;
      $("igSalvo").textContent = mexeu ? "Alterações não salvas." : salvas && !tem ? "Regras salvas, mas curtas demais para ligar." : salvas ? "Regras salvas. " + (on ? "A Lia já usa esta versão." : "A Lia continua pausada.") : "Valem só para o Instagram. Salvar não liga a Lia.";
      $("igFalta").innerHTML = [[tem, "Regras escritas por você", ""], [c.conectado && !c.conexao_erro, c.conexao_erro ? "A conexão caiu. Conecte de novo." : c.conectado ? "Conta @" + (c.usuario || "") + " conectada" : "Conta do Instagram conectada", dono ? '<button class="btn peq contorno" type="button" data-a="conectar">' + (c.conectado ? "Trocar" : "Conectar") + "</button>" : ""]].map(function (i) { return '<li class="' + (i[0] ? "ok" : "") + '"><span aria-hidden="true"></span><div>' + esc(i[1]) + "</div>" + (i[2] || "<em>" + (i[0] ? "Pronto" : "Falta") + "</em>") + "</li>"; }).join("");
      $("igChave").innerHTML = on ? '<button class="btn peq contorno" type="button" data-a="pausar">Pausar a Lia</button>' : dono ? '<button class="btn peq" type="button" data-a="ligar"' + (pronta && !mexeu ? "" : " disabled") + ">Ligar a Lia no Instagram</button>" : "";
      var q = c.esperando || [];
      $("igEspera").innerHTML = q.length ? "<h3>Esperando você</h3><ul class=\"ig-idas\">" + q.map(function (x) { return '<li><span><b>' + esc(x.usuario ? "@" + x.usuario : x.nome || "Pessoa do Instagram") + "</b><small>" + esc(x.motivo || "") + '</small></span><span class="ig-dois">' + (x.usuario ? '<a class="btn peq contorno" target="_blank" rel="noopener" href="' + esc(link({ instagram: x.usuario })) + '">Abrir</a>' : "") + '<button class="btn peq contorno" type="button" data-resolvido="' + esc(x.id) + '">Resolvido</button></span></li>'; }).join("") + "</ul>" : "";
    }
    async function chamar(b, fn, bom) {
      b.disabled = true; var r = null;
      try { r = await fn(); if (r && r.ok) { if (bom) aviso(bom); } else aviso((r && r.erro) || "Não consegui concluir.", true); } catch (e) { aviso("Não consegui concluir.", true); }
      try { pintarLia(await D.estado()); } catch (e) { /* mantém a tela como estava */ }
      b.disabled = false; return r;
    }
    async function abrir() {
      try { var r = await Promise.all([V.abrir(), D.estado()]); pintar(); pintarLia(r[1] || {}); }
      catch (e) { if (P && P.falha) P.falha(e, "Não consegui abrir a aba Instagram."); else aviso("Não consegui abrir a aba Instagram.", true); }
    }
    raiz.addEventListener("input", function (ev) {
      if (ev.target.id === "igTexto") textos[aberta] = ev.target.value;
      if (ev.target.id === "igRegras") { mexeu = ev.target.value !== salvas; pintarLia(estado); }
    });
    raiz.addEventListener("click", async function (ev) {
      var t = ev.target, x = t.closest("[data-abre]"), e, r;
      if (x) { aberta = aberta === x.dataset.abre ? aberta : x.dataset.abre; abriu = null; pintar(); return; }
      x = t.closest("[data-ficha]"); if (x) { document.querySelector('[data-aba="prospeccao"]').click(); V.ir(x.dataset.ficha, "todas"); return; }
      x = t.closest("[data-resolvido]"); if (x) return chamar(x, function () { return D.resolvido(x.dataset.resolvido); });
      if (t.closest("[data-fecha]")) return $("igDlg").close();
      if (t.closest("#igSalvar")) { r = $("igRegras").value; return chamar($("igSalvar"), async function () { var k = await D.salvar(r); if (k && k.ok) mexeu = false; return k; }, "Regras salvas."); }
      x = t.closest(".ig-lia [data-a]");
      if (x && x.dataset.a === "pausar") return chamar(x, function () { return D.ligar(false); }, "Lia pausada no Instagram.");
      if (x && x.dataset.a === "ligar") return chamar(x, function () { return D.ligar(true); }, "Lia ligada no Instagram.");
      if (x && x.dataset.a === "conectar") {
        $("igForm").reset(); $("igErro").textContent = ""; $("igPrep").innerHTML = ""; $("igDlg").showModal();
        try { r = await D.preparar(); if (r && r.ok) $("igPrep").innerHTML = '<label for="igEnd">Endereço para os avisos (cole na Meta)</label><input id="igEnd" readonly value="' + esc(r.endereco) + '"><label for="igSen">Senha de verificação (cole na Meta)</label><input id="igSen" readonly value="' + esc(r.senha) + '">'; else $("igErro").textContent = (r && r.erro) || "O servidor não respondeu."; }
        catch (er) { $("igErro").textContent = "O servidor do Instagram ainda não está no ar."; }
        return;
      }
      x = t.closest("[data-a]"); if (!x) return; e = V.dados().lista.filter(function (i) { return i.id === aberta; })[0]; if (!e) return;
      if (x.dataset.a === "ir") {
        r = $("igTexto").value.trim(); if (!r) { ev.preventDefault(); aviso("Escreva a mensagem antes.", true); $("igTexto").focus(); return; }
        textos[e.id] = r; V.copiar(r, "Mensagem copiada. Agora é só colar e enviar.", true); abriu = e.id; setTimeout(pintar, 0);
      } else if (x.dataset.a === "nao") { abriu = null; pintar(); }
      else if (x.dataset.a === "mandei") {
        x.disabled = true; r = await V.registrar(e.id, "instagram", e.gancho, textos[e.id] || e.mensagem); abriu = null; if (r) aberta = null; pintar();
      }
    });
    $("igForm").addEventListener("submit", async function (ev) {
      ev.preventDefault(); var b = $("igConectar"), r; b.disabled = true; $("igErro").textContent = "";
      try { r = await D.conectar($("igToken").value.trim(), $("igSegredo").value.trim()); } catch (e) { r = null; }
      b.disabled = false; $("igToken").value = $("igSegredo").value = "";
      if (!r || !r.ok) { $("igErro").textContent = (r && r.erro) || "Não consegui conectar. Tente de novo."; return; }
      $("igDlg").close(); aviso("Instagram conectado. A Lia continua pausada."); try { pintarLia(await D.estado()); } catch (e) { /* a próxima abertura atualiza */ }
    });
    window.WaInstagram = { abrir: abrir };
    if (window.InstagramDados) abrir();
  }
  if (window.WaProspeccao) iniciar(); else document.addEventListener("wa-painel-pronto", function () { setTimeout(iniciar, 0); }, { once: true });
})();
