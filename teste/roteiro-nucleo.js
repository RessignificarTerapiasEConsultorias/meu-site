/* ============================================================================
   JORNADA 12 ENCONTROS · ROTEIRO SESSÃO POR SESSÃO (núcleo compartilhado das 10 análises)
   Só para quem atende. Cada análise monta o próprio roteiro a partir do resultado da pessoa e chama rtJornada():
     Mapas (Vida, Procrastinação, Profissional, Autoestima, Dinheiro): maTrilha() em mapas-nucleo.js
     Traços de Caráter (individual e casal): devolutiva-carater.js · Ansiedade, DISC, MPCC e Raízes em Família: o módulo de cada uma
   rtHTML() desenha na tela (os meses abrem e fecham) e no PDF (op.print: tudo aberto, em 2 colunas).
   Estrutura igual para todas: 1 Ponto de virada · 2 Destino · 3 e 4 Mapa · 5 a 10 Caminho (6 = reaplicar e comparar)
   · 11 e 12 Acordo (12 = reaplicar, comparar e decidir os próximos passos).
   Em cada sessão: objetivo, o que falar, 2 ou 3 perguntas e a tarefa até a próxima sessão (e, nos Mapas, a técnica).
   Funções puras: não leem a tela nem a rede.
   ============================================================================ */
