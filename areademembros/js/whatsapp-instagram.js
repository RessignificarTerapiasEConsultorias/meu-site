/* CRM · Instagram. Por enquanto ligado só à Prospecção: mostra a mensagem pronta de cada empresa, copia e abre a conversa. Quem envia é a pessoa.
   O Instagram não aceita texto preenchido por link, e o link direto da conversa (ig.me) só vale no celular: no computador abre o perfil.
   A Lia no Instagram está PAUSADA por construção: aqui só se guarda o roteiro. Não existe botão de ligar, nem envio, nem resposta automática.
   Dados das empresas e limite do dia: os mesmos da Prospecção (window.WaProspeccao). Roteiro: crm-instagram/migracao.sql. */
(function () {
  "use strict";
  function iniciar() {
    var P = window.WaPainel, V = window.WaProspeccao, raiz = document.querySelector('[data-painel="instagram"]');
    if (!raiz || !V) return;
    var D = window.InstagramDados || (P && { estado: function () { return P.ler(P.supa().rpc("instagram_estado", {})); }, salvar: function (t) { return P.ler(P.supa().rpc("instagram_roteiro_salvar", { p_roteiro: t })); } });
    if (!D) return;
    var esc = P ? P.esc : window.esc, aviso = P ? P.aviso : window.aviso, $ = function (id) { return raiz.querySelector("#" + id); };
    var celular = window.matchMedia("(pointer:coarse)").matches, aberta = null, abriu = null, textos = {}, roteiroSalvo = "", mexeu = false;

    raiz.innerHTML =
      '<div class="ig-corpo"><section class="ig-fila"><div class="ig-cab"><h2>Mensagens para enviar</h2><p id="igConta"></p></div>' +
        '<ol class="ig-passos"><li>Toque em <b>Copiar e abrir</b>.</li><li>' + (celular ? "Na conversa, segure o campo e cole." : "No perfil, clique em Enviar mensagem e cole.") + "</li><li>Envie e volte aqui para marcar.</li></ol>" +
        '<div id="igLista"></div><div id="igFora"></div><div id="igEnviadas"></div></section>' +
      '<aside class="ig-lado"><section class="cartao ig-lia"><div class="ig-lia-cab"><h2>Lia no Instagram</h2><span class="selo off">Pausada</span></div>' +
          "<p>Ela não responde ninguém por aqui até o roteiro ficar pronto e você pedir para ligar. No WhatsApp, a Lia continua como está.</p>" +
          '<div class="f"><label for="igRoteiro">Roteiro da Lia no Instagram</label><textarea id="igRoteiro" rows="9" maxlength="12000" placeholder="Como ela se apresenta, o que pergunta primeiro, o que nunca diz e quando chama você"></textarea><small id="igSalvo"></small></div>' +
          '<div class="acoes"><button class="btn peq" type="button" id="igSalvar">Salvar roteiro</button></div>' +
          '<h3>O que falta para ligar</h3><ul class="ig-falta" id="igFalta"></ul></section>' +
        '<section class="cartao ig-outras"><h2>Outras automações</h2><p>Nenhuma ainda. As próximas automações do Instagram vão ficar aqui.</p></section></aside></div>';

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
      if (!mexeu) { roteiroSalvo = c.roteiro || ""; $("igRoteiro").value = roteiroSalvo; }
      $("igSalvo").textContent = roteiroSalvo ? "Roteiro salvo. A Lia continua pausada." : "Salvar não liga a Lia.";
      $("igFalta").innerHTML = [[!!roteiroSalvo, "Roteiro escrito por você"], [!!c.conectado, "Conta do Instagram conectada na Meta"], [!!c.lia_ativa, "Seu OK para ligar"]].map(function (i) { return '<li class="' + (i[0] ? "ok" : "") + '"><span aria-hidden="true"></span>' + i[1] + "<em>" + (i[0] ? "Pronto" : "Falta") + "</em></li>"; }).join("");
    }
    async function abrir() {
      try { var r = await Promise.all([V.abrir(), D.estado()]); pintar(); pintarLia(r[1] || {}); }
      catch (e) { if (P && P.falha) P.falha(e, "Não consegui abrir a aba Instagram."); else aviso("Não consegui abrir a aba Instagram.", true); }
    }
    raiz.addEventListener("input", function (ev) {
      if (ev.target.id === "igTexto") textos[aberta] = ev.target.value;
      if (ev.target.id === "igRoteiro") { mexeu = ev.target.value !== roteiroSalvo; $("igSalvo").textContent = mexeu ? "Alterações não salvas." : ""; }
    });
    raiz.addEventListener("click", async function (ev) {
      var t = ev.target, x = t.closest("[data-abre]"), e, r;
      if (x) { aberta = aberta === x.dataset.abre ? aberta : x.dataset.abre; abriu = null; pintar(); return; }
      x = t.closest("[data-ficha]"); if (x) { document.querySelector('[data-aba="prospeccao"]').click(); V.ir(x.dataset.ficha, "todas"); return; }
      if (t.closest("#igSalvar")) {
        t = $("igSalvar"); t.disabled = true; r = $("igRoteiro").value;
        try { x = await D.salvar(r); if (x && x.ok) { mexeu = false; aviso("Roteiro salvo. A Lia continua pausada."); pintarLia(await D.estado()); } else aviso((x && x.erro) || "Não consegui salvar.", true); }
        catch (er) { aviso("Não consegui salvar o roteiro.", true); }
        t.disabled = false; return;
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
    window.WaInstagram = { abrir: abrir };
    if (window.InstagramDados) abrir();
  }
  if (window.WaProspeccao) iniciar(); else document.addEventListener("wa-painel-pronto", function () { setTimeout(iniciar, 0); }, { once: true });
})();
