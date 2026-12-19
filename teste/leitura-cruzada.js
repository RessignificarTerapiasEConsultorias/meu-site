/* ============================================================================
   LEITURA CRUZADA DOS MAPAS · visão da pessoa e visão de quem atende (núcleo compartilhado dos 10 Mapas)
   - Pessoa (tela final + PDF da pessoa): 3 blocos abaixo do resultado
       1. "O que está por trás deste resultado": cruza as 2 ou 3 áreas que mais pesam com o que a pessoa quer resolver
          (e o quanto isso atrapalha); trata o contraste quando o foco escolhido pesa menos que outras áreas.
       2. "Como isso costuma aparecer no dia a dia": 3 pontos práticos.
       3. "Próximo passo": o Mapa mostra ONDE o peso aparece; a conversa mostra a raiz e organiza o acompanhamento.
          Logo abaixo, o botão do WhatsApp de quem é dono da página (mensagem com nome, áreas mais altas e foco).
   - Quem atende (painel + PDF de quem atende): leitura cruzada técnica, 3 perguntas para a 1ª sessão,
     pontos de atenção e cuidado, estrutura do acompanhamento (reaplicar na 6ª e na 12ª sessão) e o próximo Mapa.
   - Páginas de demonstração da Ressignificar (LC_DEMO): a tela da pessoa ganha um bloco recolhido com a prévia
     da visão de quem atende. Nas páginas das terapeutas clientes, a pessoa vê só a visão dela.
   Cada Mapa monta os dados com um adaptador (lcDe...) e chama lcPessoaHTML / lcProfissionalHTML / lcDemoHTML.
   Funções puras: não leem a rede. Não é diagnóstico.
   ============================================================================ */
const LC_DEMO = ['ana-demonstracao', 'mauricio'];          /* links demonstrativos/padrão da Ressignificar */
const LC_PLANOS = 'https://ressignificarterapiaseconsultorias.com/produtos/mapas/';
const lcEsc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
/* [19/12] idiomas da tela da pessoa (mapas-idioma.js): em português, tudo sai exatamente como antes */
const lcT = (s, v) => typeof maT === 'function' ? maT(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m) : s);
const lcLoc = () => typeof maLoc === 'function' ? maLoc() : 'pt-BR';
const lcOutro = () => typeof MA_LANG !== 'undefined' && MA_LANG !== 'pt-BR';
const lcJunta = (a, b) => b ? a + (typeof MA_LANG !== 'undefined' && MA_LANG === 'zh' ? '' : ' ') + b : a;
const lcNum = v => v == null || v === '' || isNaN(+v) ? '–' : (+v).toLocaleString(lcLoc(), { maximumFractionDigits:1 });
const lcDe10 = v => lcT('{n} de 10', { n:lcNum(v) });
const lcLista = l => { if(typeof maListaTxt === 'function') return maListaTxt(l); l = (l || []).filter(Boolean); return l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : (l[0] || ''); };
const lcMin = t => String(t || '').charAt(0).toLowerCase() + String(t || '').slice(1);
/* ?paciente=1 no link (ex.: Mapa enviado da página "mauricio" a um paciente particular): esconde a prévia de quem atende.
   Guardado na sessão porque a página pode trocar o endereço durante o Mapa. */
const LC_PACIENTE = (() => { let v = false;
  try{ v = new URLSearchParams(location.search).get('paciente') === '1'; }catch(e){}
  try{ if(v) sessionStorage.setItem('lc-paciente', '1'); else v = sessionStorage.getItem('lc-paciente') === '1'; }catch(e){}
  return v; })();
const lcEhDemo = () => !LC_PACIENTE && LC_DEMO.indexOf(String(typeof T_SLUG !== 'undefined' ? T_SLUG : (window.T_SLUG || '')).toLowerCase()) > -1;
/* nome de quem atende SEM artigo ("na conversa com Mauricio", "com Ana", "com Clínica Viver"): serve para qualquer nome */
const lcAp = () => (typeof T_PRIM !== 'undefined' && T_PRIM) || window.T_NOME || 'quem te atende';
const lcFaixaRot = { leve:'faixa tranquila', atencao:'em atenção', prioridade:'em prioridade' };
/* a faixa de cada Mapa no mesmo vocabulário: leve, atencao, prioridade */
const lcFaixa = f => ({ tranquilo:'leve', leve:'leve', baixo:'leve', atencao:'atencao', moderado:'atencao', medio:'atencao', prioridade:'prioridade', alto:'prioridade' }[f] || 'leve');
const lcFaixaNota = v => v >= 7 ? 'prioridade' : v >= 4 ? 'atencao' : 'leve';

/* ---------------------------------------------------------------------------
   TEXTOS POR MAPA E POR ÁREA
   dia: como costuma aparecer no dia a dia (1 frase) · quando: oração curta para a leitura cruzada ("Quando ..., ...")
   perg: pergunta aberta para a 1ª sessão
   --------------------------------------------------------------------------- */
