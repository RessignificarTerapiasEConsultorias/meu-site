/* ============================================================================
   MODO CAMPANHA (link de anúncio / link da estratégia) · todos os testes: Travas Mentais, Ansiedade, Traços de Caráter, MPCC, DISC
   e os 5 Mapas (Vida, Procrastinação, Profissional, Autoestima e Dinheiro). Liga sozinho quando o link traz um código marcado como
   campanha (travas_codigos.campanha: todo código de "mesmo código para várias pessoas" já nasce assim, para todas as terapeutas).
   Nos outros testes (link .../<pasta-do-teste>/?c=CÓDIGO, que chega aqui como ?an= ?ct= ?mp= ?dc= ?vi= ?pc= ?pf= ?ae= ?mf=) o caminho é o mesmo:
   página de chegada curta → nome e WhatsApp → perguntas → "Só mais um passo" (idade, e-mail...) → resultado (adaptador, mais abaixo).
   - página de chegada curta, que repete a promessa do anúncio, com um único botão
   - nome e sobrenome + WhatsApp logo no começo (quem parar no meio vira contato)
   - instruções em poucas linhas; cronômetro de 30 min e de 60 s continuam
   - perguntas sem número, com uma frase de incentivo a cada 5 (igual para todos: TX_INC em devolutiva-carater.js)
   - idade, gênero e "o que pesa" ficam para depois das perguntas
   - cada passo é registrado (campanha_evento) e aparece na aba "Histórico de campanha" da área
   Funciona com o resultado visível ou não (configuração do código).
   ============================================================================ */