const RT_ETAPAS = ['virada', 'destino', 'mapa', 'mapa', 'caminho', 'caminho', 'caminho', 'caminho', 'caminho', 'caminho', 'acordo', 'acordo'];
const RT_ETAPA_NOME = { virada:'Ponto de virada', destino:'Destino', mapa:'Mapa', caminho:'Caminho', acordo:'Acordo' };
const RT_MESES = [[1, 'Mês 1 · Ponto de virada, Destino e Mapa'], [2, 'Mês 2 · Caminho'], [3, 'Mês 3 · Caminho e Acordo']];
const RT_TITULO = 'Jornada 12 Encontros · roteiro sessão por sessão';
const RT_NOTA = 'Roteiro sugerido a partir do resultado — ajuste ao seu cliente. Só para quem atende: é um guia de conversa, não um diagnóstico.';
const RT_PASSOS = '12 sessões em cerca de 3 meses (uma por semana), pelos passos Ressignificar: Ponto de virada → Destino → Mapa → Caminho → Acordo.';
const RT_SEGURANCA = 'Em qualquer sessão, se aparecerem sinais de risco (falas sobre não querer mais viver ou sobre se machucar, desesperança intensa, crise que não passa, uso de álcool ou de outras substâncias fora de controle), pause o roteiro e acolha. Passe o CVV (ligue 188, 24 horas e gratuito, ou cvv.org.br); em emergência, SAMU 192. Encaminhe para acompanhamento profissional adequado (médico ou serviço de saúde mental, como o CAPS) e siga junto, sem substituir esse cuidado.';
/* a 1ª pergunta das sessões de Caminho: a revisão da tarefa */
const RT_REVISAO = 'Como foi a tarefa da semana: o que ajudou e o que atrapalhou?';
const rtEsc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const rtFala = t => { t = String(t || '').trim(); return !t ? '' : /^[“"]/.test(t) ? t : '“' + t + '”'; };
/* "12,5" e listas "A, B e C" */
const rtNum = (v, casas) => v == null || v === '' || isNaN(+v) ? '–' : (+v).toLocaleString('pt-BR', { minimumFractionDigits:casas || 0, maximumFractionDigits:casas == null ? 1 : casas });
const rtLista = l => { l = (l || []).filter(Boolean); return l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : (l[0] || ''); };
const rtMin = t => String(t || '').charAt(0).toLowerCase() + String(t || '').slice(1);

/* o = {
     id, nome:'Análise de Ansiedade', fem:true (artigo: a/da ou o/do), curto:'a análise' (no título da sessão 6),
     base:'o resultado em uma linha', resumo:'o que mais apareceu (frase da sessão 1)',
     virada:{ obj, perg, tarefa, falar }, destino:{ ponto, exemplo, medida, recurso },
     mapa:[sessão 3, sessão 4], caminho:[sessões 5 a 10],
     reaplicar6:'como reaplicar na sessão 6', reaplicar12:'como reaplicar na sessão 12', proximo:'o que pode vir no próximo ciclo',
     alerta:[...] (bloco vermelho "Antes de tudo"), avisos:[...], seguranca:[linhas extras do bloco de segurança],
     s:{ n:{...} } (ajustes finos numa sessão: substitui os campos dados) }
   Cada sessão: { titulo, objetivo, falar, perguntas:[2 ou 3], tarefa, tecnica?, nota? } */
function rtJornada(o){
  o = o || {};
  const art = o.fem === false ? 'o ' : 'a ', de = o.fem === false ? 'do ' : 'da ', nome = o.nome || 'análise';
  const v = o.virada || {}, d = o.destino || {}, mp = o.mapa || [], cm = o.caminho || [];
  const S = [];
  S[1] = { titulo:'Acolhimento, devolutiva e ponto de virada',
    objetivo:'Acolher, apresentar o resultado ' + de + nome + ' com cuidado e entender o ponto de virada: o que fez a pessoa buscar ajuda agora.' + (v.obj ? ' ' + v.obj : ''),
    falar:v.falar || 'Este resultado não é um diagnóstico e não define quem você é: é um retrato de agora. O que mais apareceu foi ' + (o.resumo || 'o que vamos ver juntos') + '. Faz sentido para você?',
    perguntas:['O que aconteceu na sua vida que fez você buscar ajuda agora?', 'Quando leu o resultado, o que mais chamou a sua atenção?'].concat(v.perg ? [v.perg] : []),
    tarefa:v.tarefa || 'Anotar 3 momentos da semana em que isso pesou, com uma nota de 0 a 10 para cada um.' };
  S[2] = { titulo:'Meta de 90 dias',
    objetivo:'Transformar o que a pessoa quer numa meta de 90 dias concreta, que dê para ver no dia a dia e medir.' + (d.ponto ? ' ' + d.ponto : '') + (d.exemplo ? ' Exemplo a partir do resultado: ' + d.exemplo + '.' : ''),
    falar:'Vamos combinar aonde você quer chegar em 90 dias: uma meta que dê para ver na sua rotina, e não só sentir.',
    perguntas:['Daqui a 90 dias, o que vai estar diferente na sua rotina para você saber que valeu a pena?', 'De 0 a 10, onde você está hoje nisso? E aonde quer chegar?',
      'O que pode atrapalhar, e o que você já tem a seu favor' + (d.recurso ? ' (' + d.recurso + ')' : '') + '?'],
    tarefa:'Escrever a meta numa frase, com prazo, e dar uma nota de 0 a 10 por semana para o quanto se aproximou dela.' + (d.medida ? ' Indicador: ' + d.medida + '.' : '') };
  S[3] = mp[0]; S[4] = mp[1];
  for(let i = 0; i < 6; i++) S[5 + i] = cm[i];
  S[11] = { titulo:'Compromissos e continuidade',
    objetivo:'Rever a meta de 90 dias, reconhecer o que mudou e combinar o que a pessoa segue praticando. Apresentar as opções de continuidade: um novo ciclo (novo plano de acompanhamento), encontros de manutenção ou alta.' + (o.proximo ? ' Para o próximo ciclo, considerar: ' + o.proximo + '.' : ''),
    falar:'Estamos chegando ao fim desta jornada. Vamos olhar o que você conquistou e decidir, juntos, como seguir.',
    perguntas:['Olhando para a sua meta, de 0 a 10, onde você está hoje?', 'Quais práticas você quer manter, e com que frequência?', 'O que ainda pede atenção na sua vida?'],
    tarefa:'Escrever 3 compromissos para depois da jornada e ' + (o.reaplicar12 ? o.reaplicar12 : 'reaplicar ' + art + nome) + ' antes da sessão 12.' };
  S[12] = { titulo:'Reaplicar, comparar e decidir os próximos passos',
    objetivo:'Comparar a nova aplicação ' + de + nome + ' com as anteriores, celebrar o caminho e decidir, por escrito, os próximos passos: um novo destino, encontros de manutenção ou alta.',
    falar:'Vamos comparar o antes e o agora. Os números ajudam, mas o que mais importa é o que você percebe de diferente na sua vida.',
    perguntas:['O que mudou entre a primeira aplicação e agora, nos números e no dia a dia?', 'O que você leva desta jornada e não quer perder?', 'Qual é o próximo passo: um novo destino, manutenção ou alta?'],
    tarefa:'Registrar o acordo de continuidade (ou de alta) e marcar uma revisão em 30 dias.' };
  /* sessão 6: reaplicar e comparar */
  if(S[6]){ S[6] = Object.assign({}, S[6]);
    S[6].titulo += ' + reaplicar ' + (o.curto || 'a análise');
    S[6].objetivo += ' No fim, ' + (o.reaplicar6 || 'reaplicar ' + art + nome) + ' e comparar com a primeira aplicação.';
    S[6].perguntas = (S[6].perguntas || []).slice(0, 2).concat(['Comparando com a primeira aplicação, o que mudou e o que ainda pesa?']); }
  Object.keys(o.s || {}).forEach(n => { if(S[n]) S[n] = Object.assign({}, S[n], o.s[n]); });
  const sessoes = S.slice(1).map((s, i) => Object.assign({ n:i + 1, mes:Math.floor(i / 4) + 1, etapa:RT_ETAPAS[i] }, s || { titulo:'A definir', objetivo:'', perguntas:[], tarefa:'' }));
  sessoes.forEach(s => { s.falar = rtFala(s.falar); s.perguntas = (s.perguntas || []).filter(Boolean).slice(0, 3); });
  return { teste:o.id || '', nome:o.nomeCurto || nome, base:o.base || '', alerta:o.alerta || [], avisos:o.avisos || [], seguranca:o.seguranca || [],
    semRegressao:!!o.semRegressao, sessoes, meses:RT_MESES.map(([m, rot]) => ({ n:m, rot, sessoes:sessoes.slice((m - 1) * 4, m * 4) })) };
}

/* op: { print (PDF: tudo aberto, 2 colunas), aberto (tela: todos os meses abertos), semTitulo, meses:[1,2,3] (só esses meses), semCabecalho } */
function rtHTML(j, op){
  if(!j) return '';
  op = op || {};
  const e = rtEsc, imp = !!op.print, so = op.meses || [1, 2, 3];
  const lin = (rot, v) => v ? `<div class="rt-l"><dt>${rot}</dt><dd>${v}</dd></div>` : '';
  const card = s => `<li class="rt-s rt-${s.etapa}${s.nota ? ' rt-cuidado' : ''}"><div class="rt-s-topo"><span class="rt-n">Sessão ${s.n}</span><span class="rt-etapa">${e(RT_ETAPA_NOME[s.etapa])}</span></div>
      <h4>${e(s.titulo)}</h4><dl>${lin('Objetivo', e(s.objetivo))}${lin('O que falar', e(s.falar))}${lin('Perguntas', s.perguntas.length ? '<ul>' + s.perguntas.map(p => '<li>' + e(p) + '</li>').join('') + '</ul>' : '')}${lin('Técnica', e(s.tecnica || ''))}${lin('O que levar para esta sessão', s.levar && s.levar.length ? '<ul>' + s.levar.map(p => '<li>' + e(p) + '</li>').join('') + '</ul>' : '')}${lin('Tarefa até a próxima sessão', e(s.tarefa))}</dl>
      ${s.nota ? `<p class="rt-cuid">${e(s.nota)}</p>` : ''}</li>`;
  const seg = j.alerta.length
    ? `<div class="rt-alerta" role="alert"><b class="rt-alerta-tit">Antes de tudo</b><ul>${j.alerta.map(t => '<li>' + e(t) + '</li>').join('')}</ul><p>${e(RT_SEGURANCA)}</p>${j.seguranca.map(t => '<p>' + e(t) + '</p>').join('')}</div>`
    : `<div class="rt-seg"><b>Segurança em todas as sessões.</b> ${e(RT_SEGURANCA)}${j.seguranca.map(t => ' ' + e(t)).join('')}</div>`;
  const cab = op.semCabecalho ? '' : `${op.semTitulo ? '' : `<h2 class="rt-tit">${e(RT_TITULO)}</h2>`}
    <p class="rt-nota">${e(RT_NOTA)}</p><p class="rt-passos">${e(RT_PASSOS)}</p>
    ${j.base ? `<p class="rt-base"><b>Base do roteiro:</b> ${e(j.base)}</p>` : ''}${seg}
    ${j.avisos.map(t => `<p class="rt-aviso">${e(t)}</p>`).join('')}`;
  const meses = j.meses.filter(m => so.indexOf(m.n) > -1).map((m, i) => {
    const t = `${e(m.rot)}<small>sessões ${(m.n - 1) * 4 + 1} a ${m.n * 4}</small>`, corpo = `<ol class="rt-lista">${m.sessoes.map(card).join('')}</ol>`;
    return imp ? `<section class="rt-mes"><h3 class="rt-mes-tit">${t}</h3>${corpo}</section>` : `<details class="rt-mes"${i === 0 || op.aberto ? ' open' : ''}><summary>${t}</summary>${corpo}</details>`;
  }).join('');
  return `<div class="rt-roteiro${imp ? ' rt-print' : ''}" data-rt="${e(j.teste)}">${cab}${meses}</div>`;
}
/* para copiar o PDF de uma tela que já está aberta (e talvez editada): abre os meses e usa o visual do PDF */
function rtParaImpressao(raiz){
  if(!raiz) return;
  raiz.querySelectorAll('.rt-roteiro').forEach(x => { x.classList.add('rt-print'); x.querySelectorAll('details').forEach(d => { d.open = true; d.setAttribute('open', ''); }); });
}