const LC = {
  vida:{ artigo:'o', curto:'o Mapa da Vida', areas:{
    emocoes:{ dia:'Irritação, tristeza ou ansiedade aparecem mais do que você gostaria e mudam o rumo do seu dia.', quando:'as emoções estão à flor da pele', perg:'Quando as emoções sobem, em que momento do dia isso costuma acontecer e o que vem logo antes?' },
    autoestima:{ dia:'Você se cobra demais e deixa de se posicionar, mesmo quando sabe o que quer.', quando:'a autocrítica fala alto', perg:'Como você fala consigo quando algo não sai como esperava?' },
    amor:{ dia:'O relacionamento, ou a falta dele, ocupa a cabeça e consome uma energia que faz falta em outras áreas.', quando:'o relacionamento consome a tranquilidade', perg:'O que se repete nos seus relacionamentos que você gostaria que fosse diferente?' },
    familia:{ dia:'A convivência em casa pesa, com conflitos, cobranças ou limites difíceis de colocar.', quando:'o clima em casa pesa', perg:'Em casa, qual situação mais tem pesado e como você costuma reagir a ela?' },
    carreira:{ dia:'Você vai para o trabalho sem sentir que está no lugar certo, e a dúvida sobre o rumo volta com frequência.', quando:'o trabalho não parece o lugar certo', perg:'Se você pudesse mudar uma coisa no seu trabalho amanhã, o que seria?' },
    energia:{ dia:'A semana termina sem energia, mesmo depois de descansar, com a sensação de carregar peso demais sozinho(a).', quando:'o cansaço se acumula', perg:'O que mais tem tirado a sua energia e o que ainda devolve um pouco dela?' },
    foco:{ dia:'Coisas importantes ficam para depois, e muitos começos não chegam ao fim.', quando:'as pendências se acumulam', perg:'O que costuma acontecer logo antes de você adiar algo importante?' },
    dinheiro:{ dia:'Pensar em dinheiro traz ansiedade ou culpa, e cobrar, guardar ou organizar fica difícil.', quando:'o dinheiro preocupa', perg:'Quando você pensa em dinheiro, o que sente no corpo e qual pensamento vem primeiro?' },
    saude:{ dia:'Sono, alimentação ou corpo pedem atenção, e os hábitos que fazem bem não se sustentam.', quando:'sono, corpo e hábitos ficam sem cuidado', perg:'Como estão o seu sono, a sua alimentação e o seu corpo nas últimas semanas?' },
    relacoes:{ dia:'Dizer não custa caro, e às vezes bate a sensação de estar só, mesmo entre as pessoas.', quando:'fica difícil colocar limites', perg:'Em que situação recente você disse sim querendo dizer não?' },
    sentido:{ dia:'Os dias passam no automático, com uma sensação de vazio ou de não saber para onde está indo.', quando:'falta um porquê para os dias', perg:'O que hoje dá sentido aos seus dias, mesmo que pouco?' },
    perdas:{ dia:'Uma perda, separação ou mudança ainda pesa, e algo do passado interfere no presente.', quando:'uma perda ainda pede elaboração', perg:'Que perda ou mudança ainda pesa e como ela aparece no seu dia a dia hoje?' }
  }},
  procrastinacao:{ artigo:'o', curto:'o Mapa da Procrastinação', areas:{
    comportamentais:{ dia:'Tarefas importantes ficam para a última hora, mesmo sabendo do custo de adiar.', quando:'adiar já virou padrão', perg:'Qual tarefa você mais tem adiado e o que acontece quando pensa em começá-la?' },
    emocionais:{ dia:'Culpa, ansiedade ou desânimo aparecem antes e depois de adiar, e o ciclo se repete.', quando:'a culpa e a ansiedade acompanham as tarefas', perg:'O que você sente logo antes de adiar e logo depois?' },
    fisicos:{ dia:'O corpo cansa sem esforço, fica tenso ou dorme mal quando há algo pendente.', quando:'o corpo sente o peso das pendências', perg:'Onde o seu corpo sente quando há uma tarefa pendente?' },
    pensamentos:{ dia:'Frases como "preciso do clima certo" ou "se não for perfeito, nem começo" adiam o primeiro passo.', quando:'a cabeça exige condições perfeitas para começar', perg:'Que frase passa pela sua cabeça quando você decide deixar para depois?' },
    gatilhos:{ dia:'As tarefas em que você pode ser avaliado(a) ou criticado(a) são as que mais ficam para depois.', quando:'o medo de errar ou de ser julgado(a) pesa', perg:'Que tipo de tarefa você mais evita e o que teme que aconteça se fizer?' },
    ambiente:{ dia:'Distrações, celular por perto e um espaço desorganizado puxam a atenção para longe da tarefa.', quando:'o ambiente não favorece o foco', perg:'Como é o lugar onde você trabalha ou estuda e o que mais tira a sua atenção nele?' },
    habitos:{ dia:'Sem rotina nem metas claras, cada dia começa do zero e a energia vai para decidir o que fazer.', quando:'falta uma rotina que dê trilho ao dia', perg:'Como é um dia comum seu, do acordar até a primeira tarefa importante?' },
    decisao:{ dia:'Muitas tarefas ao mesmo tempo, sem saber por onde começar, e muitos começos sem fim.', quando:'falta clareza de prioridade', perg:'Se você só pudesse entregar uma coisa nesta semana, qual seria?' },
    recompensa:{ dia:'O celular e o que dá prazer imediato ganham da tarefa chata, e o tempo some.', quando:'a recompensa imediata ganha da tarefa', perg:'O que você costuma fazer no lugar da tarefa e o que isso te dá naquele momento?' }
  }},
  autoestima:{ artigo:'o', curto:'o Mapa da Autoestima', areas:{
    autovalor:{ dia:'Elogios não colam, e fica a sensação de valer menos do que as pessoas ao redor.', quando:'o próprio valor fica em dúvida', perg:'Quando foi a última vez que você reconheceu algo bom em si sem diminuir?' },
    autocritica:{ dia:'Um erro pequeno vira horas de cobrança interna e de remoer.', quando:'a autocrítica fala alto', perg:'Como você fala consigo quando erra? Falaria assim com alguém de quem gosta?' },
    comparacao:{ dia:'A comparação com os outros, inclusive nas redes, deixa a sensação de estar sempre para trás.', quando:'a comparação vira régua', perg:'Com quem você mais se compara e o que essa comparação te faz sentir?' },
    aprovacao:{ dia:'Você diz sim querendo dizer não e fica mal quando alguém se chateia.', quando:'a aprovação dos outros decide por você', perg:'Em que situação recente você deixou de dizer o que pensava para agradar?' },
    exposicao:{ dia:'Mostrar o seu trabalho, falar em público ou se posicionar fica para depois, e oportunidades passam.', quando:'o medo de se expor segura as oportunidades', perg:'O que você deixaria de evitar se tivesse certeza de que não seria julgado(a)?' },
    merecimento:{ dia:'Você aceita menos do que merece, cobra abaixo do justo e sente culpa quando cuida de si.', quando:'o próprio merecimento fica para depois', perg:'Em que área da sua vida você aceita menos do que merece hoje?' }
  }},
  dinheiro:{ artigo:'o', curto:'o Mapa do Dinheiro', areas:{
    crencas:{ dia:'Frases aprendidas sobre dinheiro, como "dinheiro é difícil" ou "não é para mim", guiam escolhas sem você perceber.', quando:'crenças antigas guiam as escolhas', perg:'Que frases sobre dinheiro você mais ouviu na infância?' },
    cobrar:{ dia:'Dizer o preço, cobrar quem deve ou subir o valor dá um aperto, e o desconto sai antes do pedido.', quando:'cobrar e receber custa caro', perg:'O que você sente na hora de dizer o seu preço?' },
    emocoes:{ dia:'Olhar o extrato traz ansiedade, gastar consigo traz culpa e o assunto chega a tirar o sono.', quando:'o dinheiro mexe com as emoções', perg:'O que acontece com você quando abre o extrato ou o aplicativo do banco?' },
    organizacao:{ dia:'Não fica claro quanto entra e quanto sai, as contas se misturam e falta reserva.', quando:'falta clareza do que entra e sai', perg:'Se eu perguntasse quanto você gastou no mês passado, o que você responderia?' },
    impulsos:{ dia:'Compras para aliviar emoções e dinheiro que some sem você perceber.', quando:'o impulso decide o gasto', perg:'Em que momentos a vontade de comprar aparece mais forte?' },
    familia:{ dia:'Você repete o jeito da família lidar com dinheiro ou se sente responsável por sustentar alguém.', quando:'a história da família pesa nas escolhas', perg:'O que você repete do jeito da sua família lidar com dinheiro?' }
  }},
  profissional:{ artigo:'o', curto:'o Mapa Profissional', areas:{
    exaustao:{ dia:'O dia de trabalho termina sem energia para mais nada, e as folgas não recuperam.', quando:'o cansaço não passa com o descanso', perg:'Quando foi a última vez que você descansou e voltou com energia?' },
    distanciamento:{ dia:'O trabalho perdeu o sentido: você faz o mínimo e evita o que antes não incomodava.', quando:'o trabalho perde o sentido', perg:'O que no seu trabalho já fez sentido e deixou de fazer?' },
    nao_render:{ dia:'Mesmo com esforço, fica a sensação de não dar conta e de não ser reconhecido(a).', quando:'o esforço não parece render', perg:'O que te faz sentir que não está dando conta?' }
  }},
  ansiedade:{ artigo:'o', curto:'o Teste de Ansiedade', areas:{
    intensidade:{ dia:'A ansiedade sobe rápido e parece difícil de controlar quando aparece.', quando:'a ansiedade sobe sem controle', perg:'Quando a ansiedade sobe, quanto tempo ela leva para baixar e o que ajuda?' },
    corpo:{ dia:'Aperto no peito, coração acelerado ou tensão no corpo aparecem em momentos comuns do dia.', quando:'o corpo fica em alerta', perg:'Onde a ansiedade aparece primeiro no seu corpo?' },
    mente:{ dia:'Pensamentos acelerados e preocupações que se repetem tomam o espaço da atenção.', quando:'a cabeça não desliga', perg:'Que preocupação mais volta à sua cabeça?' },
    sono:{ dia:'Você demora para dormir, acorda no meio da noite ou levanta sem descanso.', quando:'o sono não recupera', perg:'Como foram as suas noites na última semana?' },
    rotina:{ dia:'Você evita situações, adia compromissos ou muda planos por causa da ansiedade.', quando:'a rotina se organiza em volta da ansiedade', perg:'O que você deixou de fazer por causa da ansiedade?' },
    recursos:{ dia:'Faltam pausas, apoio e jeitos de se acalmar quando a ansiedade aparece.', quando:'faltam recursos para se acalmar', perg:'Com quem você conta quando a ansiedade aperta?' }
  }},
  mpcc:{ artigo:'o', curto:'o MPCC', areas:{
    autonomia:{ dia:'Você espera orientação ou aprovação antes de agir, mesmo quando já sabe o que fazer.', quando:'a iniciativa espera autorização', perg:'Em que situação você sabia o que fazer, mas esperou alguém decidir por você?' },
    comunicacao:{ dia:'Dizer o que pensa, pedir ou discordar fica para depois, e as conversas difíceis se acumulam.', quando:'as conversas difíceis ficam para depois', perg:'Que conversa você tem adiado e o que teme que aconteça nela?' },
    relacionamento:{ dia:'Trabalhar em grupo e dividir tarefas exige um esforço que cansa.', quando:'a cooperação custa caro', perg:'Como é para você trabalhar com pessoas que pensam diferente?' },
    decisao:{ dia:'Decisões ficam em aberto mais tempo do que deveriam, à espera de certeza.', quando:'as decisões esperam certeza', perg:'Que decisão está em aberto hoje e o que falta para você decidir?' },
    flexibilidade:{ dia:'Mudanças de plano tiram você do eixo e demoram a ser absorvidas.', quando:'as mudanças tiram do eixo', perg:'Como você reage quando um plano muda em cima da hora?' },
    organizacao:{ dia:'Prazos e prioridades escapam, e a sensação é de estar sempre correndo atrás.', quando:'os prazos escapam', perg:'Como você decide o que fazer primeiro no seu dia?' },
    autoconfianca:{ dia:'Você duvida da própria capacidade e evita assumir desafios maiores.', quando:'a confiança em si vacila', perg:'Que desafio você deixou passar por achar que não daria conta?' },
    regulacao:{ dia:'Em situações difíceis, a emoção toma a frente e demora a voltar ao equilíbrio.', quando:'a emoção toma a frente', perg:'Numa situação difícil recente, o que você sentiu e quanto tempo levou para voltar ao eixo?' }
  }},
  familia:{ artigo:'o', curto:'o Raízes em Família', areas:{
    cobranca:{ dia:'A cobrança sobre o seu filho, e sobre você, aparece mais do que o reconhecimento do que já foi feito.', quando:'a cobrança fala alto em casa', perg:'Como você reage quando o seu filho erra ou tira uma nota baixa?' },
    explosao:{ dia:'A paciência acaba rápido, e as explosões deixam culpa e distância depois.', quando:'a paciência está curta', perg:'O que costuma acontecer logo antes de você perder a paciência?' },
    distancia:{ dia:'A correria deixa pouco tempo de presença de verdade com o seu filho.', quando:'falta tempo de presença', perg:'Quando foi o último momento em que vocês ficaram juntos sem pressa?' },
    controle:{ dia:'Fica difícil deixar o seu filho tentar e errar sozinho, e você acaba fazendo por ele.', quando:'o controle não deixa o filho tentar', perg:'O que você tem medo que aconteça se deixar o seu filho fazer sozinho?' },
    esgotamento:{ dia:'Você cuida de todo mundo e sobra pouco para você, com um cansaço que não passa.', quando:'quem cuida está esgotado(a)', perg:'Quem cuida de você hoje?' },
    aprendizagem:{ dia:'A leitura, a compreensão ou o estudo pedem mais esforço do que o esperado para a idade.', quando:'a aprendizagem pede mais esforço', perg:'O que a escola tem dito sobre a aprendizagem do seu filho?' },
    rotina:{ dia:'A rotina de estudo vira uma negociação diária, sem começo, meio e fim claros.', quando:'a rotina de estudo não tem trilho', perg:'Como é o momento do estudo na sua casa hoje?' },
    emocoes:{ dia:'O erro, as provas ou as frustrações mexem muito com o seu filho.', quando:'o erro pesa no seu filho', perg:'Como o seu filho reage quando erra ou quando algo não sai como ele queria?' },
    telas:{ dia:'Telas ocupam boa parte do tempo, e as amizades e o brincar ficam em segundo plano.', quando:'as telas ocupam o espaço do brincar', perg:'Como são os combinados de tela na sua casa e como eles têm funcionado?' }
  }}
};