(function(){
  const URL_BD = 'https://gobjhepmnijoceirwgow.supabase.co';
  const CHAVE_BD = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdvYmpoZXBtbmlqb2NlaXJ3Z293Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyODgyMDQsImV4cCI6MjEwNzg2NDIwNH0.XPGLdSyG9rwg4VD0hlVAFFWdNeiJom86CSsqnMtMgx4';
  const q = new URLSearchParams(location.search);
  /* cadastro leve (dados.cadastro_leve): nos mapas pede só nome e WhatsApp; e-mail e idade ficam de fora */
  const cadLeve = () => !!(window.__T && __T.dados && __T.dados.cadastro_leve);
  /* de onde veio o código: ?c= (Travas) ou o parâmetro de cada teste */
  const PARAMS = ['c', 'codigo', 'code', 'an', 'ct', 'mp', 'dc', 'vi', 'pc', 'pf', 'ae', 'mf'];
  const PAR = PARAMS.find(k => q.get(k)) || '';
  const COD = (PAR ? q.get(PAR) : '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 11);
  const PARAM_DE = { tracos:'ct', mpcc:'mp', disc:'dc', vida:'vi', procrastinacao:'pc', profissional:'pf', autoestima:'ae', dinheiro:'mf' };
  const H = document.documentElement;
  const CAMP = window.CAMP = { codigo:COD, ativo:false, info:null, sessao:null, maior:0, perfilFeito:false, comecou:false, concluiu:false };
  /* Pixel do Meta da terapeuta (travas_paginas.dados.pixel_meta; hoje só a Mônica).
     PageView em toda visita à página dela e, no link de campanha, os passos do funil:
     chegou → ViewContent · Começar → ComecouTeste · nome e WhatsApp → Lead · terminou → CompleteRegistration · WhatsApp no fim → Contact.
     Nenhum dado pessoal (nome, WhatsApp, respostas) vai para o Meta. */
  const PIX = window.PIX = { fila:[], pronto:false, desligado:false };
  /* os passos vão só para o pixel dela (trackSingle): o pixel da Ressignificar (px.js) não recebe os leads das campanhas das terapeutas */
  const SINGLE = { track:'trackSingle', trackCustom:'trackSingleCustom' };
  const pixEnviar = a => { if(SINGLE[a[0]] && PIX.id) window.fbq(SINGLE[a[0]], PIX.id, a[1], a[2] || {}); else window.fbq(a[0], a[1], a[2] || {}); };
  PIX.track = (tipo, nome, extra) => { if(PIX.desligado) return; if(PIX.pronto && window.fbq) pixEnviar([tipo, nome, extra]); else PIX.fila.push([tipo, nome, extra]); };
  (function esperarPagina(n){
    const T = window.__T;
    if(!T){ if(n < 160) setTimeout(() => esperarPagina(n + 1), 125); else { PIX.desligado = true; PIX.fila = []; } return; }
    const id = String((T.dados || {}).pixel_meta || '');
    if(!/^\d{10,20}$/.test(id)){ PIX.desligado = true; PIX.fila = []; return; }
    if(!window.fbq){
      const f = window.fbq = function(){ f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      if(!window._fbq) window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(s);
    }
    window.fbq('init', id); window.fbq('trackSingle', id, 'PageView');   // só no pixel dela (o da Ressignificar não carrega nas páginas de teste)
    PIX.id = id; PIX.pronto = true; PIX.fila.splice(0).forEach(pixEnviar);
    /* clique no WhatsApp DA TERAPEUTA (fora da área dela) → Contact no pixel dela, em qualquer teste da página.
       No link de campanha o próprio funil já registra (evento 'whatsapp'). "Enviar para o meu WhatsApp", do cliente, não conta. */
    const dono = String((T.dados || {}).whatsapp || '').replace(/\D/g, '').slice(-8);
    document.addEventListener('click', ev => {
      const a = ev.target && ev.target.closest && ev.target.closest('a[href*="wa.me/"], a[href*="api.whatsapp.com/"]');
      if(!a || !ev.isTrusted || CAMP.ativo || a.closest('#tela-admin, #tela-form, #tela-deck') || !a.getClientRects().length) return;
      const n = ((String(a.getAttribute('href') || '').match(/(?:wa\.me\/|phone=)(\d+)/) || [])[1] || '').slice(-8);
      if(dono ? n !== dono : !n) return;
      try{ if(window.fbq) window.fbq('trackSingle', id, 'Contact'); }catch(e){}
    }, true);
  })(0);
  const NOME_TESTE = { travas:'Teste de Travas Mentais', ansiedade:'Teste de Ansiedade', tracos:'Teste de Traços de Caráter', mpcc:'MPCC', disc:'DISC',
    vida:'Mapa da Vida', procrastinacao:'Mapa da Procrastinação', profissional:'Mapa Profissional', autoestima:'Mapa da Autoestima', dinheiro:'Mapa do Dinheiro' };
  const PIX_MAPA = { chegou:['track', 'ViewContent', ' (campanha)'], comecar:['trackCustom', 'ComecouTeste'],
    contato:['track', 'Lead', ''], concluiu:['track', 'CompleteRegistration', ''], whatsapp:['track', 'Contact'] };

  if(!COD) return;
  H.classList.add('camp-espera');
  const soltar = () => H.classList.remove('camp-espera');
  const seguranca = setTimeout(soltar, 8000);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  try{ const k = 'camp_sessao_' + COD; CAMP.sessao = localStorage.getItem(k); if(!CAMP.sessao){ CAMP.sessao = uuid(); localStorage.setItem(k, CAMP.sessao); } }catch(e){ CAMP.sessao = uuid(); }

  const rpc = (nome, corpo, manter) => fetch(URL_BD + '/rest/v1/rpc/' + nome, { method:'POST', keepalive:!!manter,
    headers:{ 'Content-Type':'application/json', apikey:CHAVE_BD, Authorization:'Bearer ' + CHAVE_BD }, body:JSON.stringify(corpo) });
  function evento(e, p, dados){
    if(!CAMP.ativo) return;
    try{ rpc('campanha_evento', { p_codigo:COD, p_sessao:CAMP.sessao, p_evento:e, p_pergunta:p || null, p_dados:dados || {} }, true).catch(() => {}); }catch(err){}
    try{ const m = PIX_MAPA[e]; if(m) PIX.track(m[0], m[1], m[2] == null ? undefined : { content_name:(NOME_TESTE[CAMP.teste] || NOME_TESTE.travas) + m[2] }); }catch(err){}
  }
  CAMP.evento = evento;
  function origem(){
    const u = (q.get('utm_source') || '').toLowerCase(), r = document.referrer || '';
    if(q.get('fbclid') || /facebook|instagram|meta|fb|ig/.test(u)) return /instagram|ig/.test(u) || /instagram/.test(r) ? 'Instagram (anúncio)' : 'Facebook/Instagram (anúncio)';
    if(u) return u.slice(0, 40);
    if(/instagram/.test(r)) return 'Instagram'; if(/facebook/.test(r)) return 'Facebook'; if(/google/.test(r)) return 'Google'; if(/whatsapp|wa\.me/.test(r)) return 'WhatsApp';
    return r ? (r.replace(/^https?:\/\//, '').split('/')[0]).slice(0, 40) : 'Direto';
  }

  /* 1) o código é de campanha? */
  rpc('travas_validar_codigo', { p_codigo:COD }).then(r => r.json()).then(r => {
    if(r && r.teste === 'familia' && (r.ok === true || r.valido === true)){ window.FM_LINK_VALIDO = r; return; }   // Raízes em Família: o módulo dele assume (e solta a tela)
    const teste = (r && r.teste) || 'travas';
    if(!r || !r.campanha || !(r.ok === true || r.valido === true) || !NOME_TESTE[teste]
       || (PARAM_DE[teste] && PAR !== PARAM_DE[teste])          // código de um teste aberto pelo link de outro: segue o caminho normal
       || (teste === 'tracos' && r.tipo === 'casal')){ clearTimeout(seguranca); soltar(); return; }
    CAMP.teste = teste;
    CAMP.info = { mostrar:r.mostrar_resultado !== false, urgencia:r.urgencia !== false, duracao:r.duracao_min || 30, compartilhado:r.compartilhado === true };
    CAMP.ativo = true; H.classList.add('modo-campanha');
    evento('chegou', null, { origem:origem(), referencia:(document.referrer || '').slice(0, 200), aparelho:matchMedia('(max-width: 820px)').matches ? 'celular' : 'computador' });
    if(teste === 'travas') esperarApp(montar); else esperarOutro(montarOutro);
  }).catch(() => { clearTimeout(seguranca); soltar(); });

  function esperarApp(fn){
    let n = 0; const t = setInterval(() => {
      n++;
      const pronto = typeof estado !== 'undefined' && typeof compIniciar === 'function' && typeof mostrarTela === 'function' && typeof desenharPergunta === 'function' && typeof finalizar === 'function' && document.getElementById('tela-orientacao');
      if(pronto){ clearInterval(t); try{ fn(); }catch(e){ console.log('campanha', e); soltar(); } }
      else if(n > 120){ clearInterval(t); H.classList.remove('modo-campanha'); CAMP.ativo = false; soltar(); }
    }, 100);
  }

  /* 2) telas */
  function dadosPagina(){
    const d = (window.__T && __T.dados) || {};
    const nome = (typeof CONFIG !== 'undefined' && CONFIG.terapeuta) || d.nome || '';
    const prim = (typeof PRIM_TER !== 'undefined' && PRIM_TER) || nome.split(' ')[0] || '';
    const foto = (document.getElementById('t-foto') || {}).src || d.foto_url || '';
    const a = typeof T_A !== 'undefined' ? T_A : ('a ' + prim);
    return { nome, prim, foto, a };
  }
  function montar(){
    const P = dadosPagina(), I = CAMP.info, A = P.a, Amai = A.charAt(0).toUpperCase() + A.slice(1);
    const fotoTag = P.foto ? `<img class="camp-foto" src="${esc(P.foto)}" alt="${esc(P.nome)}">` : '';
    document.getElementById('tela-orientacao').insertAdjacentHTML('beforebegin', `
<section class="tela" id="tela-camp"><div class="camp-lp">
  ${fotoTag}
  <span class="camp-selo">Teste gratuito · Travas mentais</span>
  <h1>Não é falta de força de vontade. <em>É uma trava mental.</em></h1>
  <p class="camp-sub">Você sabe o que precisa fazer e não faz? Cuida de todo mundo e se perde no caminho? Descubra quais das <b>10 travas mentais</b> estão mais ativas em você hoje.</p>
  <ul class="camp-chips"><li>100% gratuito</li><li>No celular, cerca de 7 minutos</li><li>Só ${esc(P.prim)} vê as suas respostas</li>${I.mostrar ? '<li>Você vê o seu mapa na hora</li>' : ''}</ul>
  <button type="button" class="btn btn-primario camp-btn" id="camp-comecar">Começar meu teste gratuito</button>
  <p class="camp-quem">${esc(Amai)} analisa o seu resultado pessoalmente e te mostra, em uma conversa online também gratuita, por onde começar.</p>
  <div class="camp-prova"><p>✔ Perguntas rápidas: você toca numa nota de 1 a 10.</p><p>✔ Não existe resposta certa ou errada.</p><p>✔ Pode fazer agora, no seu tempo, de onde estiver.</p></div>
</div></section>
<section class="tela" id="tela-camp-dados"><div class="camp-form">
  <button class="voltar" id="camp-voltar1" type="button">← Voltar</button>
  <h1>Antes de começar</h1>
  <p class="camp-sub">Para ${esc(A)} saber de quem é o resultado e te chamar para a conversa.</p>
  <div class="cartao">
    <div class="campo"><label for="camp-nome">Nome e sobrenome</label><input id="camp-nome" type="text" autocomplete="name" placeholder="Ex.: Ana Souza"></div>
    <div class="campo"><label for="camp-zap">WhatsApp com DDD</label><input id="camp-zap" type="tel" inputmode="tel" autocomplete="tel" placeholder="(00) 00000-0000"></div>
    <div class="camp-como"><b>Como responder</b><ul>
      <li>Pense em como você está <b>hoje</b>.</li>
      <li>Toque numa nota de <b>1</b> (não tem nada a ver comigo) a <b>10</b> (me descreve totalmente).</li>
      <li>Vá no primeiro impulso. Você tem ${I.duracao} minutos, mas a maioria termina em cerca de 7.</li></ul></div>
    <p class="camp-erro" id="camp-erro" role="alert"></p>
    <button class="btn btn-primario camp-btn" id="camp-ir" type="button">Começar as perguntas</button>
    <p class="camp-quem" style="text-align:center">Ao tocar em “Começar as perguntas”, você concorda que as suas respostas sejam enviadas para ${esc(A)}, que vai mantê-las em sigilo.</p>
  </div>
</div></section>
<section class="tela" id="tela-camp-perfil"><div class="camp-form">
  <h1>Pronto! Só mais um passo</h1>
  <p class="camp-sub">Para ${esc(A)} preparar a sua análise com mais cuidado.</p>
  <div class="cartao">
    <div class="campo"><label for="camp-idade">Sua idade</label><input id="camp-idade" type="number" inputmode="numeric" min="10" max="110" placeholder="Ex.: 34"></div>
    <div class="campo"><label for="camp-genero">Gênero</label><select id="camp-genero"><option value="">Escolha</option><option>Feminino</option><option>Masculino</option><option>Prefiro não informar</option></select></div>
    <div class="campo"><label for="camp-dor">O que mais tem pesado para você hoje? <span class="opc">(opcional)</span></label><textarea id="camp-dor" rows="3" placeholder="Escreva do seu jeito, em poucas palavras"></textarea></div>
    <div class="campo"><label for="camp-email">E-mail <span class="opc">(opcional)</span></label><input id="camp-email" type="email" inputmode="email" autocomplete="email" placeholder="voce@email.com"></div>
    <p class="camp-erro" id="camp-erro2" role="alert"></p>
    <button class="btn btn-primario camp-btn" id="camp-enviar" type="button">${I.mostrar ? 'Ver o meu resultado' : 'Enviar para ' + esc(A)}</button>
  </div>
</div></section>`);
    const bt = document.getElementById('bt-aviso'); if(bt) bt.textContent = 'Sem pressa: a maioria termina em cerca de 7 minutos.';
    if(typeof mascaraTelefone === 'function') mascaraTelefone(document.getElementById('camp-zap'));
    document.getElementById('camp-comecar').addEventListener('click', () => { evento('comecar'); mostrarTela('#tela-camp-dados'); setTimeout(() => document.getElementById('camp-nome').focus(), 150); });
    document.getElementById('camp-voltar1').addEventListener('click', () => mostrarTela('#tela-camp'));
    document.getElementById('camp-ir').addEventListener('click', entrar);
    document.getElementById('camp-enviar').addEventListener('click', enviarPerfil);
    embrulhar();
    clearTimeout(seguranca);
    mostrarTela('#tela-camp');
    H.classList.remove('camp-espera');
  }

  /* 3) nome + WhatsApp, abre a vaga (cronômetro de 30 min) e vai direto para as perguntas */
  async function entrar(){
    const b = document.getElementById('camp-ir'), erro = document.getElementById('camp-erro');
    const nome = document.getElementById('camp-nome').value.trim().replace(/\s+/g, ' '), zap = document.getElementById('camp-zap').value.trim();
    erro.textContent = '';
    if(nome.split(' ').length < 2 || nome.length < 5){ erro.textContent = 'Escreva o seu nome e sobrenome.'; return; }
    if(zap.replace(/\D/g, '').length < 10){ erro.textContent = 'Escreva o seu WhatsApp com DDD.'; return; }
    evento('contato', null, { nome, whatsapp:zap });
    b.disabled = true; b.textContent = 'Abrindo o teste...';
    estado.codigo = COD; estado.mostrarResultado = CAMP.info.mostrar; estado.urgencia = CAMP.info.urgencia;
    estado.urg = null; estado.acaoToken = null; estado.salvou = undefined; estado.acesso = null;
    let ac = CAMP.info.compartilhado ? await compIniciar(COD) : { ok:true };
    if(!ac.ok && /tempo/i.test(ac.msg || '')){   // voltou depois de o tempo acabar: abre uma vaga nova
      try{ localStorage.removeItem((typeof CHAVE_ACESSO !== 'undefined' ? CHAVE_ACESSO : '') + COD); }catch(e){}
      ac = await compIniciar(COD);
    }
    b.disabled = false; b.textContent = 'Começar as perguntas';
    if(!ac.ok){ erro.textContent = ac.msg || 'Não consegui abrir agora. Confira a internet e tente de novo.'; evento('erro', null, {}); return; }
    estado.nome = nome; estado.whatsapp = zap;
    const cn = document.getElementById('campo-nome'), cz = document.getElementById('campo-whats'), cc = document.getElementById('campo-consent');
    if(cn) cn.value = nome; if(cz) cz.value = zap; if(cc) cc.checked = true;
    estado.indice = 0; estado.inicio = Date.now(); estado.respostas = new Array(PERGUNTAS.length).fill(null);
    CAMP.comecou = true; CAMP.maior = 0;
    evento('perguntas');
    mostrarTela('#tela-teste'); desenharPergunta();
  }

  /* 4) as perguntas já aparecem sem número e com incentivo a cada 5 para todo mundo (TX_INC); aqui só se registra o avanço */
  function embrulhar(){
    const desenhar0 = window.desenharPergunta;
    window.desenharPergunta = function(){
      const r = desenhar0.apply(this, arguments);
      if(CAMP.ativo){
        const i = estado.indice;
        if(i > CAMP.maior){ CAMP.maior = i; evento('pergunta', i); }
      }
      return r;
    };
    const finalizar0 = window.finalizar;
    window.finalizar = async function(){
      if(!CAMP.ativo) return finalizar0.apply(this, arguments);
      if(!CAMP.perfilFeito){ evento('fim_perguntas', PERGUNTAS.length); mostrarTela('#tela-camp-perfil'); return; }
      const r = await finalizar0.apply(this, arguments);
      CAMP.concluiu = true;
      evento('concluiu', PERGUNTAS.length, { exibicao:estado.acesso ? estado.acesso.exibicao : COD });
      return r;
    };
    if(typeof window.compExpirou === 'function'){ const exp0 = window.compExpirou; window.compExpirou = function(){ evento('expirou', CAMP.maior); return exp0.apply(this, arguments); }; }
    /* cliques no WhatsApp depois do teste */
    document.addEventListener('click', ev => {
      const a = ev.target.closest && ev.target.closest('a[href*="wa.me"]'); if(!a || !ev.isTrusted || !CAMP.ativo || !a.getClientRects().length) return;
      const tela = a.closest('.tela'); if(tela && /tela-(obrigada|resultado)/.test(tela.id)) evento('whatsapp', PERGUNTAS.length);
    }, true);
    /* saiu da página (fechou, trocou de app) e voltou */
    let fora = false;
    const sair = () => { if(fora || !CAMP.ativo || CAMP.concluiu) return; fora = true; evento('saiu', CAMP.maior); };
    document.addEventListener('visibilitychange', () => { if(document.hidden) sair(); else if(fora){ fora = false; if(!CAMP.concluiu) evento('voltou', CAMP.maior); } });
    window.addEventListener('pagehide', sair);
  }
  function enviarPerfil(){
    const idade = document.getElementById('camp-idade').value.trim(), genero = document.getElementById('camp-genero').value, erro = document.getElementById('camp-erro2');
    erro.textContent = '';
    if(!(+idade >= 10 && +idade <= 110)){ erro.textContent = 'Escreva a sua idade.'; return; }
    if(!genero){ erro.textContent = 'Escolha uma opção de gênero.'; return; }
    estado.idade = idade; estado.genero = genero;
    estado.dor = document.getElementById('camp-dor').value.trim(); estado.email = document.getElementById('camp-email').value.trim();
    estado.profissao = estado.profissao || ''; estado.renda = estado.renda || ''; estado.motivo = estado.motivo || 'Anúncio (teste gratuito)'; estado.olhar = estado.olhar || '';
    CAMP.perfilFeito = true;
    window.finalizar();
  }
  /* ==========================================================================
     5) OS OUTROS TESTES no modo campanha (link da estratégia):
        Teste de Ansiedade, Traços de Caráter, MPCC, DISC e os 5 Mapas (Vida, Procrastinação, Profissional, Autoestima e Dinheiro).
     Cada teste usa as próprias telas e o próprio motor (devolutiva-*.js); aqui só mudam a entrada e o registro:
     página de chegada curta → nome e WhatsApp → vaga do link (30 min) → perguntas → "Só mais um passo" (idade, e-mail...) → resultado.
     No Teste de Ansiedade, o "Só mais um passo" fica na própria tela das perguntas abertas (naUltima).
     ========================================================================== */
  const vivo = f => { try{ return f(); }catch(e){ return undefined; } };
  const MAPA_IDS = ['vida', 'procrastinacao', 'profissional', 'autoestima', 'dinheiro'];
  const CAMPO = {
    idade:{ rot:'Sua idade', tipo:'number', modo:'numeric', ph:'Ex.: 34', ok:v => +v >= 10 && +v <= 110, erro:'Escreva a sua idade.' },
    profissao:{ rot:'Profissão', ph:'Ex.: professora, empresário, estudante', ok:v => v.length >= 2, erro:'Escreva a sua profissão.' },
    area:{ rot:'Área de atuação', ph:'Ex.: educação, saúde, comércio', ok:v => v.length >= 2, erro:'Escreva a sua área de atuação.' },
    cargo:{ rot:'Cargo ou função', ph:'Ex.: vendedora, gerente, analista', ok:v => v.length >= 2, erro:'Escreva o seu cargo ou função.' },
    empresa:{ rot:'Empresa', opc:true, ph:'Onde você trabalha', ok:() => true },
    email:{ rot:'E-mail', opc:true, tipo:'email', modo:'email', ph:'voce@email.com', ok:v => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), erro:'Confira o seu e-mail (ou deixe em branco).' }
  };
  const PROVA = ['Perguntas rápidas, uma por vez: é só tocar na resposta.', 'Não existe resposta certa ou errada.', 'Pode fazer agora, no seu tempo, de onde estiver.'];
  const NAO_DIAG = 'Autoconhecimento, não é diagnóstico.';
  /* cada teste: textos da chegada, como responder, onde está o progresso e como começar sem a tela de cadastro dele */
  function adaptador(teste){
    if(teste === 'ansiedade') return {
      nome:'Teste de Ansiedade', capa:'tela-an-capa', tela:'tela-an-teste',
      pronto:() => typeof anInit === 'function' && anInit.feito && typeof anComecar === 'function',
      selo:'Teste gratuito · Ansiedade', h1:'Não é só nervosismo. <em>É a sua ansiedade pedindo atenção.</em>',
      sub:'Aperto no peito, pensamento acelerado, sono que não descansa? Descubra como a ansiedade está aparecendo em você hoje, em <b>6 áreas</b>: intensidade, corpo, mente, sono, rotina e recursos emocionais.',
      min:7, prova:[PROVA[0], PROVA[1], 'Usa uma escala reconhecida (GAD-7). Não é diagnóstico.', PROVA[2]],
      como:'Primeiro, 7 perguntas sobre as <b>últimas 2 semanas</b>. Depois, notas de <b>1</b> (o lado tranquilo) a <b>10</b> (o lado de mais peso).',
      desenhar:'anDesenhar', finalizar:'anFinalizar', indice:() => an.indice, total:() => AN.TOTAL,
      perfil:['idade', 'email'], naUltima:true, cad:() => an.cad, guardar:() => anGuardar(),
      pularPara(){ an.indice = AN.TOTAL; mostrarTela('#tela-an-teste'); window.anDesenhar(); },
      iniciar(nome, zap){
        an.codigo = COD; an.mostrar = CAMP.info.mostrar; an.status = { aplicacoes:0, liberado:true, historico:[] };
        let prog = vivo(() => ler(anChave(COD), null)); if(!(prog && prog.cad && Array.isArray(prog.itens))) prog = null;
        an.cad = Object.assign({ email:'', idade:'', contato:false }, prog ? prog.cad : {}, { nome, whatsapp:zap });
        anComecar(prog);
      }
    };
    if(MAPA_IDS.indexOf(teste) > -1){
      const c = vivo(() => MA_TESTES[teste]) || {}, esc0 = (c.escala || ['', '']).map(t => esc(String(t).toLowerCase()));
      return {
        nome:c.NOME || 'Mapa', capa:'tela-ma-capa', tela:'tela-ma-teste',
        pronto:() => typeof maInit === 'function' && maInit.feito && typeof maComecar === 'function' && vivo(() => ma.teste === teste),
        selo:'Teste gratuito · ' + (c.NOME || 'Mapa'), h1:c.h1 || esc(c.NOME || ''), sub:esc(c.capa || ''), min:c.minutos || 7,
        prova:PROVA.concat([NAO_DIAG]),
        como:c.INTERESSES ? 'Notas de <b>0 a 10</b> e algumas perguntas de escolher uma opção.' : 'Para cada frase, toque numa nota de <b>0 a 10</b>: 0 é “' + esc0[0] + '” e 10 é “' + esc0[1] + '”.',
        desenhar:'maDesenhar', finalizar:'maFinalizar', indice:() => ma.indice, total:() => ma.passos.length,
        perfil:cadLeve() ? [] : ['idade', 'email'], cad:() => ma.cad, guardar:() => maGuardar(),
        iniciar(nome, zap){
          maUsar(teste); ma.codigo = COD; ma.mostrar = CAMP.info.mostrar; ma.status = { aplicacoes:0, liberado:true, historico:[] };
          let prog = vivo(() => ler(maChave(teste, COD), null)); if(!(prog && prog.cad && prog.listas)) prog = null;
          ma.cad = Object.assign({ email:'', idade:'', contato:false }, prog ? prog.cad : {}, { nome, whatsapp:zap });
          maComecar(prog);
        }
      };
    }
    if(teste === 'mpcc') return {
      nome:'MPCC', capa:'tela-mp-capa', tela:'tela-mp-teste', botao:'Começar minha avaliação gratuita',
      pronto:() => typeof mpInit === 'function' && mpInit.feito && typeof mpComecar === 'function',
      selo:'Avaliação gratuita · MPCC', h1:'Como você age, decide e se relaciona? <em>Descubra o seu perfil.</em>',
      sub:'O Mapa de Perfil Comportamental e Competências mostra o seu jeito de agir, de se comunicar e de tomar decisões, e as competências que você pode desenvolver.',
      min:7, prova:PROVA.concat([NAO_DIAG]),
      como:'Para cada afirmação, escolha de <b>1</b> (nunca me identifico) a <b>5</b> (sempre me identifico), pensando em como você <b>normalmente</b> age.',
      desenhar:'mpDesenhar', finalizar:'mpFinalizar', indice:() => mp.indice, total:() => MP_PERGUNTAS.length,
      perfil:['idade', 'profissao', 'area', 'email'], idadeNum:true, cad:() => mp.cad, guardar:() => mpGuardar(),
      iniciar(nome, zap){
        mp.codigo = COD; mp.mostrar = CAMP.info.mostrar;
        let prog = vivo(() => ler(mpChave(COD), null)); if(!(prog && prog.cad && Array.isArray(prog.resp))) prog = null;
        mp.cad = Object.assign({ email:'', idade:'', profissao:'', area:'', objetivo:'', expectativa:'', contato:false }, prog ? prog.cad : {}, { nome, whatsapp:zap });
        mpComecar(prog);
      }
    };
    if(teste === 'disc') return {
      nome:'DISC', capa:'tela-dc-capa', tela:'tela-dc-teste', botao:'Começar minha avaliação gratuita',
      pronto:() => typeof dcInit === 'function' && dcInit.feito && typeof dcComecar === 'function',
      selo:'Avaliação gratuita · DISC', h1:'Qual é o seu jeito de trabalhar? <em>Descubra o seu perfil DISC.</em>',
      sub:'Uma análise do seu comportamento no trabalho em 4 fatores: <b>Dominância, Influência, Estabilidade e Conformidade</b>. Não existe perfil melhor ou pior: cada um tem forças diferentes.',
      min:7, prova:['Blocos de 4 palavras, um por vez: é só tocar.', PROVA[1], PROVA[2]],
      como:'Em cada bloco de 4 palavras, marque a que <b>MAIS</b> e a que <b>MENOS</b> descreve você <b>no trabalho</b>.',
      desenhar:'dcDesenhar', finalizar:'dcFinalizar', indice:() => dc.indice, total:() => DISC.BLOCOS.length,
      perfil:['cargo', 'empresa', 'email'], cad:() => dc.cad, guardar:() => dcGuardar(),
      iniciar(nome, zap){
        dc.codigo = COD; dc.mostrar = CAMP.info.mostrar;
        let prog = vivo(() => ler(dcChave(COD), null)); if(!(prog && prog.cad && Array.isArray(prog.resp))) prog = null;
        dc.cad = Object.assign({ email:'', empresa:'', cargo:'', contato:false }, prog ? prog.cad : {}, { nome, whatsapp:zap });
        dcComecar(prog);
      }
    };
    if(teste === 'tracos') return {
      nome:'Teste de Traços de Caráter', capa:'tela-tc-capa', tela:'tela-tc-teste',
      pronto:() => typeof tcIniciarTeste === 'function' && typeof tcFinalizarIndividual === 'function' && !!document.getElementById('tela-tc-capa'),
      selo:'Teste gratuito · Traços de Caráter', h1:'O seu jeito de ser tem uma história. <em>Descubra os seus traços de caráter.</em>',
      sub:'Os traços de caráter mostram como o seu corpo e a sua mente aprenderam a se proteger, e onde estão os seus maiores talentos. Descubra qual dos <b>5 traços</b> é o mais forte em você.',
      min:7, prova:PROVA.concat([NAO_DIAG]),
      como:'Para cada afirmação, escolha de <b>“Nunca”</b> a <b>“Sempre”</b>, pensando em como você é e se sente no dia a dia.',
      desenhar:'tcDesenhar', finalizar:'tcFinalizarIndividual', indice:() => tc.indice, total:() => TC_PERGUNTAS.length,
      perfil:['email'], cad:() => tc.dados, guardar:() => {},
      iniciar(nome, zap){
        tc.codigo = COD; tc.tipo = 'individual'; tc.mostrar = CAMP.info.mostrar;
        tc.dados = { nome, whatsapp:zap, email:'', genero:'' };
        tcIniciarTeste(tcProgKey(COD, 'ind'), '', () => window.tcFinalizarIndividual());
      }
    };
    return null;
  }
  CAMP.adaptador = adaptador;
  /* espera o módulo do teste carregar; o adaptador é montado de novo no fim, já com os textos do teste */
  function esperarOutro(fn){
    const ad0 = adaptador(CAMP.teste);
    if(!ad0){ H.classList.remove('modo-campanha'); CAMP.ativo = false; clearTimeout(seguranca); soltar(); return; }
    let n = 0; const t = setInterval(() => {
      n++;
      const pronto = vivo(ad0.pronto) && typeof compIniciar === 'function' && typeof mostrarTela === 'function' && document.getElementById(ad0.capa);
      if(pronto){ clearInterval(t); try{ CAMP.ad = adaptador(CAMP.teste); fn(); }catch(e){ console.log('campanha', e); H.classList.remove('modo-campanha'); CAMP.ativo = false; soltar(); } }
      else if(n > 160){ clearInterval(t); H.classList.remove('modo-campanha'); CAMP.ativo = false; soltar(); }
    }, 100);
  }
  const campoHTML = (k, valor) => { const f = CAMPO[k];
    return `<div class="campo"><label for="camp-p-${k}">${f.rot}${f.opc ? ' <span class="opc">(opcional)</span>' : ''}</label><input id="camp-p-${k}" type="${f.tipo || 'text'}"${f.modo ? ' inputmode="' + f.modo + '"' : ''}${k === 'email' ? ' autocomplete="email"' : ''}${f.tipo === 'number' ? ' min="10" max="110"' : ''} placeholder="${esc(f.ph)}" value="${esc(valor == null ? '' : valor)}"></div>`; };
  function montarOutro(){
    const ad = CAMP.ad, P = dadosPagina(), I = CAMP.info, A = P.a, Amai = A.charAt(0).toUpperCase() + A.slice(1);
    const fotoTag = P.foto ? `<img class="camp-foto" src="${esc(P.foto)}" alt="${esc(P.nome)}">` : '';
    document.getElementById(ad.capa).insertAdjacentHTML('beforebegin', `
<section class="tela" id="tela-camp"><div class="camp-lp">
  ${fotoTag}
  <span class="camp-selo">${esc(ad.selo)}</span>
  <h1>${ad.h1}</h1>
  <p class="camp-sub">${ad.sub}</p>
  <ul class="camp-chips"><li>100% gratuito</li><li>No celular, cerca de ${ad.min} minutos</li><li>Só ${esc(P.prim)} vê as suas respostas</li>${I.mostrar ? '<li>Você vê o seu resultado na hora</li>' : ''}</ul>
  <button type="button" class="btn btn-primario camp-btn" id="camp-comecar">${esc(ad.botao || 'Começar meu teste gratuito')}</button>
  <p class="camp-quem">${esc(Amai)} analisa o seu resultado pessoalmente e te mostra por onde começar.</p>
  <div class="camp-prova">${ad.prova.map(t => '<p>✔ ' + esc(t) + '</p>').join('')}</div>
</div></section>
<section class="tela" id="tela-camp-dados"><div class="camp-form">
  <button class="voltar" id="camp-voltar1" type="button">← Voltar</button>
  <h1>Antes de começar</h1>
  <p class="camp-sub">Para ${esc(A)} saber de quem é o resultado e conversar com você.</p>
  <div class="cartao">
    <div class="campo"><label for="camp-nome">Nome e sobrenome</label><input id="camp-nome" type="text" autocomplete="name" placeholder="Ex.: Ana Souza"></div>
    <div class="campo"><label for="camp-zap">WhatsApp com DDD</label><input id="camp-zap" type="tel" inputmode="tel" autocomplete="tel" placeholder="(00) 00000-0000"></div>
    <div class="camp-como"><b>Como responder</b><ul>
      <li>${ad.como}</li>
      <li>Pense em como você está <b>hoje</b> e vá no primeiro impulso.</li>
      <li>Você tem ${I.duracao} minutos, mas a maioria termina em cerca de ${ad.min}.</li></ul></div>
    <p class="camp-erro" id="camp-erro" role="alert"></p>
    <button class="btn btn-primario camp-btn" id="camp-ir" type="button">Começar as perguntas</button>
    <p class="camp-quem" style="text-align:center">Ao tocar em “Começar as perguntas”, você concorda com os <a href="/politica-de-privacidade.html" target="_blank" rel="noopener">termos de privacidade</a> e que as suas respostas sejam enviadas para ${esc(A)}, que vai mantê-las em sigilo.</p>
  </div>
</div></section>
${ad.naUltima ? '' : `<section class="tela" id="tela-camp-perfil"><div class="camp-form">
  <button class="voltar" id="camp-voltar2" type="button">← Voltar</button>
  <h1>Pronto! Só mais um passo</h1>
  <p class="camp-sub">Para ${esc(A)} preparar a sua análise com mais cuidado.</p>
  <div class="cartao"><div id="camp-perfil-campos"></div>
    <p class="camp-erro" id="camp-erro2" role="alert"></p>
    <button class="btn btn-primario camp-btn" id="camp-enviar" type="button">${I.mostrar ? 'Ver o meu resultado' : 'Enviar para ' + esc(A)}</button>
  </div>
</div></section>`}`);
    const bt = document.getElementById('bt-aviso'); if(bt) bt.textContent = 'Sem pressa: a maioria termina em cerca de ' + ad.min + ' minutos.';
    if(typeof mascaraTelefone === 'function') mascaraTelefone(document.getElementById('camp-zap'));
    document.getElementById('camp-comecar').addEventListener('click', () => { evento('comecar'); mostrarTela('#tela-camp-dados'); setTimeout(() => document.getElementById('camp-nome').focus(), 150); });
    document.getElementById('camp-voltar1').addEventListener('click', () => mostrarTela('#tela-camp'));
    document.getElementById('camp-ir').addEventListener('click', entrarOutro);
    const env = document.getElementById('camp-enviar'), v2 = document.getElementById('camp-voltar2');
    if(v2) v2.addEventListener('click', () => mostrarTela('#' + ad.tela));
    if(env) env.addEventListener('click', () => { if(!lerPerfil('camp-erro2')) return; CAMP.perfilFeito = true; window[ad.finalizar](); });
    embrulharOutro();
    clearTimeout(seguranca);
    mostrarTela('#tela-camp');
    H.classList.remove('camp-espera');
  }
  /* nome + WhatsApp → abre a vaga do link (30 min) → perguntas. Se a pessoa já tinha começado neste aparelho, continua de onde parou. */
  async function entrarOutro(){
    const b = document.getElementById('camp-ir'), erro = document.getElementById('camp-erro');
    const nome = document.getElementById('camp-nome').value.trim().replace(/\s+/g, ' '), zap = document.getElementById('camp-zap').value.trim();
    erro.textContent = '';
    if(nome.split(' ').length < 2 || nome.length < 5){ erro.textContent = 'Escreva o seu nome e sobrenome.'; return; }
    if(zap.replace(/\D/g, '').length < 10){ erro.textContent = 'Escreva o seu WhatsApp com DDD.'; return; }
    evento('contato', null, { nome, whatsapp:zap });
    b.disabled = true; b.textContent = 'Abrindo o teste...';
    try{ if(window.CO) CO.testeAtual = CAMP.teste; }catch(e){}
    let ac = CAMP.info.compartilhado ? await compIniciar(COD) : { ok:true };
    if(!ac.ok && /tempo/i.test(ac.msg || '')){   // voltou depois de o tempo acabar: abre uma vaga nova
      try{ localStorage.removeItem((typeof CHAVE_ACESSO !== 'undefined' ? CHAVE_ACESSO : '') + COD); }catch(e){}
      ac = await compIniciar(COD);
    }
    b.disabled = false; b.textContent = 'Começar as perguntas';
    if(!ac.ok){ erro.textContent = ac.msg || 'Não consegui abrir agora. Confira a internet e tente de novo.'; evento('erro', null, {}); return; }
    CAMP.comecou = true; CAMP.maior = 0; CAMP.fimAvisado = false; CAMP.perfilFeito = false;
    evento('perguntas');
    CAMP.ad.iniciar(nome, zap);
  }
  /* lê e confere os campos do "Só mais um passo"; grava no cadastro do teste */
  function lerPerfil(idErro){
    const ad = CAMP.ad, cad = ad.cad(), erro = document.getElementById(idErro);
    if(erro) erro.textContent = '';
    for(const k of ad.perfil){
      const el = document.getElementById('camp-p-' + k); if(!el) continue;
      const v = el.value.trim().replace(/\s+/g, ' ');
      if(!CAMPO[k].ok(v)){ if(erro) erro.textContent = CAMPO[k].erro; el.focus(); return false; }
      if(cad) cad[k] = k === 'idade' && ad.idadeNum ? parseInt(v, 10) : v;
    }
    vivo(ad.guardar);
    return true;
  }
  function embrulharOutro(){
    const ad = CAMP.ad, A = dadosPagina().a, tot = () => vivo(ad.total) || 0;
    /* avanço nas perguntas (e, na Ansiedade, os campos do último passo junto das perguntas abertas) */
    const desenhar0 = window[ad.desenhar];
    window[ad.desenhar] = function(){
      const r = desenhar0.apply(this, arguments);
      if(!CAMP.ativo) return r;
      const i = vivo(ad.indice);
      if(i > CAMP.maior && i < tot()){ CAMP.maior = i; evento('pergunta', i); }
      if(ad.naUltima && i >= tot()) ultimaTela(ad, A);
      return r;
    };
    /* antes de enviar: o "Só mais um passo"; depois de enviar: registra que terminou */
    const fin0 = window[ad.finalizar];
    window[ad.finalizar] = async function(){
      if(!CAMP.ativo) return fin0.apply(this, arguments);
      if(ad.naUltima){
        if(document.getElementById('camp-p-' + ad.perfil[0])){ if(!lerPerfil('camp-erro-p')) return; }
        else if(!(+vivo(() => ad.cad().idade) >= 10)){ if(ad.pularPara) ad.pularPara(); return; }
      } else if(!CAMP.perfilFeito && ad.perfil.length){
        if(!CAMP.fimAvisado){ CAMP.fimAvisado = true; CAMP.maior = Math.max(CAMP.maior, tot()); evento('fim_perguntas', tot()); }
        const cad = vivo(ad.cad) || {};
        document.getElementById('camp-perfil-campos').innerHTML = ad.perfil.map(k => campoHTML(k, cad[k])).join('');
        mostrarTela('#tela-camp-perfil'); window.scrollTo({ top:0, behavior:'auto' });
        return;
      }
      const exib = (typeof estado !== 'undefined' && estado.acesso) ? estado.acesso.exibicao : COD;
      CAMP.salvo = null;
      const r = await fin0.apply(this, arguments);
      if(CAMP.salvo && !CAMP.concluiu){ CAMP.concluiu = true; evento('concluiu', tot(), { exibicao:exib }); }
      return r;
    };
    const rpc0 = window.compRpc;
    if(typeof rpc0 === 'function'){
      const g = async function(nome, args){
        const r = await rpc0.apply(this, arguments);
        try{ if(/_salvar_resposta$/.test(nome) && nome !== 'travas_salvar_resposta' && r && r.ok === true) CAMP.salvo = r; }catch(e){}
        return r;
      };
      Object.keys(rpc0).forEach(k => { g[k] = rpc0[k]; }); window.compRpc = g;
    }
    if(typeof window.compExpirou === 'function'){ const exp0 = window.compExpirou; window.compExpirou = function(){ evento('expirou', CAMP.maior); return exp0.apply(this, arguments); }; Object.keys(exp0).forEach(k => { window.compExpirou[k] = exp0[k]; }); }
    /* clique (de verdade, num botão visível) no WhatsApp da terapeuta → Contact. "Enviar para o meu WhatsApp" não conta. */
    const dono = String((typeof CONFIG !== 'undefined' && CONFIG.whatsappNumero) || ((window.__T && __T.dados) || {}).whatsapp || '').replace(/\D/g, '').slice(-8);
    document.addEventListener('click', ev => {
      const a = ev.target.closest && ev.target.closest('a[href*="wa.me/"], a[href*="api.whatsapp.com/"]');
      if(!a || !ev.isTrusted || !CAMP.ativo || a.closest('#tela-admin') || !a.getClientRects().length) return;
      const n = ((String(a.getAttribute('href') || '').match(/(?:wa\.me\/|phone=)(\d+)/) || [])[1] || '').slice(-8);
      if(dono ? n === dono : !!n) evento('whatsapp', CAMP.maior);
    }, true);
    let fora = false;
    const sair = () => { if(fora || !CAMP.ativo || CAMP.concluiu) return; fora = true; evento('saiu', CAMP.maior); };
    document.addEventListener('visibilitychange', () => { if(document.hidden) sair(); else if(fora){ fora = false; if(!CAMP.concluiu) evento('voltou', CAMP.maior); } });
    window.addEventListener('pagehide', sair);
  }
  /* Teste de Ansiedade: na tela das perguntas abertas, a idade e o e-mail entram no topo */
  function ultimaTela(ad, A){
    if(!CAMP.fimAvisado){ CAMP.fimAvisado = true; CAMP.maior = Math.max(CAMP.maior, ad.total()); evento('fim_perguntas', ad.total()); }
    const box = document.getElementById('an-pergunta-box'); if(!box) return;
    const h = box.querySelector('.an-pergunta'), en = box.querySelector('.an-enunciado'), cad = vivo(ad.cad) || {};
    if(h) h.textContent = 'Pronto! Só mais um passo';
    if(en) en.textContent = 'Para ' + A + ' preparar a sua análise com mais cuidado. As três últimas perguntas são opcionais, mas ajudam muito.';
    (en || h).insertAdjacentHTML('afterend', ad.perfil.map(k => campoHTML(k, cad[k])).join('') + '<p class="camp-erro" id="camp-erro-p" role="alert"></p>');
    const guardarCad = () => { const c = vivo(ad.cad); if(!c) return; ad.perfil.forEach(k => { const el = document.getElementById('camp-p-' + k); if(el) c[k] = el.value.trim(); }); vivo(ad.guardar); };
    ad.perfil.forEach(k => document.getElementById('camp-p-' + k).addEventListener('input', guardarCad));
    const prox = document.getElementById('an-prox'); if(prox && !an.mostrar) prox.textContent = 'Enviar para ' + A;
  }
})();

/* ============================================================================
   ÁREA DA TERAPEUTA: aba "Histórico de campanha" (só aparece para quem tem link de campanha)
   ============================================================================ */
(function(){
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const hora = iso => iso ? new Date(iso).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '';
  const ROT = { chegou:'Chegou na página', comecar:'Tocou em “Começar”', contato:'Deixou nome e WhatsApp', perguntas:'Começou as perguntas', pergunta:'Respondeu até a pergunta',
    fim_perguntas:'Respondeu todas as perguntas', concluiu:'Enviou o teste', whatsapp:'Clicou no WhatsApp', saiu:'Saiu da página', voltou:'Voltou para a página', expirou:'O tempo de 30 min acabou', erro:'Erro ao abrir o teste' };
  let montado = false, dados = [], codigos = [], periodo = 'tudo', codSel = '';
  function vigiar(){
    const adm = document.getElementById('painel-admin');
    if(!adm || !('MutationObserver' in window)) return;
    const ver = () => { if(adm.classList.contains('ver') && !montado) montar(adm); };
    new MutationObserver(ver).observe(adm, { attributes:true, attributeFilter:['class'] }); ver();
  }
  async function montar(adm){
    if(typeof clienteMembros !== 'function') return;
    montado = true;
    const c = clienteMembros(), { data:sess } = await c.auth.getSession(); if(!sess || !sess.session){ montado = false; return; }
    const rc = await c.from('travas_codigos').select('codigo,cliente,criado_em,teste').eq('terapeuta_id', sess.session.user.id).eq('campanha', true).order('criado_em', { ascending:false });
    codigos = rc.data || []; if(!codigos.length) return;
    const ancora = (document.getElementById('alt-teste') || {}).closest ? document.getElementById('alt-teste').closest('.campo') : null;
    const box = document.createElement('details'); box.className = 'camp-hist'; box.id = 'camp-hist';
    box.innerHTML = '<summary>Histórico de campanha<small>Quem chegou pelo link do anúncio e até onde foi no teste</small></summary><div id="camp-hist-in"><p>Carregando...</p></div>';
    if(ancora) ancora.parentNode.insertBefore(box, ancora); else adm.insertBefore(box, adm.firstChild);
    box.addEventListener('toggle', () => { if(box.open) carregar(); });
  }
  async function carregar(){
    const c = clienteMembros();
    const r = await c.from('campanha_sessoes').select('*').order('chegou_em', { ascending:false }).limit(2000);
    dados = r.data || []; desenhar();
  }
  function filtrados(){
    const agora = Date.now(), lim = periodo === 'hoje' ? new Date(new Date().toDateString()).getTime() : periodo === '7' ? agora - 7 * 864e5 : 0;
    return dados.filter(s => (!codSel || s.codigo === codSel) && new Date(s.chegou_em).getTime() >= lim);
  }
  const testeDe = cod => ((codigos.find(x => x.codigo === cod) || {}).teste) || 'travas';
  const ehFam = cod => testeDe(cod) === 'familia';
  /* total de perguntas, marcos do funil e nome de cada teste com link de campanha */
  const INFO = { travas:{ total:50, marcos:[10, 25, 40], min:7, nome:'o Teste de Travas Mentais' }, familia:{ total:0, marcos:[10, 20, 30], min:8, nome:'' },
    ansiedade:{ total:37, marcos:[10, 20, 30], min:7, nome:'o Teste de Ansiedade' }, tracos:{ total:40, marcos:[10, 20, 30], min:7, nome:'o Teste de Traços de Caráter' },
    mpcc:{ total:40, marcos:[10, 20, 30], min:7, nome:'a avaliação MPCC' }, disc:{ total:24, marcos:[6, 12, 18], min:7, nome:'a avaliação DISC' },
    vida:{ total:29, marcos:[7, 15, 22], min:5, nome:'o Mapa da Vida' }, procrastinacao:{ total:46, marcos:[10, 25, 35], min:8, nome:'o Mapa da Procrastinação' },
    profissional:{ total:53, marcos:[10, 25, 40], min:10, nome:'o Mapa Profissional' }, autoestima:{ total:31, marcos:[8, 15, 24], min:6, nome:'o Mapa da Autoestima' },
    dinheiro:{ total:31, marcos:[8, 15, 24], min:6, nome:'o Mapa do Dinheiro' } };
  const infoDe = cod => INFO[testeDe(cod)] || INFO.travas;
  const nomeDe = cod => ehFam(cod) ? 'o ' + ((window.__T && __T.dados && __T.dados.familia && __T.dados.familia.nome) || 'Raízes em Família') : infoDe(cod).nome;
  function status(s){
    if(s.concluiu_em) return ['Terminou o teste', 'ok'];
    if(s.maior_pergunta > 0) return ['Parou depois de ' + s.maior_pergunta + (infoDe(s.codigo).total ? ' de ' + infoDe(s.codigo).total + ' perguntas' : ' perguntas'), 'meio'];
    if(s.perguntas_em) return ['Abriu as perguntas e não respondeu', 'meio'];
    if(s.contato_em) return ['Deixou contato e não começou', 'meio'];
    if(s.comecou_em) return ['Tocou em começar e saiu', 'fora'];
    return ['Saiu na página inicial', 'fora'];
  }
  function desenhar(){
    const el = document.getElementById('camp-hist-in'), L = filtrados(), n = L.length || 1;
    const cnt = f => L.filter(f).length;
    const umTeste = codSel ? testeDe(codSel) : (codigos.length > 0 && codigos.every(x => (x.teste || 'travas') === (codigos[0].teste || 'travas')) ? (codigos[0].teste || 'travas') : 'travas');
    const mc = (INFO[umTeste] || INFO.travas).marcos;
    const etapas = [['Chegaram pelo link', L.length], ['Tocaram em “Começar”', cnt(s => s.comecou_em)], ['Deixaram nome e WhatsApp', cnt(s => s.contato_em)],
      ...mc.map(m => ['Responderam ' + m + ' ou mais', cnt(s => s.maior_pergunta >= m)]),
      ['Terminaram o teste', cnt(s => s.concluiu_em)], ['Clicaram no WhatsApp no final', cnt(s => s.whatsapp_em)]];
    const link = cod => linkTeste(testeDe(cod), cod);
    const prim = typeof PRIM_TER !== 'undefined' ? PRIM_TER : '';
    el.innerHTML = `<div class="camp-filtros">
        ${codigos.length > 1 ? `<select id="camp-cod"><option value="">Todos os links</option>${codigos.map(x => `<option value="${esc(x.codigo)}"${x.codigo === codSel ? ' selected' : ''}>${esc(x.codigo)}${x.cliente ? ' · ' + esc(x.cliente) : ''}</option>`).join('')}</select>` : `<span style="font-size:14px;align-self:center">Link ${esc(codigos[0].codigo)}${codigos[0].cliente ? ' · ' + esc(codigos[0].cliente) : ''}</span>`}
        ${['hoje', '7', 'tudo'].map(p => `<button type="button" data-per="${p}" class="${periodo === p ? 'ativa' : ''}">${p === 'hoje' ? 'Hoje' : p === '7' ? '7 dias' : 'Tudo'}</button>`).join('')}
        <button type="button" id="camp-atu">Atualizar</button></div>
      <div class="camp-funil">${etapas.map(e => `<div class="camp-f"><span>${e[0]}</span><b>${e[1]} <small style="font-weight:500;color:#8A97A0">${Math.round(e[1] / n * 100)}%</small></b><span class="tr"><i style="width:${Math.round(e[1] / n * 100)}%"></i></span></div>`).join('')}</div>
      <p style="font-size:13px;color:#6B7486;margin:0 0 10px">O registro começou em ${dados.length ? hora(dados[dados.length - 1].chegou_em) : 'agora'}. Antes disso, o site não guardava esses passos.</p>
      <div class="camp-pess">${L.slice(0, 300).map(s => { const st = status(s), ev = Array.isArray(s.eventos) ? s.eventos : [];
        const resumo = []; let ultimaP = 0;
        ev.forEach(x => { if(x.e === 'pergunta'){ ultimaP = x.p; return; } if(ultimaP){ resumo.push({ e:'pergunta', p:ultimaP, em:x.em }); ultimaP = 0; } resumo.push(x); });
        if(ultimaP) resumo.push({ e:'pergunta', p:ultimaP });
        const msg = 'Oi, ' + String(s.nome || '').split(' ')[0] + '! Aqui é ' + (prim ? 'a ' + prim : '') + '. Vi que você começou ' + nomeDe(s.codigo) + ' e não chegou a terminar. Quer terminar agora? Leva cerca de ' + infoDe(s.codigo).min + ' minutos e eu analiso o seu resultado pessoalmente: ' + link(s.codigo);
        const zapN = window.ddiDigitos ? window.ddiDigitos(s.whatsapp) : (function(){ const z = String(s.whatsapp || '').replace(/\D/g, ''); return z.length === 10 || z.length === 11 ? '55' + z : z; })();
        return `<div class="camp-p"><div class="top"><span class="nm">${s.nome ? esc(s.nome) : 'Visitante sem contato'}</span><span class="st ${st[1]}">${esc(st[0])}</span></div>
          <div class="sub">${hora(s.chegou_em)} · ${esc(s.origem || 'origem desconhecida')}${s.aparelho ? ' · ' + esc(s.aparelho) : ''}${s.whatsapp ? ' · ' + esc(s.whatsapp) : ''}${s.exibicao ? ' · ' + esc(s.exibicao) : ''}</div>
          <details><summary>Linha do tempo</summary><ol>${resumo.map(x => `<li>${esc(ROT[x.e] || x.e)}${x.e === 'pergunta' || (x.e === 'saiu' && x.p) ? ' ' + (x.e === 'saiu' ? '(na pergunta ' + x.p + ')' : x.p) : ''}${x.em ? ' · ' + hora(x.em) : ''}</li>`).join('')}</ol></details>
          ${zapN && !s.concluiu_em ? `<div class="acoes"><a class="mini-btn" target="_blank" rel="noopener" href="https://wa.me/${zapN}?text=${encodeURIComponent(msg)}">Chamar para terminar</a></div>` : ''}</div>`; }).join('') || '<p>Ninguém chegou pelo link neste período.</p>'}</div>`;
    el.querySelectorAll('[data-per]').forEach(b => b.addEventListener('click', () => { periodo = b.dataset.per; desenhar(); }));
    const sc = document.getElementById('camp-cod'); if(sc) sc.addEventListener('change', () => { codSel = sc.value; desenhar(); });
    document.getElementById('camp-atu').addEventListener('click', carregar);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigiar); else vigiar();
})();
