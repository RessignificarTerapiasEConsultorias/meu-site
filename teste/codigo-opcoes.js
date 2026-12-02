/* ============================================================================
   OPÇÕES DO CÓDIGO IGUAIS EM TODAS AS ANÁLISES (o modelo é o formulário do teste principal da página)
   Área da terapeuta, em cada análise (Traços, MPCC, DISC, Ansiedade, os 5 Mapas e Raízes em Família):
     - Cronômetro de urgência de 60 segundos no final? (Sim, ligado / Não)
     - Como será o código? (Individual / Mesmo código: um link para várias pessoas)
       · Quantas pessoas podem usar o link? · Nome da campanha (opcional)
     - Quantos códigos gerar? (cada código vale para uma pessoa, uma vez só)
   As opções que cada análise já tinha (resultado visível, reaplicação, modalidade casal...) continuam.
   Quem responde pelo "mesmo código" ganha uma vaga numerada e 30 minutos (as mesmas funções do teste principal:
   compIniciar / travas_iniciar_acesso); a resposta vai gravada como CÓDIGO-N.
   O banco diz o que já aceita (rpc teste_recursos). Sem ela, "Mesmo código" e o cronômetro novo
   aparecem como "em breve" e nada quebra.
   ============================================================================ */
(function(){
  if(window.CO) return;
  const CO = window.CO = { rec:null, recP:null, cfg:{}, testeAtual:null };
  const $id = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  /* o que o banco aceitava antes da atualização (sem teste_recursos) */
  const PADRAO = { compartilhado:['travas', 'familia'], urgencia:['travas', 'tracos', 'mpcc', 'disc', 'ansiedade'] };
  const DICA_URG = 'O botão verde de WhatsApp pisca sempre, com ou sem o cronômetro. O que a pessoa fizer fica anotado na resposta dela.';
  const EM_BREVE_COMP = 'O mesmo código para várias pessoas chega a esta análise na próxima atualização do sistema. Por enquanto, use o código individual.';
  const EM_BREVE_URG = 'O cronômetro de 60 segundos chega a esta análise na próxima atualização do sistema.';

  /* ---------- o que o banco já aceita ---------- */
  CO.recursos = function(){
    if(CO.recP) return CO.recP;
    CO.recP = (async () => {
      try{
        const { data, error } = await clienteMembros().rpc('teste_recursos');
        if(!error && data && data.ok){ CO.rec = data; return data; }
      }catch(e){}
      CO.rec = PADRAO; setTimeout(() => { CO.recP = null; }, 60000);   // tenta de novo mais tarde
      return CO.rec;
    })();
    return CO.recP;
  };
  CO.aceita = (tipo, teste) => ((CO.rec || PADRAO)[tipo] || []).indexOf(teste) > -1;

  /* ---------- pedaços do formulário (os mesmos textos do teste principal) ---------- */
  function alternarHTML(p, nome, rot, ops){
    return `<label id="rot-${p}-alt-${nome}">${rot}</label><div class="alternar" id="${p}-alt-${nome}" role="radiogroup" aria-labelledby="rot-${p}-alt-${nome}">`
      + ops.map((o, i) => `<button type="button"${i === 0 ? ' class="ativa"' : ''} data-v="${o[0]}" role="radio" aria-checked="${i === 0}">${o[1]}<small>${o[2]}</small></button>`).join('') + '</div>';
  }
  const htmlUrg = p => `<div class="campo co-campo-urg">${alternarHTML(p, 'urg', 'Cronômetro de urgência de 60 segundos no final?',
      [['1', 'Sim, ligado', '60 s para falar no WhatsApp; depois, só notificação'], ['0', 'Não', 'o WhatsApp fica sempre disponível']])}<div class="dica">${DICA_URG}</div><div class="dica co-breve" hidden></div></div>`;
  function htmlModo(p, c){
    const nums = [1, 3, 5, 10, 20, 30, 50, 100, 200, 500];
    const opcoes = (c.semLimite ? '<option value="0" selected>Sem limite</option>' : '') + nums.map(n => `<option${!c.semLimite && n === 50 ? ' selected' : ''}>${n}</option>`).join('') + '<option value="x">Outro número…</option>';
    return `<div class="campo co-campo-modo">${alternarHTML(p, 'modo', 'Como será o código?', [['uni', 'Individual', 'um código por pessoa'], ['comp', 'Mesmo código', 'um link para várias pessoas (campanha)']])}<div class="dica co-breve" hidden></div></div>
      <div id="${p}-bloco-comp" class="co-bloco-comp" style="display:none">
        <div class="campo"><label for="${p}-comp-qtd">Quantas pessoas podem usar o link?</label>
          <select id="${p}-comp-qtd">${opcoes}</select>
          <input id="${p}-comp-qtd-outro" type="number" min="1" max="1000" placeholder="De 1 a 1000" style="display:none;margin-top:8px;max-width:180px">
          <div class="dica">${c.dicaComp || 'Cada pessoa que abrir o link e começar ocupa uma vaga e tem <b>30 minutos</b> para responder, com cronômetro na tela. Quando as vagas acabam, o link para de aceitar novas pessoas.'}</div></div>
        ${c.semNomeCampanha ? '' : `<div class="campo"><label for="${p}-comp-nome">Nome da campanha <span class="opc">(opcional)</span></label><input id="${p}-comp-nome" type="text" placeholder="Ex.: Reels de outubro">
          <div class="dica">Só você vê. Ajuda a lembrar de onde vieram as pessoas. Cada resposta aparece numerada (ex.: BV-34DT-1, BV-34DT-2).</div></div>`}
      </div>`;
  }
  const htmlQtd = (p, c) => `<div class="campo co-campo-qtd"><label for="${p}-cod-qtd">Quantos ${c.palavra || 'códigos'} gerar?</label>
      <select id="${p}-cod-qtd"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option><option>10</option></select>
      <div class="dica" id="${p}-dica-qtd">${c.dicaQtd || 'Cada código vale para uma pessoa, uma vez só.'}</div></div>`;
  function ligarAlternar(id, cb){
    document.querySelectorAll('#' + id + ' button').forEach(b => b.addEventListener('click', () => {
      if(b.disabled) return;
      document.querySelectorAll('#' + id + ' button').forEach(x => { const on = x === b; x.classList.toggle('ativa', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
      if(cb) cb(b.dataset.v);
    }));
  }
  function escolher(id, v){ const b = document.querySelector('#' + id + ' button[data-v="' + v + '"]'); if(b && !b.classList.contains('ativa')){ const d = b.disabled; b.disabled = false; b.click(); b.disabled = d; } }
  const campoDe = id => { const e = $id(id); return e ? e.closest('.campo') : null; };

  /* CO.montar({ p, btn, teste:()=>'mpcc', nome, zap, caixa, esconderNoComp:[ids], soIndividual:()=>bool, semLimite, semNomeCampanha, dicaComp, dicaQtd, palavra, padraoComp, rotuloComp })
     acrescenta, antes do botão de gerar, só o que falta naquele formulário */
  CO.montar = function(c){
    const p = c.p, btn = $id(c.btn); if(!btn || $id(p + '-alt-modo')) return;
    CO.cfg[p] = c;
    /* cronômetro de 60 s: cria (Mapas, Família) ou deixa o texto igual ao do teste principal (os que já tinham) */
    const urgAntigo = $id(p + '-alt-urg');
    if(!urgAntigo) btn.insertAdjacentHTML('beforebegin', htmlUrg(p));
    else {
      const campo = urgAntigo.closest('.campo'), rot = $id('rot-' + p + '-urg') || (campo && campo.querySelector('label'));
      if(rot) rot.textContent = 'Cronômetro de urgência de 60 segundos no final?';
      if(campo){ let d = campo.querySelector('.dica:not(.co-breve)'); if(!d){ d = document.createElement('div'); d.className = 'dica'; campo.appendChild(d); }
        d.textContent = DICA_URG + (c.dicaUrgExtra ? ' ' + c.dicaUrgExtra : '');
        if(!campo.querySelector('.co-breve')) campo.insertAdjacentHTML('beforeend', '<div class="dica co-breve" hidden></div>'); campo.classList.add('co-campo-urg'); }
    }
    btn.insertAdjacentHTML('beforebegin', htmlModo(p, c) + htmlQtd(p, c));
    /* a dica do WhatsApp, como no teste principal */
    const cz = campoDe(c.zap);
    if(cz && !cz.querySelector('.dica')) cz.insertAdjacentHTML('beforeend', '<div class="dica">Com o telefone, o botão já abre a conversa com o link e a mensagem prontos.</div>');
    if(!urgAntigo) ligarAlternar(p + '-alt-urg');
    ligarAlternar(p + '-alt-modo', () => CO.atualizar(p));
    $id(p + '-comp-qtd').addEventListener('change', e => { $id(p + '-comp-qtd-outro').style.display = e.target.value === 'x' ? '' : 'none'; });
    $id(p + '-cod-qtd').addEventListener('change', () => CO.atualizar(p));
    if(c.padraoComp) escolher(p + '-alt-modo', 'comp');
    CO.atualizar(p);
    CO.recursos().then(() => CO.aplicar(p));
  };
  /* liga/desliga o que o banco ainda não aceita para o teste escolhido */
  CO.aplicar = function(p){
    const c = CO.cfg[p]; if(!c || !$id(p + '-alt-modo')) return;
    const teste = c.teste(), okComp = CO.aceita('compartilhado', teste), okUrg = CO.aceita('urgencia', teste);
    const bComp = document.querySelector('#' + p + '-alt-modo button[data-v="comp"]'), breveM = document.querySelector('#' + p + '-alt-modo ~ .co-breve');
    if(!okComp) escolher(p + '-alt-modo', 'uni');
    bComp.disabled = !okComp; bComp.classList.toggle('co-indisp', !okComp);
    breveM.hidden = okComp; breveM.textContent = okComp ? '' : EM_BREVE_COMP;
    const grupo = $id(p + '-alt-urg'), bSim = grupo && grupo.querySelector('button[data-v="1"]'), breveU = grupo && grupo.closest('.campo').querySelector('.co-breve');
    if(bSim){
      if(!okUrg) escolher(p + '-alt-urg', '0');
      else if(bSim.disabled) escolher(p + '-alt-urg', '1');   // acabou de ser liberado: volta ao padrão do teste principal (ligado)
      bSim.disabled = !okUrg; bSim.classList.toggle('co-indisp', !okUrg);
      if(breveU){ breveU.hidden = okUrg; breveU.textContent = okUrg ? '' : EM_BREVE_URG; }
    }
    CO.atualizar(p);
  };
  /* mostra/esconde os campos conforme Individual x Mesmo código e a quantidade */
  CO.atualizar = function(p){
    const c = CO.cfg[p]; if(!c) return;
    const op = CO.ler(p), btn = $id(c.btn), comp = op.comp;
    $id(p + '-bloco-comp').style.display = comp ? '' : 'none';
    [c.nome, c.zap].concat(c.esconderNoComp || []).forEach(id => { const e = campoDe(id); if(e) e.style.display = comp ? 'none' : ''; });
    const cq = $id(p + '-cod-qtd').closest('.campo'); cq.style.display = comp ? 'none' : '';
    const varios = !comp && op.qtd > 1;
    [c.nome, c.zap].forEach(id => { const e = $id(id); if(e) e.disabled = varios; });
    $id(p + '-dica-qtd').textContent = varios ? 'Com mais de 1 código, o nome e o WhatsApp não são usados. Você copia cada link para enviar.' : (c.dicaQtd || 'Cada código vale para uma pessoa, uma vez só.');
    if(btn){
      if(comp){ if(!btn.dataset.coRot) btn.dataset.coRot = btn.textContent; btn.textContent = c.rotuloComp || 'Gerar código compartilhado'; }
      else if(btn.dataset.coRot){ btn.textContent = btn.dataset.coRot; delete btn.dataset.coRot; }
    }
    if(c.aoMudar) c.aoMudar(op);
    const caixa = $id(c.caixa); if(caixa && CO.cfg[p].ultimoModo !== undefined && CO.cfg[p].ultimoModo !== comp) caixa.innerHTML = '';
    CO.cfg[p].ultimoModo = comp;
  };
  /* rótulo do botão quando o próprio módulo troca o texto (ex.: Mapas trocam o nome do mapa) */
  CO.rotulo = function(p, texto){ const c = CO.cfg[p], b = c && $id(c.btn); if(!b) return false; if(CO.ler(p).comp){ b.dataset.coRot = texto; return true; } return false; };
  CO.ler = function(p){
    const ativo = id => { const b = document.querySelector('#' + id + ' button.ativa'); return b ? b.dataset.v : null; };
    const comp = ativo(p + '-alt-modo') === 'comp', sq = $id(p + '-comp-qtd');
    const usosMax = !sq ? 0 : sq.value === 'x' ? Math.floor(+$id(p + '-comp-qtd-outro').value) : +sq.value;
    const nc = $id(p + '-comp-nome');
    return { comp, usosMax, nomeCamp:nc ? nc.value.trim() : '', qtd:Math.max(1, +(($id(p + '-cod-qtd') || {}).value) || 1), urg:ativo(p + '-alt-urg') !== '0' };
  };

  /* ---------- gerar: o mesmo caminho para todas as análises ----------
     o = { p, teste, base:{...campos da linha}, nome, zap, mostrar, campoUrg:'urgencia', resumo, convite(primeiro, codigo), link(codigo), depois(), caixaVarios? } */
  CO.gerar = async function(o){
    const c = CO.cfg[o.p] || {}, op = CO.ler(o.p), b = $id(c.btn), caixa = $id(c.caixa);
    const erro = m => { if(caixa) caixa.innerHTML = '<div class="aviso ver">' + m + '</div>'; return null; };
    if(op.comp && !(op.usosMax >= 1 && op.usosMax <= 1000) && !(c.semLimite && op.usosMax === 0)) return erro('Escolha de 1 a 1000 pessoas.');
    const cli = clienteMembros(), { data:sess } = await cli.auth.getSession();
    if(!sess || !sess.session) return erro('A sua sessão expirou. Saia da área e entre de novo.');
    await CO.recursos();
    const uid = sess.session.user.id, qtd = op.comp ? 1 : op.qtd, rot = b ? b.textContent : '';
    const nome = op.comp ? (op.nomeCamp || (c.semNomeCampanha ? o.nome : '')) : (qtd === 1 ? o.nome : ''), zap = !op.comp && qtd === 1 ? o.zap : '';
    const campoUrg = o.campoUrg || 'urgencia', urg = op.urg && !o.semUrg && CO.aceita('urgencia', o.teste);
    if(b){ b.disabled = true; b.textContent = qtd > 1 ? 'Gerando ' + qtd + ' códigos...' : 'Gerando...'; }
    const gerados = []; let falha = null;
    for(let i = 0; i < qtd && !falha; i++){
      let codigo = novoCodigo();
      for(let t = 0; t < 6; t++){
        const linha = Object.assign({ terapeuta_id:uid, codigo, cliente:nome || null, whatsapp:zap || null }, o.base || {});
        if(campoUrg === 'urgencia' || CO.aceita('urgencia', o.teste)) linha[campoUrg] = urg;   // coluna nova só depois da atualização do banco
        if(op.comp){ linha.compartilhado = true; if(op.usosMax) linha.usos_max = op.usosMax; }
        const { error } = await cli.from('travas_codigos').insert(linha);
        if(!error){ gerados.push(codigo); break; }
        if(error.code === '23505' && t < 5){ codigo = novoCodigo(); continue; }
        falha = error; break;
      }
    }
    if(b){ b.disabled = false; b.textContent = rot; }
    if(!gerados.length) return erro(falha && falha.code === '23514' && op.comp ? EM_BREVE_COMP : 'Não consegui gerar o código agora. Saia da área, entre de novo e tente outra vez.');
    const r = { codigos:gerados, comp:op.comp, usosMax:op.usosMax, nome, zap, urg };
    if(o.mostrarCaixa !== false) CO.caixa(caixa, o, r);
    if(o.depois) o.depois(r);
    return r;
  };
  CO.textoVis = (o, urg) => [o.resumo, o.mostrar ? (o.quemVe || 'a pessoa') + ' vê o resultado no final' : 'só você vê o resultado', urg ? 'com cronômetro de 60 s' : 'sem cronômetro de 60 s'].filter(Boolean).join(' · ');
  CO.caixa = function(caixa, o, r){
    if(!caixa) return;
    const vis = CO.textoVis(o, r.urg), prim = s => String(s || '').trim().split(' ')[0];
    const botaoCopiar = (rot, txt, cls) => `<button type="button" class="btn ${cls || 'btn-contorno'}" data-co-copiar="${esc(txt)}" data-co-rot="${esc(rot)}">${rot}</button>`;
    let h;
    if(r.comp){
      const cod = r.codigos[0], link = o.link(cod), vagas = r.usosMax ? 'vale para ' + r.usosMax + ' ' + (r.usosMax === 1 ? 'pessoa' : 'pessoas') : 'sem limite de pessoas';
      h = `<div class="codigo-gerado"><div class="valor">${cod}</div><div class="para">${r.nome ? esc(r.nome) + ' · ' : ''}${vagas} · ${esc(vis)}</div></div>
        <div class="aviso ver" style="margin-top:12px">${o.avisoComp ? o.avisoComp.replace(/\{COD\}/g, cod) : 'Coloque <b>este link</b> no seu anúncio, post, grupo ou página. Cada pessoa que entrar ocupa uma vaga numerada (' + cod + '-1, ' + cod + '-2…) e tem 30 minutos para responder.'}</div>
        <div class="linha-item" style="margin-top:10px;cursor:default"><span class="esq"><span class="sub" style="white-space:normal;word-break:break-all">${esc(link)}</span></span></div>
        <a class="btn btn-zap" href="https://wa.me/?text=${encodeURIComponent(o.convite('', cod, true))}" target="_blank" rel="noopener"><span class="duas">Enviar o link pelo WhatsApp<small>você escolhe o contato ou o grupo na hora</small></span></a>
        ${botaoCopiar('Copiar o link', link, 'btn-argila')}${botaoCopiar('Copiar só o código', cod)}`;
    }else if(r.codigos.length === 1){
      const cod = r.codigos[0], p1 = prim(r.nome), destino = zapNumero(r.zap);
      h = `<div class="codigo-gerado"><div class="valor">${cod}</div><div class="para">${r.nome ? 'Para ' + esc(r.nome) + ' · ' : ''}${esc(vis)}</div></div>
        <a class="btn btn-zap" href="https://wa.me/${destino}?text=${encodeURIComponent(o.convite(p1, cod))}" target="_blank" rel="noopener"><span class="duas">${p1 ? 'Enviar o link para ' + esc(p1) : 'Enviar o link pelo WhatsApp'}<small>${destino ? 'abre a conversa com a mensagem pronta' : 'você escolhe o contato na hora'}</small></span></a>
        ${botaoCopiar('Copiar o link com o código', o.link(cod))}${botaoCopiar('Copiar só o código', cod)}`;
    }else{
      h = `<div class="codigo-gerado"><div class="para">${r.codigos.length} códigos gerados · ${esc(vis)}</div></div>
        <div class="lista-gerados">${r.codigos.map(cod => `<div class="linha-item" style="cursor:default"><span class="esq"><span class="nome">${cod}</span><span class="sub" style="word-break:break-all">${esc(o.link(cod))}</span></span>
          <button type="button" class="mini-btn" data-co-copiar="${esc(o.link(cod))}" data-co-rot="Copiar link">Copiar link</button></div>`).join('')}</div>
        ${botaoCopiar('Copiar todos os links', r.codigos.map(o.link).join('\n'))}`;
    }
    caixa.innerHTML = h;
    if(o.aposCaixa) o.aposCaixa(r);
  };
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-co-copiar]'); if(!b) return;
    try{ await navigator.clipboard.writeText(b.dataset.coCopiar); b.textContent = 'Copiado!'; }catch(err){ b.textContent = 'Não consegui copiar'; }
    setTimeout(() => { b.textContent = b.dataset.coRot; }, 1800);
  });

  /* ---------- lista de códigos criados: o mesmo selo do teste principal para o "mesmo código" ---------- */
  CO.linhaComp = (x, link, quando, tags) => `<div class="linha-item" style="flex-wrap:wrap;cursor:default"><span class="esq">
      <span class="nome" style="white-space:normal">${esc(x.codigo)}${x.cliente ? ' · ' + esc(x.cliente) : ''}<span class="tag-vis">mesmo código</span>${tags || ''}<span class="tag-vis">${x.mostrar_resultado === false ? 'só você vê' : 'pessoa vê'}</span></span>
      <span class="sub" style="white-space:normal">${x.usos || 0} de ${x.usos_max || '∞'} vagas usadas · criado em ${esc(quando ? quando(x.criado_em) : '')}</span></span>
      <span class="etiqueta ${x.usado ? 'usado' : 'livre'}">${x.usado ? 'esgotado' : 'ativo'}</span>
      <span style="display:flex;gap:8px;width:100%;margin-top:8px"><button type="button" class="mini-btn" data-co-copiar="${esc(link)}" data-co-rot="Copiar link">Copiar link</button>${x.usado ? '' : `<button type="button" class="mini-btn" data-co-fim="${esc(x.codigo)}">Encerrar link</button>`}</span></div>`;
  CO.COLUNAS_LISTA = ',compartilhado,usos,usos_max';   // colunas que já existem no banco
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-co-fim]'); if(!b) return;
    if(!confirm('Encerrar este link? Ninguém novo poderá entrar. Quem já entrou ainda pode terminar.')) return;
    b.disabled = true;
    try{ await clienteMembros().rpc('travas_encerrar_codigo', { p_codigo:b.dataset.coFim }); }catch(err){}
    b.textContent = 'Encerrado'; const l = b.closest('.linha-item'); if(l){ const et = l.querySelector('.etiqueta'); if(et){ et.className = 'etiqueta usado'; et.textContent = 'esgotado'; } }
  });

  /* ---------- quem responde pelo "mesmo código" ---------- */
  function pararBarra(){ try{ clearInterval(compTimer); estado.acesso = null; compBarra('#fim'); }catch(e){} }
  function embrulharEntrada(nome){
    const f = window[nome]; if(typeof f !== 'function' || f.__co) return false;
    const g = async function(codigo, r){
      try{
        codigo = String(codigo || '').toUpperCase();
        if(estado.acesso && estado.acesso.codigo !== codigo) pararBarra();
        if(r && r.compartilhado && !(estado.acesso && estado.acesso.codigo === codigo)){
          CO.testeAtual = r.teste || '';
          const ac = await compIniciar(codigo);
          if(!ac || !ac.ok){
            mostrarTela('#tela-capa'); avisar('#aviso-codigo', (ac && ac.msg) || 'Não consegui abrir agora. Confira a sua internet e tente de novo.'); return;
          }
        }
      }catch(e){}
      return f.apply(this, arguments);
    };
    g.__co = true; window[nome] = g; return true;
  }
  function embrulharRpc(){
    const r0 = window.compRpc; if(typeof r0 !== 'function' || r0.__co) return !!(r0 && r0.__co);
    const g = async function(nome, args){
      let acesso = null;
      try{
        if(/_salvar_resposta$/.test(nome) && nome !== 'travas_salvar_resposta' && args && args.p_dados && estado.acesso
           && String(args.p_dados.codigo || '').toUpperCase() === estado.acesso.codigo){
          acesso = estado.acesso;
          args = Object.assign({}, args, { p_dados:Object.assign({}, args.p_dados, { acesso_token:acesso.token }) });
        }
      }catch(e){}
      const r = await r0.call(this, nome, args);
      try{ if(acesso && r && r.ok === true){ pararBarra(); CO.testeAtual = null; } }catch(e){}
      return r;
    };
    Object.keys(r0).forEach(k => { g[k] = r0[k]; }); g.__co = true; window.compRpc = g; return true;
  }
  function embrulharExpirou(){
    const f = window.compExpirou; if(typeof f !== 'function' || f.__co) return !!(f && f.__co);
    const g = function(){
      const r = f.apply(this, arguments);
      try{ if(CO.testeAtual && CO.testeAtual !== 'travas'){ const a = $id('btn-zap-expirou'), prim = (typeof PRIM_TER !== 'undefined' && PRIM_TER) || '';
        if(a) a.href = 'https://wa.me/' + CONFIG.whatsappNumero + '?text=' + encodeURIComponent('Oi' + (prim ? ', ' + prim : '') + '! Abri o link que você me enviou, mas o meu tempo acabou antes de eu terminar. Você pode me enviar um novo link?'); } }catch(e){}
      return r;
    };
    g.__co = true; window.compExpirou = g; return true;
  }
  let voltas = 0;
  const vigiar = setInterval(() => {
    voltas++;
    if(typeof compIniciar !== 'function'){ if(voltas > 240) clearInterval(vigiar); return; }
    ['tcEntrar', 'mpEntrar', 'dcEntrar', 'anEntrar', 'maEntrar'].forEach(embrulharEntrada);
    const ok = embrulharRpc() & embrulharExpirou();
    if((ok && voltas > 40) || voltas > 240) clearInterval(vigiar);   // os módulos chegam antes do programa; mais uns segundos por garantia
  }, 250);
})();