/* ---------------------------------------------------------------------------
   ADAPTADORES: cada Mapa vira { mapa, nomeMapa, pessoa, areas:[{id,nome,nota 0-10,faixa,dia,quando,perg}] (da que mais pesa para a que menos pesa),
   foco, impacto, cuidado:[{nivel,texto}], reaplicar, proximo:[...], extra... }
   --------------------------------------------------------------------------- */
function lcArea(mapa, a){
  const t = (LC[mapa] && LC[mapa].areas[a.id]) || {};
  return { id:a.id, nome:lcT(a.nome), nota:+a.nota || 0, rot:a.rot, faixa:a.faixa ? lcFaixa(a.faixa) : lcFaixaNota(+a.nota || 0), dia:lcT(t.dia || ''), quando:lcT(t.quando || ''), perg:t.perg || '' };
}
const lcOrdena = l => l.slice().sort((a, b) => b.nota - a.nota);
/* Mapas de devolutiva-mapas.js (Vida, Procrastinação, Profissional, Autoestima, Dinheiro) */
function lcDeMapa(cfg, calc, pessoa, extra){
  const id = cfg.id, areas = lcOrdena((calc.areas || []).map(a => lcArea(id, a)));
  const d = { mapa:id, nomeMapa:cfg.NOME, pessoa, areas, impacto:calc.impacto != null ? +calc.impacto : null, cuidado:[], proximo:[], extra:extra || {} };
  d.reaplicar = 'Reaplicar o ' + cfg.NOME + ' na 6ª e na 12ª sessão, pelo mesmo link (o acompanhamento libera a nova aplicação), e comparar o antes e o agora área por área.';
  if(id === 'vida'){
    const f = areas.find(a => a.id === calc.foco);
    d.foco = f || (calc.foco_nome ? { id:calc.foco, nome:lcT(calc.foco_nome), nota:null } : null);
    const cu = calc.cuidado || {};
    if(cu.pensamentos) d.cuidado.push({ nivel:'prioridade', texto:'PRIORIDADE: respondeu SIM para pensamentos de não querer mais viver ou de se machucar nas últimas duas semanas. Contato no mesmo dia, avaliar a segurança, reforçar o CVV (188) e a rede de apoio e encaminhar para avaliação psiquiátrica. As sessões seguem junto com esse cuidado, nunca no lugar dele.' });
    if(cu.substancias) d.cuidado.push({ nivel:'atencao', texto:'Uso de álcool, remédios ou outras substâncias saindo do controle: considerar encaminhamento médico e incluir a rede de apoio antes de metas de mudança.' });
    if(cu.tratamento) d.cuidado.push({ nivel:'info', texto:'Em tratamento médico ou psiquiátrico: trabalhar em articulação com o profissional que acompanha e não orientar sobre medicação.' });
    const v = k => (areas.find(a => a.id === k) || {}).nota || 0;
    if(v('perdas') >= 4) d.cuidado.push({ nivel:'atencao', texto:'Perdas e transições ' + lcFaixaRot[lcFaixaNota(v('perdas'))] + ' (' + lcNum(v('perdas')) + '): investigar luto ou mudança recente antes de propor metas.' });
    if(v('sentido') >= 7) d.cuidado.push({ nivel:'atencao', texto:'Sentido de vida em prioridade (' + lcNum(v('sentido')) + '): vazio e falta de direção pedem atenção ao humor e à desesperança; se persistir, recomendar avaliação médica.' });
    if(v('emocoes') >= 7) d.cuidado.push({ nivel:'atencao', texto:'Emoções em prioridade (' + lcNum(v('emocoes')) + '): vale aplicar o Teste de Ansiedade para acompanhar a intensidade a cada 15 dias.' });
    /* próximo Mapa: o do foco escolhido (se tiver um) e o da área que mais pesa */
    const mapaDe = k => ((calc.areas || []).find(a => a.id === k) || {}).mapa;
    const ehMapa = m => m && /^(Mapa|Teste|Perfil|Raízes)/.test(m) && !/Plano/.test(m);
    if(calc.foco && ehMapa(mapaDe(calc.foco))) d.proximo.push(mapaDe(calc.foco) + ', para aprofundar o que a pessoa quer resolver agora (' + (d.foco ? d.foco.nome : '') + ')');
    const alta = areas.find(a => a.id !== calc.foco && a.faixa !== 'leve' && ehMapa(mapaDe(a.id)));
    if(alta) d.proximo.push(mapaDe(alta.id) + ', para a área medida mais alta com Mapa próprio (' + alta.nome + ', ' + lcNum(alta.nota) + ')');
    if(!d.proximo.length && (calc.recomendados || []).length) d.proximo.push(calc.recomendados[0]);
  }
  if(id === 'procrastinacao'){
    d.perfis = (calc.perfis || []).map(p => p.nome);
    const v = k => (areas.find(a => a.id === k) || {}).nota || 0;
    if(v('emocionais') >= 7 || v('fisicos') >= 7) d.proximo.push('Teste de Ansiedade, porque as emoções e o corpo pesam junto com o adiamento');
    if(v('gatilhos') >= 4 || v('pensamentos') >= 4) d.proximo.push('Mapa da Autoestima, para o medo de errar e o perfeccionismo que aparecem por trás do adiamento');
    d.proximo.push('Mapa da Vida, para ver em que áreas da vida o adiamento mais pesa');
  }
  if(id === 'autoestima'){
    const v = k => (areas.find(a => a.id === k) || {}).nota || 0;
    if(v('merecimento') >= 4) d.proximo.push('Mapa do Dinheiro, porque o merecimento costuma aparecer na hora de cobrar e de receber');
    d.proximo.push('Mapa do Caráter, para entender a raiz da autocrítica e da necessidade de aprovação');
  }
  if(id === 'dinheiro'){
    const v = k => (areas.find(a => a.id === k) || {}).nota || 0;
    if(v('cobrar') >= 4 || v('crencas') >= 4) d.proximo.push('Mapa da Autoestima, porque cobrar o justo passa pelo merecimento');
    if(v('emocoes') >= 7) d.proximo.push('Teste de Ansiedade, porque o dinheiro mexe muito com as emoções');
    d.proximo.push('Mapa do Caráter, para a raiz das crenças e da história da família com o dinheiro');
  }
  if(id === 'profissional'){
    const t3 = (calc.top3 && calc.top3.length ? calc.top3 : (calc.interesses || []).slice().sort((a, b) => b.nota - a.nota).slice(0, 3));
    d.interesses = t3.map(a => a.nome);
    d.decisao = calc.decisao && calc.decisao.nome;
    const ex = (areas.find(a => a.id === 'exaustao') || {}).nota || 0;
    if(ex >= 7) d.cuidado.push({ nivel:'atencao', texto:'Exaustão em prioridade (' + lcNum(ex) + '): sinais de esgotamento que pedem avaliação médica, para cuidar do corpo junto com as sessões. Antes de qualquer meta de carreira, o descanso entra no plano.' });
    d.proximo.push('Mapa da Vida, para ver como o trabalho conversa com as outras áreas');
    d.proximo.push('DISC · Análise Comportamental, para o jeito de agir na equipe e na liderança');
  }
  return d;
}
/* Teste de Ansiedade: áreas de 0 a 100 (vão para 0 a 10), GAD-7 e as respostas abertas */
function lcDeAnsiedade(calc, pessoa, dados, AREAS){
  const areas = lcOrdena((AREAS || []).map(a => lcArea('ansiedade', { id:a.k, nome:a.nome, nota:(+calc.areas[a.k] || 0) / 10 })));
  const d = { mapa:'ansiedade', nomeMapa:'Teste de Ansiedade', pessoa, areas, impacto:null, cuidado:[], proximo:[] };
  d.gad = { total:calc.gad_total, classe:calc.gad_classe };
  d.reaplicar = 'Reaplicar o Teste de Ansiedade a cada 15 dias e, no mínimo, na 6ª e na 12ª sessão, pelo mesmo link, comparando o GAD-7 e as 6 áreas.';
  if(calc.gad_classe === 'grave') d.cuidado.push({ nivel:'prioridade', texto:'GAD-7 na faixa mais alta (' + calc.gad_total + ' de 21): recomendar avaliação médica ou psiquiátrica e checar segurança e rede de apoio já na 1ª sessão. As sessões seguem junto com esse cuidado.' });
  else if(calc.gad_classe === 'moderada') d.cuidado.push({ nivel:'atencao', texto:'GAD-7 em ' + calc.gad_total + ' de 21 (sinais que pedem cuidado): se não diminuir nas primeiras semanas, recomendar também avaliação médica.' });
  if((+calc.areas.corpo || 0) >= 60) d.cuidado.push({ nivel:'atencao', texto:'Corpo com peso alto (' + calc.areas.corpo + '): palpitação ou aperto no peito merecem avaliação médica.' });
  if((+calc.areas.sono || 0) >= 60) d.cuidado.push({ nivel:'atencao', texto:'Sono com peso alto (' + calc.areas.sono + '): se o sono ruim durar semanas, recomendar avaliação médica.' });
  const ab = (dados && dados.abertas) || {};
  if(String(ab.ajuda || '').trim()) d.recurso = String(ab.ajuda).trim();
  d.proximo.push('Mapa da Vida, para ver em que áreas a ansiedade mais pesa');
  if(((areas.find(a => a.id === 'rotina') || {}).nota || 0) >= 6) d.proximo.push('Mapa da Procrastinação, porque a ansiedade já mexe com a rotina e com o que fica para depois');
  d.proximo.push('Mapa do Caráter, para a raiz do jeito de se proteger');
  return d;
}
/* MPCC: 8 dimensões de 1 a 5, quanto maior, mais recurso. O "peso" é o quanto falta desenvolver */
function lcDeMpcc(calc, pessoa){
  const dims = calc.dims || [];
  const areas = lcOrdena(dims.map(x => { const id = (typeof MP_DIM !== 'undefined' && MP_DIM[x.i] && MP_DIM[x.i].id) || String(x.i);
    const falta = Math.max(0, Math.min(10, (5 - (+x.media || 0)) / 4 * 10));
    return Object.assign(lcArea('mpcc', { id, nome:x.nome, nota:falta, faixa:(+x.media || 0) < 3 ? 'prioridade' : (+x.media || 0) < 4 ? 'atencao' : 'leve' }), { media:+x.media || 0 }); }));
  const d = { mapa:'mpcc', nomeMapa:'MPCC · Mapa de Perfil Comportamental e Competências', pessoa, areas, impacto:null, cuidado:[], proximo:[], recurso:true };
  d.fortes = (calc.topo || []).map(x => x.nome + ' (' + lcNum(x.media) + ')');
  d.reaplicar = 'Reaplicar o MPCC na 6ª e na 12ª sessão (novo código) e comparar as 8 dimensões, principalmente as que estavam em desenvolvimento.';
  const reg = areas.find(a => a.id === 'regulacao');
  if(reg && reg.media < 3) d.cuidado.push({ nivel:'atencao', texto:'Regulação emocional abaixo de 3: antes das metas de desempenho, investigar o que tem tirado a pessoa do equilíbrio e, se houver sofrimento intenso, encaminhar.' });
  d.proximo.push('DISC · Análise Comportamental, para o jeito de agir no trabalho');
  d.proximo.push('Mapa Profissional, para interesses e energia no trabalho');
  return d;
}
/* DISC: o peso é o quanto a pessoa se ajusta no trabalho (diferença entre o Adaptado e o Natural) */
const LC_DISC_DIA = {
  D:{ sobe:'Você se cobra decidir rápido e tomar a frente, mesmo quando preferiria ponderar.', desce:'Você segura a vontade de decidir e de liderar, para não parecer impositivo(a).' },
  I:{ sobe:'Você se esforça para ser mais comunicativo(a) e animado(a) do que sente vontade.', desce:'Você contém o seu lado comunicativo e expansivo para caber no ambiente.' },
  S:{ sobe:'Você se obriga a manter a calma e a constância, mesmo quando queria mudar o ritmo.', desce:'Você acelera e aceita mudanças o tempo todo, quando, por natureza, prefere estabilidade.' },
  C:{ sobe:'Você se cobra precisão e regras acima do seu jeito natural.', desce:'Você deixa o detalhe e o cuidado com a qualidade de lado para dar conta do ritmo.' }
};
function lcDeDisc(calc, pessoa){
  const F = (typeof DISC !== 'undefined' && DISC.FATORES) || {}, ORD = ['D', 'I', 'S', 'C'], nm = f => (F[f] && F[f].nome) || f;
  const ad = calc.adaptado || {}, na = calc.natural || {};
  const areas = lcOrdena(ORD.map(f => { const dif = (+ad[f] || 0) - (+na[f] || 0);
    return { id:f, nome:nm(f), nota:Math.min(10, Math.abs(dif) / 5), faixa:Math.abs(dif) >= 25 ? 'prioridade' : Math.abs(dif) >= 12 ? 'atencao' : 'leve', dif,
      dia:(LC_DISC_DIA[f] || {})[dif >= 0 ? 'sobe' : 'desce'] || '', quando:'', perg:'' }; }));
  const d = { mapa:'disc', nomeMapa:'DISC · Análise Comportamental', pessoa, areas, impacto:null, cuidado:[], proximo:[] };
  const topo = o => ORD.slice().sort((a, b) => (+o[b] || 0) - (+o[a] || 0))[0];
  d.disc = { pico:calc.pico, nomePico:nm(calc.pico), estilo:calc.estilo, natural:topo(na), adaptado:topo(ad), nomeNatural:nm(topo(na)), nomeAdaptado:nm(topo(ad)) };
  d.reaplicar = 'Reaplicar o DISC na 6ª e na 12ª sessão (novo código) e comparar principalmente o perfil Adaptado: é ele que mostra o quanto a pessoa ainda se força no trabalho.';
  d.proximo.push('MPCC, para as competências que sustentam esse jeito de agir');
  d.proximo.push('Mapa Profissional, para interesses e energia no trabalho');
  return d;
}
/* Raízes em Família: 5 pontos de quem cuida e 4 áreas do filho, de 0 a 100 */
function lcDeFamilia(calc, cad){
  const FMx = typeof FM !== 'undefined' ? FM : { TRAVAS:[], AREAS:[] };
  const pais = lcOrdena(FMx.TRAVAS.filter(t => calc.travas && calc.travas[t.k] != null).map(t => lcArea('familia', { id:t.k, nome:t.nome, nota:calc.travas[t.k] / 10, faixa:calc.travas_faixa[t.k] })));
  const filho = lcOrdena(FMx.AREAS.filter(a => calc.areas && calc.areas[a.k] != null).map(a => lcArea('familia', { id:a.k, nome:a.nome, nota:calc.areas[a.k] / 10, faixa:calc.areas_faixa[a.k] })));
  const d = { mapa:'familia', nomeMapa:'Raízes em Família', pessoa:(cad && cad.nome) || '', areas:lcOrdena(pais.concat(filho)), pais, filho, impacto:null, cuidado:[], proximo:[] };
  d.filhoNome = (cad && cad.filho) || 'seu filho';
  d.elos = (calc.elos || []).map(e => (FMx.ELOS && FMx.ELOS[e.id] && FMx.ELOS[e.id].tit) || '').filter(Boolean);
  d.reaplicar = 'Aplicar o momento "Meio" da análise na 6ª sessão e o momento "Fim" na 12ª (na ficha, "Gerar link para o próximo momento") e comparar quem cuida e o filho.';
  if(calc.travas_faixa && calc.travas_faixa.esgotamento === 'prioridade') d.cuidado.push({ nivel:'atencao', texto:'Esgotamento de quem cuida em prioridade: cuidar de quem cuida vem primeiro; se o cansaço vier com sintomas que persistem (sono, apetite, tristeza), recomendar avaliação médica.' });
  if(calc.k1 === 'muitas' || calc.k1 === 'recuperacao') d.cuidado.push({ nivel:'atencao', texto:'O filho termina o ano ' + (calc.k1 === 'muitas' ? 'com muitas dificuldades' : 'em recuperação ou com risco de repetir') + ': combinar com a família o contato com a escola nas primeiras sessões.' });
  d.proximo.push('Mapa da Vida, para quem cuida olhar as outras áreas da própria vida');
  d.proximo.push('Mapa do Caráter, para a raiz do jeito de cuidar e de cobrar');
  return d;
}

