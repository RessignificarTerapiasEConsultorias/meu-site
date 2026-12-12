/* ============================================================================
   ORIENTAÇÃO GUIADA (Teste de Travas, Traços de Caráter, Ansiedade e os 5 Mapas).
   Um botão abre um menu de roteiros; cada roteiro mostra uma seta e um cartão em cada passo.
   O módulo só OBSERVA a tela (DOM) e nunca mexe na lógica do teste: a cada instante ele olha
   em que ponto a pessoa está e aponta o próximo passo que falta. Se ela clicar em outro lugar,
   a seta se acerta sozinha. Nunca lê a senha (só conta quantos caracteres foram digitados).

   Vale para TODAS as terapeutas cuja página oferece o Teste de Travas, o de Traços de Caráter
   ou o de Ansiedade. Não aparece nos outros testes (MPCC, DISC, Raízes em Família).
   Na capa o botão só aparece na página inicial (sem código no endereço): quem chega por código individual não vê nada.
   Links com &guia=paciente (campanha do Travas ou links enviados pelo robô, de qualquer um dos 3 testes):
   quem entra por eles recebe a orientação do paciente automaticamente, já na primeira tela do teste,
   com a opção "Não preciso" no primeiro cartão. Código individual e página inicial não ganham nada novo.
   O botão fica já na capa, antes do login: a primeira pergunta é "terapeuta ou paciente?".
   Roteiros do terapeuta: entrar, criar código, mandar pelo WhatsApp, gerar a apresentação
   (e, dentro do gerador, uma orientação campo a campo); criar e enviar um código do Traços de
   Caráter e do Teste de Ansiedade. Roteiros do paciente: fazer o teste (o roteiro certo é escolhido
   pela tela em que a pessoa está: Travas, campanha, Traços ou Ansiedade).
   Mapas (Vida, Procrastinação, Profissional, Autoestima e Dinheiro): roteiro do paciente (capa, cadastro, notas de 0 a 10,
   perguntas de cuidado do Mapa da Vida, resultado) e 3 roteiros do terapeuta (criar e enviar o código; ler o resultado,
   o roteiro sessão por sessão e o reteste; criar, salvar, gerar o PDF e enviar o Plano de Ressignificação).
   O link do convite dos Mapas leva &guia=paciente (devolutiva-mapas.js): a orientação do paciente abre sozinha, com "Não preciso".
   Para todas as terapeutas e todos os testes da página (Travas, Traços, Ansiedade, DISC, MPCC, Raízes em Família e os 5 Mapas):
   gerar a apresentação a partir do resultado (com a orientação campo a campo do gerador), criar e enviar o código do DISC e do MPCC,
   criar o link da estratégia (o "Mesmo código" do anúncio, em qualquer teste), ler o Histórico de campanha e configurar o Pixel do Meta.
   O menu mostra só o que a página da terapeuta oferece (dados.testes), então quem comprar depois já recebe tudo.
   Em cada teste do menu, dois roteiros de código: "Criar código individual" (um cliente; cada campo explicado, o envio e a lista
   de Códigos criados) e "Criar código para estratégias" (o Mesmo código: vagas, nome da campanha, o modo campanha que a pessoa vê,
   o link, o Histórico de campanha e o Pixel). Ids dos roteiros: <tv|tc|an|dc|mp|ma|fm>-ind e -estr (PASSOS_IND e PASSOS_ESTR).
   ============================================================================ */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var SLUG = (Q.get('t') || '').toLowerCase();
  var COM_FLAG = Q.get('guia') === '1';
  var SO_PACIENTE = Q.get('guia') === 'paciente' && !COM_FLAG;          // link de campanha ou do robô: só o roteiro do paciente
  /* MPCC, DISC e Raízes em Família usam os mesmos arquivos (o endereço traz mp, dc ou f): lá não há orientação */
  if (['mp', 'dc', 'f'].some(function (k) { return Q.get(k); })) return;
  var MA_PARAMS = ['vi', 'pc', 'pf', 'ae', 'mf'];          // ?vi= Mapa da Vida · ?pc= Procrastinação · ?pf= Profissional · ?ae= Autoestima · ?mf= Dinheiro
  var comMapa = function () { return MA_PARAMS.some(function (k) { return Q.get(k); }); };
  var COM_CODIGO = !!(Q.get('c') || Q.get('codigo') || Q.get('code') || Q.get('ct') || Q.get('an') || comMapa());

  var guardaSessao = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* sem armazenamento: segue sem lembrar */ } return null; };
  if (COM_FLAG) guardaSessao('guia_travas', '1');

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var visivel = function (el) { return !!el && el.getClientRects().length > 0; };
  var tem = function (el, c) { return !!el && el.classList.contains(c); };

  /* a página da terapeuta precisa oferecer o teste (dados da página vêm de travas_pagina_publica; sem lista = só Travas) */
  var paginaTem = function (k) { var T = window.__T; if (!T || !T.dados) return false; var ts = T.dados.testes; return ts ? ts.indexOf(k) >= 0 : k === 'travas'; };
  var paginaTravas = function () { return paginaTem('travas'); };
  var MAPAS = ['vida', 'procrastinacao', 'profissional', 'autoestima', 'dinheiro'];
  var paginaMapas = function () { return MAPAS.some(paginaTem); };
  var paginaOk = function () { return ['travas', 'tracos', 'ansiedade', 'mpcc', 'disc', 'familia'].some(paginaTem) || paginaMapas(); };
  /* página sem nenhum roteiro do paciente (só MPCC, DISC ou Raízes em Família): o menu abre direto nos roteiros do terapeuta */
  var semPaciente = function () { return !(paginaTem('travas') || paginaTem('tracos') || paginaTem('ansiedade') || paginaMapas()); };

  /* ---------- como está a tela agora ---------- */
  var telaAtiva = function (id) { return tem($('#' + id), 'ativa'); };
  var logado = function () { return tem($('#painel-admin'), 'ver'); };
  var abaCodigos = function () { return tem($('#aba-codigos'), 'ver'); };
  var abaRespostas = function () { return tem($('#aba-respostas'), 'ver'); };
  var travasEscolhido = function () { var b = $('#alt-teste button[data-v="travas"]'); return !b || tem(b, 'ativa') || !visivel(b); };
  var modoCompartilhado = function () { return tem($('#alt-modo button[data-v="comp"]'), 'ativa'); };
  var listaPronta = function (sel) { var l = $(sel); return !!l && !l.querySelector('.carregando'); };
  var temCodigoNaLista = function () { return !!$('#lista-codigos .linha-item'); };
  var temRespostaNaLista = function () { return !!$('#lista-respostas .linha-item'); };
  var codigoGerado = function () { return !!$('#caixa-codigo .codigo-gerado'); };
  var detalheAberto = function () { var d = $('#detalhe-resposta'); return !!d && d.style.display !== 'none' && visivel(d); };
  var apresentacaoAberta = function () { return !!document.getElementById('ap-frame'); };
  var valor = function (sel) { var e = $(sel); return e ? String(e.value || '') : ''; };
  var digitos = function (sel) { return valor(sel).replace(/\D/g, '').length; };
  /* o gerador de apresentação roda num iframe da mesma origem: dá para ler e apontar os campos dele */
  var quadroAp = function () { var f = document.getElementById('ap-frame'); try { return f && f.contentDocument && f.contentDocument.body ? f.contentDocument : null; } catch (e) { return null; } };
  var $f = function (sel) { var d = quadroAp(); return d ? d.querySelector(sel) : null; };
  var deckAberto = function () { var d = $f('#tela-deck'); return !!d && d.classList.contains('ativo'); };
  var rectDe = function (el) {
    var r = el.getBoundingClientRect(), w = el.ownerDocument && el.ownerDocument.defaultView;
    if (w && w.frameElement) { var o = w.frameElement.getBoundingClientRect(); return { left: r.left + o.left, right: r.right + o.left, top: r.top + o.top, bottom: r.bottom + o.top, width: r.width, height: r.height }; }
    return r;
  };
  var ETAPAS = ['tela-capa', 'tela-orientacao', 'tela-dados1', 'tela-dados2', 'tela-teste', 'tela-resultado', 'tela-obrigada'];
  var CAMP_ETAPAS = ['tela-camp', 'tela-camp-dados', 'tela-teste', 'tela-camp-perfil', 'tela-resultado', 'tela-obrigada'];
  var etapaDe = function (lista) { for (var i = 0; i < lista.length; i++) if (telaAtiva(lista[i])) return i; return -1; };
  var etapa = function () { return etapaDe(ETAPAS); };
  var etapaC = function () { return etapaDe(CAMP_ETAPAS); };
  var TC_ETAPAS = ['tela-tc-capa', 'tela-tc', 'tela-tc-teste', 'tela-tc-resultado'];          // Traços de Caráter (paciente)
  var AN_ETAPAS = ['tela-an-capa', 'tela-an', 'tela-an-teste', 'tela-an-resultado'];          // Teste de Ansiedade (paciente)
  var MA_ETAPAS = ['tela-ma-capa', 'tela-ma', 'tela-ma-teste', 'tela-ma-resultado'];          // os Mapas (paciente)
  /* página só com Mapas (sem Travas, Traços e Ansiedade): a capa principal também faz parte do roteiro do paciente dos Mapas */
  var soMapas = function () { return paginaMapas() && !paginaTem('travas') && !paginaTem('tracos') && !paginaTem('ansiedade'); };
  var rotuloDe = function (id) { var e = $('#' + id), c = e && e.closest('.campo'), l = c && c.querySelector('label'); return l ? l.textContent.replace(/\s+/g, ' ').replace(/\(opcional\)/i, '').trim().replace(/[.:]+$/, '') : ''; };
  /* o roteiro do paciente certo para a tela em que a pessoa está (ou para o endereço, enquanto a página abre) */
  var tourPaciente = function () {
    if (TC_ETAPAS.some(telaAtiva)) return 'paciente-tc';
    if (AN_ETAPAS.some(telaAtiva)) return 'paciente-an';
    if (MA_ETAPAS.some(telaAtiva)) return 'paciente-ma';
    if (window.CAMP && window.CAMP.ativo) return 'paciente-camp';
    if (Q.get('ct')) return 'paciente-tc';
    if (Q.get('an')) return 'paciente-an';
    if (comMapa() || soMapas()) return 'paciente-ma';
    return 'paciente';
  };
  /* texto de um botão sem a linha pequena (<small>) e sem setas */
  var rotuloBotao = function (el) {
    if (!el) return '';
    var c = el.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('small, svg'), function (s) { s.remove(); });
    return c.textContent.replace(/[←→]/g, '').replace(/\s+/g, ' ').trim();
  };
  var textoVisivel = function (sel) { var e = $(sel); return e && visivel(e) ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  var primeiroVisivel = function (sel) { var l = $$(sel); for (var i = 0; i < l.length; i++) if (visivel(l[i])) return l[i]; return null; };
  var rotuloCampo = function (cont) { var l = $(cont + ' label, ' + cont + ' .rot'); return l ? l.textContent.replace(/\s+/g, ' ').replace(/\(opcional\)/i, '').trim().replace(/[.:]+$/, '') : ''; };
  var pontua = function (t) { return /[?!]$/.test(t) ? t : t + '.'; };
  var nomeA = function () { return window.T_A || 'a terapeuta'; };
  var rotuloAdmin = function () { var a = $('#link-admin'); return a ? a.textContent.replace(/\s+/g, ' ').trim() : 'Área da terapeuta'; };

  /* ---------- estado ---------- */
  var S = { tour: null, ack: {}, zap: false, zap2: false, semCodigo: undefined, ultimoId: null, ultimoScroll: 0, aberto: false, frameVisto: null, vista: 'raiz', aviso: null, auto: false, autoId: null };
  var guardar = function () { guardaSessao('guia_estado', S.tour ? JSON.stringify({ tour: S.tour, ack: S.ack, zap: S.zap, semCodigo: S.semCodigo }) : null); };

  /* quem ainda não tem nenhum código precisa criar um antes de seguir (decidido uma vez e mantido durante o roteiro) */
  function semCodigo() {
    if (S.semCodigo === undefined && logado() && listaPronta('#lista-codigos')) { S.semCodigo = !temCodigoNaLista(); guardar(); }
    return S.semCodigo === undefined ? true : S.semCodigo;
  }
  var criarSe = function (forcar) { return function () { return forcar || semCodigo(); }; };

  /* ---------- passos (cada um diz quando já está feito, para onde apontar e o que falar) ---------- */
  function PASSO_IR_ADMIN() {
    return { id: 'ir-admin', feito: function () { return telaAtiva('tela-admin'); }, alvo: '#link-admin',
      texto: function () { return 'Comece por aqui: toque em <b>“' + rotuloAdmin() + '”</b>. É a porta da sua área, onde você cria códigos e vê as respostas.'; } };
  }
  function PASSO_SENHA() {
    return { id: 'senha', feito: logado,
      alvo: function () { return valor('#campo-senha').length < 4 ? '#campo-senha' : '#btn-senha'; },
      texto: function () {
        var erro = ($('#aviso-senha') || {}).textContent;
        if (erro && erro.trim()) return 'Não deu certo. Confira a senha e tente de novo. É a mesma da sua Área de Membros.';
        return valor('#campo-senha').length < 4
          ? 'Digite aqui a <b>sua senha</b> (a mesma da sua Área de Membros). O ícone de olho mostra o que você digitou. Eu não vejo a sua senha.'
          : 'Agora toque em <b>Entrar</b>.';
      } };
  }
  function PASSO_TESTE() {
    return { id: 'teste', so: function () { return logado(); }, feito: travasEscolhido, alvo: '#alt-teste button[data-v="travas"]',
      texto: 'Confirme que está em <b>Teste de Travas Mentais</b>. Toque nele.' };
  }
  function PASSO_ABA_CODIGOS() {
    return { id: 'aba-codigos', fixo: true, feito: abaCodigos, alvo: '#aba-codigos-btn',
      texto: 'Toque em <b>Códigos de acesso</b>. É aqui que cada pessoa ganha o código para fazer o teste.' };
  }
  function PASSOS_CRIAR(forcar, completo) {
    var so = criarSe(forcar);
    var lista = [
      Object.assign(PASSO_ABA_CODIGOS(), { so: so }),
      { id: 'individual', fixo: true, so: function () { return so() && modoCompartilhado(); }, feito: function () { return !modoCompartilhado(); }, alvo: '#alt-modo button[data-v="uni"]',
        texto: 'Escolha <b>Individual</b>: um código para uma pessoa.' },
      { id: 'nome', so: so, manual: true, alvo: '#cod-nome',
        texto: 'Escreva o <b>nome</b> de quem vai fazer o teste. É opcional, mas ajuda a reconhecer o resultado depois. Escreveu? Toque em <b>Próximo</b>.' },
      { id: 'whats', so: so, manual: true, alvo: '#cod-whats',
        texto: 'Coloque o <b>WhatsApp da pessoa</b>, com DDD. Com o número, o botão de envio já abre a conversa com o link e a mensagem prontos. Toque em <b>Próximo</b> quando terminar.' }
    ];
    if (completo) {
      lista.push(
        { id: 'resultado', so: so, manual: true, alvo: '#alt-resultado',
          texto: 'Aqui você decide se a pessoa <b>vê o resultado</b> no final ou se só você vê. Se só você vê, ela recebe um agradecimento e você apresenta o resultado na conversa.' },
        { id: 'urgencia', so: so, manual: true, alvo: '#alt-urgencia',
          texto: 'O <b>cronômetro de 60 segundos</b> no final convida a pessoa a falar com você no WhatsApp assim que termina. Pode deixar ligado.' },
        { id: 'modo', so: so, manual: true, alvo: '#alt-modo',
          texto: '<b>Individual</b>: um código para uma pessoa. <b>Mesmo código</b>: um único link para várias pessoas, o <b>link da estratégia</b> do anúncio (tem um roteiro só para ele no menu). Para o primeiro, deixe em Individual.' }
      );
    }
    lista.push({ id: 'gerar', fixo: true, so: so, feito: codigoGerado, alvo: '#btn-gerar',
      texto: 'Agora toque em <b>Gerar código</b>.' });
    return lista;
  }
  function PASSO_ZAP(forcar) {
    return { id: 'zap', so: criarSe(forcar), feito: function () { return S.zap; }, alvo: '#caixa-codigo .btn-zap',
      texto: 'Pronto, o código foi criado! Toque no <b>botão verde</b>: o WhatsApp abre com o link e a mensagem acolhedora já escritos. É só enviar. Se preferir, use os botões de copiar logo abaixo.' };
  }

  /* ---------- terapeuta: criar e enviar um código do Traços de Caráter ou do Teste de Ansiedade ----------
     Cada teste tem a sua própria área de códigos (#painel-tc e #painel-an), aberta pelo seletor "Qual teste?". */
  var CFG_TESTE = {
    tc: { v: 'tracos', modo: 'modo-tc', abas: '#tc-abas', aba: 'data-tc-aba', caixaCod: '#tc-aba-codigos', nome: '#tc-cod-nome', whats: '#tc-cod-whats', gerar: '#tc-gerar', caixa: '#tc-caixa-codigo', nomeTeste: 'Traços de Caráter' },
    an: { v: 'ansiedade', modo: 'modo-an', abas: '#an-abas', aba: 'data-an-aba', caixaCod: '#an-aba-codigos', nome: '#an-cod-nome', whats: '#an-cod-whats', gerar: '#an-gerar', caixa: '#an-caixa-codigo', nomeTeste: 'Teste de Ansiedade' },
    dc: { v: 'disc', modo: 'modo-dc', abas: '#dc-abas', aba: 'data-dc-aba', caixaCod: '#dc-aba-codigos', nome: '#dc-cod-nome', whats: '#dc-cod-whats', gerar: '#dc-gerar', caixa: '#dc-caixa-codigo', nomeTeste: 'DISC' },
    mp: { v: 'mpcc', modo: 'modo-mp', abas: '#mp-abas', aba: 'data-mp-aba', caixaCod: '#mp-aba-codigos', nome: '#mp-cod-nome', whats: '#mp-cod-whats', gerar: '#mp-gerar', caixa: '#mp-caixa-codigo', nomeTeste: 'MPCC' }
  };
  /* "Como será o código?": Individual ou Mesmo código (o link da estratégia) */
  var TXT_MODO = '<b>Individual</b>: um código para uma pessoa (é o que você manda para um cliente). <b>Mesmo código</b>: um único link para várias pessoas, o <b>link da estratégia</b> que vai no anúncio, post ou grupo. Para este roteiro, deixe em <b>Individual</b> e toque em <b>Próximo</b>.';
  var botaoTeste = function (k) { return $('#alt-teste button[data-v="' + CFG_TESTE[k].v + '"]'); };
  var testeEscolhido = function (k) { return tem($('#painel-admin'), CFG_TESTE[k].modo); };
  var rotuloAba = function (k, aba, padrao) { return rotuloBotao($(CFG_TESTE[k].abas + ' button[' + CFG_TESTE[k].aba + '="' + aba + '"]')) || padrao; };
  var caixaErro = function (k) { return textoVisivel(CFG_TESTE[k].caixa + ' .aviso'); };
  function PASSOS_CODIGO_TESTE(k) {
    var C = CFG_TESTE[k];
    /* o cronômetro só existe em algumas versões da página: conta o passo até a aba de códigos mostrar se ele está lá */
    var temUrg = function (sel) { return function () { return !(testeEscolhido(k) && visivel($(C.caixaCod))) || visivel($(sel)); }; };
    var lista = [
      { id: k + '-teste', feito: function () { return testeEscolhido(k); }, alvo: function () { var b = botaoTeste(k); return b && visivel(b) ? b : null; },
        texto: function () { return 'Toque em <b>' + (rotuloBotao(botaoTeste(k)) || C.nomeTeste) + '</b>, no seletor “Qual teste?”. Cada teste tem os seus próprios códigos e respostas.'; } },
      { id: k + '-aba-codigos', fixo: true, feito: function () { return testeEscolhido(k) && visivel($(C.caixaCod)); }, alvo: C.abas + ' button[' + C.aba + '="codigos"]',
        texto: function () { return 'Toque em <b>' + rotuloAba(k, 'codigos', 'Códigos de acesso') + '</b>. É aqui que cada pessoa' + (k === 'tc' ? ' (ou casal)' : '') + ' ganha o código para fazer o teste.'; } },
      { id: k + '-nome', manual: true, alvo: C.nome,
        texto: function () { return 'Escreva aqui: <b>' + (rotuloDe(C.nome.slice(1)) || 'Nome da pessoa') + '</b>. É opcional, mas ajuda a reconhecer o resultado depois. Escreveu? Toque em <b>Próximo</b>.'; } },
      { id: k + '-whats', manual: true, alvo: C.whats,
        texto: 'Coloque o <b>WhatsApp</b> de quem vai receber o link, com DDD. Com o número, o botão de envio já abre a conversa certa, com o link e a mensagem prontos. Toque em <b>Próximo</b> quando terminar.' }
    ];
    if (k === 'tc') lista.push(
      { id: 'tc-tipo', manual: true, alvo: '#tc-alt-tipo',
        texto: '<b>Individual</b>: um código para uma pessoa. <b>Casal</b>: um link para os dois; cada um responde a sua parte e, no fim, sai também o resultado do casal. Escolha e toque em <b>Próximo</b>.' },
      { id: 'tc-mostrar', manual: true, alvo: '#tc-alt-mostrar',
        texto: 'Aqui você decide se quem responde <b>vê o resultado</b> no final (os traços em porcentagem e o gráfico) ou se só você vê. Se só você vê, a pessoa recebe um agradecimento.' },
      { id: 'tc-urg', so: temUrg('#tc-alt-urg'), manual: true, alvo: '#tc-alt-urg',
        texto: 'O <b>cronômetro de 60 segundos</b> no final convida a pessoa a falar com você no WhatsApp assim que termina. Vale para o código individual. Pode deixar ligado.' });
    else if (k === 'dc' || k === 'mp') lista.push(
      { id: k + '-mostrar', manual: true, alvo: '#' + k + '-alt-mostrar',
        texto: 'Aqui você decide se a pessoa <b>vê o resultado</b> no final (' + (k === 'dc' ? 'o perfil DISC, os gráficos e o PDF' : 'o mapa de competências e o PDF') + ') ou se só você vê. Se só você vê, ela recebe um agradecimento e vocês conversam na devolutiva.' },
      { id: k + '-urg', so: temUrg('#' + k + '-alt-urg'), manual: true, alvo: '#' + k + '-alt-urg',
        texto: 'O <b>cronômetro de 60 segundos</b> no final convida a pessoa a falar com você no WhatsApp assim que termina. Pode deixar ligado.' });
    else lista.push(
      { id: 'an-int', manual: true, alvo: '#an-cod-int',
        texto: 'Escolha <b>de quanto em quanto tempo</b> a pessoa refaz o teste. O mesmo código vale para todo o acompanhamento, e a cada aplicação ela vê a própria evolução. A cada 15 dias é o recomendado.' },
      { id: 'an-mostrar', manual: true, alvo: '#an-alt-mostrar',
        texto: 'Aqui você decide se a pessoa <b>vê o resultado</b> no final (nível, mapa das 6 áreas, evolução e PDF) ou se só você vê.' },
      { id: 'an-urg', so: temUrg('#an-alt-urg'), manual: true, alvo: '#an-alt-urg',
        texto: 'O <b>cronômetro de 60 segundos</b> no final convida a pessoa a falar com você no WhatsApp assim que termina. Pode deixar ligado.' });
    lista.push(
      { id: k + '-modo', so: function () { return visivel($('#' + k + '-alt-modo')); }, manual: true, alvo: '#' + k + '-alt-modo', texto: TXT_MODO },
      { id: k + '-gerar', fixo: true, feito: function () { return !!$(C.caixa + ' .codigo-gerado'); }, alvo: C.gerar,
        texto: function () {
          var e = caixaErro(k);
          return e ? 'Não deu certo: ' + e : 'Agora toque em <b>' + (rotuloBotao($(C.gerar)) || 'Gerar código') + '</b>.';
        } },
      { id: k + '-zap', feito: function () { return S.zap; }, alvo: C.caixa + ' .btn-zap',
        texto: 'Pronto, o código foi criado! Toque no <b>botão verde</b>: o WhatsApp abre com o link e a mensagem já escritos. É só enviar. Se preferir, use <b>Copiar o link com o código</b>, logo abaixo.' });
    return lista;
  }

  /* ---------- terapeuta: abrir o resultado de uma análise, a Jornada 12 Encontros e os dois PDFs ----------
     Em todas as análises, quem atende tem 2 botões: "Baixar PDF do cliente" (para enviar ao cliente, sem o roteiro)
     e "Baixar PDF do terapeuta" (com as 12 sessões abertas, para conduzir cada sessão). Os botões levam data-pdf-modo. */
  var CFG_RES = {
    tc: { v: 'tracos', modo: 'modo-tc', abas: '#tc-abas', aba: 'data-tc-aba', lista: '#tc-lista-respostas', det: '#tc-detalhe-conteudo', nome: 'Traços de Caráter', abaRot: 'Respostas' },
    an: { v: 'ansiedade', modo: 'modo-an', abas: '#an-abas', aba: 'data-an-aba', lista: '#an-lista-respostas', det: '#an-detalhe-conteudo', nome: 'Ansiedade', abaRot: 'Acompanhamentos' },
    dc: { v: 'disc', modo: 'modo-dc', abas: '#dc-abas', aba: 'data-dc-aba', lista: '#dc-lista-respostas', det: '#dc-detalhe-conteudo', nome: 'DISC', abaRot: 'Avaliações DISC' },
    mp: { v: 'mpcc', modo: 'modo-mp', abas: '#mp-abas', aba: 'data-mp-aba', lista: '#mp-lista-respostas', det: '#mp-detalhe-conteudo', nome: 'MPCC', abaRot: 'Avaliações' },
    fm: { v: 'familia', modo: 'modo-fm', abas: '#fm-abas', aba: 'data-fm-aba', lista: '#fm-lista', det: '#fm-detalhe-conteudo', nome: 'Raízes em Família', abaRot: 'Respostas' }
  };
  var TXT_JORNADA = function (nome) { return 'A <b>Jornada 12 Encontros</b> ' + nome + ': o roteiro sessão por sessão, montado a partir deste resultado. São 12 sessões em cerca de 3 meses (Ponto de virada, Destino, Mapa, Caminho e Acordo), com objetivo, o que falar, perguntas e tarefa de cada uma. Toque em cada mês para abrir. É uma sugestão: ajuste ao seu cliente.'; };
  var TXT_PDF_CLIENTE = '<b>Baixar PDF do cliente</b>: o resultado para você <b>enviar ao cliente</b>. Sai sem o roteiro das sessões e sem as partes só de quem atende; os avisos de cuidado continuam. O arquivo já vem com o nome da análise e o do cliente.';
  var TXT_PDF_TERAPEUTA = '<b>Baixar PDF do terapeuta</b>: o resultado completo, com as <b>12 sessões</b> da Jornada 12 Encontros abertas e as anotações de quem atende. É o seu guia para conduzir cada sessão pelo método Ressignificar. Fica com você: não envie ao cliente.';
  function PASSOS_PDF(det) {
    var achar = function (m) { return function () { return primeiroVisivel(det + ' [data-pdf-modo="' + m + '"]'); }; };
    var tem2 = function () { return !!primeiroVisivel(det + ' [data-pdf-modo]'); };
    return [
      { id: det.slice(1, 3) + '-pdf-cliente', so: tem2, manual: true, alvo: achar('cliente'), texto: TXT_PDF_CLIENTE },
      { id: det.slice(1, 3) + '-pdf-terapeuta', so: tem2, manual: true, alvo: achar('terapeuta'), texto: TXT_PDF_TERAPEUTA }
    ];
  }
  function PASSOS_RESULTADO(k) {
    var C = CFG_RES[k];
    var bt = function () { return $('#alt-teste button[data-v="' + C.v + '"]'); };
    var escolhido = function () { return tem($('#painel-admin'), C.modo); };
    var aberto = function () { var d = $(C.det); return !!d && visivel(d) && !!d.querySelector('[data-pdf-modo]'); };
    return [
      { id: k + '-res-teste', feito: escolhido, alvo: function () { var b = bt(); return b && visivel(b) ? b : null; },
        texto: function () { return 'Toque em <b>' + (rotuloBotao(bt()) || C.nome) + '</b>, no seletor “Qual teste?”.'; } },
      { id: k + '-res-aba', so: function () { return escolhido() && !aberto(); }, feito: function () { return aberto() || visivel($(C.lista)); }, alvo: C.abas + ' button[' + C.aba + '="respostas"]',
        texto: function () { return 'Toque em <b>' + (rotuloBotao($(C.abas + ' button[' + C.aba + '="respostas"]')) || C.abaRot) + '</b>: aqui ficam os resultados de quem já respondeu.'; } },
      { id: k + '-res-abrir', feito: aberto, alvo: C.lista + ' .linha-item',
        texto: 'Toque no <b>nome da pessoa</b> para abrir o resultado completo. Se a lista estiver vazia, o resultado aparece aqui quando alguém terminar de responder.' },
      { id: k + '-res-jornada', so: function () { return aberto() && !!primeiroVisivel(C.det + ' .rt-roteiro'); }, manual: true,
        alvo: function () { return primeiroVisivel(C.det + ' .rt-roteiro .rt-tit') || primeiroVisivel(C.det + ' .rt-roteiro'); },
        texto: TXT_JORNADA(k === 'tc' ? 'do Traços de Caráter (individual ou do casal)' : k === 'an' ? 'da Ansiedade' : k === 'fm' ? 'do Raízes em Família' : 'do ' + C.nome) }
    ].concat(PASSOS_PDF(C.det));
  }

  /* ---------- terapeuta: gerar a apresentação a partir do resultado (Traços, Ansiedade, DISC, MPCC e Raízes em Família) ----------
     O botão "Gerar apresentação" fica dentro do resultado aberto; o gerador abre por cima e a orientação campo a campo começa sozinha. */
  var APRES_BTN = { tc: '[data-dv-apres]', an: '[data-an-apres]', dc: '[data-dc-apres]', mp: '[data-mp-apres]', fm: '#fm-apres' };
  function PASSOS_APRES(k) {
    var C = CFG_RES[k], achar = function () { return primeiroVisivel(C.det + ' ' + APRES_BTN[k]) || primeiroVisivel(APRES_BTN[k]); };
    return PASSOS_RESULTADO(k).slice(0, 3).concat([
      { id: k + '-apres', feito: apresentacaoAberta, alvo: achar,
        texto: function () {
          return 'Toque em <b>' + (rotuloBotao(achar()) || 'Gerar apresentação') + '</b>: o sistema monta a proposta de acompanhamento a partir do resultado ' + (k === 'fm' ? 'da família' : 'desta pessoa') + ', com as palavras e os pontos dela. Em seguida eu te oriento campo a campo.'
            + (k === 'tc' ? ' No resultado do casal, existe um botão para cada pessoa.' : '');
        } }
    ]);
  }

  /* ---------- terapeuta: o link da estratégia (o "Mesmo código" do anúncio), em qualquer teste da página ----------
     Cada teste tem a própria área de códigos; o roteiro descobre pelo seletor "Qual teste?" qual está aberta. */
  var MODOS = [['modo-tc', 'tc'], ['modo-an', 'an'], ['modo-dc', 'dc'], ['modo-mp', 'mp'], ['modo-ma', 'ma'], ['modo-fm', 'fm']];
  var prefixo = function () { var pa = $('#painel-admin'); for (var i = 0; i < MODOS.length; i++) if (tem(pa, MODOS[i][0])) return MODOS[i][1]; return ''; };
  var idsCod = function () {
    var k = prefixo();
    if (!k) return { abaBtn: '.abas button[data-aba="codigos"]', painel: '#aba-codigos', modo: '#alt-modo', qtd: '#comp-qtd', nome: '#comp-nome', gerar: '#btn-gerar', caixa: '#caixa-codigo' };
    if (k === 'fm') return { abaBtn: '#fm-abas button[data-fm-aba="links"]', painel: '#fm-aba-links', modo: '#fm-alt-modo', qtd: '#fm-comp-qtd', nome: '#fm-comp-nome', gerar: '#fm-gerar', caixa: '#fm-caixa-link' };
    return { abaBtn: '#' + k + '-abas button[data-' + k + '-aba="codigos"]', painel: '#' + k + '-aba-codigos', modo: '#' + k + '-alt-modo', qtd: '#' + k + '-comp-qtd', nome: '#' + k + '-comp-nome', gerar: '#' + k + '-gerar', caixa: '#' + k + '-caixa-codigo' };
  };
  var nomeTesteAdm = function () { return rotuloBotao($('#alt-teste button.ativa')) || 'o teste'; };
  var painelCod = function () { return visivel($(idsCod().painel)); };
  var modoComp = function () { var b = $(idsCod().modo + ' button[data-v="comp"]'); return tem(b, 'ativa') || (!!$(idsCod().qtd) && visivel($(idsCod().qtd))); };
  /* o link do "Mesmo código" já saiu (no Travas: "Copiar o link da campanha"; nos outros: "Copiar o link"; no Raízes em Família todo link já é para várias pessoas) */
  var linkPronto = function () { var c = idsCod().caixa; return !!$(c + ' #btn-copiar-link-c') || !!$(c + ' [data-co-rot="Copiar o link"]') || (prefixo() === 'fm' && !!$(c + ' .codigo-gerado, ' + c + ' .fm-acoes, ' + c + ' [data-co-copiar]')); };
  var botaoCopiarLink = function () { var c = idsCod().caixa; return primeiroVisivel(c + ' #btn-copiar-link-c, ' + c + ' [data-co-rot="Copiar o link"], ' + c + ' [data-co-copiar]'); };
  function PASSOS_ESTRATEGIA() {
    return [
      { id: 'e-teste', so: function () { return visivel($('#alt-teste')); }, manual: true, alvo: '#alt-teste',
        texto: function () { return 'O link da estratégia vale para <b>qualquer teste</b>. Escolha aqui, no seletor <b>“Qual teste?”</b>, o teste do seu anúncio (agora está em <b>' + nomeTesteAdm() + '</b>). Depois toque em <b>Próximo</b>.'; } },
      { id: 'e-aba', feito: painelCod, alvo: function () { return idsCod().abaBtn; },
        texto: function () { return 'Toque em <b>' + (rotuloBotao($(idsCod().abaBtn)) || 'Códigos de acesso') + '</b>: é aqui que nasce o link.'; } },
      { id: 'e-comp', so: function () { return painelCod() && !linkPronto(); }, feito: modoComp, alvo: function () { return primeiroVisivel(idsCod().modo + ' button[data-v="comp"]') || idsCod().modo; },
        texto: 'Toque em <b>Mesmo código</b>: um único link para várias pessoas. É ele o <b>link da estratégia</b>, que vai no anúncio, no post, na bio ou no grupo.' },
      { id: 'e-qtd', so: function () { return painelCod() && !linkPronto() && visivel($(idsCod().qtd)); }, manual: true, alvo: function () { return idsCod().qtd; },
        texto: '<b>Quantas pessoas podem usar o link?</b> Para anúncio, escolha um número folgado (ex.: 500). Cada pessoa que começa ocupa uma vaga e tem 30 minutos para responder. Quando as vagas acabam, o link para de aceitar gente nova.' },
      { id: 'e-nome', so: function () { return painelCod() && !linkPronto() && visivel($(idsCod().nome)); }, manual: true, alvo: function () { return idsCod().nome; },
        texto: '<b>Nome da campanha</b> (opcional): só você vê. Ajuda a saber de onde vieram as pessoas (ex.: “Anúncio de dezembro”).' },
      { id: 'e-gerar', fixo: true, so: painelCod, feito: linkPronto, alvo: function () { return idsCod().gerar; },
        texto: function () { var e = textoVisivel(idsCod().caixa + ' .aviso'); return e && !linkPronto() ? 'Não deu certo: ' + e : 'Agora toque em <b>' + (rotuloBotao($(idsCod().gerar)) || 'Gerar código') + '</b>.'; } },
      { id: 'e-copiar', so: linkPronto, manual: true, alvo: function () { return botaoCopiarLink() || idsCod().caixa; },
        texto: 'Pronto, este é o <b>link da estratégia</b>! Toque em <b>Copiar o link</b> e cole no anúncio. Quem chega por ele vê uma página de chegada curta, deixa <b>nome e WhatsApp</b>, responde e, no final, fala com você. Quem para no meio também fica registrado, para você chamar depois.' },
      { id: 'e-pixel', so: function () { return visivel($('#dv-pixel')); }, manual: true, alvo: '#dv-pixel',
        texto: 'Vai anunciar no Instagram ou no Facebook? Em <b>Pixel do Meta</b> você cola o ID do seu pixel uma vez só: cada passo de quem chega pelo link (chegou, começou, deixou contato, terminou, chamou no WhatsApp) vai para o seu Gerenciador de Anúncios.' }
    ];
  }
  /* ---------- terapeuta: Histórico de campanha (quem chegou pelo link da estratégia e até onde foi) ---------- */
  var histAberto = function () { var d = $('#camp-hist'); return !!d && d.open; };
  function PASSOS_HISTORICO() {
    return [
      { id: 'h-sem', so: function () { return logado() && !$('#camp-hist'); }, manual: true, manualT: 'Entendi', alvo: '#alt-teste',
        texto: 'O <b>Histórico de campanha</b> aparece aqui em cima assim que você tiver um <b>link da estratégia</b>. Para criar o seu, volte ao menu e escolha <b>Criar código para estratégias</b>, no teste do seu anúncio.' },
      { id: 'h-abrir', so: function () { return !!$('#camp-hist'); }, feito: histAberto, alvo: '#camp-hist summary',
        texto: 'Toque em <b>Histórico de campanha</b>: aqui está cada pessoa que chegou pelo link da estratégia e até onde ela foi no teste.' },
      { id: 'h-filtros', so: function () { return histAberto() && !!$('#camp-hist .camp-filtros'); }, manual: true, alvo: '#camp-hist .camp-filtros',
        texto: 'Escolha o <b>período</b> (Hoje, 7 dias ou Tudo) e, se tiver mais de um link, <b>qual link</b>. <b>Atualizar</b> traz quem acabou de chegar.' },
      { id: 'h-funil', so: function () { return histAberto() && !!$('#camp-hist .camp-funil'); }, manual: true, alvo: '#camp-hist .camp-funil',
        texto: 'O <b>funil</b>: quantos chegaram, tocaram em Começar, deixaram nome e WhatsApp, avançaram nas perguntas, terminaram e chamaram você no WhatsApp. Onde o número cai muito é onde vale melhorar o anúncio ou a conversa.' },
      { id: 'h-pessoa', so: function () { return histAberto() && !!primeiroVisivel('#camp-hist .camp-p'); }, manual: true, alvo: function () { return primeiroVisivel('#camp-hist .camp-p'); },
        texto: 'Cada <b>pessoa</b>: quando chegou, de onde veio, o WhatsApp e até onde foi. Em <b>Linha do tempo</b> você vê cada passo, com o horário.' },
      { id: 'h-chamar', so: function () { return histAberto() && !!primeiroVisivel('#camp-hist .camp-p .mini-btn'); }, manual: true, alvo: function () { return primeiroVisivel('#camp-hist .camp-p .mini-btn'); },
        texto: '<b>Chamar para terminar</b>: abre o WhatsApp da pessoa com uma mensagem pronta e o link, para ela terminar o teste. Quem parou no meio é o contato mais quente que você tem.' }
    ];
  }
  /* ---------- terapeuta: Pixel do Meta (a página /teste/pixel/) ---------- */
  function PASSOS_PIXEL() {
    return [
      { id: 'px-botao', manual: true, manualT: 'Entendi', alvo: function () { return visivel($('#dv-pixel')) ? '#dv-pixel' : null; },
        texto: 'Toque em <b>Pixel do Meta</b> (aqui em cima) para abrir a página do pixel. Lá você cola o <b>ID do seu pixel</b> (ou o código inteiro que o Meta te deu) e toca em <b>Salvar</b>. Vale para a sua página e para todos os seus links da estratégia, em todos os testes.<br><br>Depois de salvo, o Meta recebe: <b>visita à página</b>, <b>chegou pelo link</b>, <b>começou o teste</b>, <b>deixou contato</b>, <b>terminou</b> e <b>chamou no WhatsApp</b>. Nome, WhatsApp e respostas não vão para o Meta.' }
    ];
  }

  /* ---------- terapeuta: "Criar código individual" e "Criar código para estratégias", um par em cada teste da página ----------
     tv = Teste de Travas (formulário principal, sem prefixo) · tc, an, dc, mp, ma = os outros testes (codigo-opcoes.js) · fm = Raízes em Família (Links e QR code).
     Cada roteiro começa explicando como o código funciona de verdade, passa campo a campo e termina mostrando onde o código e as respostas ficam. */
  var KC = {
    tv: { v: 'travas', nome: 'Teste de Travas Mentais', resp: 'Respostas', mostrar: '#alt-resultado', urg: '#alt-urgencia', viu: 'o mapa e a análise de cada trava' },
    tc: { v: 'tracos', nome: 'Traços de Caráter', resp: 'Respostas', viu: 'os traços em porcentagem e o gráfico' },
    an: { v: 'ansiedade', nome: 'Teste de Ansiedade', resp: 'Acompanhamentos', viu: 'o nível, o mapa das 6 áreas, a evolução e o PDF' },
    dc: { v: 'disc', nome: 'DISC', resp: 'Avaliações DISC', viu: 'o perfil DISC, os gráficos e o PDF' },
    mp: { v: 'mpcc', nome: 'MPCC', resp: 'Avaliações', viu: 'o mapa de competências e o PDF' },
    ma: { v: '@mapas', nome: 'Mapa', resp: 'Acompanhamentos', viu: 'o mapa e o que mudou desde a última vez' },
    fm: { v: 'familia', nome: 'Raízes em Família', resp: 'Respostas', viu: 'o resultado da família' }
  };
  /* os seletores de cada teste */
  var idsK = function (k) {
    if (k === 'tv') return { modoCls: '', aba: '.abas button[data-aba="codigos"]', painel: '#aba-codigos', modo: '#alt-modo', qtd: '#cod-qtd', nome: '#cod-nome', zap: '#cod-whats',
      comp: '#comp-qtd', compNome: '#comp-nome', gerar: '#btn-gerar', caixa: '#caixa-codigo', lista: '#lista-codigos', mostrar: KC.tv.mostrar, urg: KC.tv.urg };
    if (k === 'fm') return { modoCls: 'modo-fm', aba: '#fm-abas button[data-fm-aba="links"]', painel: '#fm-aba-links', modo: '#fm-alt-modo', qtd: '#fm-cod-qtd', nome: '#fm-l-pessoa', zap: '#fm-l-zap',
      comp: '#fm-comp-qtd', compNome: '#fm-l-nome', gerar: '#fm-gerar', caixa: '#fm-caixa-link', lista: '#fm-lista-links', mostrar: '#fm-alt-mostrar', urg: '#fm-alt-urg' };
    return { modoCls: 'modo-' + k, aba: '#' + k + '-abas button[data-' + k + '-aba="codigos"]', painel: '#' + k + '-aba-codigos', modo: '#' + k + '-alt-modo', qtd: '#' + k + '-cod-qtd',
      nome: '#' + k + '-cod-nome', zap: '#' + k + '-cod-whats', comp: '#' + k + '-comp-qtd', compNome: '#' + k + '-comp-nome', gerar: '#' + k + '-gerar', caixa: '#' + k + '-caixa-codigo',
      lista: '#' + k + '-lista-codigos', mostrar: '#' + k + '-alt-mostrar', urg: '#' + k + '-alt-urg' };
  };
  var noTeste = function (k) { var pa = $('#painel-admin'), c = idsK(k).modoCls; return logado() && (c ? tem(pa, c) : !prefixo() && travasEscolhido()); };
  var painelK = function (k) { return noTeste(k) && visivel($(idsK(k).painel)); };
  var compK = function (k) { return tem($(idsK(k).modo + ' button[data-v="comp"]'), 'ativa'); };
  var qtdK = function (k) { return parseInt(valor(idsK(k).qtd), 10) || 1; };
  var vis = function (sel) { return function () { return visivel($(sel)); }; };
  /* para a contagem "Passo X de Y" não pular: antes de a aba abrir, os campos contam como presentes; antes de gerar, os passos de depois também */
  var visK = function (k, sel) { return function () { return !painelK(k) || visivel($(sel)); }; };
  var depoisK = function (k, f) { return function () { return !(umGerado(k) || variosGerados(k) || linkCompPronto(k)) || f(); }; };
  var naCaixa = function (k, sel) { var c = idsK(k).caixa; return primeiroVisivel(sel.split(',').map(function (x) { return c + ' ' + x.trim(); }).join(', ')); };      // cada parte da lista fica presa à caixa deste teste
  var umGerado = function (k) { return !!naCaixa(k, '.codigo-gerado .valor') || (k === 'fm' && !!naCaixa(k, '.fm-link-gerado')); };
  var variosGerados = function (k) { return !!naCaixa(k, '.lista-gerados'); };
  var linkCompPronto = function (k) { return !!naCaixa(k, '#btn-copiar-link-c, [data-co-rot="Copiar o link"], #fm-copiar'); };
  var rotK = function (sel, padrao) { return rotuloBotao($(sel)) || padrao; };
  /* Travas, Traços e MPCC têm o botão Excluir em cada código (devolutiva-carater.js) */
  var excluirTxt = function (k) { return primeiroVisivel(idsK(k).lista + ' .dv-exc') ? ' <b>Excluir</b> apaga o código: o link para de funcionar, e o resultado de quem já respondeu continua salvo.' : ''; };
  var botaoNaCaixa = function (k, txt) { return $$(idsK(k).caixa + ' button').some(function (b) { return visivel(b) && rotuloBotao(b) === txt; }); };

  /* 1) escolher o teste no seletor "Qual teste?" */
  function PASSO_TESTE_K(k) {
    if (k === 'ma') return PASSO_MA_TESTE();
    var b = function () { var x = $('#alt-teste button[data-v="' + KC[k].v + '"]'); return x && visivel(x) ? x : null; };
    return { id: k + '-k-teste', so: function () { return logado() && !!$('#alt-teste'); }, feito: function () { return noTeste(k); }, alvo: b,
      texto: function () { return 'No seletor <b>“Qual teste?”</b>, toque em <b>' + (rotuloBotao(b()) || KC[k].nome) + '</b>. Cada teste tem os seus próprios códigos e as suas próprias respostas.'; } };
  }
  /* 2) a aba onde os códigos nascem */
  function PASSO_ABA_K(k) {
    var I = idsK(k);
    return { id: k + '-k-aba', fixo: true, feito: function () { return painelK(k); }, alvo: I.aba,
      texto: function () { return 'Toque em <b>' + rotK(I.aba, k === 'fm' ? 'Links e QR code' : 'Códigos de acesso') + '</b>: é aqui que os códigos e os links nascem.' + (k === 'ma' ? ' Confira no título qual Mapa está aberto: <b>' + nomeMapaAdm() + '</b>.' : ''); } };
  }
  /* o que muda de um teste para outro, nos campos próprios dele */
  function PASSOS_OPCOES_K(k, estr) {
    var I = idsK(k), L = [];
    var pMostrar = { id: k + '-k-mostrar', so: visK(k, I.mostrar), manual: true, alvo: I.mostrar,
      texto: k === 'fm'
        ? '<b>Quando a pessoa vê o resultado?</b> <b>Na hora</b>: assim que termina. <b>Depois</b>: só quando você liberar, pela sua área (bom quando você quer conversar antes).'
        : '<b>A pessoa vê o resultado no final?</b> <b>Sim</b>: ela vê ' + KC[k].viu + ' assim que termina. <b>Não, só eu vejo</b>: ela recebe só um agradecimento, e o resultado fica só na sua área, para você apresentar na conversa.'
          + (estr ? ' No anúncio, deixar ela ver costuma ser a recompensa por ter respondido e o gancho para falar com você.' : '') };
    var pUrg = { id: k + '-k-urg', so: visK(k, I.urg), manual: true, alvo: I.urg,
      texto: '<b>Cronômetro de 60 segundos no final.</b> <b>Sim</b>: quando termina, a pessoa tem 60 s com o botão verde para falar com você no WhatsApp, enquanto o assunto está quente; depois disso, fica só a notificação. <b>Não</b>: o WhatsApp fica sempre disponível. Nos dois casos o botão verde pisca, e o que a pessoa fizer fica anotado na resposta dela.'
        + (k === 'tc' ? ' No Traços, vale para o código individual (não para o casal).' : '') };
    if (k === 'tc' && !estr) L.push({ id: 'tc-k-tipo', so: visK(k, '#tc-alt-tipo'), manual: true, alvo: '#tc-alt-tipo',
      texto: '<b>Individual</b>: o código é de uma pessoa. <b>Casal</b>: um link só para os dois; cada um responde a própria parte e, quando os dois terminam, sai também o <b>resultado do casal</b>.' });
    if ((k === 'an' || k === 'ma') && !estr) L.push({ id: k + '-k-int', so: visK(k, '#' + k + '-cod-int'), manual: true, alvo: '#' + k + '-cod-int',
      texto: '<b>De quanto em quanto tempo a pessoa refaz?</b> O mesmo código vale para todo o acompanhamento: quando chega a data, ela abre o <b>mesmo link</b> e responde de novo, e o resultado mostra o antes e o agora. '
        + (k === 'an' ? 'A cada <b>15 dias</b> é o recomendado.' : 'A cada <b>30 dias</b> é o recomendado (é o reteste das sessões 6 e 12).') + ' Em <b>Nenhum</b>, ela responde uma vez só.' });
    if (k === 'fm') {
      L.push({ id: 'fm-k-origem', so: visK(k, '#fm-l-origem'), manual: true, alvo: '#fm-l-origem',
        texto: '<b>Origem</b> (opcional): uma etiqueta sua, sem espaços (ex.: <b>palestra-escola-12-12</b> ou <b>indicacao-joana</b>). Ela aparece em cada resposta e na planilha (CSV), para você saber de onde cada família veio.' });
      L.push(pMostrar);
      L.push({ id: 'fm-k-cron', so: visK(k, '#fm-alt-cron'), manual: true, alvo: '#fm-alt-cron',
        texto: '<b>Tempo para responder.</b> <b>Sem cronômetro</b> (o padrão): a pessoa responde no tempo dela. <b>Com cronômetro</b>: você escolhe os minutos (ex.: 30); o relógio aparece no alto da tela e, quando acaba, o teste fecha e a pessoa pede um novo link a você.' });
      L.push(pUrg);
      if (estr) L.push({ id: 'fm-k-camp', so: visK(k, '#fm-alt-camp'), manual: true, alvo: '#fm-alt-camp',
        texto: '<b>Estratégia de tráfego.</b> Para anúncio, escolha <b>Link de anúncio</b>: a página de chegada fica mais curta e cada passo da pessoa (chegou, começou, deixou contato, parou na pergunta tal, terminou) aparece no <b>Histórico de campanha</b>, com o botão para chamá-la no WhatsApp.' });
      return L;
    }
    L.push(pMostrar, pUrg);
    return L;
  }

  function PASSOS_IND(k) {
    var I = idsK(k), K = KC[k];
    var uso = k === 'an' || k === 'ma'
      ? 'O código <b>acompanha a pessoa</b>: ela refaz ' + (k === 'ma' ? 'o Mapa' : 'o teste') + ' pelo <b>mesmo link</b> no intervalo que você escolher, e cada aplicação mostra a evolução. Em “Nenhum”, ela responde uma vez só.'
      : 'Cada código vale para <b>uma pessoa, uma vez só</b>. Depois que ela responde, ele passa a aparecer como <b>usado</b>. Para outra pessoa, gere outro código.' + (k === 'tc' ? ' No <b>Casal</b>, um mesmo link serve para os dois.' : '');
    return [
      { id: k + '-i-intro', manual: true, centro: true, manualT: 'Vamos lá',
        texto: '<b>Código individual: como funciona</b><br>É o código de <b>uma pessoa só</b>, o seu cliente. Você gera o código (algo como <b>AB-1234</b>), manda o link pelo WhatsApp e o link já abre ' + (k === 'ma' ? 'o Mapa' : 'o teste') + ' com o código preenchido.<br>• ' + uso
          + '<br>• Quando a pessoa termina, o resultado chega na aba <b>' + K.resp + '</b>, com o nome dela.<br>• Para anúncio, post ou grupo, o caminho é outro: o <b>Código para estratégias</b>, que tem um roteiro próprio no menu.' },
      PASSO_IR_ADMIN(), PASSO_SENHA(), PASSO_TESTE_K(k), PASSO_ABA_K(k),
      { id: k + '-i-modo', so: visK(k, I.modo), manual: !compK(k), alvo: function () { return compK(k) ? primeiroVisivel(I.modo + ' button[data-v="uni"]') || I.modo : I.modo; },      // em Mesmo código, a seta espera o toque em Individual
        texto: function () {
          if (compK(k)) return 'Em <b>Como será o código?</b>, toque em <b>Individual</b>.' + (k === 'fm' ? ' No Raízes em Família o formulário abre em <b>Mesmo código</b>, porque o mais comum é um link para várias famílias (palestra, QR code).' : '');
          return 'Em <b>Como será o código?</b>, fique em <b>Individual</b> (um código por pessoa). <b>Mesmo código</b> é o link para várias pessoas, o das estratégias.';
        } },
      { id: k + '-i-qtd', so: function () { return !painelK(k) || (visivel($(I.qtd)) && !compK(k)); }, manual: true, alvo: I.qtd,
        texto: '<b>Quantos ' + (k === 'fm' ? 'links' : 'códigos') + ' gerar?</b> Deixe <b>1</b> para mandar a uma pessoa, com o nome e o WhatsApp dela. Com 2 ou mais (uma turma, vários clientes de uma vez), sai um ' + (k === 'fm' ? 'link' : 'código') + ' diferente para cada pessoa; aí o nome e o WhatsApp não são usados e você copia cada link para enviar.' },
      { id: k + '-i-nome', so: function () { return !painelK(k) || (visivel($(I.nome)) && qtdK(k) === 1); }, manual: true, alvo: I.nome,
        texto: 'Escreva o <b>nome</b> da pessoa (opcional). Ele entra na mensagem do WhatsApp (“Olá, Maria!”), aparece em <b>' + (k === 'fm' ? 'Links criados' : 'Códigos criados') + '</b> e ajuda você a reconhecer o resultado depois. Toque em <b>Próximo</b>.' },
      { id: k + '-i-zap', so: function () { return !painelK(k) || (visivel($(I.zap)) && qtdK(k) === 1); }, manual: true, alvo: I.zap,
        texto: 'O <b>WhatsApp</b> da pessoa, com DDD (opcional). Com ele, o botão verde já abre a conversa <b>com ela</b>, com o link e a mensagem prontos. Sem ele, o WhatsApp abre e você escolhe o contato na hora.' }
    ].concat(PASSOS_OPCOES_K(k, false), [
      { id: k + '-i-gerar', fixo: true, feito: function () { return umGerado(k) || variosGerados(k); }, alvo: I.gerar,
        texto: function () { var e = textoVisivel(I.caixa + ' .aviso'); return e ? 'Não deu certo: ' + e : 'Tudo escolhido. Toque em <b>' + rotK(I.gerar, 'Gerar código') + '</b>.'; } },
      { id: k + '-i-varios', so: function () { return variosGerados(k); }, manual: true, alvo: function () { return naCaixa(k, '.lista-gerados') || I.caixa; },
        texto: 'Pronto! Saiu <b>um código para cada pessoa</b>. Toque em <b>Copiar link</b> ao lado de cada um e mande cada link para uma pessoa diferente (ou use <b>Copiar todos os links</b>, logo abaixo). Cada link vale para uma pessoa.' },
      { id: k + '-i-caixa', so: depoisK(k, function () { return umGerado(k); }), manual: true, alvo: function () { return naCaixa(k, '.codigo-gerado') || I.caixa; },
        texto: k === 'fm'
          ? 'Pronto! Este é o link da pessoa, com o <b>QR code</b> ao lado. No resumo: a origem, quando ela vê o resultado e o tempo. Para mandar: o <b>botão verde</b> (WhatsApp com a mensagem pronta), <b>Copiar o link</b> ou <b>Baixar o QR code</b>.'
          : function () {
            var so = botaoNaCaixa(k, 'Copiar só o código');
            return 'Pronto! Este é o código. Logo abaixo, o resumo do que você escolheu: para quem, se a pessoa vê o resultado e o cronômetro. ' + (so ? 'Três' : 'Dois') + ' jeitos de mandar:<br>• <b>botão verde</b>: abre o WhatsApp com a mensagem pronta;<br>• <b>Copiar o link com o código</b>: para colar onde quiser (Direct, e-mail)'
              + (so ? ';<br>• <b>Copiar só o código</b>: para a pessoa digitar na página dos testes.' : '.');
          } },
      { id: k + '-i-enviar', so: depoisK(k, function () { return !!naCaixa(k, '.btn-zap'); }), feito: function () { return S.zap; }, alvo: function () { return naCaixa(k, '.btn-zap'); },
        texto: 'Toque no <b>botão verde</b> e envie. A mensagem já vai acolhedora, com o link, o código (para o caso de o link não abrir) e quanto tempo leva.',
        botoes: [{ t: 'Envio depois', fn: function () { S.ack[k + '-i-enviar'] = true; guardar(); ultimoHTML = ''; } }] },
      { id: k + '-i-lista', so: depoisK(k, function () { return painelK(k) && !!primeiroVisivel(I.lista + ' .linha-item'); }), manual: true, manualT: 'Entendi', alvo: function () { return primeiroVisivel(I.lista + ' .linha-item'); },
        texto: function () { return k === 'an' || k === 'ma'
          ? 'Em <b>Códigos criados</b> fica cada código, com o nome e o intervalo. <b>Ativo</b>: o acompanhamento está aberto e a pessoa pode responder na próxima data. <b>Respondido</b> (quando o intervalo é “Nenhum”) ou <b>encerrado</b>: o código fechou.'
          : k === 'fm'
            ? 'Em <b>Links criados</b> fica cada link, com a origem e as opções. O link individual aparece como <b>individual</b>, com “aguardando resposta” ou “já respondido”. <b>QR code e link</b> mostra de novo o link para copiar.'
            : 'Em <b>Códigos criados</b> fica cada código: <b>disponível</b> enquanto ninguém usou e <b>usado</b> (com quem usou e quando) depois que a pessoa responde. A etiqueta mostra se é a pessoa que vê o resultado ou só você.' + excluirTxt(k); } }
    ]);
  }

  function PASSOS_ESTR(k) {
    var I = idsK(k), K = KC[k], fm = k === 'fm';
    return [
      { id: k + '-e-intro', manual: true, centro: true, manualT: 'Continuar',
        texto: fm
          ? '<b>Link para estratégias: como funciona</b><br>É <b>um único link para muitas famílias</b>: o da palestra, do QR code impresso, do post, da bio ou do anúncio. Você cria uma vez e coloca onde quiser.<br>• Em <b>Sem limite</b>, ele aceita quantas respostas vierem. Com um número, para de aceitar gente nova quando chega nele.<br>• Cada resposta chega na aba <b>Respostas</b>, com a origem que você deu ao link.'
          : '<b>Código para estratégias: como funciona</b><br>É <b>um único link para muitas pessoas</b>: o que vai no anúncio, no post, na bio, no grupo ou na live. Você cria uma vez e coloca onde quiser.<br>• Cada pessoa que abre o link e começa ocupa uma <b>vaga numerada</b> (AB-1234-1, AB-1234-2…) e tem <b>30 minutos</b> para responder, com cronômetro na tela. Quando as vagas acabam, o link para de aceitar gente nova.<br>• Cada resposta chega na aba <b>' + K.resp + '</b>, com o número da vaga e o nome que a pessoa deixou.'
            + (k === 'an' || k === 'ma' ? '<br>• Pelo link da estratégia, cada pessoa responde <b>uma vez</b>. O acompanhamento com reaplicação é do código individual.' : '') },
      { id: k + '-e-intro2', manual: true, centro: true, manualT: 'Vamos criar',
        texto: fm
          ? '<b>O que a família vê.</b> No link de anúncio, a página de chegada é mais curta, e cada passo da pessoa (chegou, começou, deixou contato, parou na pergunta tal, terminou) fica registrado no <b>Histórico de campanha</b>, com o botão para chamá-la no WhatsApp. Se a sua página tiver o <b>Pixel do Meta</b>, os passos também vão para ele, sem nome nem respostas.'
          : '<b>O que a pessoa vê</b> (o modo campanha, que liga sozinho neste link):<br>1. Uma <b>página de chegada curta</b>, que repete a promessa do anúncio, com um botão só.<br>2. <b>Nome e WhatsApp logo no começo</b>: quem para no meio já virou contato para você.<br>3. As perguntas, sem número, com uma frase de incentivo a cada 5.<br>4. Os outros dados (idade, e-mail…) só no fim, em “Só mais um passo”.<br>5. O resultado (se você deixar visível) e o botão para falar com você.<br>Cada passo fica no <b>Histórico de campanha</b> e, com o <b>Pixel do Meta</b>, vai para o seu Gerenciador de Anúncios (sem nome nem respostas).' },
      PASSO_IR_ADMIN(), PASSO_SENHA(), PASSO_TESTE_K(k), PASSO_ABA_K(k),
      { id: k + '-e-comp', fixo: true, so: visK(k, I.modo), feito: function () { return compK(k); }, alvo: function () { return primeiroVisivel(I.modo + ' button[data-v="comp"]') || I.modo; },
        texto: function () {
          var b = $(I.modo + ' button[data-v="comp"]');
          if (b && b.disabled) return 'O <b>Mesmo código</b> ainda não chegou a este teste na sua página. Use o código individual por enquanto, ou escolha outro teste.';
          return 'Em <b>Como será o código?</b>, toque em <b>Mesmo código</b>: um link para várias pessoas.';
        } },
      { id: k + '-e-vagas', so: function () { return !painelK(k) || !compK(k) || visivel($(I.comp)); }, manual: true, alvo: I.comp,
        texto: fm
          ? '<b>Quantas pessoas podem usar o link?</b> <b>Sem limite</b> (o padrão) serve para palestra e QR code. Com um número, o link para de aceitar novas respostas quando chega nele.'
          : '<b>Quantas pessoas podem usar o link?</b> Cada pessoa que começa ocupa uma vaga, mesmo que pare no meio. Para anúncio pago, escolha folgado (<b>200 ou 500</b>); para um grupo ou uma live, um pouco mais que o número de pessoas. Em <b>Outro número…</b> você digita até 1000. Acabou? É só criar outro link.' },
      { id: k + '-e-nome', so: function () { return !painelK(k) || !compK(k) || visivel($(I.compNome)); }, manual: true, alvo: I.compNome,
        texto: fm
          ? '<b>Nome do link</b>: só você vê (ex.: “Palestra Novembro Azul”). Ele aparece em <b>Links criados</b> e no Histórico de campanha.'
          : '<b>Nome da campanha</b> (opcional, só você vê). Ex.: “Reels de dezembro”. Ele aparece em <b>Códigos criados</b> e no Histórico de campanha. Dica: um link para cada anúncio ou canal mostra qual trouxe mais gente.' }
    ].concat(PASSOS_OPCOES_K(k, true), [
      { id: k + '-e-gerar', fixo: true, feito: function () { return linkCompPronto(k); }, alvo: I.gerar,
        texto: function () { var e = textoVisivel(I.caixa + ' .aviso');
          return e ? 'Não deu certo: ' + e : 'Tudo escolhido. Toque em <b>' + rotK(I.gerar, 'Gerar código compartilhado') + '</b>.'; } },
      { id: k + '-e-caixa', so: depoisK(k, function () { return linkCompPronto(k); }), manual: true, alvo: function () { return naCaixa(k, '.codigo-gerado') || I.caixa; },
        texto: 'Pronto, este é o seu <b>link da estratégia</b>. No resumo: ' + (fm ? 'a origem, quando a pessoa vê o resultado e o tempo' : 'quantas vagas, se a pessoa vê o resultado e o cronômetro') + '. Logo abaixo está o link inteiro.' },
      { id: k + '-e-copiar', so: depoisK(k, function () { return linkCompPronto(k); }), manual: true, alvo: function () { return naCaixa(k, '#btn-copiar-link-c, [data-co-rot="Copiar o link"], #fm-copiar'); },
        texto: function () {
          return 'Toque em <b>' + (rotuloBotao(naCaixa(k, '#btn-copiar-link-c, [data-co-rot="Copiar o link"], #fm-copiar')) || 'Copiar o link') + '</b> e cole onde a pessoa vai tocar: no anúncio (no campo do site), na bio, no post ou no grupo. É o link que abre o teste já no modo campanha.'
            + (fm ? ' <b>Baixar o QR code</b> serve para slide, cartaz ou folheto.' : '') + (naCaixa(k, '.btn-zap') ? ' O <b>botão verde</b> abre o WhatsApp para você escolher um contato ou um grupo.' : '');
        } },
      { id: k + '-e-lista', so: depoisK(k, function () { return painelK(k) && !!primeiroVisivel(I.lista + ' .linha-item'); }), manual: true, alvo: function () { return primeiroVisivel(I.lista + ' .linha-item'); },
        texto: function () { return fm
          ? 'Em <b>Links criados</b>, o link aparece como <b>aberto</b>, com a origem e quantas respostas já chegaram. <b>QR code e link</b> mostra de novo o link e o QR code.'
          : 'Em <b>Códigos criados</b>, o link aparece com a etiqueta <b>mesmo código</b> e a conta das vagas (ex.: 12 de 500 vagas usadas). <b>Ativo</b> enquanto há vagas; <b>esgotado</b> quando acabam. <b>Copiar link</b> copia de novo e <b>Encerrar link</b> fecha para gente nova (quem já entrou ainda termina).' + excluirTxt(k); } },
      { id: k + '-e-hist', so: function () { return visivel($('#camp-hist')); }, manual: true, alvo: '#camp-hist summary',
        texto: 'Aqui em cima fica o <b>Histórico de campanha</b>: cada pessoa que chegou pelo link e até onde foi, com o botão <b>Chamar para terminar</b> para quem parou no meio. Ele tem um roteiro próprio no menu.' },
      { id: k + '-e-pixel', so: function () { return visivel($('#dv-pixel')); }, manual: true, manualT: 'Entendi', alvo: '#dv-pixel',
        texto: 'Vai anunciar no Instagram ou no Facebook? Em <b>Pixel do Meta</b> você cola o ID do seu pixel uma vez só, e cada passo de quem chega pelo link (chegou, começou, deixou contato, terminou, chamou no WhatsApp) vai para o seu Gerenciador de Anúncios.' }
    ]);
  }

  function montarPassos(tour) {
    var kk = /^(tv|tc|an|dc|mp|ma|fm)-(ind|estr)$/.exec(tour || '');
    if (kk) return kk[2] === 'ind' ? PASSOS_IND(kk[1]) : PASSOS_ESTR(kk[1]);
    var base = [PASSO_IR_ADMIN(), PASSO_SENHA()];
    if (tour === 'entrar') return base.concat([
      { id: 'boas-vindas', manual: true, alvo: '#alt-teste',
        texto: 'Você entrou! Aqui em cima escolhe o teste. Logo abaixo ficam as abas <b>Respostas</b> (o que as pessoas responderam) e <b>Códigos de acesso</b> (onde você cria os códigos).' }]);
    if (tour === 'codigo') return base.concat([PASSO_TESTE()], PASSOS_CRIAR(true, true));
    if (tour === 'whats') return base.concat([PASSO_TESTE()], PASSOS_CRIAR(true, false), [PASSO_ZAP(true)]);
    if (tour === 'apres') return base.concat([PASSO_TESTE()], PASSOS_CRIAR(false, false), [PASSO_ZAP(false),
      { id: 'resposta', feito: function () { return temRespostaNaLista(); },
        alvo: function () { return abaRespostas() ? '#lista-respostas' : '.abas button[data-aba="respostas"]'; },
        texto: 'Falta a <b>resposta de alguém</b>: a apresentação nasce do resultado de uma pessoa. Quando ela terminar o teste, a resposta aparece na aba <b>Respostas</b>. Se já terminou, toque em <b>Atualizar</b>.',
        botoes: [{ t: 'Atualizar', fn: function () { if (typeof window.carregarRespostas === 'function') window.carregarRespostas(); } }] },
      { id: 'aba-resp', feito: abaRespostas, alvo: '.abas button[data-aba="respostas"]', texto: 'Toque em <b>Respostas</b>.' },
      { id: 'abrir', feito: detalheAberto, alvo: '#lista-respostas .linha-item', texto: 'Toque na <b>resposta da pessoa</b> para abrir o resultado completo.' },
      { id: 'apres', feito: apresentacaoAberta, alvo: '#btn-apresentacao',
        texto: 'Toque em <b>Gerar apresentação</b>: o sistema monta a proposta de acompanhamento a partir do resultado dela.' },
      ]);
    if (tour === 'tc-codigo') return base.concat(PASSOS_CODIGO_TESTE('tc'));
    if (tour === 'an-codigo') return base.concat(PASSOS_CODIGO_TESTE('an'));
    if (tour === 'dc-codigo') return base.concat(PASSOS_CODIGO_TESTE('dc'));
    if (tour === 'mp-codigo') return base.concat(PASSOS_CODIGO_TESTE('mp'));
    if (/^(tc|an|dc|mp|fm)-apres$/.test(tour)) return base.concat(PASSOS_APRES(tour.slice(0, 2)));
    if (tour === 'estrategia') return base.concat(PASSOS_ESTRATEGIA());
    if (tour === 'historico') return base.concat(PASSOS_HISTORICO());
    if (tour === 'pixel') return base.concat(PASSOS_PIXEL());
    if (tour === 'paciente') return PASSOS_PACIENTE();
    if (tour === 'paciente-camp') return PASSOS_PACIENTE_CAMP();
    if (tour === 'paciente-tc') return PASSOS_PACIENTE_TC();
    if (tour === 'paciente-an') return PASSOS_PACIENTE_AN();
    if (tour === 'paciente-ma') return PASSOS_PACIENTE_MA();
    if (tour === 'ma-codigo' || tour === 'ma-resultado' || tour === 'ma-plano') return base.concat(PASSOS_MA_TERAPEUTA(tour));
    if (/^(tc|an|dc|mp|fm)-resultado$/.test(tour)) return base.concat(PASSOS_RESULTADO(tour.slice(0, 2)));
    if (tour === 'apresform') return PASSOS_APRESFORM();
    return base;
  }

  /* ---------- roteiro do paciente: acompanha a pessoa pelas telas do teste ---------- */
  function primeiroVazio(lista) {
    for (var i = 0; i < lista.length; i++) {
      var e = $('#' + lista[i][0]); if (!e || !visivel(e)) continue;
      if (e.type === 'checkbox' ? !e.checked : !String(e.value || '').trim()) return lista[i];
    }
    return null;
  }
  var CAMPOS1 = [['campo-nome', '#c-nome'], ['campo-idade', '#c-idade'], ['campo-genero', '#c-genero'], ['campo-whats', '#c-whats'], ['campo-email', '#c-email'], ['campo-profissao', '#c-profissao'], ['campo-renda', '#c-renda']];
  var CAMPOS2 = [['campo-motivo', '#c-motivo'], ['campo-dor', '#c-dor'], ['campo-olhar', '#c-olhar'], ['campo-consent', '#c-consent']];
  /* a página oferece comprar o teste? (bloco que só aparece quando a terapeuta liga a venda) */
  function temCompra() { var c = $('#compra-teste'), b = $('#btn-comprar-teste'); return !!(c && b && !c.hidden && visivel(c)); }
  function PASSOS_PACIENTE() {
    var depois = function (n) { return function () { return etapa() > n; }; };
    return [
      /* quem chegou sem código: a página oferece a compra do teste */
      { id: 'p-comprar', feito: function () { return etapa() > 0 || !temCompra(); },
        alvo: '#btn-comprar-teste', setaBaixo: true,
        texto: function () {
          var b = $('#btn-comprar-teste'), rs = ((b && b.textContent) || '').split('·').pop().trim();
          return 'Se ' + nomeA() + ' já te enviou um <b>código</b>, pule este passo e digite ele logo acima.<br><br>'
            + 'Se você ainda não tem código, toque em <b>Fazer o teste agora</b>' + (rs ? ' (' + rs + ')' : '') + '. Na próxima tela você escolhe <b>qual teste</b> quer fazer, se vai fazer <b>sozinho ou em casal</b> (quando houver essa opção) e se quer incluir a <b>devolutiva</b>. Depois é só pagar no <b>Pix ou no cartão</b>: o código chega na hora, na tela e no seu e-mail.';
        } },
      { id: 'p-codigo', feito: depois(0),
        alvo: function () { var b = $('#btn-entrar'); return b && !b.disabled ? '#btn-entrar' : '#campo-codigo'; },
        texto: function () {
          var b = $('#btn-entrar'), aviso = (($('#aviso-codigo') || {}).textContent || '').trim();
          if (aviso) return aviso + ' Confira o código com ' + nomeA() + ' e tente de novo.';
          return b && !b.disabled ? 'Ótimo! Agora toque em <b>' + (rotuloBotao(b) || 'Entrar') + '</b>.'
            : 'Digite aqui o <b>código</b> que ' + nomeA() + ' te enviou (algo como <b>AB-0000</b>). Cada código abre o teste uma única vez.';
        } },
      { id: 'p-orient', feito: depois(1), alvo: '#btn-orient',
        texto: 'Aqui você vê <b>como o teste funciona</b>: leva cerca de 7 minutos, a escala vai de 1 a 10 e não existe resposta certa. Leia com calma e toque em <b>Entendi, vamos começar</b>.' },
      { id: 'p-dados1', feito: depois(2),
        alvo: function () { var f = primeiroVazio(CAMPOS1); return f ? f[1] : '#btn-etapa1'; },
        texto: function () {
          var f = primeiroVazio(CAMPOS1);
          return f ? 'Preencha: <b>' + rotuloCampo(f[1]) + '</b> ' + '(todos os campos desta etapa são obrigatórios).' : 'Tudo preenchido! Toque em <b>Continuar</b>.';
        } },
      { id: 'p-dados2', feito: depois(3),
        alvo: function () { var f = primeiroVazio(CAMPOS2); return f ? f[1] : '#btn-etapa2'; },
        texto: function () {
          var f = primeiroVazio(CAMPOS2);
          if (!f) return 'Pronto! Toque em <b>Continuar</b> para começar as perguntas.';
          return f[0] === 'campo-consent' ? 'Leia e marque a <b>autorização</b> para ' + nomeA() + ' ver o seu resultado.' : 'Escreva à vontade: <b>' + rotuloCampo(f[1]) + '</b> Pode ser com as suas palavras, sem filtro.';
        } },
      { id: 'p-teste', feito: depois(4), alvo: '#regua', setaBaixo: true,
        texto: 'Responda pensando em <b>HOJE</b>: toque na nota de <b>1 a 10</b> (1 = não representa nada, 10 = representa muito). Não existe resposta certa: vá no primeiro impulso. Para corrigir, use <b>Pergunta anterior</b>.' },
      { id: 'p-mapa', so: function () { return etapa() <= 5; }, manual: true, alvo: '#qtd-alta',
        texto: 'Este é o <b>seu mapa em números</b>: quantas travas estão altas (prioridade), médias (atenção) e baixas (os seus pontos fortes).' },
      { id: 'p-barras', so: function () { return etapa() <= 5; }, manual: true, alvo: '#barras',
        texto: 'Aqui estão as <b>suas 10 travas</b>, da mais forte para a mais leve. Mais abaixo, o texto explica o que cada uma faz com você.' },
      { id: 'p-enviar', so: function () { return etapa() <= 5; }, feito: function () { return S.zap2 || etapa() >= 6; }, alvo: '#btn-zap-resultado',
        texto: function () { return 'Toque aqui para <b>enviar o seu resultado para ' + nomeA() + '</b> pelo WhatsApp. É a partir dele que vocês vão conversar.'; } }
    ];
  }

  /* paciente que entrou por um link de campanha: telas próprias (começar, nome e WhatsApp, perguntas, perfil, resultado) */
  var CAMPOS_C1 = [['camp-nome'], ['camp-zap']], CAMPOS_C2 = [['camp-idade'], ['camp-genero']];
  function PASSOS_PACIENTE_CAMP() {
    var depois = function (n) { return function () { return etapaC() > n; }; };
    var quando = function () { return etapaC() <= 4; };
    return [
      { id: 'c-comecar', feito: depois(0), alvo: '#camp-comecar',
        texto: function () { return 'Toque em <b>Começar meu teste gratuito</b>. Leva cerca de 7 minutos e só ' + nomeA() + ' vê as suas respostas.'; } },
      { id: 'c-dados', feito: depois(1),
        alvo: function () { var f = primeiroVazio(CAMPOS_C1); return f ? '#' + f[0] : '#camp-ir'; },
        texto: function () {
          var f = primeiroVazio(CAMPOS_C1), e = ($('#camp-erro') || {}).textContent;
          if (e && e.trim()) return e.trim();
          return f ? 'Preencha: <b>' + rotuloDe(f[0]) + '</b> (é para ' + nomeA() + ' saber de quem é o resultado).' : 'Tudo certo! Toque em <b>Começar as perguntas</b>.';
        } },
      { id: 'c-teste', feito: depois(2), alvo: '#regua', setaBaixo: true,
        texto: 'Responda pensando em <b>HOJE</b>: toque na nota de <b>1 a 10</b> (1 = não representa nada, 10 = representa muito). Não existe resposta certa: vá no primeiro impulso. Para corrigir, use <b>Pergunta anterior</b>.' },
      { id: 'c-perfil', feito: depois(3),
        alvo: function () { var f = primeiroVazio(CAMPOS_C2); return f ? '#' + f[0] : '#camp-enviar'; },
        texto: function () {
          var f = primeiroVazio(CAMPOS_C2);
          return f ? 'Falta só um passo: <b>' + rotuloDe(f[0]) + '</b>. Os campos de “o que pesa” e e-mail são opcionais.'
            : 'Pronto! Se quiser, conte o que mais tem pesado (é opcional). Depois toque no botão para ' + (($('#camp-enviar') || {}).textContent || 'enviar').trim().toLowerCase() + '.';
        } },
      { id: 'p-mapa', so: quando, manual: true, alvo: '#qtd-alta',
        texto: 'Este é o <b>seu mapa em números</b>: quantas travas estão altas (prioridade), médias (atenção) e baixas (os seus pontos fortes).' },
      { id: 'p-barras', so: quando, manual: true, alvo: '#barras',
        texto: 'Aqui estão as <b>suas 10 travas</b>, da mais forte para a mais leve. Mais abaixo, o texto explica o que cada uma faz com você.' },
      { id: 'p-enviar', so: quando, feito: function () { return S.zap2 || etapaC() >= 5; }, alvo: '#btn-zap-resultado',
        texto: function () { return 'Toque aqui para <b>enviar o seu resultado para ' + nomeA() + '</b> pelo WhatsApp. É a partir dele que vocês vão conversar.'; } }
    ];
  }

  /* ---------- peças comuns aos roteiros do paciente do Traços e da Ansiedade ---------- */
  /* capa com o código: aponta o campo e, quando o código está completo, o botão de começar */
  function PASSO_CODIGO_PAC(id, tela, campo, botao, aviso) {
    return { id: id, feito: function () { return !telaAtiva(tela); },
      alvo: function () { var b = $(botao); return b && !b.disabled ? botao : campo; },
      texto: function () {
        var b = $(botao), av = textoVisivel(aviso), digitou = valor(campo).length >= 5, ex = (($(campo) || {}).placeholder || 'AB-0000');
        if (av) return av + ' Confira o código com ' + nomeA() + ' e tente de novo.';
        if (b && !b.disabled) return 'O seu código já está no campo. Agora toque em <b>' + rotuloBotao(b) + '</b>.';
        if (digitou) return 'Estou conferindo o seu código, só um instante.';
        return 'Digite aqui o <b>código</b> que ' + nomeA() + ' te enviou (algo como <b>' + ex + '</b>).';
      } };
  }
  /* aviso de erro que o próprio teste mostra no formulário; se a pessoa já mexeu nos campos depois dele, ele é antigo e não é repetido */
  function avisoAtual(sel, ids) {
    var av = textoVisivel(sel);
    if (!av) { S.avisoChave = null; return ''; }
    var chave = ids.map(function (id) { var e = $('#' + id); return !e ? '' : e.type === 'checkbox' ? String(e.checked) : e.classList.contains('alternar') ? rotuloBotao(e.querySelector('button.ativa')) : String(e.value || ''); }).join('|');
    if (S.avisoChave == null) S.avisoChave = chave;
    return chave === S.avisoChave ? av : '';
  }
  /* primeiro campo obrigatório ainda vazio de um formulário (ids na ordem da tela) */
  function campoVazio(ids) {
    for (var i = 0; i < ids.length; i++) {
      var e = $('#' + ids[i]); if (!e || !visivel(e)) continue;
      if (e.classList.contains('alternar') ? !e.querySelector('button.ativa') : e.type === 'checkbox' ? !e.checked : !String(e.value || '').trim()) return e;
    }
    return null;
  }
  /* o envio falhou (sem internet): aponta o botão de tentar de novo, que a própria tela oferece */
  function PASSO_REENVIAR(id, sel) {
    return { id: id, so: function () { return !!primeiroVisivel(sel); }, alvo: function () { return primeiroVisivel(sel); },
      texto: function () { return 'Não deu para enviar agora. Confira a sua internet e toque em <b>' + (rotuloBotao(primeiroVisivel(sel)) || 'Tentar de novo') + '</b>. As suas respostas continuam guardadas neste aparelho.'; } };
  }
  /* "Um instante..." enquanto o teste envia ou abre algo (o texto vem da própria tela) */
  function PASSO_ESPERA(id, sel) {
    return { id: id, so: function () { return !!primeiroVisivel(sel); }, centro: true,
      texto: function () { return 'Um instante: ' + (textoVisivel(sel) || 'estou preparando a próxima tela.').replace(/^./, function (c) { return c.toLowerCase(); }); } };
  }

  /* ---------- roteiro do paciente: Traços de Caráter (individual; no casal, segue as mesmas telas) ---------- */
  var TC_CAMPOS = ['td-nome', 'td-tel', 'td-email', 'td-consent', 'ts-nome1', 'ts-tel1', 'ts-email1', 'ts-nome2', 'ts-modo', 'ts-consent', 'ta-contato'];
  var TC_BOTOES = '#td-ir, #ts-ir, #ta-ir, #tcc-ir, #tc-conteudo [data-tc-slot], #tq-recarregar';
  var tcFormulario = function () { return telaAtiva('tela-tc') && !!primeiroVisivel(TC_BOTOES); };
  var tcResultado = function () { return telaAtiva('tela-tc-resultado') && !!$('#tc-resultado .dv-teia'); };
  function PASSOS_PACIENTE_TC() {
    var naCapa = function () { return telaAtiva('tela-tc-capa'); };
    var antes = function () { return naCapa() || tcFormulario(); };
    var aindaVem = function () { return antes() || telaAtiva('tela-tc-teste'); };          // o resultado ainda vai chegar: os passos dele já contam
    var zap = function () { return primeiroVisivel('#tr-zap, #tf-zap, #te-zap'); };
    return [
      PASSO_CODIGO_PAC('tc-p-codigo', 'tela-tc-capa', '#tc-codigo', '#tc-entrar', '#tc-aviso-codigo'),
      { id: 'tc-p-dados', feito: function () { return !antes(); },
        alvo: function () { return campoVazio(TC_CAMPOS) || primeiroVisivel(TC_BOTOES); },
        texto: function () {
          var av = avisoAtual('#td-aviso, #ts-aviso', TC_CAMPOS);
          if (av) return '<b>' + av + '</b> Depois toque de novo em <b>' + (rotuloBotao(primeiroVisivel(TC_BOTOES)) || 'Continuar') + '</b>.';
          var f = campoVazio(TC_CAMPOS);
          if (f && /consent/.test(f.id)) return 'Leia e marque a <b>autorização</b> para ' + nomeA() + ' receber as suas respostas e mantê-las em sigilo.';
          if (f && f.id === 'ts-modo') return 'Escolha <b>como vocês vão responder</b>: juntos, no mesmo aparelho, ou cada um no seu.';
          if (f) return 'Preencha: <b>' + rotuloDe(f.id) + '</b> (obrigatório).';
          var b = primeiroVisivel(TC_BOTOES);
          if (b && b.hasAttribute('data-tc-slot')) return 'Toque no botão com <b>o seu nome</b> para começar a sua parte.';
          return (b && b.id === 'tcc-ir' ? 'Leia com calma como responder. Depois toque em' : 'Tudo preenchido! Toque em') + ' <b>' + (rotuloBotao(b) || 'Continuar') + '</b>.';
        } },
      { id: 'tc-p-teste', feito: function () { return !antes() && !telaAtiva('tela-tc-teste'); }, alvo: '#tc-opcoes', setaBaixo: true,
        texto: function () {
          var ops = $$('#tc-opcoes .tc-op'), nome = function (b) { return b ? b.textContent.replace(/^\s*\d+/, '').trim() : ''; };
          var de = nome(ops[0]) || 'Nunca', ate = nome(ops[ops.length - 1]) || 'Sempre';
          return 'Leia a frase e toque na opção que mais combina com você no dia a dia, de <b>' + de + '</b> a <b>' + ate + '</b>. Não existe resposta certa: vá no primeiro impulso. Para corrigir, use <b>' + (rotuloBotao($('#tc-voltar')) || 'Afirmação anterior') + '</b>.';
        } },
      PASSO_ESPERA('tc-p-espera', '#tc-conteudo .carregando'),
      PASSO_REENVIAR('tc-p-reenviar', '#tf-de-novo, #tp-de-novo'),
      { id: 'tc-p-teia', so: function () { return aindaVem() || tcResultado(); }, manual: true, alvo: '#tc-resultado .dv-teia',
        texto: 'Este gráfico é o <b>seu mapa dos traços de caráter</b>, em porcentagem: quanto mais longe do centro, mais aquele traço aparece em você. Logo acima estão os números de cada traço.' },
      { id: 'tc-p-picos', so: function () { return aindaVem() || (tcResultado() && !!$('#tc-resultado .dv-pico')); }, manual: true, alvo: '#tc-resultado .dv-pico',
        texto: 'Aqui começa a leitura do <b>seu traço mais forte</b> (o pico): a dor central, como ele se formou, como aparece no dia a dia e a virada de chave. Mais abaixo vêm o segundo pico, um plano de ação e perguntas para refletir.' },
      { id: 'tc-p-enviar', so: function () { return aindaVem() || !!zap(); }, feito: function () { return S.zap2; }, alvo: zap,
        texto: function () {
          var z = zap();
          if (z && z.id === 'te-zap') return 'A sua parte está salva! Agora falta a outra pessoa: toque aqui para <b>enviar o link pelo WhatsApp</b>. Se ela estiver com você, ela pode responder agora, neste aparelho.';
          if (z && z.id === 'tf-zap') return 'Pronto, as suas respostas foram enviadas! Toque aqui para <b>falar com ' + nomeA() + '</b> pelo WhatsApp: a mensagem já vai pronta.';
          return 'Toque aqui para <b>enviar o seu resultado para ' + nomeA() + '</b> pelo WhatsApp. É a partir dele que vocês vão conversar.';
        } }
    ];
  }

  /* ---------- roteiro do paciente: Teste de Ansiedade (capa, cadastro, GAD-7, notas de 1 a 10, perguntas abertas, resultado) ---------- */
  var AN_CAMPOS = ['ak-nome', 'ak-email', 'ak-tel', 'ak-idade', 'ak-lgpd'];
  var anFormulario = function () { return telaAtiva('tela-an') && !!primeiroVisivel('#ak-ir'); };
  var anResultado = function () { return telaAtiva('tela-an-resultado') && !!$('#an-resultado .an-gadbox'); };
  function PASSOS_PACIENTE_AN() {
    var antes = function () { return telaAtiva('tela-an-capa') || anFormulario(); };
    var noTeste = function () { return telaAtiva('tela-an-teste'); };
    var passou = function () { return !antes() && !noTeste(); };
    var aindaVem = function () { return antes() || noTeste(); };          // o resultado ainda vai chegar: os passos dele já contam
    var zap = function () { return primeiroVisivel('#an-resultado .an-zap, #an-conteudo .an-zap'); };
    var proxTxt = function () { return rotuloBotao($('#an-prox')) || 'Próxima'; };
    return [
      PASSO_CODIGO_PAC('an-p-codigo', 'tela-an-capa', '#an-codigo', '#an-entrar', '#an-aviso-codigo'),
      { id: 'an-p-dados', feito: function () { return !antes(); },
        alvo: function () { return campoVazio(AN_CAMPOS) || '#ak-ir'; },
        texto: function () {
          var av = avisoAtual('#ak-aviso', AN_CAMPOS);
          if (av) return '<b>' + av + '</b> Depois toque de novo em <b>' + (rotuloBotao($('#ak-ir')) || 'Começar') + '</b>.';
          var f = campoVazio(AN_CAMPOS);
          if (f && f.id === 'ak-lgpd') return 'Leia e marque que você <b>concorda com os termos</b> de utilização e privacidade. O lembrete por e-mail, logo abaixo, é opcional.';
          if (f) return 'Preencha: <b>' + rotuloDe(f.id) + '</b> (obrigatório).';
          return 'Tudo preenchido! Toque em <b>' + (rotuloBotao($('#ak-ir')) || 'Começar') + '</b>.';
        } },
      { id: 'an-p-gad', feito: function () { return passou() || (noTeste() && !$('#an-pergunta-box .an-gad')); }, alvo: '#an-pergunta-box .an-gad', setaBaixo: true,
        texto: function () {
          var ops = $$('#an-pergunta-box .an-gad button'), nome = function (b) { return b ? b.textContent.replace(/^\s*\d+/, '').trim() : ''; };
          return 'Primeiro, <b>7 perguntas sobre as últimas 2 semanas</b>. Toque na opção que mais combina com você, de <b>' + (nome(ops[0]) || 'Nenhuma vez') + '</b> a <b>' + (nome(ops[ops.length - 1]) || 'Quase todos os dias') + '</b>. A próxima pergunta aparece sozinha.';
        } },
      { id: 'an-p-regua', feito: function () { return passou() || (noTeste() && !$('#an-pergunta-box .an-regua') && !!$('#an-pergunta-box textarea')); }, alvo: '#an-pergunta-box .an-regua', setaBaixo: true,
        texto: function () { return 'Agora, notas de <b>1 a 10</b>: 1 é o lado tranquilo e 10, o lado de mais peso. O que cada ponta quer dizer aparece logo abaixo dos números. Vá no primeiro impulso; para corrigir, use <b>' + (rotuloBotao($('#an-voltar')) || 'Anterior') + '</b>.'; } },
      { id: 'an-p-abertas', feito: passou, alvo: '#an-prox',
        texto: function () { return 'Para fechar, três perguntas <b>opcionais</b>: se quiser, escreva com as suas palavras. Depois toque em <b>' + proxTxt() + '</b>.'; } },
      PASSO_ESPERA('an-p-espera', '#an-conteudo .carregando'),
      PASSO_REENVIAR('an-p-reenviar', '#ak-de-novo'),
      { id: 'an-p-nivel', so: function () { return aindaVem() || anResultado(); }, manual: true, alvo: '#an-resultado .an-gadbox',
        texto: 'Este é o seu <b>nível de ansiedade</b> nas últimas 2 semanas (escala GAD-7, de 0 a 21). A faixa colorida logo abaixo mostra onde você está hoje.' },
      { id: 'an-p-mapa', so: function () { return aindaVem() || (anResultado() && !!$('#an-resultado .an-areas')); }, manual: true, alvo: '#an-resultado .an-areas',
        texto: 'Aqui estão as <b>6 áreas</b> da sua ansiedade, de 0 a 100: quanto maior o número, mais peso ela tem hoje. Logo abaixo, o que cada área mostra e ideias para começar a cuidar.' },
      { id: 'an-p-enviar', so: function () { return aindaVem() || !!zap(); }, feito: function () { return S.zap2; }, alvo: zap,
        texto: function () {
          if (telaAtiva('tela-an-resultado')) return 'Toque aqui para <b>conversar com ' + nomeA() + ' sobre o seu resultado</b> pelo WhatsApp: a mensagem já vai pronta. Mais abaixo, você também baixa o relatório em PDF.';
          return 'Toque aqui para <b>falar com ' + nomeA() + '</b> pelo WhatsApp: a mensagem já vai pronta.' + (textoVisivel('#an-conteudo .an-proxima') ? ' A data da sua próxima aplicação está logo acima.' : '');
        } }
    ];
  }

  /* ---------- os 5 Mapas: roteiro do paciente (capa, cadastro, notas de 0 a 10, cuidado, resultado) ----------
     O estado do Mapa (ma, em devolutiva-mapas.js) é só lido, para saber o tipo da pergunta da vez. */
  var maEstado = function () { try { return typeof ma !== 'undefined' ? ma : null; } catch (e) { return null; } };
  var maPassoAtual = function () { var m = maEstado(); return m && m.passos ? m.passos[m.indice] || null : null; };
  var maTesteAtual = function () { var m = maEstado(); return m ? m.teste : ''; };
  var MA_CAMPOS = ['mk-nome', 'mk-email', 'mk-tel', 'mk-idade', 'mk-lgpd'];
  function PASSOS_PACIENTE_MA() {
    var maForm = function () { return telaAtiva('tela-ma') && !!primeiroVisivel('#mk-ir'); };
    var antes = function () { return telaAtiva('tela-capa') || telaAtiva('tela-ma-capa') || maForm(); };
    var noTeste = function () { return telaAtiva('tela-ma-teste'); };
    var passou = function () { return !antes() && !noTeste(); };
    var aindaVem = function () { return antes() || noTeste(); };          // o resultado ainda vai chegar: os passos dele já contam
    var tipo = function () { var p = maPassoAtual(); return noTeste() && p ? p.tipo : ''; };
    var resultado = function () { return telaAtiva('tela-ma-resultado') && !!$('#ma-resultado .ma-cliente'); };
    var noRes = function (sel) { return function () { return aindaVem() || (resultado() && !!primeiroVisivel(sel)); }; };
    var soRes = function (sel) { return function () { return resultado() && !!primeiroVisivel(sel); }; };
    var pontas = function () {
      var sp = $$('#ma-pergunta-box .ma-pontas span'), t = function (e, n) { return e ? e.textContent.replace(new RegExp('^\\s*' + n + '\\s*·\\s*'), '').trim().toLowerCase() : ''; };
      return [t(sp[0], 0) || 'não me descreve em nada', t(sp[1], 10) || 'me descreve completamente'];
    };
    var notaFeita = function () { return passou() || (noTeste() && tipo() !== 'item'); };
    var M_RES = '#ma-resultado .ma-graf, #ma-resultado .ma-barras', F_RES = '#ma-resultado .ma-perfis, #ma-resultado .ma-impacto, #ma-resultado .ma-perfil';
    return [
      /* página só com Mapas: a pessoa pode digitar o código já na capa principal */
      { id: 'ma-p-capa', so: function () { return telaAtiva('tela-capa'); }, feito: function () { return !telaAtiva('tela-capa'); },
        alvo: function () { var b = $('#btn-entrar'); return b && !b.disabled ? '#btn-entrar' : '#campo-codigo'; },
        texto: function () {
          var b = $('#btn-entrar'), av = textoVisivel('#aviso-codigo');
          if (av) return av + ' Confira o código com ' + nomeA() + ' e tente de novo.';
          return b && !b.disabled ? 'Ótimo! Agora toque em <b>' + (rotuloBotao(b) || 'Entrar') + '</b>.'
            : 'Digite aqui o <b>código</b> que ' + nomeA() + ' te enviou (algo como <b>' + ((($('#campo-codigo') || {}).placeholder) || 'AB-0000') + '</b>). O mesmo código vale para todas as aplicações do seu acompanhamento.';
        } },
      PASSO_CODIGO_PAC('ma-p-codigo', 'tela-ma-capa', '#ma-codigo', '#ma-entrar', '#ma-aviso-codigo'),
      { id: 'ma-p-dados', feito: function () { return !antes(); },
        alvo: function () { return campoVazio(MA_CAMPOS) || '#mk-ir'; },
        texto: function () {
          var av = avisoAtual('#mk-aviso', MA_CAMPOS);
          if (av) return '<b>' + av + '</b> Depois toque de novo em <b>' + (rotuloBotao($('#mk-ir')) || 'Começar') + '</b>.';
          var f = campoVazio(MA_CAMPOS);
          if (f && f.id === 'mk-lgpd') return 'Leia e marque que você <b>concorda com os termos</b> de utilização e privacidade. O lembrete por e-mail, logo abaixo, é opcional.';
          if (f) return 'Preencha: <b>' + rotuloDe(f.id) + '</b> (obrigatório). Só ' + nomeA() + ' vê as suas respostas.';
          return 'Tudo preenchido! Toque em <b>' + (rotuloBotao($('#mk-ir')) || 'Começar') + '</b>.';
        } },
      { id: 'ma-p-regua', manual: true, manualT: 'Entendi', fixo: true, feito: notaFeita, alvo: '#ma-pergunta-box .ma-regua', setaBaixo: true,
        texto: function () {
          var p = pontas();
          return 'Leia a frase e <b>toque numa nota de 0 a 10</b>: 0 é “' + p[0] + '” e 10 é “' + p[1] + '”. Pense em como você está <b>hoje</b> e vá no primeiro impulso: não existe resposta certa. A próxima frase aparece sozinha.';
        } },
      { id: 'ma-p-nav', manual: true, manualT: 'Entendi', fixo: true, feito: notaFeita, alvo: '#tela-ma-teste .ma-nav',
        texto: function () {
          return 'Mudou de ideia? Toque em <b>' + (rotuloBotao($('#ma-voltar')) || 'Anterior') + '</b> para voltar e corrigir; <b>' + (rotuloBotao($('#ma-prox')) || 'Próxima') + '</b> segue adiante. A barra lá no alto mostra quanto falta. Se a página fechar, ao abrir o link de novo neste aparelho você continua de onde parou.';
        } },
      { id: 'ma-p-escolha', so: function () { return tipo() === 'escolha'; }, manual: true, manualT: 'Entendi', alvo: '#ma-pergunta-box .ma-opcoes',
        texto: 'Agora são perguntas de <b>escolher uma opção</b>: toque na que mais combina com você. Não existe resposta certa. A próxima aparece sozinha.' },
      { id: 'ma-p-foco', so: function () { return tipo() === 'foco'; }, manual: true, manualT: 'Entendi', alvo: '#ma-pergunta-box .ma-opcoes',
        texto: function () { return 'Escolha a <b>área que você mais quer resolver agora</b>, só uma. Ela vira o ponto de partida da conversa com ' + nomeA() + '.'; } },
      { id: 'ma-p-impacto', so: function () { return tipo() === 'impacto'; }, manual: true, manualT: 'Entendi', alvo: '#ma-pergunta-box .ma-regua', setaBaixo: true,
        texto: 'Esta nota mostra <b>o quanto isso atrapalha a sua vida hoje</b>, de 0 (não atrapalha) a 10 (atrapalha muito). Nas próximas aplicações, ela ajuda a ver o que mudou.' },
      { id: 'ma-p-cuidado', so: function () { return tipo() === 'sn'; },
        alvo: function () { return primeiroVisivel('#ma-pergunta-box .ma-apoio, #ma-pergunta-box .ma-aviso-suave') || $('#ma-pergunta-box .ma-sn'); },
        texto: function () {
          var prox = rotuloBotao($('#ma-prox')) || 'Próxima';
          if (primeiroVisivel('#ma-pergunta-box .ma-apoio')) return 'Obrigado por contar. <b>Você não está só.</b> O CVV atende pelo <b>188</b>, 24 horas e de graça: se quiser, toque em <b>Ligar 188 agora</b>. Vamos avisar ' + nomeA() + ' para falar com você. Siga no seu tempo e toque em <b>' + prox + '</b> quando quiser.';
          if (primeiroVisivel('#ma-pergunta-box .ma-aviso-suave')) return 'Obrigado por contar. Procurar um <b>médico ou o CAPS AD</b> da sua cidade ajuda a cuidar disso com apoio. Siga no seu tempo e toque em <b>' + prox + '</b> quando quiser.';
          return 'Estas são <b>perguntas de cuidado</b>, de sim ou não. Responda com sinceridade: se a resposta for <b>Sim</b>, aparece uma orientação com calma e ' + nomeA() + ' fica sabendo, para cuidar de você. Elas não mudam o seu mapa.';
        } },
      PASSO_ESPERA('ma-p-espera', '#ma-conteudo .carregando'),
      PASSO_REENVIAR('ma-p-reenviar', '#mk-de-novo'),
      /* sem resultado na tela: agradecimento (só a terapeuta vê) ou a próxima aplicação ainda não liberou */
      { id: 'ma-p-zap-tela', so: function () { return telaAtiva('tela-ma') && !maForm() && !!primeiroVisivel('#ma-conteudo .ma-zap'); }, feito: function () { return S.zap2; }, alvo: '#ma-conteudo .ma-zap',
        texto: function () {
          if (/libera/i.test(textoVisivel('#ma-conteudo h1'))) return 'A sua próxima aplicação <b>ainda não liberou</b>: o acompanhamento funciona com um intervalo entre uma vez e outra, que é o tempo de a mudança aparecer. Volte por este mesmo link na data indicada. Se quiser conversar antes, toque no <b>botão verde</b>.';
          return 'Pronto, as suas respostas foram enviadas! Toque no <b>botão verde</b> para falar com ' + nomeA() + ': a mensagem já vai pronta.';
        } },
      { id: 'ma-p-apoio', so: soRes('#ma-resultado .ma-apoio'), manual: true, alvo: '#ma-resultado .ma-apoio',
        texto: function () { return 'Antes de tudo: <b>você não está só</b>. Se precisar conversar agora, ligue <b>188</b> (CVV), 24 horas e de graça. Vamos avisar ' + nomeA() + ' para falar com você.'; } },
      { id: 'ma-p-mapa', so: noRes(M_RES), manual: true, alvo: function () { return primeiroVisivel(M_RES); },
        texto: function () {
          var t = maTesteAtual();
          if (t === 'vida') return 'Esta é a <b>sua roda da vida</b>: cada fatia é uma das 12 áreas. Quanto maior a fatia, mais a área pesa hoje. As cores mostram a faixa: <b>verde</b> é Tranquilo (até 3,9), <b>amarelo</b> é Atenção (4 a 6,9) e <b>vermelho</b> é Prioridade (7 a 10). Ao lado, a lista da mais alta para a mais baixa.';
          if (t === 'profissional') return 'Estes são os <b>seus interesses</b>: quanto maior a barra, mais aquele tipo de atividade combina com você. Logo acima, os 3 que mais se destacaram.';
          return 'Aqui estão as <b>áreas do seu mapa</b>, de 0 a 10: quanto maior a barra, mais a área pesa hoje. As cores mostram a faixa: <b>verde</b> é Leve (até 3,9), <b>amarelo</b> é Atenção (4 a 6,9) e <b>vermelho</b> é Prioridade (7 a 10).';
        } },
      { id: 'ma-p-foco-res', so: noRes(F_RES), manual: true, alvo: function () { return primeiroVisivel(F_RES); },
        texto: function () {
          var t = maTesteAtual();
          if (t === 'vida') return 'Aqui está a <b>área que você escolheu</b> e o quanto ela atrapalha hoje, de 0 a 10. É por ela que a conversa costuma começar.';
          if (t === 'procrastinacao') return 'Este é o <b>seu perfil</b>: o jeito como a procrastinação mais aparece para você. Logo abaixo, o quanto ela atrapalha hoje.';
          if (t === 'profissional') return 'Aqui estão o seu <b>jeito de decidir e de trabalhar</b>, as suas forças e a sua <b>energia no trabalho</b>: nessas barras, quanto maior, mais o cansaço pesa.';
          return 'Estas são as <b>2 áreas que mais pesam</b> hoje, com uma palavra para você sobre cada uma.';
        } },
      { id: 'ma-p-evol', so: soRes('#ma-resultado .ma-reteste'), manual: true, alvo: '#ma-resultado .ma-reteste',
        texto: 'Como você já respondeu antes, aqui está o <b>antes e agora</b> de cada área. Números menores são melhores: a área pesa menos.' },
      { id: 'ma-p-diag', so: noRes('#ma-resultado .ma-nota-diag'), manual: true, alvo: '#ma-resultado .ma-nota-diag',
        texto: function () { return 'Importante: este mapa é de <b>autoconhecimento</b> e <b>não é um diagnóstico</b>. Quem lê e interpreta o resultado com você é ' + nomeA() + '.'; } },
      { id: 'ma-p-enviar', so: noRes('#ma-resultado .ma-zap'), feito: function () { return S.zap2; }, alvo: '#ma-resultado .ma-zap',
        texto: function () { return 'Toque aqui para <b>conversar com ' + nomeA() + ' sobre o seu resultado</b> pelo WhatsApp: a mensagem já vai pronta. Mais abaixo, você também baixa o PDF.'; } }
    ];
  }

  /* ---------- os 5 Mapas: roteiros do terapeuta (área #painel-ma) ---------- */
  var modoMa = function () { return tem($('#painel-admin'), 'modo-ma'); };
  var botaoMapa = function () { for (var i = 0; i < MAPAS.length; i++) { var b = $('#alt-teste button[data-v="' + MAPAS[i] + '"]'); if (b && visivel(b)) return b; } return null; };
  var nomeMapaAdm = function () { return textoVisivel('#ma-adm-tit') || 'Mapa'; };
  var abaMa = function (k) { return modoMa() && visivel($('#ma-aba-' + k)); };
  var detalheMa = function () { var d = $('#ma-detalhe'); return !!d && d.style.display !== 'none' && visivel(d); };
  var editorPl = function () { var e = $('#pl-editor'); return !!e && e.style.display !== 'none' && visivel(e) && !!$('#pl-cliente'); };
  var noDet = function (sel) { return function () { return detalheMa() && !!primeiroVisivel(sel); }; };
  function PASSO_MA_TESTE() {
    return { id: 'ma-teste', so: function () { return logado() && (modoMa() || !!botaoMapa()); }, feito: modoMa, alvo: botaoMapa,
      texto: function () { return 'No seletor <b>“Qual teste?”</b>, toque no <b>Mapa</b> que você quer usar (por exemplo, ' + (rotuloBotao(botaoMapa()) || 'Mapa da Vida') + '). Cada Mapa tem os próprios códigos e acompanhamentos.'; } };
  }
  function PASSOS_MA_ABRIR() {
    return [
      { id: 'ma-aba-resp', so: function () { return !detalheMa() && !editorPl(); }, feito: function () { return abaMa('respostas') || detalheMa(); }, alvo: '#ma-abas button[data-ma-aba="respostas"]',
        texto: function () { return 'Toque em <b>Acompanhamentos</b>: cada pessoa que respondeu o ' + nomeMapaAdm() + ' aparece uma vez, com todas as aplicações.'; } },
      { id: 'ma-sem-resp', so: function () { return abaMa('respostas') && listaPronta('#ma-lista-respostas') && !$('#ma-lista-respostas .linha-item') && !detalheMa() && !editorPl(); }, alvo: '#ma-lista-respostas',
        texto: 'Ainda não há <b>nenhuma aplicação</b> neste Mapa. Quando a pessoa terminar de responder, ela aparece aqui. Se já terminou, toque em <b>Atualizar</b>.',
        botoes: [{ t: 'Atualizar', fn: function () { if (typeof window.maCarregarRespostas === 'function') window.maCarregarRespostas(); } }] },
      { id: 'ma-abrir', feito: function () { return detalheMa() || editorPl(); }, alvo: '#ma-lista-respostas .linha-item',
        texto: 'Toque no <b>nome da pessoa</b> para abrir o resultado completo.' }
    ];
  }
  function PASSOS_MA_TERAPEUTA(tour) {
    if (tour === 'ma-codigo') return [PASSO_MA_TESTE(),
      { id: 'ma-aba-codigos', fixo: true, feito: function () { return abaMa('codigos'); }, alvo: '#ma-abas button[data-ma-aba="codigos"]',
        texto: function () { return 'Toque em <b>Códigos de acesso</b>. É aqui que cada pessoa ganha o código do <b>' + nomeMapaAdm() + '</b>.'; } },
      { id: 'ma-nome', manual: true, alvo: '#ma-cod-nome', texto: 'Escreva o <b>nome da pessoa</b>. É opcional, mas ajuda a reconhecer o acompanhamento depois. Escreveu? Toque em <b>Próximo</b>.' },
      { id: 'ma-whats', manual: true, alvo: '#ma-cod-whats', texto: 'Coloque o <b>WhatsApp</b> de quem vai receber o link, com DDD. Com o número, o botão de envio já abre a conversa certa, com a mensagem pronta. Toque em <b>Próximo</b> quando terminar.' },
      { id: 'ma-int', manual: true, alvo: '#ma-cod-int', texto: 'Escolha <b>de quanto em quanto tempo</b> a pessoa refaz o Mapa. O mesmo código vale para todo o acompanhamento: é assim que o reteste mostra o antes e agora. A cada 30 dias é o recomendado.' },
      { id: 'ma-mostrar', manual: true, alvo: '#ma-alt-mostrar', texto: 'Aqui você decide se a pessoa <b>vê o resultado</b> no final ou se só você vê. Se só você vê, ela recebe um agradecimento e vocês conversam a partir do resultado.' },
      { id: 'ma-modo', so: function () { return visivel($('#ma-alt-modo')); }, manual: true, alvo: '#ma-alt-modo', texto: TXT_MODO },
      { id: 'ma-gerar', fixo: true, feito: function () { return !!$('#ma-caixa-codigo .codigo-gerado'); }, alvo: '#ma-gerar',
        texto: function () { var e = textoVisivel('#ma-caixa-codigo .aviso'); return e ? 'Não deu certo: ' + e : 'Agora toque em <b>' + (rotuloBotao($('#ma-gerar')) || 'Gerar código') + '</b>.'; } },
      { id: 'ma-zap', feito: function () { return S.zap; }, alvo: '#ma-caixa-codigo .btn-zap',
        texto: 'Pronto, o código foi criado! Toque no <b>botão verde</b>: o WhatsApp abre com o link e a mensagem já escritos. Quem abrir o link recebe a orientação guiada para responder (e pode dispensar). Se preferir, use <b>Copiar o link com o código</b>.' }];
    if (tour === 'ma-resultado') return [PASSO_MA_TESTE()].concat(PASSOS_MA_ABRIR(), [
      { id: 'ma-prio', so: noDet('#ma-detalhe-conteudo .ma-prioridade'), manual: true, alvo: '#ma-detalhe-conteudo .ma-prioridade',
        texto: '<b>Prioridade.</b> A pessoa respondeu SIM para pensamentos de não querer mais viver ou de se machucar. Entre em contato hoje, passe o CVV (188) e encaminhe para acompanhamento profissional adequado (médico ou serviço de saúde mental). O roteiro, mais abaixo, já vem sem regressão.' },
      { id: 'ma-terap', so: noDet('#ma-detalhe-conteudo .ma-terap'), manual: true, alvo: '#ma-detalhe-conteudo .ma-terap',
        texto: '<b>Para quem atende</b>: aqui ficam as áreas mais altas e o foco nas sessões de cada uma (no Mapa da Vida, também os Mapas recomendados e as perguntas de cuidado). A pessoa não vê esta parte.' },
      { id: 'ma-mapa', so: noDet('#ma-detalhe-conteudo .ma-graf, #ma-detalhe-conteudo .ma-barras'), manual: true, alvo: function () { return primeiroVisivel('#ma-detalhe-conteudo .ma-graf, #ma-detalhe-conteudo .ma-barras'); },
        texto: 'O <b>mapa da pessoa</b>, igual ao que ela vê: quanto maior, mais a área pesa hoje. Verde, amarelo e vermelho são as faixas (até 3,9 · de 4 a 6,9 · de 7 a 10).' },
      { id: 'ma-foco', so: noDet('#ma-detalhe-conteudo .ma-perfis, #ma-detalhe-conteudo .ma-impacto'), manual: true, alvo: function () { return primeiroVisivel('#ma-detalhe-conteudo .ma-perfis, #ma-detalhe-conteudo .ma-impacto'); },
        texto: 'O <b>foco</b>: a área que a pessoa mais quer resolver, o perfil predominante ou as 2 áreas mais altas (conforme o Mapa), com o impacto de 0 a 10. É o ponto de partida do Plano.' },
      { id: 'ma-trilha-alerta', so: noDet('#ma-detalhe-conteudo .rt-alerta'), manual: true, alvo: '#ma-detalhe-conteudo .rt-alerta',
        texto: '<b>Antes de tudo</b>: quando o resultado pede encaminhamento, este bloco vermelho abre o roteiro, e as técnicas de regressão ficam fora do caminho até a liberação de quem acompanha a pessoa.' },
      { id: 'ma-trilha', so: noDet('#ma-detalhe-conteudo .rt-roteiro'), manual: true, alvo: '#ma-detalhe-conteudo .rt-mes summary',
        texto: 'A <b>Jornada 12 Encontros</b>, o roteiro sessão por sessão: as 12 sessões em cerca de 3 meses (Ponto de virada, Destino, Mapa, Caminho e Acordo), com objetivo, o que falar, perguntas, técnica e tarefa de cada uma, escolhidas a partir do resultado. Toque em cada mês para abrir. É uma sugestão: ajuste ao seu cliente. A pessoa não vê o roteiro; ele vai no PDF que você salva.' },
      { id: 'ma-acomp', so: noDet('#ma-detalhe-conteudo .ma-intervalo'), manual: true, alvo: '#ma-detalhe-conteudo .ma-intervalo',
        texto: function () {
          var lib = primeiroVisivel('#ma-detalhe-conteudo [data-ma-ciclo="liberar"]');
          return 'O <b>acompanhamento</b> (o reteste): aqui você muda o intervalo entre as aplicações' + (lib ? ' e, com <b>Liberar nova aplicação agora</b>, deixa a pessoa refazer o Mapa hoje, como no reteste das sessões 6 e 12' : '') + '. <b>Encerrar</b> fecha o código; dá para reabrir depois.';
        } },
      { id: 'ma-pdf-cliente', so: noDet('#ma-detalhe-conteudo [data-pdf-modo="cliente"]'), manual: true, alvo: function () { return primeiroVisivel('#ma-detalhe-conteudo [data-pdf-modo="cliente"]'); },
        texto: TXT_PDF_CLIENTE + ' Nos botões ao lado: falar com a pessoa no WhatsApp, copiar a ficha completa e criar o Plano de Ressignificação.' },
      { id: 'ma-pdf-terapeuta', so: noDet('#ma-detalhe-conteudo [data-pdf-modo="terapeuta"]'), manual: true, alvo: function () { return primeiroVisivel('#ma-detalhe-conteudo [data-pdf-modo="terapeuta"]'); },
        texto: TXT_PDF_TERAPEUTA }]);
    /* ma-plano */
    return [PASSO_MA_TESTE()].concat(PASSOS_MA_ABRIR(), [
      { id: 'pl-criar', feito: editorPl, alvo: function () { return primeiroVisivel('#ma-detalhe-conteudo [data-ma-plano]') || primeiroVisivel('#pl-novo'); },
        texto: 'Toque em <b>Criar Plano de Ressignificação</b>: o plano já nasce preenchido com este Mapa, inclusive o roteiro das 12 sessões.' },
      { id: 'pl-cliente', so: editorPl, manual: true, alvo: '#pl-cliente', texto: 'Confira o <b>nome</b> e o <b>WhatsApp</b> do cliente. Eles vêm do Mapa.' },
      { id: 'pl-mapas', so: editorPl, manual: true, alvo: '#pl-editor [data-pl-cod]',
        texto: 'Vincule os <b>Mapas</b> que a pessoa já respondeu. O roteiro das sessões vem do Mapa da área que ela mais quer resolver (pelo Mapa da Vida) ou, sem ele, da Procrastinação, da Autoestima, do Dinheiro ou do Profissional.' },
      { id: 'pl-preencher', so: editorPl, manual: true, alvo: '#pl-preencher',
        texto: '<b>Preencher pelos Mapas</b> completa só os campos vazios: motivo, bloqueio, planejamento, indicadores, cuidados e as 12 sessões. Revise tudo antes de salvar.' },
      { id: 'pl-sessoes', so: editorPl, manual: true, alvo: '#pl-editor .pl-trilha-campo .pl-dica',
        texto: 'O campo 7 traz as <b>12 sessões</b>, com objetivo, técnica, o que falar, perguntas e tarefa da semana. Edite o que quiser. Se mudar os Mapas vinculados, use <b>Usar o roteiro</b> para trocar as sessões.' },
      { id: 'pl-etapa', so: editorPl, manual: true, alvo: '#pl-editor .pl-etapa', texto: 'A <b>etapa</b> do plano: sessão 1 (a entrega), 6 ou 12 (as atualizações, com o reteste).' },
      { id: 'pl-reteste', so: editorPl, manual: true, alvo: '#pl-editor input[data-pl="reteste6"]',
        texto: 'As <b>datas de reteste</b> das sessões 6 e 12. Ao salvar, a próxima aplicação dos Mapas vinculados fica marcada para essas datas.' },
      { id: 'pl-salvar', so: editorPl, fixo: true, feito: function () { return !!$('#pl-editor #pl-copiar'); }, alvo: '#pl-salvar',
        texto: function () { var m = textoVisivel('#pl-msg'); return (m && !/salvo|preenchid|roteiro/i.test(m) ? '<b>' + m + '</b> ' : '') + 'Toque em <b>Salvar o plano</b>. Ao salvar, nasce o link para o cliente ler e confirmar.'; } },
      { id: 'pl-pdf', so: editorPl, manual: true, alvo: '#pl-editor [data-pdf-modo="cliente"]', texto: '<b>Baixar PDF do cliente</b>: o plano em A4, com a sua foto, como o cliente lê (objetivo e técnica de cada sessão). É este que você envia. O arquivo já vem com o nome do plano e o do cliente.' },
      { id: 'pl-pdf-terapeuta', so: editorPl, manual: true, alvo: '#pl-editor [data-pdf-modo="terapeuta"]', texto: '<b>Baixar PDF do terapeuta</b>: o mesmo plano, com o que falar, as perguntas e a tarefa de cada uma das 12 sessões. É o seu guia para conduzir cada sessão pelo método Ressignificar.' },
      { id: 'pl-enviar', so: editorPl, feito: function () { return S.zap; }, alvo: '#pl-zap',
        texto: 'Agora toque em <b>Enviar ao cliente pelo WhatsApp</b>: vai a mensagem com o link. O cliente lê o plano, confirma que está de acordo e o aceite aparece na aba <b>Planos</b>.' }]);
  }

  /* ---------- orientação DENTRO do gerador de apresentação (campo a campo) ---------- */
  var numF = function (sel) { var e = $f(sel); return e ? parseFloat(String(e.value).replace(',', '.')) || 0 : 0; };
  var checadoF = function (sel) { var e = $f(sel); return !!e && e.checked; };
  /* o gerador só deixa gerar com: (1) quantidade de sessões e (2) valor do contato por WhatsApp, se essa opção estiver marcada */
  function pendencias() {
    var out = [], sel = $f('input[name="sess"]:checked');
    if (!sel || (sel.value === 'x' && !(parseInt(($f('#f-sess-outro') || {}).value, 10) > 0)))
      out.push({ alvo: sel ? '#f-sess-outro' : '#chips-sessoes', msg: 'quantas sessões terá o pacote' });
    if (checadoF('#i-whats') && !(numF('#v-whats') > 0))
      out.push({ alvo: '#v-whats', msg: 'o valor do contato por WhatsApp (ou desmarque essa opção)' });
    return out;
  }
  function PASSOS_APRESFORM() {
    var P = function (id, alvo, texto, extra) { return Object.assign({ id: id, dentro: true, manual: true, alvo: alvo, texto: texto }, extra || {}); };
    return [
      { id: 'af-intro', manual: true, centro: true, manualT: 'Vamos',
        texto: 'Agora você vai receber uma <b>orientação para montar uma apresentação de alta performance</b>: a proposta nasce do resultado da pessoa, usa as palavras dela e mostra com clareza o valor do acompanhamento. <br><br>Dois itens são <span class="guia-req">OBRIGATÓRIOS</span> para gerar: <b>a quantidade de sessões</b> e <b>o valor do contato por WhatsApp</b>. Eu te aviso quando chegarmos neles. Quer que eu te guie, campo a campo?',
        botoes: [{ t: 'Agora não', fn: function () { encerrar(); } }] },
      P('af-quem', '#ap-quem', 'Aqui está <b>de quem é a apresentação</b>. Vem preenchido com o resultado da pessoa: confira se é ela mesma. Tudo o que aparece (travas, notas e pontos de atenção) vem do teste dela.'),
      P('af-pacote', '#f-pacote', 'Dê um <b>nome curto e claro</b> ao acompanhamento, que fale do resultado que a pessoa quer. Ex.: “Jornada 12 Encontros”.'),
      P('af-desc', '#f-desc', '<b>Descreva o acompanhamento</b> com as palavras dela, não as da técnica. Uma ideia por linha: cada linha vira um item na apresentação.'),
      P('af-sessoes', '#chips-sessoes', '<span class="guia-req">OBRIGATÓRIO</span> Escolha <b>quantas sessões</b> terá o pacote. Sem isso a apresentação não é gerada. Se não for nenhuma das opções, toque em <b>Outro</b> e digite o número.',
        { exige: function () { var x = pendencias().filter(function (q) { return /sessões/.test(q.msg); }); return !x.length; }, exigeMsg: 'Digite quantas sessões terá o pacote para continuar.',
          alvo: function () { var sel = $f('input[name="sess"]:checked'); return sel && sel.value === 'x' ? '#f-sess-outro' : '#chips-sessoes'; } }),
      P('af-freq', '#f-freq', 'Defina <b>a duração e a frequência</b> das sessões. Quando o caminho está claro, a pessoa consegue se imaginar nele.'),
      P('af-avulsa', '#f-avulsa', 'Quanto vale <b>uma sessão avulsa</b>? Com esse valor o sistema calcula o <b>valor de referência</b> do pacote e mostra quanto a pessoa economiza. É recomendado (se ficar em branco, essa comparação não aparece).'),
      P('af-whats', '#v-whats', '<span class="guia-req">OBRIGATÓRIO</span> <b>Contato por WhatsApp durante a semana</b> é um trabalho à parte, então ele precisa de um <b>valor</b> (ex.: 150) e, em <b>Como funciona</b>, a explicação (ex.: dias úteis, até 18h). <b>Sem o valor, a apresentação não é gerada.</b> Se você não oferece esse contato, desmarque a opção.',
        { exige: function () { return !checadoF('#i-whats') || numF('#v-whats') > 0; }, exigeMsg: 'Coloque o valor do contato por WhatsApp, ou toque em “Não ofereço este contato”.',
          botoes: [{ t: 'Não ofereço este contato', fn: function () { var c = $f('#i-whats'); if (c && c.checked) c.click(); S.ack['af-whats'] = true; guardar(); ultimoHTML = ''; } }] }),
      P('af-incluso', '#i-testes', 'Marque <b>o que mais o pacote entrega</b> e coloque o valor de cada item (ex.: o valor de cada aplicação do teste). É isso que mostra o quanto o pacote vale. Item sem valor aparece como “incluso” e o sistema pergunta antes de gerar.'),
      P('af-final', '#f-final', 'Digite o <b>valor final do pacote</b> à vista, um número redondo (ex.: 1.500). Logo abaixo você vê a <b>prévia</b> de como ele aparece na apresentação.'),
      P('af-pagto', '#p-pix', 'Marque as <b>formas de pagamento</b> que você aceita. Condições claras tiram a dúvida na hora de decidir.'),
      P('af-validade', '#f-validade', 'Se existir uma <b>data limite</b> para a condição, informe. Só coloque prazo que seja verdadeiro: a pessoa confia em quem cumpre o que diz.'),
      P('af-mostrar', '#f-mostrar', 'Prefere falar de valores <b>só na conversa</b>? Desmarque aqui e a apresentação sai sem as páginas de valor.'),
      P('af-voce', '#f-nome', '<b>Sobre você</b>: o seu nome, WhatsApp e como você se apresenta. A pessoa fecha com quem ela confia, então conte também a sua história em poucas linhas.'),
      P('af-ouvi', '#f-ouvi', 'O passo que mais faz diferença: <b>o que você ouviu dela</b>, o que ela quer alcançar e o que mais pesa na decisão. Escreva com as palavras dela: é isso que deixa a apresentação com a cara da pessoa.'),
      P('af-cores', '#paletas', 'Escolha a <b>aparência</b>: as cores da apresentação.'),
      { id: 'af-gerar', dentro: true, feito: deckAberto,
        alvo: function () { var f = pendencias(); return f.length ? f[0].alvo : '#b-gerar'; },
        texto: function () {
          var f = pendencias();
          if (f.length) return '<span class="guia-req">FALTA</span> Para gerar, ainda preciso de: <b>' + f.map(function (q) { return q.msg; }).join('</b> e <b>') + '</b>. Preencha aqui e eu sigo.';
          return '✔ Tudo o que é obrigatório está preenchido. Toque em <b>Gerar apresentação</b>. Se o sistema perguntar sobre itens sem valor ou sobre o valor final, responda como preferir. Dica: antes, use <b>Salvar como meu padrão</b> para não digitar tudo de novo.';
        } }
    ];
  }

  var TXT_FIM_RES = 'Pronto! 🎉 Agora você sabe onde está a Jornada 12 Encontros e quando usar cada PDF: o do cliente para enviar, o do terapeuta para conduzir as sessões.';
  var FIM = {
    'tv-ind': { t: 'Pronto! 🎉 Quando a pessoa terminar, o resultado aparece na aba <b>Respostas</b> e o código passa a <b>usado</b> em Códigos criados. Para outra pessoa, gere outro código.', prox: 'apres', proxT: 'Ver o resultado e gerar a apresentação' },
    'tv-estr': { t: 'Link da estratégia pronto! 🎉 Cole no anúncio, no post, na bio ou no grupo. As respostas chegam na aba <b>Respostas</b>, numeradas (ex.: AB-1234-1), e quem parou no meio fica no <b>Histórico de campanha</b>, para você chamar depois.', prox: 'historico', proxT: 'Ver o Histórico de campanha' },
    'tc-ind': { t: 'Pronto! 🎉 Quando a pessoa terminar, o resultado aparece na aba <b>Respostas</b> do Traços de Caráter (no casal, quando os dois concluírem), e o código passa a <b>usado</b> em Códigos criados.', prox: 'tc-resultado', proxT: 'Resultado, Jornada e PDFs' },
    'tc-estr': { t: 'Link da estratégia pronto! 🎉 Cole no anúncio, no post, na bio ou no grupo. As respostas chegam na aba <b>Respostas</b>, numeradas (ex.: AB-1234-1), e quem parou no meio fica no <b>Histórico de campanha</b>, para você chamar depois.', prox: 'historico', proxT: 'Ver o Histórico de campanha' },
    'an-ind': { t: 'Pronto! 🎉 Quando a pessoa responder, a aplicação aparece na aba <b>Acompanhamentos</b>. Na próxima data, ela abre o <b>mesmo link</b> e responde de novo: o resultado mostra a evolução.', prox: 'an-resultado', proxT: 'Resultado, Jornada e PDFs' },
    'an-estr': { t: 'Link da estratégia pronto! 🎉 Cole no anúncio, no post, na bio ou no grupo. As respostas chegam na aba <b>Acompanhamentos</b>, numeradas (ex.: AB-1234-1), e quem parou no meio fica no <b>Histórico de campanha</b>, para você chamar depois.', prox: 'historico', proxT: 'Ver o Histórico de campanha' },
    'dc-ind': { t: 'Pronto! 🎉 Quando a pessoa terminar, o resultado aparece na aba <b>Avaliações DISC</b> e o código passa a <b>usado</b> em Códigos criados. Para outra pessoa, gere outro código.', prox: 'dc-resultado', proxT: 'Resultado, Jornada e PDFs' },
    'dc-estr': { t: 'Link da estratégia pronto! 🎉 Cole no anúncio, no post, na bio ou no grupo. As respostas chegam na aba <b>Avaliações DISC</b>, numeradas (ex.: AB-1234-1), e quem parou no meio fica no <b>Histórico de campanha</b>, para você chamar depois.', prox: 'historico', proxT: 'Ver o Histórico de campanha' },
    'mp-ind': { t: 'Pronto! 🎉 Quando a pessoa terminar, o resultado aparece na aba <b>Avaliações</b> e o código passa a <b>usado</b> em Códigos criados. Para outra pessoa, gere outro código.', prox: 'mp-resultado', proxT: 'Resultado, Jornada e PDFs' },
    'mp-estr': { t: 'Link da estratégia pronto! 🎉 Cole no anúncio, no post, na bio ou no grupo. As respostas chegam na aba <b>Avaliações</b>, numeradas (ex.: AB-1234-1), e quem parou no meio fica no <b>Histórico de campanha</b>, para você chamar depois.', prox: 'historico', proxT: 'Ver o Histórico de campanha' },
    'ma-ind': { t: 'Pronto! 🎉 Quando a pessoa responder, a aplicação aparece na aba <b>Acompanhamentos</b>, no Mapa que você escolheu. Na próxima data, ela abre o <b>mesmo link</b> e responde de novo: o resultado mostra a evolução.', prox: 'ma-resultado', proxT: 'Ler o resultado e o roteiro' },
    'ma-estr': { t: 'Link da estratégia pronto! 🎉 Cole no anúncio, no post, na bio ou no grupo. As respostas chegam na aba <b>Acompanhamentos</b>, numeradas (ex.: AB-1234-1), e quem parou no meio fica no <b>Histórico de campanha</b>, para você chamar depois.', prox: 'historico', proxT: 'Ver o Histórico de campanha' },
    'fm-ind': { t: 'Pronto! 🎉 Quando a família terminar, o resultado aparece na aba <b>Respostas</b>, com a origem do link. O link fica salvo em <b>Links criados</b>.', prox: 'fm-resultado', proxT: 'Resultado, Jornada e PDFs' },
    'fm-estr': { t: 'Link pronto! 🎉 Coloque no slide, no cartaz (QR code), no post ou no anúncio. As respostas chegam na aba <b>Respostas</b>, com a origem, e quem parou no meio fica no <b>Histórico de campanha</b> (ele aparece no alto da área quando o seletor “Qual teste?” está em outro teste).', prox: 'historico', proxT: 'Ver o Histórico de campanha' },
    entrar: { t: 'Pronto, você já sabe entrar na sua área. 🎉 Volte ao menu e escolha o próximo passo: por exemplo, <b>Criar código individual</b> no teste que você vai usar.', prox: null },
    codigo: { t: 'Código criado! 🎉 Cada código abre o teste uma única vez, e ele fica salvo em <b>Códigos criados</b>, logo abaixo.', prox: 'whats', proxT: 'Mandar pelo WhatsApp' },
    whats: { t: 'Link enviado! 🎉 Quando a pessoa terminar, o resultado chega na aba <b>Respostas</b>. De lá você gera a apresentação.', prox: 'apres', proxT: 'Gerar a apresentação' },
    apres: { t: 'Gerador aberto! 🎉', auto: 'apresform' },
    apresform: { t: 'Apresentação pronta! 🎉 Toque nas laterais (ou use as setas do teclado) para avançar, e gire o celular para ver maior. Para refazer esta orientação, use o botão <b>🧭 Orientar a apresentação</b>.', prox: null },
    paciente: { t: 'Pronto! 🎉 Você chegou ao fim. Obrigado por responder com sinceridade: agora vocês conversam a partir do seu resultado.', prox: null },
    'paciente-camp': { t: 'Pronto! 🎉 Você chegou ao fim. Obrigado por responder com sinceridade: agora vocês conversam a partir do seu resultado.', prox: null },
    'paciente-tc': { t: 'Pronto! 🎉 Você chegou ao fim. Que bom que você respondeu com sinceridade: agora vocês conversam a partir do seu resultado.', prox: null },
    'paciente-an': { t: 'Pronto! 🎉 Você chegou ao fim. Na próxima aplicação, é só abrir o mesmo link: assim você acompanha a sua evolução.', prox: null },
    'tc-codigo': { t: 'Link enviado! 🎉 Quando a pessoa terminar, o resultado aparece na aba <b>Respostas</b> do Traços de Caráter (no casal, quando os dois concluírem). O código fica salvo em <b>Códigos criados</b>.', prox: null },
    'an-codigo': { t: 'Link enviado! 🎉 Cada vez que a pessoa responder, a aplicação aparece na aba <b>Acompanhamentos</b> do Teste de Ansiedade, com a evolução dela. O mesmo link vale para as próximas aplicações.', prox: null },
    'paciente-ma': { t: 'Pronto! 🎉 Você chegou ao fim. Na próxima aplicação, é só abrir o mesmo link: assim você vê o que mudou.', prox: null },
    'ma-codigo': { t: 'Link enviado! 🎉 Quando a pessoa responder, a aplicação aparece em <b>Acompanhamentos</b>, no Mapa que você escolheu. O mesmo link vale para as próximas aplicações (o reteste).', prox: 'ma-resultado', proxT: 'Ler o resultado e o roteiro' },
    'ma-resultado': { t: 'Pronto! 🎉 Agora você sabe ler o resultado, o roteiro sessão por sessão e cuidar do reteste.', prox: 'ma-plano', proxT: 'Criar o Plano de Ressignificação' },
    'tc-resultado': { t: TXT_FIM_RES, prox: 'tc-apres', proxT: 'Gerar a apresentação' },
    'an-resultado': { t: TXT_FIM_RES, prox: 'an-apres', proxT: 'Gerar a apresentação' },
    'dc-resultado': { t: TXT_FIM_RES, prox: 'dc-apres', proxT: 'Gerar a apresentação' },
    'mp-resultado': { t: TXT_FIM_RES, prox: 'mp-apres', proxT: 'Gerar a apresentação' },
    'fm-resultado': { t: TXT_FIM_RES, prox: 'fm-apres', proxT: 'Gerar a apresentação' },
    'tc-apres': { t: 'Gerador aberto! 🎉', auto: 'apresform' }, 'an-apres': { t: 'Gerador aberto! 🎉', auto: 'apresform' }, 'dc-apres': { t: 'Gerador aberto! 🎉', auto: 'apresform' },
    'mp-apres': { t: 'Gerador aberto! 🎉', auto: 'apresform' }, 'fm-apres': { t: 'Gerador aberto! 🎉', auto: 'apresform' },
    'dc-codigo': { t: 'Link enviado! 🎉 Quando a pessoa terminar, a avaliação aparece na aba <b>Avaliações DISC</b>. O código fica salvo em <b>Códigos criados</b>.', prox: 'dc-resultado', proxT: 'Ver o resultado e os PDFs' },
    'mp-codigo': { t: 'Link enviado! 🎉 Quando a pessoa terminar, a avaliação aparece na aba <b>Avaliações</b> do MPCC. O código fica salvo em <b>Códigos criados</b>.', prox: 'mp-resultado', proxT: 'Ver o resultado e os PDFs' },
    estrategia: { t: 'Link da estratégia pronto! 🎉 Cole no anúncio, no post ou na bio. Cada pessoa que chegar por ele aparece no <b>Histórico de campanha</b>, aqui na sua área, e o resultado chega nas respostas do teste, numerado (ex.: AB-1234-1).', prox: 'historico', proxT: 'Ver o Histórico de campanha' },
    historico: { t: 'Pronto! 🎉 Agora você sabe acompanhar quem chega pelo link da estratégia e chamar quem parou no meio.', prox: 'pixel', proxT: 'Configurar o Pixel do Meta' },
    pixel: { t: 'Ainda não tem pixel? Crie um no <b>Gerenciador de Eventos</b> do Meta (Conectar fontes de dados → Web) e copie o número que aparece. Na dúvida, peça ajuda para quem cuida dos seus anúncios.', prox: null },
    'ma-plano': { t: 'Plano enviado! 🎉 Quando o cliente confirmar, o aceite aparece na aba <b>Planos</b>. Nas sessões 6 e 12, abra o plano, mude a etapa e atualize.', prox: null }
  };
  var TELAS = { paciente: ETAPAS, 'paciente-camp': CAMP_ETAPAS, 'paciente-tc': TC_ETAPAS, 'paciente-an': AN_ETAPAS, 'paciente-ma': ['tela-capa'].concat(MA_ETAPAS), apresform: ['tela-admin'] };
  var telasDe = function (t) { return TELAS[t] || ['tela-admin', 'tela-capa']; };
  var PACIENTES = ['paciente', 'paciente-camp', 'paciente-tc', 'paciente-an', 'paciente-ma'];
  var TELAS_PACIENTE = ETAPAS.concat(CAMP_ETAPAS, TC_ETAPAS, AN_ETAPAS, MA_ETAPAS);
  var CAPAS = ['tela-capa', 'tela-tc-capa', 'tela-an-capa', 'tela-ma-capa', 'tela-mp-capa', 'tela-dc-capa'];
  var MENU_RAIZ = [
    { id: '@terapeuta', i: '🩺', t: 'Sou terapeuta', s: 'Códigos, link da estratégia, resultados e apresentação' },
    { id: 'paciente', i: '🙋', t: 'Sou paciente', s: 'Como fazer o teste, passo a passo' }
  ];
  /* "teste": o item só aparece se a página oferece aquele teste · "g": o grupo (título) do item no menu */
  var MENU = [
    { id: 'entrar', g: 'Primeiros passos', i: '🔑', t: 'Entrar na minha área', s: 'Abrir a área e fazer o login' },
    { id: 'tv-ind', teste: 'travas', g: 'Teste de Travas Mentais', i: '👤', t: 'Criar código individual', s: 'Para um cliente: cada campo explicado e o link pronto no WhatsApp' },
    { id: 'tv-estr', teste: 'travas', g: 'Teste de Travas Mentais', i: '📣', t: 'Criar código para estratégias', s: 'Um link para muitas pessoas: anúncio, post, bio, grupo ou live' },
    { id: 'apres', teste: 'travas', g: 'Teste de Travas Mentais', i: '📊', t: 'Ver o resultado e gerar a apresentação', s: 'Transformar a resposta em proposta de acompanhamento' },
    { id: 'tc-ind', teste: 'tracos', g: 'Traços de Caráter', i: '👤', t: 'Criar código individual', s: 'Para uma pessoa ou um casal, com o link pronto no WhatsApp' },
    { id: 'tc-estr', teste: 'tracos', g: 'Traços de Caráter', i: '📣', t: 'Criar código para estratégias', s: 'Um link para muitas pessoas: anúncio, post, bio, grupo ou live' },
    { id: 'tc-resultado', teste: 'tracos', g: 'Traços de Caráter', i: '📄', t: 'Resultado, Jornada e PDFs', s: 'A Jornada 12 Encontros e os PDFs do cliente e do terapeuta' },
    { id: 'tc-apres', teste: 'tracos', g: 'Traços de Caráter', i: '📊', t: 'Gerar a apresentação', s: 'A proposta de acompanhamento a partir do resultado' },
    { id: 'an-ind', teste: 'ansiedade', g: 'Teste de Ansiedade', i: '👤', t: 'Criar código individual', s: 'O código do acompanhamento: a pessoa refaz pelo mesmo link' },
    { id: 'an-estr', teste: 'ansiedade', g: 'Teste de Ansiedade', i: '📣', t: 'Criar código para estratégias', s: 'Um link para muitas pessoas: anúncio, post, bio, grupo ou live' },
    { id: 'an-resultado', teste: 'ansiedade', g: 'Teste de Ansiedade', i: '📄', t: 'Resultado, Jornada e PDFs', s: 'A Jornada 12 Encontros e os PDFs do cliente e do terapeuta' },
    { id: 'an-apres', teste: 'ansiedade', g: 'Teste de Ansiedade', i: '📊', t: 'Gerar a apresentação', s: 'A proposta de acompanhamento a partir do resultado' },
    { id: 'dc-ind', teste: 'disc', g: 'DISC', i: '👤', t: 'Criar código individual', s: 'Para um cliente: cada campo explicado e o link pronto no WhatsApp' },
    { id: 'dc-estr', teste: 'disc', g: 'DISC', i: '📣', t: 'Criar código para estratégias', s: 'Um link para muitas pessoas: anúncio, post, bio, grupo ou live' },
    { id: 'dc-resultado', teste: 'disc', g: 'DISC', i: '📄', t: 'Resultado, Jornada e PDFs', s: 'A Jornada 12 Encontros e os PDFs do cliente e do terapeuta' },
    { id: 'dc-apres', teste: 'disc', g: 'DISC', i: '📊', t: 'Gerar a apresentação', s: 'A proposta de desenvolvimento a partir do perfil' },
    { id: 'mp-ind', teste: 'mpcc', g: 'MPCC', i: '👤', t: 'Criar código individual', s: 'Para um cliente: cada campo explicado e o link pronto no WhatsApp' },
    { id: 'mp-estr', teste: 'mpcc', g: 'MPCC', i: '📣', t: 'Criar código para estratégias', s: 'Um link para muitas pessoas: anúncio, post, bio, grupo ou live' },
    { id: 'mp-resultado', teste: 'mpcc', g: 'MPCC', i: '📄', t: 'Resultado, Jornada e PDFs', s: 'A Jornada 12 Encontros e os PDFs do cliente e do terapeuta' },
    { id: 'mp-apres', teste: 'mpcc', g: 'MPCC', i: '📊', t: 'Gerar a apresentação', s: 'O plano de acompanhamento a partir do resultado' },
    { id: 'ma-ind', teste: '@mapas', g: 'Mapas (Vida, Procrastinação, Profissional, Autoestima e Dinheiro)', i: '👤', t: 'Criar código individual', s: 'O código do acompanhamento: o reteste pelo mesmo link' },
    { id: 'ma-estr', teste: '@mapas', g: 'Mapas (Vida, Procrastinação, Profissional, Autoestima e Dinheiro)', i: '📣', t: 'Criar código para estratégias', s: 'Um link para muitas pessoas: anúncio, post, bio, grupo ou live' },
    { id: 'ma-resultado', teste: '@mapas', g: 'Mapas (Vida, Procrastinação, Profissional, Autoestima e Dinheiro)', i: '📍', t: 'Ler o resultado e o roteiro', s: 'Áreas mais altas, foco, sessão por sessão, reteste e os PDFs do cliente e do terapeuta' },
    { id: 'ma-plano', teste: '@mapas', g: 'Mapas (Vida, Procrastinação, Profissional, Autoestima e Dinheiro)', i: '📝', t: 'Plano de Ressignificação', s: 'Criar, preencher, salvar, gerar o PDF e enviar ao cliente' },
    { id: 'fm-ind', teste: 'familia', g: 'Raízes em Família', i: '👤', t: 'Criar código individual', s: 'O link de uma família, com o QR code e o WhatsApp' },
    { id: 'fm-estr', teste: 'familia', g: 'Raízes em Família', i: '📣', t: 'Criar código para estratégias', s: 'Um link para muitas famílias: palestra, QR code, post ou anúncio' },
    { id: 'fm-resultado', teste: 'familia', g: 'Raízes em Família', i: '📄', t: 'Resultado, Jornada e PDFs', s: 'A Jornada 12 Encontros e os PDFs do cliente e do terapeuta' },
    { id: 'fm-apres', teste: 'familia', g: 'Raízes em Família', i: '📊', t: 'Gerar a apresentação', s: 'As sessões e os bônus a partir do resultado da família' },
    { id: 'historico', g: 'Anúncios: acompanhar e medir', i: '📈', t: 'Histórico de campanha', s: 'Quem chegou pelo link, até onde foi e como chamar para terminar' },
    { id: 'pixel', g: 'Anúncios: acompanhar e medir', i: '🎯', t: 'Pixel do Meta', s: 'Medir o anúncio no seu Gerenciador de Anúncios' }
  ];

  /* ---------- peças da tela ---------- */
  var raiz, foco, seta, card, menu, botao;
  var SETA_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M17 4h14v20h9L24 44 8 24h9z" fill="#FFC93C" stroke="#152D2E" stroke-width="3" stroke-linejoin="round"/></svg>';

  function montar() {
    botao = document.createElement('button');
    botao.id = 'guia-abrir'; botao.type = 'button'; botao.innerHTML = '🧭 Orientação guiada';
    botao.addEventListener('click', function () {
      if (apresentacaoAberta()) iniciar('apresform');
      else if (SO_PACIENTE || TC_ETAPAS.concat(AN_ETAPAS, MA_ETAPAS).some(telaAtiva)) iniciar(tourPaciente());      // nas telas do Traços, da Ansiedade e dos Mapas só existe o roteiro do paciente
      else abrirMenu(semPaciente() ? 'terapeuta' : undefined);
    });
    document.body.appendChild(botao);

    raiz = document.createElement('div'); raiz.id = 'guia-raiz'; raiz.hidden = true;
    foco = document.createElement('div'); foco.id = 'guia-foco';
    seta = document.createElement('div'); seta.id = 'guia-seta'; seta.innerHTML = SETA_SVG;
    card = document.createElement('div'); card.id = 'guia-card'; card.className = 'baixo'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite');
    raiz.appendChild(foco); raiz.appendChild(seta); raiz.appendChild(card);
    document.body.appendChild(raiz);

    menu = document.createElement('div'); menu.id = 'guia-menu'; menu.setAttribute('role', 'dialog');
    var mw = document.createElement('div'); mw.id = 'guia-menu-raiz'; mw.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none';
    mw.hidden = true; mw.appendChild(menu); document.body.appendChild(mw);
    menu.addEventListener('click', function (e) {
      var op = e.target.closest && e.target.closest('.guia-op');
      if (op) { if (op.dataset.tour === '@terapeuta') desenharMenu('terapeuta'); else iniciar(op.dataset.tour === 'paciente' ? tourPaciente() : op.dataset.tour); return; }
      if (e.target.closest && e.target.closest('.guia-volta')) { desenharMenu('raiz'); return; }
      if (e.target.closest && e.target.closest('.guia-x')) fecharMenu();
    });
    menu.style.display = 'none';

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (S.aberto) fecharMenu(); else if (S.tour) encerrar(); } });
    /* o toque no botão verde do WhatsApp conta como "mandei" */
    document.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      if (e.target.closest('.btn-zap')) { S.zap = true; guardar(); }
      if (e.target.closest('#btn-zap-resultado, #btn-zap-obrigada, #tr-zap, #tf-zap, #te-zap, .an-zap, .ma-zap')) S.zap2 = true;          // paciente: enviou o resultado
      if (e.target.closest('#td-ir, #ts-ir, #ta-ir, #ak-ir, #mk-ir')) S.avisoChave = null;          // tocou em continuar: o aviso que vier agora é novo
    }, true);
    /* o botão da aba "Códigos de acesso" não tem id: marca para a seta achar */
    var ab = $('.abas button[data-aba="codigos"]'); if (ab) ab.id = 'aba-codigos-btn';
  }

  function desenharMenu(vista) {
    var terap = vista === 'terapeuta', lista = terap ? MENU.filter(function (m) { return !m.teste || (m.teste === '@mapas' ? paginaMapas() : paginaTem(m.teste)); }) : MENU_RAIZ;
    menu.innerHTML = '<div class="guia-topo"><h2>' + (terap ? 'Orientação para terapeutas' : 'Orientação guiada') + '</h2><button type="button" class="guia-x" aria-label="Fechar">×</button></div>' +
      '<p class="sub">' + (terap ? 'O que você quer aprender agora? Eu te mostro passo a passo, com uma seta.' : 'Para te orientar melhor: você é terapeuta ou paciente?') + '</p>' +
      lista.map(function (m, n) { return (terap && m.g && (n === 0 || lista[n - 1].g !== m.g) ? '<p class="guia-grupo">' + m.g + '</p>' : '') + '<button type="button" class="guia-op" data-tour="' + m.id + '"><span class="i">' + m.i + '</span><span><b>' + m.t + '</b><small>' + m.s + '</small></span></button>'; }).join('') +
      (terap ? '<button type="button" class="guia-btn fraco guia-volta">← Voltar</button>' : '');
  }
  function abrirMenu(vista) { desenharMenu(vista === 'terapeuta' ? 'terapeuta' : 'raiz'); S.aberto = true; $('#guia-menu-raiz').hidden = false; menu.style.display = 'block'; botao.classList.remove('ver'); raiz.hidden = true; }
  function fecharMenu() { S.aberto = false; $('#guia-menu-raiz').hidden = true; menu.style.display = 'none'; }

  function iniciar(tour) {
    fecharMenu(); botao.classList.remove('ver');
    S.tour = tour; S.ack = {}; S.zap = false; S.zap2 = false; S.semCodigo = undefined; S.ultimoId = null; S.auto = false; ultimoHTML = ''; guardar();
    var caixa = { codigo: '#caixa-codigo', whats: '#caixa-codigo', apres: '#caixa-codigo', 'tc-codigo': '#tc-caixa-codigo', 'an-codigo': '#an-caixa-codigo', 'ma-codigo': '#ma-caixa-codigo',
      'dc-codigo': '#dc-caixa-codigo', 'mp-codigo': '#mp-caixa-codigo', estrategia: '#caixa-codigo, #tc-caixa-codigo, #an-caixa-codigo, #dc-caixa-codigo, #mp-caixa-codigo, #ma-caixa-codigo, #fm-caixa-link' }[tour];
    var kk = /^(tv|tc|an|dc|mp|ma|fm)-(ind|estr)$/.exec(tour || ''); if (kk) caixa = idsK(kk[1]).caixa;
    if (caixa) $$(caixa).forEach(function (c) { c.innerHTML = ''; });      // cada roteiro de código começa pedindo um código novo
    raiz.hidden = false;
  }
  /* roteiro do paciente que abriu sozinho (link com &guia=paciente): o primeiro cartão oferece "Não preciso" */
  function iniciarSozinho(tour) { iniciar(tour); S.auto = true; S.autoId = null; }
  /* a pessoa mudou de teste no meio do caminho (ex.: digitou na capa um código do Traços): segue no roteiro do teste novo */
  function trocarPaciente(tour) { S.tour = tour; S.ack = {}; S.zap2 = false; S.ultimoId = null; S.auto = false; ultimoHTML = ''; guardar(); }
  function encerrar() { S.tour = null; S.ack = {}; S.auto = false; guardar(); raiz.hidden = true; if (SO_PACIENTE) guardaSessao('guia_pac_fechado', '1'); atualizarBotao(); }

  /* ---------- o passo da vez ---------- */
  function resolver(p) {
    if (!p) return null; var s = typeof p.alvo === 'function' ? p.alvo() : p.alvo;
    if (s && typeof s !== 'string') return s;                     // o passo já entregou o próprio elemento
    return s ? (p.dentro ? $f(s) : $(s)) : null;
  }
  function textoDe(p) { return typeof p.texto === 'function' ? p.texto() : p.texto; }

  function passoAtual() {
    var todos = montarPassos(S.tour).filter(function (p) { return !p.so || p.so(); });
    for (var i = 0; i < todos.length; i++) {
      var p = todos[i];
      if (S.ack[p.id]) continue;
      if (p.feito && p.feito()) { if (p.fixo) { S.ack[p.id] = true; guardar(); } continue; }      // passos "fixos" não voltam se a pessoa mudar de aba
      return { p: p, n: i + 1, total: todos.length };
    }
    return { p: null, n: todos.length, total: todos.length };
  }

  /* o primeiro cartão de um roteiro que abriu sozinho (some quando a pessoa passa para o próximo passo) */
  function primeiroAuto(info) {
    if (!S.auto || !info.p) return false;
    if (S.autoId === null) S.autoId = info.p.id;
    if (info.p.id !== S.autoId) { S.auto = false; return false; }
    return true;
  }

  function botoesHTML(info, auto) {
    var h = '';
    if (info.p) {
      if (info.p.manual) h += '<button type="button" class="guia-btn" data-g="proximo">' + (info.p.manualT || (info.p.centro ? 'Entendi' : 'Próximo')) + '</button>';
      (info.p.botoes || []).forEach(function (b, i) { h += '<button type="button" class="guia-btn sec" data-g="extra" data-i="' + i + '">' + b.t + '</button>'; });
      if (auto) h += '<button type="button" class="guia-btn sec" data-g="nao-preciso">Não preciso</button>';
      if (!SO_PACIENTE) h += '<button type="button" class="guia-btn fraco" data-g="menu">Outro assunto</button>';
    } else {
      var f = FIM[S.tour] || {};
      if (f.prox) h += '<button type="button" class="guia-btn" data-g="seguir">' + f.proxT + '</button>';
      if (!SO_PACIENTE) h += '<button type="button" class="guia-btn ' + (f.prox ? 'sec' : '') + '" data-g="menu">Voltar ao menu</button>';
      h += '<button type="button" class="guia-btn ' + (SO_PACIENTE ? '' : 'fraco') + '" data-g="fechar">Fechar</button>';
    }
    return h;
  }

  var ultimoHTML = '';
  function desenharCartao(info) {
    var topo = info.p ? 'Passo ' + info.n + ' de ' + info.total : 'Concluído';
    var txt = info.p ? textoDe(info.p) : (FIM[S.tour] || {}).t;
    if (info.p && info.p.exige && S.aviso === info.p.id && !info.p.exige()) txt += '<br><span class="guia-erro">⚠ ' + info.p.exigeMsg + '</span>';
    var auto = primeiroAuto(info);
    var html = '<div class="guia-topo"><span class="guia-passo">' + topo + '</span><button type="button" class="guia-x" data-g="fechar" aria-label="Fechar a orientação">×</button></div>' +
      '<p class="guia-txt">' + txt + '</p>' +
      (auto ? '<p class="guia-auto">A orientação abriu sozinha para te ajudar. Se não precisar, toque em <b>Não preciso</b>.</p>' : '') +
      '<div class="guia-acoes">' + botoesHTML(info, auto) + '</div>';
    if (html !== ultimoHTML) { card.innerHTML = html; ultimoHTML = html; }
  }

  function posicionar(el, centro, baixo) {
    if (!el || centro || !visivel(el)) { foco.className = 'sem'; seta.className = 'sem'; card.className = 'baixo'; return; }
    var r = rectDe(el), pad = 6, W = window.innerWidth, H = window.innerHeight;
    foco.className = '';
    foco.style.left = (r.left - pad) + 'px'; foco.style.top = (r.top - pad) + 'px';
    foco.style.width = (r.width + pad * 2) + 'px'; foco.style.height = (r.height + pad * 2) + 'px';
    var acima = !baixo && r.top - pad - 50 >= 8;
    seta.className = acima ? '' : 'sobe';
    seta.style.left = Math.max(6, Math.min(W - 52, r.left + r.width / 2 - 23)) + 'px';
    seta.style.top = (acima ? r.top - pad - 50 : r.bottom + pad + 4) + 'px';
    /* o cartão fica do lado oposto ao elemento, para nunca cobri-lo */
    card.className = (r.top + r.height / 2 > H * 0.55) ? 'cima' : 'baixo';
    /* cartão alto (ex.: com aviso) cobrindo o campo: rola a página só o necessário para o campo ficar livre */
    var agora = Date.now();
    if (agora - (S.ajuste || 0) > 350) {
      var cr = card.getBoundingClientRect(), dy = 0;
      if (card.className === 'baixo' && r.bottom + pad + 12 > cr.top) dy = r.bottom + pad + 16 - cr.top;
      else if (card.className === 'cima' && r.top - pad - 56 < cr.bottom) dy = -(cr.bottom + 60 - (r.top - pad));
      if (Math.abs(dy) > 4) { S.ajuste = agora; try { (el.ownerDocument.defaultView || window).scrollBy(0, dy); } catch (e) { /* sem rolagem */ } }
    }
  }

  function passarPara(el, id) {
    var agora = Date.now();
    var rr = el && rectDe(el), fora = rr && (rr.bottom < 60 || rr.top > window.innerHeight - 140);
    if (el && visivel(el) && (id !== S.ultimoId || (fora && agora - S.ultimoScroll > 1200))) {
      var dist = Math.abs(rr.top - window.innerHeight / 2);        // longe (página comprida): vai direto; perto: rola suave
      try { el.scrollIntoView({ block: 'center', behavior: (id !== S.ultimoId && dist < window.innerHeight * 1.5) ? 'smooth' : 'auto' }); } catch (e) { el.scrollIntoView(); }
      S.ultimoScroll = agora;
    }
    S.ultimoId = id;
  }

  /* páginas com conteúdo mais largo que a tela fazem o celular reduzir o zoom: o "fixo" passa a ser medido pela janela
     maior e sai da vista. Medimos a janela realmente visível e empurramos botão e cartão para dentro dela. */
  var vpAnt = '';
  function ajustarViewport() {
    var v = window.visualViewport; if (!v) return;
    var dy = Math.max(0, window.innerHeight - (v.offsetTop + v.height)), dt = Math.max(0, v.offsetTop), dx = Math.max(0, window.innerWidth - (v.offsetLeft + v.width));
    var cx = v.offsetLeft + v.width / 2, w = Math.min(520, v.width - 24);
    var chave = [dy, dt, dx, cx, w].map(Math.round).join('|'); if (chave === vpAnt) return; vpAnt = chave;
    var st = document.documentElement.style;
    st.setProperty('--guia-dy', Math.round(dy) + 'px'); st.setProperty('--guia-dt', Math.round(dt) + 'px'); st.setProperty('--guia-dx', Math.round(dx) + 'px');
    st.setProperty('--guia-cx', Math.round(cx) + 'px'); st.setProperty('--guia-w', Math.round(w) + 'px');
  }

  /* ---------- laço principal ---------- */
  var tNum = 0;
  function laco(ts) {
    requestAnimationFrame(laco);
    ajustarViewport();
    var fr = document.getElementById('ap-frame');
    /* o gerador de apresentação abriu sozinho (por qualquer caminho): oferece a orientação uma vez por abertura */
    if (fr && fr !== S.frameVisto && !S.aberto && paginaOk() && (!S.tour || /(^|-)apres$/.test(S.tour) || /-resultado$/.test(S.tour))) { S.frameVisto = fr; iniciar('apresform'); }
    if (S.tour === 'apresform' && !fr) { encerrar(); return; }
    /* link com &guia=paciente (campanha ou robô): começa sozinho assim que a primeira tela do teste aparece (uma vez por visita) */
    if (SO_PACIENTE && !S.autoPac && !S.tour && !S.aberto && paginaOk()) {
      S.t0 = S.t0 || Date.now();
      var espera = Date.now() - S.t0, outroTeste = Q.get('ct') || Q.get('an') || comMapa();
      var camp = paginaTravas() && window.CAMP && window.CAMP.ativo && telaAtiva('tela-camp');
      var tcCapa = paginaTem('tracos') && telaAtiva('tela-tc-capa') && espera > 1200;
      var anCapa = paginaTem('ansiedade') && telaAtiva('tela-an-capa') && espera > 1200;
      var maCapa = paginaMapas() && telaAtiva('tela-ma-capa') && espera > 1200;
      var normal = paginaTravas() && !outroTeste && telaAtiva('tela-capa') && window.T_A && espera > 6000;
      var qual = camp ? 'paciente-camp' : tcCapa ? 'paciente-tc' : anCapa ? 'paciente-an' : maCapa ? 'paciente-ma' : normal ? 'paciente' : null;
      if (qual) { S.autoPac = true; if (!guardaSessao('guia_pac_fechado')) iniciarSozinho(qual); }
    }
    /* roteiro do paciente e a pessoa foi parar nas telas de outro teste (o código era de outro teste): troca de roteiro */
    if (S.tour && PACIENTES.indexOf(S.tour) >= 0 && !telasDe(S.tour).some(telaAtiva)) {
      var certo = tourPaciente();
      if (certo !== S.tour && telasDe(certo).some(telaAtiva)) trocarPaciente(certo);
    }
    var naTela = telasDe(S.tour).some(telaAtiva);
    if (!S.tour) { atualizarBotao(); return; }
    if (!naTela) { raiz.hidden = true; return; }              // fez outra coisa: pausa
    raiz.hidden = false;
    if (ts - tNum < 120 && card.innerHTML) { posicionar(resolver(ultimoPasso), ultimoCentro, ultimoPasso && ultimoPasso.setaBaixo); return; }
    tNum = ts;
    var info = passoAtual();
    ultimoPasso = info.p; ultimoCentro = !info.p || !!info.p.centro;
    desenharCartao(info);
    var el = resolver(info.p);
    if (info.p && !ultimoCentro) passarPara(el, info.p.id);
    posicionar(el, ultimoCentro, info.p && info.p.setaBaixo);
  }
  var ultimoPasso = null, ultimoCentro = true;

  function atualizarBotao() {
    var ap = apresentacaoAberta();
    var capaOk = CAPAS.some(telaAtiva) && (!COM_CODIGO || COM_FLAG);                // código individual no endereço: sem botão na capa
    var deveVer = paginaOk() && !S.aberto && !S.tour && (SO_PACIENTE ? TELAS_PACIENTE.some(telaAtiva) : (ap || telaAtiva('tela-admin') || capaOk));
    botao.classList.toggle('ver', !!deveVer); botao.classList.toggle('topo', ap);
    var rot = ap ? '🧭 Orientar a apresentação' : '🧭 Orientação guiada';
    if (botao.textContent !== rot) botao.textContent = rot;
  }

  var pronto = function (fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); };
  pronto(function () {
    montar();
    card.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-g]'); if (!b) return;
      var g = b.dataset.g, info = S.tour ? passoAtual() : null;
      if (g === 'proximo' && info && info.p) {
        if (info.p.exige && !info.p.exige()) { S.aviso = info.p.id; ultimoHTML = ''; }            // obrigatório ainda não preenchido: não deixa passar
        else { S.ack[info.p.id] = true; S.aviso = null; guardar(); ultimoHTML = ''; }
      }
      else if (g === 'extra' && info && info.p) { var x = (info.p.botoes || [])[+b.dataset.i]; if (x) x.fn(); }
      else if (g === 'menu') { var eraPac = PACIENTES.indexOf(S.tour) >= 0; encerrar(); abrirMenu(eraPac && !semPaciente() ? undefined : 'terapeuta'); }
      else if (g === 'seguir') { iniciar((FIM[S.tour] || {}).prox); }
      else if (g === 'fechar') { encerrar(); }
      else if (g === 'nao-preciso') { encerrar(); guardaSessao('guia_pac_fechado', '1'); }      // não abre sozinha de novo nesta visita
    });
    /* depois de recarregar a página no meio de um roteiro, continua de onde estava */
    try { var salvo = JSON.parse(guardaSessao('guia_estado') || 'null'); if (salvo && salvo.tour && FIM[salvo.tour]) { S.tour = salvo.tour; S.ack = salvo.ack || {}; S.zap = !!salvo.zap; S.semCodigo = salvo.semCodigo; } } catch (e) { /* estado ilegível: ignora */ }
    requestAnimationFrame(laco);
  });
})();