/* Traços de Caráter (individual): a devolutiva da pessoa já é completa; aqui só a visão de quem atende.
   o = { nome, calc:{ ordem, pico }, respostas } */
function lcDeCarater(o){
  if(!o || !o.calc || !o.calc.ordem || o.calc.ordem.length < 5) return null;
  const ord = o.calc.ordem, p1 = ord[0], p2 = ord[1], fraco = ord[4];
  const RT = typeof TC_RT !== 'undefined' ? TC_RT : {}, PR = typeof TC_PROTECAO !== 'undefined' ? TC_PROTECAO : {};
  const par = (typeof DV_PARES !== 'undefined' && typeof dvPar === 'function' && DV_PARES[dvPar(p1.id, p2.id)]) || {};
  const pc = v => typeof tcPct === 'function' ? tcPct(v) : lcNum(v) + '%';
  const r1 = RT[p1.id] || {}, r2 = RT[p2.id] || {}, rf = RT[fraco.id] || {};
  const d = { mapa:'carater', nomeMapa:'Traços de Caráter', pessoa:o.nome || '', areas:[], impacto:null, cuidado:[], proximo:[] };
  d.tecnica = [
    'Pico duplo: ' + p1.nome + ' (' + pc(p1.pct) + ') + ' + p2.nome + ' (' + pc(p2.pct) + ') = ' + pc(o.calc.pico) + (par.arquetipo ? ' · perfil de ' + par.arquetipo : '') + '.',
    'Jeito de se proteger predominante: ' + lcMin(PR[p1.id] || p1.nome) + ', somado a ' + lcMin(PR[p2.id] || p2.nome) + '.',
    'Traço que aparece menos: ' + fraco.nome + ' (' + pc(fraco.pct) + ')' + (rf.recurso ? ', recurso a desenvolver: ' + rf.recurso : '') + '.',
    'Leitura: a queixa que a pessoa trouxer na 1ª sessão tende a passar por esse jeito de se proteger. Quando ele pesa, costuma aparecer como ' + (r1.sinal || 'um padrão repetido') + '. Investigar o custo desse padrão e o recurso que ele já oferece (' + (r1.recurso || 'a força do traço') + '), sem rótulo nem diagnóstico. Corpo x comportamento e infância estão na leitura para a terapeuta, logo abaixo.'
  ];
  d.leitura = ['Os traços que aparecem com mais força hoje são ' + lcB(p1.nome) + ' e ' + lcB(p2.nome) + ': juntos, mostram o seu jeito principal de se proteger. A devolutiva acima explica cada um.'];
  d.perguntas = [(r1.perg || [])[0], (r2.perg || [])[0], 'O que fez você buscar esta análise agora e o que precisa estar diferente daqui a 90 dias?'].filter(Boolean);
  const sens = typeof tcRtSensiveis === 'function' ? tcRtSensiveis(o.respostas) : 0;
  if(sens) d.cuidado.push({ nivel:'prioridade', texto:sens + (sens === 1 ? ' afirmação sensível veio alta' : ' afirmações sensíveis vieram altas') + ' (Frequentemente ou Sempre; a lista está na leitura para a terapeuta). Na 1ª sessão, perguntar com cuidado como a pessoa está; se houver sofrimento intenso, ideação ou sintomas persistentes, encaminhar para avaliação médica ou psiquiátrica e trabalhar em articulação com o tratamento. Em risco, CVV 188.' });
  const sempre = Array.isArray(o.respostas) ? o.respostas.filter(x => x.valor === 5).length : 0;
  if(sempre >= 15) d.cuidado.push({ nivel:'info', texto:sempre + ' de 40 respostas em "Sempre": conferir se a pessoa entendeu a escala antes de ler os percentuais.' });
  d.cuidado.push({ nivel:'info', texto:'Os nomes dos traços são do modelo de caráter e descrevem jeitos de se proteger, não diagnósticos: explicar isso antes de falar dos percentuais.' });
  d.reaplicar = 'Reaplicar a Análise de Traços de Caráter na 6ª e na 12ª sessão (novo código) e comparar o pico duplo e o traço que aparece menos.';
  d.proximo.push('Mapa da Vida, para ver em que áreas esse jeito de se proteger mais pesa hoje');
  d.proximo.push('Mapa da Autoestima ou da Procrastinação, conforme a queixa trazida');
  return d;
}

/* ---------------------------------------------------------------------------
   BLOCO 1 · O QUE ESTÁ POR TRÁS DESTE RESULTADO (leitura cruzada para a pessoa)
   --------------------------------------------------------------------------- */
const lcB = t => '<b>' + lcEsc(t) + '</b>';
const lcComNota = a => lcB(a.nome) + ' (' + lcNum(a.nota) + ')';
function lcImpactoFrase(imp){
  if(imp == null) return '';
  return lcT(imp >= 7 ? 'Você disse que isso atrapalha {x} a sua vida hoje: um incômodo alto, que já pede cuidado com método.' : imp >= 4 ? 'Você disse que isso atrapalha {x} a sua vida hoje: um incômodo que já merece atenção.' : 'Você disse que isso atrapalha {x} a sua vida hoje.', { x:lcB(lcDe10(imp)) });
}
function lcLeitura(d){
  if(d.leitura) return d.leitura;
  const ps = [], A = d.areas || [], pesam = A.filter(a => a.faixa !== 'leve'), top = (pesam.length ? pesam : A).slice(0, 3);
  if(d.mapa === 'disc'){
    const x = d.disc || {}, maior = A[0];
    ps.push('No trabalho, o seu jeito de agir aparece mais como ' + lcB(x.nomeAdaptado || '') + ' e, na sua essência, você é mais ' + lcB(x.nomeNatural || '') + '.');
    ps.push(maior && maior.faixa !== 'leve'
      ? 'A maior diferença entre os dois está em ' + lcB(maior.nome) + ' (' + Math.abs(maior.dif) + ' pontos). Ajustar o próprio jeito ao ambiente é natural, mas, quando essa diferença é grande e dura muito tempo, ela costuma cobrar em energia, motivação e até em conflitos com a equipe.'
      : 'O seu jeito no trabalho está perto da sua essência: você se ajusta pouco ao ambiente, o que costuma poupar energia. O cuidado é perceber quando o ambiente pede um jeito diferente do seu.');
    return ps;
  }
  if(d.mapa === 'mpcc'){
    const dev = A.filter(a => a.faixa !== 'leve').slice(0, 2);
    ps.push('Os seus maiores recursos hoje aparecem em ' + lcB(lcLista(d.fortes || [])) + '.');
    if(dev.length) ps.push('As dimensões com mais espaço para desenvolver são ' + lcLista(dev.map(a => lcB(a.nome) + ' (' + lcNum(a.media) + ')')) + '. Quando ' + lcLista(dev.map(a => a.quando)) + ', o esforço do dia a dia aumenta, e os recursos que você já tem acabam sendo usados para compensar.');
    return ps;
  }
  if(d.mapa === 'familia'){
    const p = (d.pais || []).filter(a => a.faixa !== 'leve')[0], f = (d.filho || []).filter(a => a.faixa !== 'leve')[0];
    if(p && f) ps.push('Em você, o que mais pesa hoje é ' + lcComNota(p) + '; em ' + lcEsc(d.filhoNome) + ', ' + lcComNota(f) + '. Quando ' + p.quando + ' e ' + f.quando + ', um costuma alimentar o outro: não é culpa de ninguém, é um ciclo que se repete e que dá para cuidar.');
    else if(p) ps.push('Em você, o que mais pesa hoje é ' + lcComNota(p) + ', enquanto as áreas de ' + lcEsc(d.filhoNome) + ' estão mais tranquilas. Cuidar de quem cuida é também cuidar do filho.');
    else if(f) ps.push('Em ' + lcEsc(d.filhoNome) + ', o que mais pesa hoje é ' + lcComNota(f) + ', enquanto você está mais tranquilo(a). É um bom ponto de partida: você tem recursos para acompanhar de perto.');
    else ps.push('Hoje nenhum ponto passou da faixa tranquila, em você nem em ' + lcEsc(d.filhoNome) + '. É um bom momento para manter o que funciona.');
    if(d.elos && d.elos.length) ps.push('Os elos que apareceram entre vocês (' + lcLista(d.elos.map(lcB)) + ') mostram onde esse ciclo costuma se formar.');
    return ps;
  }
  if(d.foco && d.foco.nome){
    const f = d.foco, fa = A.find(a => a.id === f.id) || f;
    const acima = A.filter(a => a.id !== f.id && a.faixa !== 'leve' && fa.nota != null && a.nota > fa.nota);
    const contraste = acima.length && (fa.faixa === 'leve' || acima[0].nota - fa.nota >= 1);
    if(contraste){
      ps.push(lcJunta(lcT('Você escolheu {f} como o que mais quer resolver agora{imp}.', { f:lcB(f.nome), imp:d.impacto != null ? lcT(' e disse que isso atrapalha {x} a sua vida hoje', { x:lcB(lcDe10(d.impacto)) }) : '' }),
        lcT(acima.length > 1 ? 'No seu mapa, porém, {fn} ficou em {nota}, enquanto {lista} pedem mais atenção.' : 'No seu mapa, porém, {fn} ficou em {nota}, enquanto {lista} pede mais atenção.', { fn:lcEsc(f.nome), nota:lcB(lcNum(fa.nota)), lista:lcLista(acima.slice(0, 4).map(lcComNota)) })));
      ps.push(lcT('Isso é mais comum do que parece: o incômodo aparece onde dói mais, mas o peso pode estar vindo de outras áreas. Quando {q}, sobra menos energia, foco e segurança para cuidar da área de {fn}. O incômodo com ela é real, e parte dele pode estar sendo alimentada por essas áreas de base.', { q:lcLista(acima.slice(0, 3).map(a => a.quando).filter(Boolean)), fn:lcEsc(f.nome) }));
    } else {
      const outros = top.filter(a => a.id !== f.id).slice(0, 2);
      ps.push(lcJunta(lcT('Você escolheu {f} como o que mais quer resolver agora{imp}, e o seu mapa confirma: {fn} está entre as áreas que mais pesam hoje ({nota}).', { f:lcB(f.nome), imp:d.impacto != null ? lcT(' (atrapalha {x})', { x:lcB(lcDe10(d.impacto)) }) : '', fn:lcEsc(f.nome), nota:lcB(lcNum(fa.nota)) }),
        outros.length ? lcT('Junto dela aparecem {lista}.', { lista:lcLista(outros.map(lcComNota)) }) : ''));
      if(outros.length && fa.quando) ps.push(lcT('Essas áreas costumam se alimentar: quando {q1} e {q2}, um peso puxa o outro, e cuidar de uma só costuma não bastar.', { q1:fa.quando, q2:outros[0].quando }));
    }
    return ps;
  }
  if(!pesam.length){
    ps.push(lcT('Hoje nenhuma área passou da faixa tranquila. A mais alta é {a}. É um bom momento para cuidar de forma preventiva e manter o que já funciona.', { a:lcComNota(A[0] || { nome:'', nota:0 }) }));
  } else {
    ps.push(lcT(top.length > 1 ? 'As áreas que mais pesam hoje são {lista}.' : 'A área que mais pesa hoje é {lista}.', { lista:lcLista(top.map(lcComNota)) }) + (d.perfis && d.perfis.length ? ' O seu perfil predominante: ' + lcLista(d.perfis.map(lcB)) + '.' : '') + (d.interesses && d.interesses.length ? ' E os seus interesses mais altos são ' + lcLista(d.interesses.map(lcB)) + '.' : ''));
    if(top.length > 1 && top[0].quando && top[1].quando) ps.push(lcT('Elas costumam andar juntas: quando {q1} e {q2}, uma reforça a outra, e o peso aparece em mais de um lugar ao mesmo tempo.', { q1:top[0].quando, q2:top[1].quando }));
    else if(d.mapa === 'profissional' && top[0]) ps.push('Quando ' + top[0].quando + ', até o trabalho que combina com você perde o brilho: o problema nem sempre é a profissão, e sim a energia com que você chega a ela.');
  }
  if(d.mapa === 'ansiedade' && d.gad) ps.push('Nas últimas 2 semanas, os sinais de ansiedade ficaram em ' + lcB(d.gad.total + ' de 21') + '. ' + (d.gad.total >= 10 ? 'É uma faixa que pede cuidado, e as áreas acima mostram por onde ela mais aparece.' : 'As áreas acima mostram onde ela mais aparece hoje.'));
  const imp = lcImpactoFrase(d.impacto); if(imp) ps.push(imp);
  return ps;
}
/* BLOCO 2 · COMO ISSO COSTUMA APARECER NO DIA A DIA (3 pontos) */
function lcDia(d){
  if(d.diaLista) return d.diaLista;
  const A = d.areas || [], pesam = A.filter(a => a.faixa !== 'leve' && a.dia), l = pesam.slice(0, 3);
  if(d.foco && d.foco.id && !l.some(a => a.id === d.foco.id)){ const f = A.find(a => a.id === d.foco.id); if(f && f.dia){ if(l.length >= 3) l[2] = f; else l.push(f); } }
  if(d.mapa === 'familia' && d.filho){ const f = d.filho.find(a => a.faixa !== 'leve' && a.dia && !l.includes(a)); if(f && l.length >= 3 && !l.some(a => d.filho.includes(a))) l[2] = f; }
  const pts = l.map(a => ({ area:a.nome, texto:a.dia }));
  if(pts.length < 3) A.filter(a => a.dia && !l.includes(a)).slice(0, 3 - pts.length).forEach(a => pts.push({ area:a.nome, texto:a.dia, leve:true }));
  return pts.slice(0, 3);
}
/* BLOCO 3 · PRÓXIMO PASSO (texto) e a mensagem do WhatsApp */
function lcPassoTexto(d){
  return lcT('O seu Mapa mostra <b>onde</b> o peso aparece hoje. O que ele sozinho não mostra é a <b>raiz</b>: o que sustenta esse ciclo e por que ele se repete. É na conversa com {ap} que vocês entendem isso com calma e organizam um acompanhamento por etapas, no seu ritmo, refazendo o Mapa ao longo do caminho para enxergar o que mudou.', { ap:lcEsc(lcAp()) });
}
function lcMsgZap(d, codigo){
  const A = d.areas || [], top = A.filter(a => a.faixa !== 'leve').slice(0, 3);
  const L = [lcT('Olá, {t}! Sou {p} e acabei de responder {mapa}{cod}.', { t:typeof T_PRIM !== 'undefined' ? T_PRIM : '', p:d.pessoa || '', mapa:lcT(LC[d.mapa] ? LC[d.mapa].curto : d.nomeMapa), cod:codigo ? lcT(' (código {c})', { c:codigo }) : '' }), ''];
  if(d.mapa === 'disc' && d.disc) L.push('Perfil no trabalho: ' + d.disc.nomeAdaptado + ' · na essência: ' + d.disc.nomeNatural + '.');
  else if(d.mapa === 'mpcc') L.push('Meus maiores recursos: ' + lcLista(d.fortes || []) + '.', 'Para desenvolver: ' + lcLista(A.filter(a => a.faixa !== 'leve').slice(0, 2).map(a => a.nome)) + '.');
  else L.push(top.length ? lcT('Áreas que mais pesam: {l}.', { l:top.map(a => a.nome + ' (' + lcNum(a.nota) + ')').join(', ') }) : lcT('Nenhuma área passou da faixa tranquila.'));
  if(d.foco && d.foco.nome) L.push(lcT('O que quero resolver agora: {f}{imp}.', { f:d.foco.nome, imp:d.impacto != null ? lcT(' (atrapalha {x})', { x:lcDe10(d.impacto) }) : '' }));
  else if(d.impacto != null) L.push(lcT('O quanto isso atrapalha hoje: {x}.', { x:lcDe10(d.impacto) }));
  if(d.mapa === 'ansiedade' && d.gad) L.push('GAD-7: ' + d.gad.total + ' de 21.');
  L.push('', lcT('Quero entender a raiz do meu resultado e conversar sobre o acompanhamento.'));
  return L.join('\n');
}
function lcZapLink(texto){
  const n = (typeof CONFIG !== 'undefined' && CONFIG.whatsappNumero) || '';
  return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(texto) : '';
}

/* ---------------------------------------------------------------------------
   HTML DA PESSOA (tela e PDF): op = { pdf:true (sem botão, com o WhatsApp escrito), codigo, botaoClasse, semPasso }
   --------------------------------------------------------------------------- */
function lcPessoaHTML(d, op){
  op = op || {};
  const lei = lcLeitura(d), dia = lcDia(d);
  const zap = (typeof CONFIG !== 'undefined' && CONFIG.whatsappVisivel) || '';
  const link = op.pdf ? '' : lcZapLink(lcMsgZap(d, op.codigo));
  const passo = op.semPasso ? '' : `<section class="lc-bloco lc-passo"><h2>${lcT('Próximo passo')}</h2><p>${lcPassoTexto(d)}</p>
    ${op.pdf ? (zap ? `<p class="lc-zap-txt"><b>${lcT('Fale com {n} pelo WhatsApp:', { n:lcEsc(window.T_NOME || lcAp()) })}</b> ${lcEsc(zap)}</p>` : '')
      : link ? `<a class="btn btn-zap lc-zap ${op.botaoClasse || ''}" href="${link}" target="_blank" rel="noopener"><span class="duas">${lcT('Quero entender a raiz do meu resultado')}<small>${lcT('conversa pelo WhatsApp com {n}, com a mensagem pronta', { n:lcEsc(window.T_NOME || lcAp()) })}</small></span></a>` : ''}</section>`;
  return `<div class="lc">
  <section class="lc-bloco lc-leitura"><h2>${lcT('O que está por trás deste resultado')}</h2>${lei.map(p => '<p>' + p + '</p>').join('')}</section>
  ${dia.length ? `<section class="lc-bloco lc-dia"><h2>${lcT('Como isso costuma aparecer no dia a dia')}</h2>
    <p class="lc-sub">${(d.areas || []).some(a => a.faixa !== 'leve') ? lcT('Quando essa combinação segue sem um cuidado estruturado, é comum que ela apareça assim:') : lcT('Mesmo com as áreas tranquilas, vale observar:')}</p>
    <ul>${dia.map(x => `<li><b>${lcEsc(x.area)}:</b> ${lcEsc(x.texto)}</li>`).join('')}</ul></section>` : ''}
  ${passo}</div>`;
}

/* ---------------------------------------------------------------------------
   HTML DE QUEM ATENDE (painel e PDF): leitura técnica, 3 perguntas, atenção e cuidado, estrutura e próximo Mapa
   --------------------------------------------------------------------------- */
function lcTecnica(d){
  if(d.tecnica) return d.tecnica;
  const A = d.areas || [], pesam = A.filter(a => a.faixa !== 'leve'), crit = (pesam.length ? pesam : A).slice(0, 4), l = [];
  const fx = a => lcFaixaRot[a.faixa] || '';
  if(d.mapa === 'disc' && d.disc){
    l.push('Perfil predominante (Resultante): ' + d.disc.nomePico + ' · estilo ' + (d.disc.estilo || '') + '.');
    l.push('Natural (essência): ' + d.disc.nomeNatural + ' · Adaptado (como age no trabalho): ' + d.disc.nomeAdaptado + '.');
    l.push('Maiores ajustes entre Adaptado e Natural: ' + A.slice(0, 2).map(a => a.nome + ' ' + (a.dif > 0 ? '+' : '') + a.dif + ' pontos').join(' · ') + '.');
    l.push('Leitura: ' + (A[0] && A[0].faixa !== 'leve' ? 'ajuste grande ao ambiente; investigar o custo emocional e de energia dessa adaptação e o que o ambiente exige.' : 'ajuste pequeno ao ambiente; o foco pode ser ampliar repertório para situações que pedem outro estilo.') + ' Ferramenta comportamental para o trabalho, não é avaliação psicológica.');
    return l;
  }
  if(d.mapa === 'mpcc'){
    l.push('Recursos mais altos: ' + lcLista(d.fortes || []) + '.');
    l.push('Em desenvolvimento: ' + crit.map(a => a.nome + ' ' + lcNum(a.media)).join(' · ') + ' (escala de 1 a 5).');
    l.push('Leitura: usar os recursos fortes como alavanca para as dimensões em desenvolvimento; investigar se a dificuldade é de repertório (nunca aprendeu) ou de contexto (sabe, mas o ambiente não permite).');
    return l;
  }
  if(d.mapa === 'familia'){
    const p = (d.pais || []).slice(0, 2), f = (d.filho || []).slice(0, 2);
    l.push('Quem cuida, mais altos: ' + p.map(a => a.nome + ' ' + lcNum(a.nota * 10) + ' (' + fx(a) + ')').join(' · ') + '.');
    l.push(lcEsc(d.filhoNome) + ', mais altos: ' + f.map(a => a.nome + ' ' + lcNum(a.nota * 10) + ' (' + fx(a) + ')').join(' · ') + '.');
    if(d.elos && d.elos.length) l.push('Elos identificados: ' + lcLista(d.elos) + '.');
    l.push('Leitura: os elos mostram padrões que costumam aparecer juntos entre quem cuida e o filho, sem causa nem culpa; trabalhar primeiro o ponto de quem cuida que alimenta a área mais alta do filho.');
    return l;
  }
  if(d.foco && d.foco.nome){
    const fa = A.find(a => a.id === d.foco.id) || d.foco, acima = A.filter(a => a.id !== d.foco.id && a.faixa !== 'leve' && a.nota > (fa.nota || 0));
    l.push('Queixa prioritária declarada: ' + d.foco.nome + (d.impacto != null ? ' · incômodo ' + lcNum(d.impacto) + '/10' : '') + '.');
    l.push('Medido no Mapa: ' + d.foco.nome + ' ' + lcNum(fa.nota) + ' (' + fx(fa) + ').');
    l.push('Áreas mais críticas medidas: ' + crit.map(a => a.nome + ' ' + lcNum(a.nota) + ' (' + fx(a) + ')').join(' · ') + '.');
    const contraste = acima.length && (fa.faixa === 'leve' || acima[0].nota - fa.nota >= 1);
    l.push(contraste
      ? 'Leitura: discrepância entre a queixa e o que foi medido (' + acima.length + ' área' + (acima.length > 1 ? 's' : '') + ' acima do foco). Hipótese de trabalho, a investigar: a queixa em ' + lcMin(d.foco.nome) + ' pode ser o lugar onde o desgaste aparece, com origem nas áreas de base (' + lcLista(acima.slice(0, 3).map(a => lcMin(a.nome))) + '). Vale validar se o incômodo é causa ou consequência antes de focar só nele.'
      : 'Leitura: a queixa coincide com o que foi medido; ' + lcMin(d.foco.nome) + ' e ' + lcLista(crit.filter(a => a.id !== d.foco.id).slice(0, 2).map(a => lcMin(a.nome))) + ' tendem a se alimentar e podem ser trabalhadas juntas.');
    return l;
  }
  l.push('Áreas mais críticas medidas: ' + crit.map(a => a.nome + ' ' + lcNum(a.nota) + ' (' + fx(a) + ')').join(' · ') + '.');
  if(d.perfis && d.perfis.length) l.push('Perfil predominante: ' + lcLista(d.perfis) + '.');
  if(d.interesses && d.interesses.length) l.push('Interesses mais altos: ' + lcLista(d.interesses) + (d.decisao ? ' · estilo de decisão: ' + d.decisao : '') + '.');
  if(d.gad) l.push('GAD-7: ' + d.gad.total + ' de 21.');
  if(d.impacto != null) l.push('Impacto declarado: ' + lcNum(d.impacto) + '/10' + (d.impacto >= 7 ? ' (alto: acolher a urgência percebida antes de propor tarefas)' : '') + '.');
  if(d.recurso && typeof d.recurso === 'string') l.push('O que já ajuda, nas palavras da pessoa: "' + d.recurso + '".');
  if(crit.length > 1) l.push('Leitura: ' + lcMin(crit[0].nome) + ' e ' + lcMin(crit[1].nome) + ' aparecem juntas no topo; investigar qual delas puxa a outra no dia a dia (hipótese a validar, não diagnóstico).');
  return l;
}
function lcPerguntas(d){
  if(d.perguntas) return d.perguntas.slice(0, 3);
  const A = d.areas || [], pesam = A.filter(a => a.faixa !== 'leve'), q = [];
  const add = t => { if(t && q.indexOf(t) < 0) q.push(t); };
  if(d.foco && d.foco.id){
    const fa = A.find(a => a.id === d.foco.id), acima = A.filter(a => a.id !== d.foco.id && a.faixa !== 'leve' && fa && a.nota > fa.nota);
    if(fa) add(fa.perg);
    if(acima.length){ add(acima[0].perg); add('Se ' + (acima[1] ? 'as áreas de ' + acima[0].nome + ' e de ' + acima[1].nome + ' estivessem mais leves' : 'a área de ' + acima[0].nome + ' estivesse mais leve') + ', o que mudaria na forma como você lida com ' + d.foco.nome + '?'); }
    else { (pesam.filter(a => a.id !== d.foco.id)[0] || {}).perg && add(pesam.filter(a => a.id !== d.foco.id)[0].perg); add('O que você já tentou para resolver a área de ' + d.foco.nome + ' e o que aconteceu?'); }
  }
  (pesam.length ? pesam : A).forEach(a => { if(q.length < 3) add(a.perg); });
  if(q.length < 3) add('O que fez você buscar este Mapa agora?');
  if(q.length < 3) add('Daqui a 90 dias, o que precisa estar diferente para você sentir que valeu a pena?');
  return q.slice(0, 3);
}
function lcProfissionalHTML(d, op){
  op = op || {};
  const cu = (d.cuidado || []).slice();
  const altas = (d.areas || []).filter(a => a.faixa === 'prioridade' && !d.recurso && d.mapa !== 'disc').map(a => a.nome);
  if(altas.length && !cu.some(c => c.nivel === 'prioridade')) cu.push({ nivel:'atencao', texto:'Em prioridade: ' + lcLista(altas) + '. Começar por elas, sem acumular metas.' });
  if(d.impacto != null && d.impacto >= 7) cu.push({ nivel:'info', texto:'Impacto declarado alto (' + lcNum(d.impacto) + '/10): acolher a urgência percebida na 1ª sessão antes de propor tarefas.' });
  if(!cu.length) cu.push({ nivel:'ok', texto:'Nenhuma marcação sensível neste resultado. Mesmo assim, siga o bloco de segurança da Jornada em todas as sessões.' });
  const prox = (d.proximo || []).filter(Boolean);
  return `<section class="lc-pro">
    <h2>${op.titulo || 'Análise clínica do resultado · para quem atende'}</h2>
    <p class="lc-pro-nota">Guia de conversa para quem atende, a partir das respostas. Não é diagnóstico e não substitui a avaliação clínica.</p>
    <h3>1. Leitura cruzada técnica</h3><ul>${lcTecnica(d).map(t => '<li>' + lcEsc(t) + '</li>').join('')}</ul>
    <h3>2. Perguntas para conduzir a 1ª sessão</h3><ol>${lcPerguntas(d).map(t => '<li>' + lcEsc(t) + '</li>').join('')}</ol>
    <h3>3. Pontos de atenção e cuidado</h3><ul class="lc-cuidado">${cu.map(c => `<li class="lc-${c.nivel}">${lcEsc(c.texto)}</li>`).join('')}</ul>
    <h3>4. Estrutura do acompanhamento</h3><ul>
      <li>Jornada 12 Encontros${op.semJornada ? '' : ' (roteiro completo logo abaixo)'}: 1 e 2, ponto de virada e meta de 90 dias; 3 e 4, leitura do mapa com a pessoa; 5 a 10, caminho; 11 e 12, acordo de continuidade.</li>
      <li>${lcEsc(d.reaplicar || 'Reaplicar o Mapa na 6ª e na 12ª sessão e comparar o antes e o agora.')}</li>
      ${prox.length ? `<li>Próximo Mapa que faz sentido aplicar: ${prox.map(lcEsc).join('; ')}.</li>` : ''}</ul>
  </section>`;
}
/* páginas de demonstração da Ressignificar: prévia recolhida da visão de quem atende */
function lcDemoHTML(d){
  if(!lcEhDemo() || lcOutro()) return '';   // em outro idioma, a prévia de quem atende (em português) não aparece
  return `<details class="lc-demo"><summary>Você é terapeuta ou psicólogo(a)? Toque aqui para ver a análise clínica que chega pronta no seu painel</summary>
    <div class="lc-demo-corpo"><p class="lc-demo-intro">Esta é a análise que a terapeuta recebe no painel com este mesmo resultado que você acabou de responder, junto com o roteiro das 12 sessões.</p>
    ${lcProfissionalHTML(d, { semJornada:true, titulo:'Prévia: a análise no painel de quem atende' })}
    <a class="btn btn-primario lc-demo-btn" href="${LC_PLANOS}" target="_blank" rel="noopener">Conhecer os planos dos Mapas</a></div></details>`;
}
