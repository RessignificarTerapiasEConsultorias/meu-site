/* ============================================================================
   MAPAS · NÚCLEO COMPARTILHADO (página do teste, área da terapeuta e página pública do Plano, /plano/)
   Faixas e cores, números em pt-BR, roda da vida, gráfico de reteste (antes e agora)
   e a leitura do Plano de Ressignificação (os 13 campos), igual na área, no PDF e na página do cliente.
   Sem dependências: funciona sozinho (a página /plano/ não carrega o resto do teste).
   ============================================================================ */
const MA_FAIXA = {
  tranquilo:{ rot:'Tranquilo', cor:'#5E9E7A', fundo:'#E3F2E9', tinta:'#24613F' },
  leve:{ rot:'Leve', cor:'#5E9E7A', fundo:'#E3F2E9', tinta:'#24613F' },
  atencao:{ rot:'Atenção', cor:'#D9A93A', fundo:'#FFF1C7', tinta:'#6B4D00' },
  prioridade:{ rot:'Prioridade', cor:'#C8553D', fundo:'#FBE3DE', tinta:'#8A2C22' }
};
/* [19/12] idiomas da tela da pessoa: maT e maLoc vêm de mapas-idioma.js; na página /plano/ (sem esse arquivo) fica tudo em português */
if(typeof window.maT !== 'function'){ window.maT = (s, v) => v ? String(s).replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m) : s; window.maLoc = () => 'pt-BR'; }
const MA_NAO_DIAG = 'Este mapa é de autoconhecimento e não é um diagnóstico.';
const MA_CVV = 'Você não está só. Se precisar conversar agora, ligue 188 (CVV), 24 horas e gratuito, ou acesse cvv.org.br. Procure também um médico ou um serviço de saúde mental. Vamos avisar quem te atende para entrar em contato com você.';
const MA_SUBST = 'Vale procurar um médico ou o CAPS AD da sua cidade.';
const MA_TRAT = 'Este mapa trabalha junto com o seu tratamento, nunca no lugar dele.';
const maNum = v => v == null || v === '' || isNaN(+v) ? '–' : (Math.round(+v * 10) / 10).toLocaleString(maLoc());
const maFaixaDe = (cfg, v) => +v >= 7 ? 'prioridade' : +v >= 4 ? 'atencao' : cfg.baixa;
const maFx = (cfg, k) => MA_FAIXA[k] || MA_FAIXA[cfg.baixa];
const maEsc = t => typeof escV === 'function' ? escV(t) : String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const maChip = (cfg, k, extra) => `<span class="ma-faixa ma-faixa-${MA_FAIXA[k] ? k : cfg.baixa}" style="background:${maFx(cfg, k).fundo};color:${maFx(cfg, k).tinta}">${maT(maFx(cfg, k).rot)}${extra != null ? ' · ' + extra : ''}</span>`;
function maSeta(dif){
  dif = Math.round(dif * 10) / 10;
  if(!dif) return '<span class="ma-igual">=</span>';
  return dif < 0 ? `<span class="ma-desce">↓ ${maNum(Math.abs(dif))}</span>` : `<span class="ma-sobe">↑ ${maNum(dif)}</span>`;
}
const maNotas = areas => { const o = {}; (areas || []).forEach(a => { o[a.id] = +a.nota; }); return o; };
function maRodaSVG(cfg, areas, antes){
  const n = cfg.AREAS.length, C = 170, R = 118, W = 340, notas = maNotas(areas), passo = 2 * Math.PI / n;
  const ang = i => -Math.PI / 2 + i * passo, pt = (a, r) => [C + Math.cos(a) * r, C + Math.sin(a) * r].map(x => Math.round(x * 10) / 10);
  const fatia = (i, r) => { if(r <= 0.5) return ''; const [x0, y0] = pt(ang(i) + 0.012, r), [x1, y1] = pt(ang(i) + passo - 0.012, r); return `M${C},${C} L${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1} Z`; };
  let s = `<svg viewBox="-46 -6 ${W + 92} ${W + 12}" role="img" aria-label="${maEsc(maT('Roda da vida com as {n} áreas (0 a 10: quanto maior, mais a área pesa hoje)', { n }))}">`;
  cfg.AREAS.forEach((a, i) => { s += `<path d="${fatia(i, R)}" fill="#F4F0E7" stroke="#fff" stroke-width="1.5" class="ma-svg-fundo"/>`; });
  [4, 7].forEach(v => { s += `<circle cx="${C}" cy="${C}" r="${R * v / 10}" fill="none" stroke="#DDD5C4" stroke-width="1" stroke-dasharray="3 3" class="ma-svg-anel"/>`; });
  cfg.AREAS.forEach((a, i) => { const v = Math.max(0, Math.min(10, +notas[a.id] || 0)), fx = maFx(cfg, maFaixaDe(cfg, v));
    s += `<path d="${fatia(i, R * Math.max(v, 0.25) / 10)}" fill="${fx.cor}" fill-opacity=".88" stroke="#fff" stroke-width="1.5"/>`; });
  if(antes) cfg.AREAS.forEach((a, i) => { const v = +antes[a.id]; if(isNaN(v) || v <= 0) return; const r = R * v / 10, [x0, y0] = pt(ang(i) + 0.05, r), [x1, y1] = pt(ang(i) + passo - 0.05, r);
    s += `<path d="M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}" fill="none" stroke="#16203A" stroke-width="2" stroke-dasharray="4 3" class="ma-svg-antes"/>`; });
  cfg.AREAS.forEach((a, i) => { const m = ang(i) + passo / 2, [lx, ly] = pt(m, R + 14), cx = Math.cos(m);
    s += `<text x="${lx}" y="${ly}" font-size="12" font-weight="700" fill="#4C5670" class="ma-svg-rot" text-anchor="${Math.abs(cx) < 0.3 ? 'middle' : cx > 0 ? 'start' : 'end'}" dominant-baseline="middle">${maEsc(maT(a.curto))}</text>`; });
  return s + '</svg>';
}

const maDataBR = iso => { if(!iso) return ''; const s = String(iso); const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T12:00:00') : new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); };
const maDataBRCurta = iso => iso ? new Date(iso).toLocaleDateString(maLoc(), { day:'2-digit', month:'2-digit' }) : '';
/* as áreas de cada Mapa (nomes e rótulos curtos da roda); os textos das perguntas ficam em devolutiva-mapas.js */
const MA_BASE = {
  vida:{ id:'vida', NOME:'Mapa da Vida', baixa:'tranquilo', AREAS:[
    { id:'emocoes', nome:'Emoções', curto:'Emoções' }, { id:'autoestima', nome:'Autoestima', curto:'Autoestima' }, { id:'amor', nome:'Relacionamento amoroso', curto:'Amor' },
    { id:'familia', nome:'Família e filhos', curto:'Família' }, { id:'carreira', nome:'Carreira', curto:'Carreira' }, { id:'energia', nome:'Energia', curto:'Energia' },
    { id:'foco', nome:'Foco e produtividade', curto:'Foco' }, { id:'dinheiro', nome:'Dinheiro', curto:'Dinheiro' }, { id:'saude', nome:'Saúde e hábitos', curto:'Saúde' },
    { id:'relacoes', nome:'Relações e limites', curto:'Relações' }, { id:'sentido', nome:'Sentido de vida', curto:'Sentido' }, { id:'perdas', nome:'Perdas e transições', curto:'Perdas' }] },
  procrastinacao:{ id:'procrastinacao', NOME:'Mapa da Procrastinação', baixa:'leve', AREAS:[
    { id:'comportamentais', nome:'Sintomas comportamentais', curto:'Comportamento' }, { id:'emocionais', nome:'Sintomas emocionais', curto:'Emoções' },
    { id:'fisicos', nome:'Sintomas físicos', curto:'Corpo' }, { id:'pensamentos', nome:'Pensamentos comuns', curto:'Pensamentos' },
    { id:'gatilhos', nome:'Gatilhos emocionais', curto:'Gatilhos' }, { id:'ambiente', nome:'Ambiente e contexto', curto:'Ambiente' },
    { id:'habitos', nome:'Hábitos e rotina', curto:'Rotina' }, { id:'decisao', nome:'Tomada de decisão', curto:'Decisão' }, { id:'recompensa', nome:'Recompensa e distração', curto:'Distração' }] },
  profissional:{ id:'profissional', NOME:'Mapa Profissional · energia no trabalho', baixa:'leve', rotGeral:'Energia (média)', AREAS:[
    { id:'exaustao', nome:'Exaustão', curto:'Exaustão' }, { id:'distanciamento', nome:'Distanciamento', curto:'Distanciamento' }, { id:'nao_render', nome:'Sensação de não render', curto:'Não render' }] },
  autoestima:{ id:'autoestima', NOME:'Mapa da Autoestima', baixa:'leve', AREAS:[
    { id:'autovalor', nome:'Autovalor', curto:'Autovalor' }, { id:'autocritica', nome:'Autocrítica', curto:'Autocrítica' }, { id:'comparacao', nome:'Comparação', curto:'Comparação' },
    { id:'aprovacao', nome:'Necessidade de aprovação', curto:'Aprovação' }, { id:'exposicao', nome:'Medo de exposição', curto:'Exposição' }, { id:'merecimento', nome:'Merecimento e limites', curto:'Merecimento' }] },
  dinheiro:{ id:'dinheiro', NOME:'Mapa do Dinheiro', baixa:'leve', AREAS:[
    { id:'crencas', nome:'Crenças sobre dinheiro', curto:'Crenças' }, { id:'cobrar', nome:'Cobrar e receber', curto:'Cobrar' }, { id:'emocoes', nome:'Emoções com dinheiro', curto:'Emoções' },
    { id:'organizacao', nome:'Organização', curto:'Organização' }, { id:'impulsos', nome:'Impulsos e autossabotagem', curto:'Impulsos' }, { id:'familia', nome:'Família e dinheiro', curto:'Família' }] }
};
const MA_PLANO_TESTES = ['vida', 'procrastinacao', 'profissional', 'autoestima', 'dinheiro'];   // os Mapas que um Plano pode vincular

/* ---- RETESTE: antes (1ª aplicação) e agora (a última), área por área ---- */
function maRetesteSVG(cfg, hist){
  const a0 = hist[0], a1 = hist[hist.length - 1], n0 = maNotas(a0.areas), n1 = maNotas(a1.areas);
  const W = 360, TOPO = 30, LIN = 48, VAL = 74, BW = W - VAL, H = TOPO + cfg.AREAS.length * LIN + 4;
  const rot0 = maT('Antes ({n}ª · {d})', { n:a0.aplicacao || 1, d:maDataBRCurta(a0.em) }), rot1 = maT('Agora ({n}ª · {d})', { n:a1.aplicacao || hist.length, d:maDataBRCurta(a1.em) });
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${maEsc(maT('Antes e agora em cada área do {mapa}, de 0 a 10', { mapa:maT(cfg.NOME || '') }))}" class="ma-ret-svg">`;
  s += `<rect x="0" y="6" width="22" height="8" rx="4" fill="#D9A93A" fill-opacity=".4"/><text x="28" y="13" font-size="11.5" fill="#4C5670" class="ma-svg-rot">${maEsc(rot0)}</text>`;
  s += `<rect x="178" y="4" width="22" height="12" rx="5" fill="#D9A93A"/><text x="206" y="13" font-size="11.5" font-weight="700" fill="#16203A" class="ma-svg-val">${maEsc(rot1)}</text>`;
  cfg.AREAS.forEach((a, i) => {
    const y = TOPO + i * LIN, v0 = n0[a.id], v1 = n1[a.id], c0 = maFx(cfg, maFaixaDe(cfg, v0)).cor, c1 = maFx(cfg, maFaixaDe(cfg, v1)).cor;
    const w = v => Math.max(3, Math.min(10, +v || 0) / 10 * BW);
    s += `<text x="0" y="${y + 10}" font-size="12.5" font-weight="700" fill="#16203A" class="ma-svg-val">${maEsc(maT(a.nome))}</text>`;
    s += `<rect x="0" y="${y + 16}" width="${BW}" height="9" rx="4.5" fill="#EEE7D8" class="ma-svg-trilho"/>`;
    if(v0 != null && !isNaN(v0)) s += `<rect x="0" y="${y + 16}" width="${w(v0)}" height="9" rx="4.5" fill="${c0}" fill-opacity=".4"/>`;
    s += `<rect x="0" y="${y + 28}" width="${BW}" height="13" rx="6.5" fill="#EEE7D8" class="ma-svg-trilho"/>`;
    if(v1 != null && !isNaN(v1)) s += `<rect x="0" y="${y + 28}" width="${w(v1)}" height="13" rx="6.5" fill="${c1}"/>`;
    s += `<text x="${W}" y="${y + 24}" font-size="11.5" fill="#6B7486" text-anchor="end" class="ma-svg-rot">${maNum(v0)}</text>`;
    s += `<text x="${W}" y="${y + 40}" font-size="14" font-weight="800" fill="#16203A" text-anchor="end" class="ma-svg-val">${maNum(v1)}</text>`;
  });
  return s + '</svg>';
}
function maRetesteDelta(rot, a, b){
  if(a == null || b == null || isNaN(+a) || isNaN(+b)) return '';
  return `<span class="ma-ret-d"><small>${maEsc(rot)}</small><b>${maNum(a)} → ${maNum(b)}</b> ${maSeta(+b - +a)}</span>`;
}
/* hist: a lista de aplicações (aplicacao, em, geral, impacto, areas); com menos de 2, não há o que comparar */
function maRetesteHTML(cfg, hist, titulo){
  if(!hist || hist.length < 2) return '';
  const a0 = hist[0], a1 = hist[hist.length - 1];
  return `<div class="ma-reteste">${titulo ? '<h3 class="ma-ret-tit">' + maEsc(titulo) + '</h3>' : ''}
    <div class="ma-ret-deltas">${maRetesteDelta(maT('Impacto (0 a 10)'), a0.impacto, a1.impacto)}${maRetesteDelta(maT(cfg.rotGeral || 'Média geral'), a0.geral, a1.geral)}</div>
    ${maRetesteSVG(cfg, hist)}
    <p class="ma-nota-peq">${maT('De 0 a 10: números menores são melhores, porque a área pesa menos. Barra clara: antes; barra cheia: agora.')}</p></div>`;
}

/* ---- PLANO DE RESSIGNIFICAÇÃO: os 13 campos ---- */
const PL_CIENCIA = 'Este trabalho é de desenvolvimento humano e não substitui tratamento médico ou psicológico.';
const PL_ETAPAS = { 1:'Sessão 1', 6:'Sessão 6', 12:'Sessão 12' };
const PL_MESES = [[1, 'Mês 1 · Mapeamento'], [2, 'Mês 2 · Intervenção'], [3, 'Mês 3 · Planejamento de vida']];
const PL_SESSOES = ['Motivo e objetivo', 'Bloqueios e ganhos secundários', 'Ponte afetiva (causa raiz)', 'Fechamento do mapeamento',
  'Swish dissociado', 'Criança interior + Reteste', 'Lealdades invisíveis', 'Ponte ao futuro',
  'Ambiente e frequência', 'Rotina e corpo', 'Mapa da próxima área', 'Contrato de autoliderança + Reteste'];
const PL_CAMPOS = [
  { n:1, k:'queixa', t:'Queixa', d:'O que trouxe você até aqui, nas suas palavras.' },
  { n:2, k:'motivo', t:'Motivo', d:'Por que resolver isso agora.' },
  { n:3, k:'objetivo', t:'Objetivo (90 dias)', d:'Uma meta que dá para medir.' },
  { n:4, k:'mapa', t:'Mapa da Vida', d:'As 12 áreas e a nota de cada uma.', auto:true },
  { n:5, k:'bloqueio', t:'Bloqueio', d:'O que bloqueia.' },
  { n:6, k:'causa', t:'Causa raiz (hipótese)', d:'De onde isso pode vir.' },
  { n:7, k:'sessoes', t:'Sessões e técnicas', d:'As 12 sessões, com o objetivo e a técnica de cada uma.' },
  { n:8, k:'passos', t:'Próximos passos', d:'As tarefas da semana.' },
  { n:9, k:'planejamento', t:'Planejamento por área', d:'O próximo ciclo.' },
  { n:10, k:'indicadores', t:'Indicadores', d:'Como medimos a evolução.' },
  { n:11, k:'reteste', t:'Reteste', d:'Nas sessões 6 e 12, os Mapas são refeitos para comparar antes e agora.' },
  { n:12, k:'cuidados', t:'Cuidados', d:'Quando vale procurar também um médico ou um serviço de saúde mental.' },
  { n:13, k:'ciencia', t:'Ciência do cliente', d:'' }
];
const plSessoesPadrao = () => PL_SESSOES.map(t => ({ titulo:t, objetivo:'', tecnica:'', falar:'', pergunta:'', tarefa:'' }));
const plTexto = v => maEsc(String(v || '').trim()).replace(/\n/g, '<br>');
/* leitura do Plano (área, PDF e página do cliente). p: { cliente, etapa, dados, ciente_em, ciente_nome }; H: { vida:[histórico], procrastinacao:[...], ... } */
function plBloco(k, p, H, op){
  op = op || {}; H = H || {};
  const d = p.dados || {}, hv = H.vida || [], ult = hv.length ? hv[hv.length - 1] : null, cv = MA_BASE.vida;
  const corpo = {
    mapa:() => ult && ult.areas && ult.areas.length ? `<div class="pl-mapa"><div class="pl-roda">${maRodaSVG(cv, ult.areas)}</div>
        <ul class="pl-notas">${ult.areas.slice().sort((a, b) => b.nota - a.nota).map(a => `<li><i style="background:${maFx(cv, a.faixa || maFaixaDe(cv, a.nota)).cor}"></i><span>${maEsc(a.nome)}</span><b>${maNum(a.nota)}</b></li>`).join('')}</ul></div>
        <p class="ma-nota-peq">Mapa da Vida de ${maDataBR(ult.em)}. De 0 a 10: quanto maior, mais a área pesa hoje.</p>` : '<p class="pl-vazio">Ainda sem Mapa da Vida respondido.</p>',
    sessoes:() => { const ss = Array.isArray(d.sessoes) && d.sessoes.length ? d.sessoes : plSessoesPadrao();
      /* objetivo e técnica sempre; o que falar, as perguntas e a tarefa da semana só no PDF da terapeuta (op.pdf) */
      const l = (x, k, rot) => String(x[k] || '').trim() ? `<span class="pl-s-l"><i>${rot}:</i> ${plTexto(x[k])}</span>` : '';
      return PL_MESES.map(([m, rot]) => `<div class="pl-mes"><h4>${rot}</h4><ol start="${(m - 1) * 4 + 1}">${ss.slice((m - 1) * 4, m * 4).map(x => `<li><b>${maEsc(x.titulo || '')}</b>${l(x, 'objetivo', 'Objetivo')}${l(x, 'tecnica', 'Técnica')}${op.pdf ? l(x, 'falar', 'O que falar') + l(x, 'pergunta', 'Perguntas') + l(x, 'tarefa', 'Tarefa da semana') : ''}</li>`).join('')}</ol></div>`).join('')
        + (String(d.sugestao || '').trim() ? `<p class="pl-sug">${plTexto(d.sugestao)}</p>` : ''); },
    reteste:() => { const datas = `<ul class="pl-datas"><li><span>Reteste da sessão 6</span><b>${d.reteste6 ? maDataBR(d.reteste6) : 'a definir'}</b></li><li><span>Reteste da sessão 12</span><b>${d.reteste12 ? maDataBR(d.reteste12) : 'a definir'}</b></li></ul>`;
      const g = MA_PLANO_TESTES.map(t => maRetesteHTML(MA_BASE[t], H[t], MA_BASE[t].NOME)).join('');
      return datas + (g || '<p class="pl-vazio">O gráfico de antes e agora aparece depois do primeiro reteste.</p>'); },
    ciencia:() => `<p class="pl-txt"><b>${maEsc(PL_CIENCIA)}</b></p>` + (p.ciente_em ? `<p class="pl-aceito">Aceito por ${maEsc(p.ciente_nome || '')} em ${maDataBR(p.ciente_em)}.</p>` : `<p class="pl-vazio">${op.publico ? 'Confirme logo abaixo que você leu e está de acordo.' : 'Ainda não confirmado pelo cliente.'}</p>`)
  };
  return corpo[k] ? corpo[k]() : null;
}
function plVerHTML(p, H, op){
  const d = p.dados || {}, vazio = '<p class="pl-vazio">A definir com quem te atende.</p>';
  const txt = k => String(d[k] || '').trim() ? `<p class="pl-txt">${plTexto(d[k])}</p>` : vazio;
  return PL_CAMPOS.map(c => { const b = plBloco(c.k, p, H, op);
    return `<section class="pl-campo"><h3><span class="pl-n">${c.n}</span>${maEsc(c.t)}</h3>${c.d ? `<p class="pl-desc">${maEsc(c.d)}</p>` : ''}${b != null ? b : txt(c.k)}</section>`; }).join('');
}

/* ---- ROTEIRO SESSÃO POR SESSÃO (só para quem atende) ----
   maTrilha(teste, calc, op) devolve a Jornada 12 Encontros a partir do resultado de um Mapa, no formato do roteiro-nucleo.js
   (rtJornada): 1 Ponto de virada (motivo, Passo 1) · 2 Destino (meta de 90 dias, Passo 2) · 3 Mapa: bloqueios e ganhos secundários
   (Passo 3) · 4 Mapa: causa raiz (Passo 4) e fechamento · 5 a 8 Caminho: as técnicas do tema · 9 Ambiente e frequência
   · 10 Rotina e corpo · 11 Acordo: compromissos, a próxima área (Passo 6) e a continuidade · 12 Acordo: contrato de autoliderança;
   reaplicar o Mapa nas sessões 6 e 12. As técnicas das sessões 5 a 8 e o texto das sessões 3, 4, 9, 10 e 11 vêm do tema:
   Vida = a área que a pessoa mais quer resolver (+ a 2ª área mais alta na sessão 7); Procrastinação = o perfil predominante
   (+ o segundo); Autoestima e Dinheiro = as 2 áreas mais altas; Profissional = o sinal de energia mais alto ou, sem sinal, a direção.
   Segurança: pensamentos de morte/autolesão (Mapa da Vida) = bloco "Antes de tudo" e nenhuma técnica de regressão;
   substâncias, esgotamento e sintomas no corpo = encaminhamento. op: { cuidado:{...} (do Mapa da Vida), vida:calc do Mapa da Vida }.
   Função pura: não lê a tela nem a rede. Sem o roteiro-nucleo.js (página /plano/), devolve null. */
const MA_TEC = {
  estabilizacao:{ t:'Estabilização e rede de apoio', o:'Fortalecer os recursos do presente e a rede de apoio da pessoa, sem revisitar o passado.', f:'Hoje a gente cuida do presente: quem está com você e o que fazer quando o dia pesar.', tec:'Respiração 5 por 5, lista de pessoas e serviços de apoio (CVV 188, serviços de saúde e quem já acompanha a pessoa) e um plano simples para os momentos difíceis.', p:'Com quem você pode contar quando o dia fica pesado?', ta:'Deixar a lista de apoio no celular e fazer a respiração 5 por 5 duas vezes por dia.' },
  respiracao:{ t:'Respiração 5 por 5 e acolhimento', o:'Dar ao corpo um jeito de sair do estado de alerta antes de agir e acolher a emoção sem brigar com ela.', f:'Antes de agir, a gente acalma o corpo. Vamos treinar uma respiração que você leva para qualquer lugar.', tec:'Respiração 5 por 5 (inspirar contando até 5 e soltar o ar devagar contando até 5) + acolhimento da emoção. Soltar o ar devagar ajuda o corpo a sair do estado de alerta.', p:'Onde, no corpo, você sente a emoção chegar?', ta:'Fazer 3 ciclos de respiração 5 por 5 antes da situação mais pesada do dia e anotar a emoção de 0 a 10, antes e depois.' },
  registro:{ t:'Registro de pensamentos', o:'Perceber o pensamento automático por trás da emoção e encontrar uma leitura mais realista.', f:'Pensamento não é fato. Vamos colocar no papel e procurar uma leitura mais realista.', tec:'Registro de pensamentos: situação, pensamento, emoção (0 a 10) e outra forma de ver.', p:'Que provas você tem de que esse pensamento é verdade? E de que não é?', ta:'Fazer um registro por dia, no momento em que a emoção subir.' },
  ancora:{ t:'Âncora de confiança', o:'Criar um recurso de segurança que a pessoa possa acessar antes das situações que pesam.', f:'Você já se sentiu capaz antes. Vamos guardar essa sensação para usar quando precisar.', tec:'Ancoragem de um estado de confiança a partir de uma lembrança real, ligada a um gesto simples.', p:'Quando você se sentiu capaz, mesmo com medo?', ta:'Usar a âncora antes de uma situação difícil por dia e anotar o que aconteceu.' },
  swish:{ t:'Swish dissociado', o:'Trocar a imagem que dispara o padrão por uma imagem da pessoa já agindo do jeito que deseja.', f:'Vamos trocar a imagem que dispara o padrão por uma imagem sua agindo do jeito que você quer.', tec:'Padrão Swish dissociado: a pessoa se vê de fora, na cena que dispara o padrão e na cena nova.', p:'Como você se vê quando esse padrão já não manda em você?', ta:'Repetir o swish 5 vezes por dia, de preferência antes da situação que dispara o padrão.' },
  ponte:{ t:'Ponte ao futuro', o:'Ensaiar a nova resposta nas situações reais das próximas semanas e fechar o mês de intervenção.', f:'Vamos ensaiar agora as situações das próximas semanas, já com o que você aprendeu.', tec:'Ponte ao futuro com âncora: visualização guiada das situações que disparam o padrão, já com o recurso novo.', p:'Que situação da próxima semana vai mostrar que algo mudou?', ta:'Escolher uma situação real, agir como foi ensaiado e dar uma nota de 0 a 10 ao resultado.' },
  reparentalidade:{ reg:true, t:'Reparentalidade', o:'Oferecer à parte que se sente sem valor o cuidado e o reconhecimento que faltaram.', f:'Hoje o adulto que você é vai cuidar da criança que você foi.', tec:'Reparentalidade: o adulto de hoje acolhe a criança que a pessoa foi.', p:'O que você precisava ouvir quando era criança e não ouviu?', ta:'Dizer a si, todos os dias, uma frase de reconhecimento que gostaria de ter ouvido.' },
  cadeiras:{ t:'Diálogo de cadeiras', o:'Dar voz à parte crítica e à parte que sofre, e fortalecer a voz que cuida.', f:'Vamos dar voz a cada parte: a que critica, a que sofre e a que cuida.', tec:'Diálogo de cadeiras: a voz crítica, a voz que sofre e a voz que cuida, cada uma no seu lugar.', p:'O que a sua voz crítica está tentando proteger em você?', ta:'Quando a crítica aparecer, responder por escrito com a voz que cuida.' },
  linha:{ reg:true, t:'Ressignificação na linha do tempo', o:'Revisitar, com segurança, a origem da crença e dar a ela um novo significado.', f:'Vamos voltar, com segurança, ao lugar onde essa crença começou e dar a ela um novo significado.', tec:'Ressignificação de linha do tempo.', p:'Quando foi a primeira vez que você sentiu isso?', ta:'Escrever a frase antiga e a frase nova; ler a nova em voz alta pela manhã.' },
  crianca:{ reg:true, t:'Criança interior', o:'Acolher a parte mais nova que ainda reage ao que viveu.', f:'Vamos acolher a parte mais nova de você que ainda reage ao que viveu.', tec:'Visualização da criança interior, com o adulto de hoje oferecendo proteção e cuidado.', p:'Do que essa criança precisa hoje para se sentir segura?', ta:'Escrever uma carta curta do adulto de hoje para a criança que você foi.' },
  lealdades:{ t:'Lealdades invisíveis', o:'Perceber o que se repete da família por fidelidade e escolher o que levar adiante.', f:'Às vezes a gente repete a família por amor. Vamos escolher o que levar adiante.', tec:'Lealdades invisíveis: um mapa simples da família e frases de permissão.', p:'Se você mudar isso, quem da sua família você sente que estaria deixando para trás?', ta:'Listar 3 coisas da família que você leva com orgulho e 1 que escolhe deixar.' },
  micro:{ t:'Micro-hábitos', o:'Transformar a intenção num passo tão pequeno que não dá para adiar.', f:'Não precisa de força de vontade: precisa de um passo tão pequeno que não dá para adiar.', tec:'Micro-hábitos: um passo de 2 minutos preso a algo que a pessoa já faz todo dia, com registro.', p:'Qual é o menor passo que ainda conta como começar?', ta:'Fazer o micro-hábito todos os dias e marcar no calendário.' },
  eisenhower:{ t:'Cartografia mental e matriz de Eisenhower', o:'Tirar as tarefas da cabeça, separar o urgente do importante e decidir por onde começar.', f:'Vamos tirar tudo da cabeça, colocar no papel e decidir por onde começar.', tec:'Cartografia mental (tudo o que ocupa a cabeça, no papel) + matriz de Eisenhower.', p:'Se só desse para fazer uma coisa esta semana, qual faria mais diferença?', ta:'Montar a matriz no início da semana e escolher as 3 tarefas importantes.' },
  fatiar:{ t:'Tarefa fatiada em 15 minutos', o:'Tirar o peso do começo, com blocos curtos e o celular fora do alcance.', f:'O começo é a parte mais pesada. Vamos fazer só 15 minutos, com o celular longe.', tec:'Tarefa fatiada em blocos de 15 minutos + celular fora do alcance + uma pequena recompensa ao fim de cada bloco.', p:'O que dá para fazer nos próximos 15 minutos?', ta:'Fazer um bloco de 15 minutos por dia na tarefa adiada, com o celular em outro cômodo.' },
  minimas:{ t:'Feito antes de perfeito', o:'Trocar a régua do perfeito por metas mínimas que dá para entregar.', f:'Feito é melhor que perfeito. Vamos definir a versão boa o suficiente.', tec:'Metas mínimas ("feito antes de perfeito") + registro de pensamentos do perfeccionismo.', p:'Como seria uma versão boa o suficiente disso?', ta:'Entregar uma coisa na versão mínima e anotar o que de fato aconteceu.' },
  exposicao:{ t:'Exposição em pequenos passos', o:'Enfrentar aos poucos as situações de avaliação, da mais leve à mais pesada.', f:'Vamos subir um degrau de cada vez, do mais leve ao mais pesado.', tec:'Escada de exposição (situações de 0 a 10) + âncora de confiança.', p:'Qual é o degrau mais leve que você toparia subir esta semana?', ta:'Subir um degrau da escada e anotar o medo antes e depois, de 0 a 10.' },
  intencao:{ t:'Intenção positiva e novas escolhas', o:'Honrar o que o padrão tenta garantir (proteção, alívio, pertencimento) e escolher um jeito novo de atender essa necessidade.', f:'Esse padrão tenta cuidar de algo em você. Vamos achar outro jeito de cuidar disso.', tec:'Intenção positiva + geração de novas escolhas, ensaiadas na sessão.', p:'Se esse padrão quisesse algo de bom para você, o que seria?', ta:'Usar a nova escolha pelo menos uma vez por dia e anotar como foi.' },
  limites:{ t:'Treino de limites', o:'Ensaiar dizer não e pedir o que precisa, sem culpa e sem agressividade.', f:'Dizer não para algo é dizer sim para você. Vamos ensaiar aqui antes.', tec:'Ensaio de frases de limite (role-play) + escada de situações, da mais fácil à mais difícil.', p:'Para quem é mais difícil dizer não? O que você teme que aconteça?', ta:'Dizer um não pequeno por dia e anotar a reação real da outra pessoa.' },
  cobranca:{ t:'Ensaio de cobrança', o:'Dizer o próprio preço e cobrar com calma, sem se justificar.', f:'O seu trabalho tem valor. Vamos treinar dizer o preço com calma, sem se justificar.', tec:'Ensaio de cobrança (role-play) + âncora de confiança.', p:'Que frase você diria se tivesse certeza do seu valor?', ta:'Dizer o preço em voz alta 3 vezes por dia e fazer uma cobrança real.' },
  redes:{ t:'Ajuste de ambiente nas redes', o:'Diminuir a exposição ao que alimenta a comparação.', f:'O que você vê todo dia mexe com o que você sente. Vamos ajustar o seu ambiente nas redes.', tec:'Ajuste de ambiente nas redes sociais: deixar de seguir, silenciar perfis e limitar horários.', p:'Depois de ver quais perfis você se sente pior?', ta:'Silenciar 10 perfis e usar as redes só em dois horários por dia.' },
  financas:{ t:'Planejamento do dinheiro', o:'Enxergar o que entra e o que sai e separar o dinheiro pessoal do dinheiro do trabalho.', f:'Olhar os números com calma diminui o peso. Vamos enxergar o que entra e o que sai.', tec:'Planejamento (Passo 6) com registro semanal de entradas e saídas. O foco é a relação emocional com o dinheiro, não consultoria de investimento.', p:'O que você sente quando olha os números?', ta:'Anotar tudo o que entra e sai por 7 dias e separar uma conta para o trabalho.' },
  modelagem:{ t:'Modelagem de excelência', o:'Descobrir como a pessoa já funciona bem em algum contexto e levar essa estratégia para onde há dificuldade.', f:'Você já faz algo muito bem em algum lugar da sua vida. Vamos levar esse jeito para cá.', tec:'Modelagem de excelência (da própria pessoa ou de uma referência) + micro-hábitos.', p:'Em que parte da sua vida você já faz isso bem? Como você faz?', ta:'Aplicar um passo da sua própria estratégia de sucesso na área que pede mudança.' },
  reframing:{ t:'Reestruturação de significado', o:'Encontrar um novo sentido para a culpa ou para o conflito que pesa.', f:'A mesma situação pode ter outros significados. Vamos procurar juntos.', tec:'Reestruturação de significado (reframing) de contexto e de conteúdo.', p:'Que outro significado essa situação pode ter?', ta:'Escrever a situação que mais pesa e três outras formas de olhar para ela.' },
  lacos:{ t:'Corte de laços por visualização', o:'Soltar a dependência emocional, mantendo o que é bom na relação.', f:'Vamos soltar a dependência e manter o que é bom na relação.', tec:'Corte de laços por visualização, com o adulto de hoje no comando.', p:'O que você espera da outra pessoa que poderia dar a si?', ta:'Fazer uma coisa por dia por você, sem esperar a aprovação de ninguém.' },
  valores:{ t:'Valores e direção', o:'Clarear o que importa para a pessoa e usar isso como bússola das escolhas.', f:'Quando você sabe o que importa, fica mais fácil escolher. Vamos achar a sua bússola.', tec:'Hierarquia de valores + uma ação por semana alinhada a eles.', p:'O que precisa estar presente na sua vida para ela fazer sentido?', ta:'Escolher uma ação pequena por semana ligada ao seu valor principal.' },
  luto:{ t:'Acolhimento da perda', o:'Dar lugar à perda ou à mudança e reconstruir a rotina com o que fica.', f:'Essa perda merece espaço. Vamos dar lugar a ela, no seu tempo.', tec:'Acolhimento + carta de despedida ou ritual simbólico. Luto muito intenso ou trauma: encaminhar para acompanhamento profissional adequado.', p:'O que você ainda não conseguiu dizer sobre essa perda?', ta:'Escrever uma carta para o que foi perdido e escolher um gesto simbólico de despedida.' }
};
/* temas: tema (frase para os textos), tecs (sessões 5 a 8), bloq (sessão 3), raiz (pergunta da sessão 4), amb (sessão 9), rot (sessão 10), prox (sessão 11), meta (exemplo da sessão 2) */
const MA_TEMAS = {
  vida:{
    emocoes:{ tema:'as emoções', tecs:['respiracao', 'registro', 'ancora', 'ponte'], bloq:'emoções intensas que tomam conta do dia', raiz:'Quando você aprendeu que essa emoção era perigosa ou proibida?', amb:'Combinar 2 pausas fixas por dia para respirar, longe do celular.', rot:'Cuidar do sono (horário fixo para deitar) e observar como ele mexe com as emoções.', meta:'perceber a emoção subindo e usar a respiração antes de reagir na maior parte das vezes' },
    autoestima:{ tema:'a autoestima', tecs:['reparentalidade', 'cadeiras', 'swish', 'ponte'], bloq:'a autocrítica e o medo do julgamento', raiz:'Quem, na sua história, fazia você se sentir pouco?', amb:'Deixar à vista uma lista com 3 conquistas reais e reler pela manhã.', rot:'Incluir um cuidado com o corpo por dia, como gesto de respeito a si.', meta:'responder à autocrítica com a voz que cuida e se posicionar em __ situações por semana' },
    amor:{ tema:'o relacionamento amoroso', tecs:['intencao', 'lacos', 'limites', 'ponte'], bloq:'os padrões que se repetem nos relacionamentos', raiz:'Onde você viu, pela primeira vez, esse jeito de amar?', amb:'Combinar um momento da semana só seu, sem depender da outra pessoa.', rot:'Observar o corpo nas conversas difíceis e pausar quando a tensão subir.', meta:'dizer o que precisa na relação e manter um momento semanal só seu' },
    familia:{ tema:'a convivência em família', tecs:['lealdades', 'reframing', 'limites', 'ponte'], bloq:'os conflitos, as cobranças e a dificuldade com limites em casa', raiz:'O que se repete hoje que você já viveu na sua família de origem?', amb:'Combinar em casa um horário e um lugar para conversar sem telas.', rot:'Reservar um tempo de descanso que não seja cuidar de alguém.', meta:'ter uma conversa semanal sem telas em casa e colocar um limite claro quando preciso' },
    carreira:{ tema:'a carreira', tecs:['valores', 'ancora', 'swish', 'ponte'], bloq:'a dúvida sobre o rumo e a sensação de não estar no lugar certo', raiz:'Que mensagem você recebeu, cedo, sobre trabalho e sucesso?', amb:'Separar 30 minutos por semana para pesquisar e conversar sobre o rumo profissional.', rot:'Observar em que horário do dia você rende mais e proteger esse horário.', meta:'definir o próximo passo profissional e dar __ ações concretas nessa direção' },
    energia:{ tema:'a energia', tecs:['eisenhower', 'limites', 'respiracao', 'ponte'], bloq:'o peso de carregar tudo sem dividir', raiz:'Quando você aprendeu que precisava dar conta de tudo sem pedir ajuda?', amb:'Delegar ou cortar uma tarefa por semana.', rot:'Pausas curtas a cada 90 minutos e um horário fixo para encerrar o dia.', meta:'encerrar o dia no horário combinado e delegar ou cortar uma tarefa por semana' },
    foco:{ tema:'o foco e a produtividade', tecs:['micro', 'fatiar', 'eisenhower', 'ponte'], bloq:'o adiamento e os muitos começos sem fim', raiz:'Quando terminar as coisas passou a ser pesado para você?', amb:'Celular fora do alcance nos blocos de foco e o lugar de trabalho preparado na véspera.', rot:'Dormir e acordar em horários parecidos: a rotina do corpo sustenta o foco.', meta:'concluir as 3 tarefas importantes da semana em __ de cada 4 semanas' },
    dinheiro:{ tema:'a relação com o dinheiro', tecs:['linha', 'cobranca', 'lealdades', 'ponte'], bloq:'a ansiedade, a culpa ou a dificuldade de cobrar e organizar o dinheiro', raiz:'Que frases sobre dinheiro você ouvia em casa?', amb:'Escolher um dia e um horário fixos na semana para olhar as contas com calma.', rot:'Respirar antes de abrir o extrato e observar o que o corpo sente.', meta:'olhar as contas toda semana no horário combinado e cobrar o valor justo' },
    saude:{ tema:'a saúde e os hábitos', tecs:['micro', 'intencao', 'respiracao', 'ponte'], bloq:'a dificuldade de manter os hábitos que fazem bem', raiz:'O que cuidar de si significava na sua casa?', amb:'Deixar pronto na véspera o que o hábito precisa (roupa, garrafa de água, comida).', rot:'Escolher um hábito pequeno de sono, um de alimentação e um de movimento.', med:true, meta:'manter um hábito de sono, um de alimentação e um de movimento em __ de 7 dias' },
    relacoes:{ tema:'as relações e os limites', tecs:['limites', 'intencao', 'ancora', 'ponte'], bloq:'a dificuldade de dizer não e a sensação de não pertencer', raiz:'Em que momento você aprendeu que precisava agradar para ter o seu lugar?', amb:'Combinar um encontro por semana com alguém com quem você fica à vontade.', rot:'Observar o corpo quando diz sim querendo dizer não.', meta:'dizer não quando quer dizer não e ter um encontro semanal com quem faz bem' },
    sentido:{ tema:'o sentido de vida', tecs:['valores', 'crianca', 'micro', 'ponte'], bloq:'o vazio e a sensação de viver no automático', raiz:'Quando você deixou de fazer o que dava sentido para a sua vida?', amb:'Reservar um horário fixo na semana para algo que tenha significado para você.', rot:'Incluir no dia um momento de presença: uma caminhada ou uma refeição sem tela.', meta:'voltar a fazer, toda semana, uma atividade que tenha significado' },
    perdas:{ tema:'a perda ou a transição', tecs:['luto', 'linha', 'reframing', 'ponte'], bloq:'a perda, a separação ou a mudança que ainda pesa', raiz:'O que essa perda tocou que já doía antes?', amb:'Criar um pequeno ritual semanal de cuidado e de lembrança.', rot:'Cuidar do básico: sono, alimentação e alguém por perto. Luto muito intenso ou trauma: encaminhar para acompanhamento profissional adequado.', meta:'retomar a rotina básica (sono, alimentação, contato com alguém) com um ritual semanal de lembrança' }
  },
  procrastinacao:{
    perfeccionista:{ nome:'Perfeccionista', tema:'a procrastinação ligada ao perfeccionismo', tecs:['registro', 'minimas', 'swish', 'ponte'], bloq:'a exigência de que tudo saia perfeito antes de começar', raiz:'De quem você ouvia que errar não era aceitável?', amb:'Definir, antes de começar, o que é "pronto" para cada tarefa.', rot:'Encerrar o dia num horário combinado, mesmo que nem tudo esteja perfeito.', prox:'Mapa da Autoestima', meta:'entregar no prazo, na versão "boa o suficiente", __ tarefas que hoje ficam paradas' },
    medo:{ nome:'Medo de falhar', tema:'a procrastinação ligada ao medo de falhar', tecs:['swish', 'ancora', 'exposicao', 'ponte'], bloq:'o receio de errar ou de passar por uma avaliação', raiz:'Quando você sentiu, pela primeira vez, que falhar era perigoso?', amb:'Começar as tarefas de avaliação num lugar tranquilo e conhecido.', rot:'Usar a respiração antes das entregas e observar a tensão do corpo.', prox:'Mapa da Autoestima', meta:'começar as tarefas de avaliação no dia combinado, sem adiar' },
    sobrecarga:{ nome:'Sobrecarga emocional', tema:'a procrastinação ligada à sobrecarga emocional', tecs:['respiracao', 'registro', 'eisenhower', 'ponte'], bloq:'as emoções intensas perto da tarefa, que fazem adiar para aliviar', raiz:'Em que momento da vida sentir demais virou algo para evitar?', amb:'Ter um canto calmo para começar a tarefa difícil e uma pausa curta combinada.', rot:'Cuidar do sono e incluir uma pausa para respirar entre uma tarefa e outra.', prox:'Análise de Ansiedade', meta:'começar a tarefa difícil depois de uma pausa para respirar, em vez de adiar' },
    desorganizado:{ nome:'Desorganizado', tema:'a procrastinação ligada à rotina e ao ambiente', tecs:['micro', 'modelagem', 'fatiar', 'ponte'], bloq:'a falta de uma estrutura que torne o começo mais fácil', raiz:'Como era a rotina na sua casa quando você era criança?', amb:'Ajuste do ambiente: lugar de trabalho organizado, celular longe, boa luz e um horário fixo para começar.', rot:'Montar uma rotina mínima de manhã e de noite, com horários parecidos todo dia.', prox:'Mapa da Vida (para escolher a próxima área)', meta:'manter uma rotina mínima de começo do dia em __ de 7 dias' },
    sem_direcao:{ nome:'Sem direção', tema:'a procrastinação ligada à falta de direção', tecs:['eisenhower', 'valores', 'micro', 'ponte'], bloq:'objetivos e prioridades pouco claros', raiz:'Quando você deixou de confiar nas próprias escolhas?', amb:'Deixar o objetivo de 90 dias e as 3 prioridades da semana à vista.', rot:'Revisar as metas toda segunda-feira, num horário fixo.', prox:'Mapa Profissional', obj:true, meta:'definir as 3 prioridades de cada semana e cumprir ao menos a primeira' },
    distraido:{ nome:'Distraído', tema:'a procrastinação ligada à distração', tecs:['fatiar', 'swish', 'micro', 'ponte'], bloq:'o que é prazeroso no momento, como o celular, ganhando da tarefa', raiz:'O que a distração alivia em você?', amb:'Celular fora do alcance e notificações desligadas durante os blocos de 15 minutos.', rot:'Combinar horários para as redes sociais e observar o sono depois das telas.', prox:'Mapa da Vida (para escolher a próxima área)', meta:'fazer __ blocos de 15 minutos por dia na tarefa adiada, com o celular longe' }
  },
  profissional:{
    exaustao:{ nome:'Exaustão', tema:'a exaustão no trabalho', tecs:['eisenhower', 'limites', 'respiracao', 'ponte'], bloq:'o cansaço que não passa nem nas folgas', raiz:'Quando você aprendeu que descansar era perder tempo?', amb:'Encerrar o trabalho num horário combinado e silenciar as notificações fora dele.', rot:'Sono, pausas e movimento leve; observar os sinais do corpo.', prox:'Mapa da Vida (para rever Energia e Saúde)', meta:'encerrar o trabalho no horário combinado e ter folgas sem notificações' },
    distanciamento:{ nome:'Distanciamento', tema:'o distanciamento do trabalho', tecs:['valores', 'intencao', 'modelagem', 'ponte'], bloq:'a perda de sentido e o modo "só o mínimo"', raiz:'O que fez você escolher esse trabalho, lá no começo?', amb:'Reservar um tempo da semana para a parte do trabalho que ainda traz sentido.', rot:'Marcar o fim do expediente com um ritual simples de saída.', prox:'Análise de Traços de Caráter', meta:'reservar toda semana um tempo para a parte do trabalho que traz sentido' },
    nao_render:{ nome:'Sensação de não render', tema:'a sensação de não render', tecs:['registro', 'ancora', 'modelagem', 'ponte'], bloq:'a dúvida sobre a própria capacidade', raiz:'De quem você ouvia que nunca era suficiente?', amb:'Anotar no fim do dia 3 coisas que foram feitas, por menores que sejam.', rot:'Observar como o sono e as pausas mexem com a concentração.', prox:'Mapa da Autoestima', meta:'registrar o que foi feito todo dia e baixar a nota de "não rendo" de __ para __' },
    direcao:{ nome:'Direção profissional', tema:'a direção profissional', tecs:['valores', 'modelagem', 'ancora', 'ponte'], bloq:'a distância entre os interesses e o trabalho de hoje', raiz:'Que mensagem você recebeu, cedo, sobre que trabalho "dava certo"?', amb:'Separar 30 minutos por semana para explorar as áreas que combinam com os seus interesses.', rot:'Observar em que horário você rende mais e proteger esse horário.', prox:'Mapa da Procrastinação, se o plano emperrar na hora de executar', meta:'escolher uma direção e dar __ passos concretos nela (conversas, cursos, projetos)' }
  },
  autoestima:{
    autovalor:{ nome:'Autovalor', tema:'o autovalor', tecs:['reparentalidade', 'cadeiras', 'ancora', 'ponte'], bloq:'a sensação de não ser suficiente', raiz:'Quando você sentiu, pela primeira vez, que precisava provar o seu valor?', amb:'Deixar à vista 3 qualidades suas, confirmadas por pessoas de confiança.', rot:'Um cuidado com o corpo por dia, como gesto de respeito a si.', prox:'Análise de Traços de Caráter', meta:'reconhecer uma conquista por dia e aceitar um elogio sem desmerecer' },
    autocritica:{ nome:'Autocrítica', tema:'a autocrítica', tecs:['registro', 'reparentalidade', 'cadeiras', 'ponte'], bloq:'a voz interna dura que não perdoa erro', raiz:'De quem é, originalmente, essa voz que critica?', amb:'Anotar uma coisa que deu certo no fim de cada dia.', rot:'Observar onde a autocrítica aparece no corpo e respirar antes de responder a ela.', prox:'Análise de Traços de Caráter', meta:'responder à autocrítica com a voz que cuida na maior parte das vezes' },
    comparacao:{ nome:'Comparação', tema:'a comparação', tecs:['registro', 'redes', 'valores', 'ponte'], bloq:'o hábito de se medir pela vida dos outros', raiz:'Com quem compararam você na infância?', amb:'Silenciar os perfis que pesam e limitar os horários das redes.', rot:'Trocar o primeiro minuto do dia nas redes por um minuto de respiração.', prox:'Análise de Traços de Caráter', meta:'usar as redes só nos horários combinados e medir o próprio avanço pelos próprios valores' },
    aprovacao:{ nome:'Necessidade de aprovação', tema:'a necessidade de aprovação', tecs:['intencao', 'limites', 'ancora', 'ponte'], bloq:'o sim no lugar do não, para evitar conflito', raiz:'O que acontecia na sua casa quando você discordava?', amb:'Antes de responder a um pedido, dizer "vou ver e te respondo".', rot:'Perceber o aperto no corpo quando diz sim querendo dizer não.', prox:'Análise DISC', meta:'responder "vou ver e te respondo" e dizer não quando quer dizer não' },
    exposicao:{ nome:'Medo de exposição', tema:'o medo de se expor', tecs:['swish', 'ancora', 'exposicao', 'ponte'], bloq:'a sensação de ser uma fraude e o medo do julgamento', raiz:'Quando se mostrar passou a ser arriscado para você?', amb:'Preparar um lugar e um horário para gravar, publicar ou se apresentar.', rot:'Respirar e soltar o corpo antes de se expor.', prox:'Mapa Profissional', meta:'se expor (publicar, apresentar, falar) __ vezes por semana' },
    merecimento:{ nome:'Merecimento e limites', tema:'o merecimento e os limites', tecs:['linha', 'limites', 'intencao', 'ponte'], bloq:'aceitar menos do que merece e sentir culpa ao se cuidar', raiz:'Onde você aprendeu que as necessidades dos outros vinham antes das suas?', amb:'Bloquear na agenda um tempo só seu, como compromisso.', rot:'Um cuidado consigo por dia, sem culpa: sono, comida, descanso.', prox:'Mapa do Dinheiro', meta:'manter um tempo só seu na agenda toda semana, sem culpa' }
  },
  dinheiro:{
    crencas:{ nome:'Crenças sobre dinheiro', tema:'as crenças sobre dinheiro', tecs:['linha', 'registro', 'swish', 'ponte'], bloq:'frases antigas que dizem que dinheiro é difícil, sujo ou perigoso', raiz:'Que frases sobre dinheiro você ouvia em casa?', amb:'Deixar à vista a frase nova sobre dinheiro.', rot:'Observar o que o corpo sente quando o assunto é ganhar mais.', prox:'Análise de Traços de Caráter', meta:'trocar a frase antiga sobre dinheiro por uma nova e agir de acordo com ela em __ situações' },
    cobrar:{ nome:'Cobrar e receber', tema:'a dificuldade de cobrar e receber', tecs:['swish', 'cobranca', 'ancora', 'ponte'], bloq:'o desconforto de dizer o preço e de cobrar', raiz:'Quando pedir algo para si começou a parecer errado?', amb:'Deixar o preço escrito e a mensagem de cobrança pronta.', rot:'Respirar antes de dizer o preço e manter a voz firme e calma.', prox:'Mapa da Autoestima', meta:'dizer o preço sem desconto não pedido e cobrar em dia' },
    emocoes:{ nome:'Emoções com dinheiro', tema:'as emoções com o dinheiro', tecs:['respiracao', 'registro', 'micro', 'ponte'], bloq:'a ansiedade e a culpa que fazem evitar olhar as contas', raiz:'Como era o clima em casa quando faltava dinheiro?', amb:'Um dia e um horário fixos na semana para olhar o saldo, com calma.', rot:'Cuidar do sono: dinheiro que tira o sono pede uma rotina de desligar.', prox:'Análise de Ansiedade', meta:'olhar o saldo toda semana no horário combinado, com a ansiedade de 0 a 10 mais baixa' },
    organizacao:{ nome:'Organização', tema:'a organização do dinheiro', tecs:['financas', 'micro', 'eisenhower', 'ponte'], bloq:'não saber quanto entra e quanto sai', raiz:'Como o dinheiro era organizado, ou não, na sua família?', amb:'Separar a conta pessoal da conta do trabalho e marcar um horário semanal para as contas.', rot:'Um micro-hábito diário de registro, de 2 minutos.', prox:'Mapa da Procrastinação', meta:'registrar entradas e saídas toda semana e separar o dinheiro pessoal do dinheiro do trabalho' },
    impulsos:{ nome:'Impulsos e autossabotagem', tema:'os impulsos e a autossabotagem com dinheiro', tecs:['intencao', 'micro', 'respiracao', 'ponte'], bloq:'comprar para aliviar emoções e voltar ao aperto quando a vida melhora', raiz:'O que comprar alivia em você?', amb:'Tirar os cartões salvos dos aplicativos e esperar um dia antes de compras não planejadas.', rot:'Perceber a emoção no corpo antes de comprar e respirar.', prox:'Análise de Traços de Caráter', meta:'esperar um dia antes de toda compra não planejada' },
    familia:{ nome:'Família e dinheiro', tema:'a história da família com o dinheiro', tecs:['linha', 'limites', 'lealdades', 'ponte'], fixo7:true, bloq:'repetir a família e sentir que precisa salvar alguém', raiz:'Quem da sua família você sente que estaria deixando para trás se ganhasse mais?', amb:'Definir um limite claro antes dos pedidos de empréstimo.', rot:'Observar o corpo quando alguém da família pede dinheiro.', prox:'Raízes em Família', meta:'decidir com calma, por um limite combinado, os pedidos de dinheiro da família' }
  }
};
const MA_TRILHA_NOME = { vida:'Mapa da Vida', procrastinacao:'Mapa da Procrastinação', profissional:'Mapa Profissional', autoestima:'Mapa da Autoestima', dinheiro:'Mapa do Dinheiro' };
const MA_PERFIL_DA_AREA = { comportamentais:'distraido', emocionais:'sobrecarga', fisicos:'sobrecarga', pensamentos:'perfeccionista', gatilhos:'medo', ambiente:'desorganizado', habitos:'desorganizado', decisao:'sem_direcao', recompensa:'distraido' };
/* "o foco" -> "do foco", "as emoções" -> "das emoções" */
const maDe = t => String(t).replace(/^(o|a|os|as) /, (m, a) => 'd' + a + ' ');
/* as áreas (0 a 10) de qualquer formato: calc da tela (maCalcDe) ou a resposta guardada (no Profissional, a energia) */
function maTrilhaAreas(c){
  const ob = v => Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object' ? v : [];
  return (ob(c.areas).length ? ob(c.areas) : ob(c.energia)).map(a => ({ id:a.id, nome:a.nome, nota:+a.nota, faixa:a.faixa, mapa:a.mapa })).filter(a => !isNaN(a.nota)).sort((a, b) => b.nota - a.nota);
}
function maTrilha(teste, calc, op){
  op = op || {}; const c = calc || {}, T = MA_TEMAS[teste]; if(!T || typeof rtJornada !== 'function') return null;
  const areas = maTrilhaAreas(c), alertas = (Array.isArray(c.alertas) ? c.alertas : []).map(a => a && a.id), tem = id => alertas.indexOf(id) > -1;
  const cu = Object.assign({}, op.cuidado || {}, teste === 'vida' ? c.cuidado || {} : {});
  const nomeMapa = MA_TRILHA_NOME[teste];
  let A = null, B = null, base = '', resumo = '', prox = '', avisos = [], nota10 = [], falar1 = '';
  const nt = v => maNum(v);
  if(teste === 'vida'){
    const porId = id => areas.find(a => a.id === id);
    const top = (Array.isArray(c.top3) && c.top3.length ? c.top3.map(a => porId(a.id) || a) : areas.slice(0, 3));
    const a1 = (c.foco && porId(c.foco)) || top[0] || areas[0];
    if(!a1) return null;
    const a2 = top.concat(areas).find(a => a && a.id !== a1.id && +a.nota >= 4);
    A = Object.assign({ id:a1.id }, T[a1.id]); B = a2 ? Object.assign({ id:a2.id }, T[a2.id]) : null;
    base = (c.foco ? 'Área que a pessoa mais quer resolver: ' : 'Área mais alta: ') + a1.nome + ' (' + nt(a1.nota) + ')' + (a2 ? ' · 2ª área mais alta usada na sessão 7: ' + a2.nome + ' (' + nt(a2.nota) + ')' : '');
    resumo = (c.foco ? 'que a área que você mais quer resolver agora é ' : 'que a área que mais pesa hoje é ') + a1.nome + ' (' + nt(a1.nota) + ' de 10)' + (a2 ? ', seguida de ' + a2.nome : '');
    /* sessão 1 com foco: separa a queixa escolhida da nota medida */
    if(c.foco && porId(c.foco)){
      const alta = areas[0], seg2 = areas.find(a => alta && a.id !== alta.id && a.id !== a1.id);
      const imp = c.impacto != null && c.impacto !== '' && !isNaN(+c.impacto) ? ' (e disse que isso atrapalha ' + nt(+c.impacto) + ' de 10 a sua vida hoje)' : '';
      falar1 = 'Este resultado não é um diagnóstico e não define quem você é: é um retrato de agora. Você trouxe ' + a1.nome + ' como prioridade para resolver agora' + imp + '. '
        + (alta && alta.id !== a1.id
          ? 'No Mapa, a área que apareceu mais alta foi ' + alta.nome + ' (' + nt(alta.nota) + ' de 10)' + (seg2 ? ', seguida de ' + seg2.nome + ' (' + nt(seg2.nota) + ')' : '') + ', e ' + a1.nome + ' ficou em ' + nt(a1.nota) + ' de 10. Vamos entender juntos como essas áreas se ligam.'
          : 'No Mapa, ela também apareceu como a área mais alta (' + nt(a1.nota) + ' de 10)' + (a2 ? ', seguida de ' + a2.nome + ' (' + nt(a2.nota) + ')' : '') + '.')
        + ' Faz sentido para você?';
    }
    const seg = top.concat(areas).filter(a => a && a.id !== a1.id), n1 = seg[0], n2 = seg[1];
    const mapaDe = a => !a ? '' : !a.mapa ? '' : /^Plano/.test(a.mapa) ? 'sem Mapa próprio: entra no Plano como planejamento por área' : a.mapa;
    prox = n1 ? n1.nome + (mapaDe(n1) ? ' (' + mapaDe(n1) + ')' : '') + (n2 ? '; depois, ' + n2.nome + (mapaDe(n2) ? ' (' + mapaDe(n2) + ')' : '') : '') : 'a próxima área do Mapa da Vida';
    if(A.med) nota10.push('Sintomas no corpo que persistem (fadiga extrema, insônia longa): recomendar médico, sem deixar de acompanhar.');
  } else if(teste === 'procrastinacao'){
    const pf = (Array.isArray(c.perfis) ? c.perfis : []).filter(p => p && T[p.id]);
    const k1 = pf[0] ? pf[0].id : areas[0] ? MA_PERFIL_DA_AREA[areas[0].id] : 'distraido';
    const k2 = pf[1] ? pf[1].id : (areas.map(a => MA_PERFIL_DA_AREA[a.id]).find(k => k && k !== k1 && areas.find(a => MA_PERFIL_DA_AREA[a.id] === k && a.nota >= 6)) || null);
    A = Object.assign({ id:k1 }, T[k1]); B = k2 ? Object.assign({ id:k2 }, T[k2]) : null;
    base = pf.length ? 'Perfil predominante: ' + A.nome + (B ? ' · segundo perfil (sessão 7): ' + B.nome : '') : 'Nenhum perfil se destacou: o roteiro parte da área mais alta, ' + (areas[0] ? areas[0].nome + ' (' + nt(areas[0].nota) + ')' : '') + '.';
    resumo = pf.length ? 'o perfil ' + A.nome + (B ? ', junto com o perfil ' + B.nome : '') : 'que o peso maior está em ' + (areas[0] ? areas[0].nome : 'uma das áreas');
    prox = A.prox;
    if(tem('fisicos')){ nota10.push('O corpo está dando sinais (sintomas físicos altos): recomendar médico, sem deixar de acompanhar. O Mapa não diz que a causa é a procrastinação.'); avisos.push('Sintomas físicos altos: recomendar médico, sem deixar de acompanhar.'); }
    if(tem('emocionais')) avisos.push('Sintomas emocionais muito altos: vale aplicar a Análise de Ansiedade e, se o sofrimento estiver intenso, encaminhar para acompanhamento profissional adequado.');
  } else if(teste === 'profissional'){
    const en = areas.filter(a => T[a.id] && a.nota >= 4);
    const k1 = en[0] ? en[0].id : 'direcao', k2 = en[1] ? en[1].id : (k1 !== 'direcao' ? 'direcao' : null);
    A = Object.assign({ id:k1 }, T[k1]); B = k2 ? Object.assign({ id:k2 }, T[k2]) : null;
    const ints = (Array.isArray(c.top3) ? c.top3 : []).map(a => a && a.nome).filter(Boolean), forcas = (Array.isArray(c.forcas) ? c.forcas : []).slice(0, 3), dec = c.decisao && c.decisao.nome;
    base = (en[0] ? 'Energia: ' + en[0].nome + ' em ' + (en[0].nota >= 7 ? 'prioridade' : 'atenção') + ' (' + nt(en[0].nota) + ')' : 'Energia sem sinais altos: o roteiro foca na direção profissional')
      + (ints.length ? ' · interesses: ' + ints.join(', ') : '') + (dec ? ' · decisão: ' + dec : '');
    resumo = en[0] ? 'que, na energia do trabalho, o sinal mais alto é ' + en[0].nome + ' (' + nt(en[0].nota) + ' de 10)' : 'a sua direção profissional' + (ints.length ? ', com interesses em ' + rtLista(ints) : '');
    A.extra = { ints, forcas };
    prox = A.prox;
    if(tem('esgotamento') || areas.some(a => a.id === 'exaustao' && a.nota >= 7)){ nota10.push('Sinais de esgotamento altos: recomendar médico (quem avalia esgotamento é o médico), sem deixar de acompanhar.'); avisos.push('Sinais de esgotamento altos: recomendar médico, junto com as sessões.'); }
  } else {
    const t2 = (Array.isArray(c.top2) && c.top2.length ? c.top2 : areas.slice(0, 2)).filter(a => a && T[a.id]);
    const a1 = t2[0] || areas[0]; if(!a1) return null;
    const a2 = t2[1] && +t2[1].nota >= 4 ? t2[1] : null;
    A = Object.assign({ id:a1.id }, T[a1.id]); B = a2 ? Object.assign({ id:a2.id }, T[a2.id]) : null;
    base = 'As 2 áreas mais altas: ' + a1.nome + ' (' + nt(a1.nota) + ')' + (t2[1] ? ' e ' + t2[1].nome + ' (' + nt(t2[1].nota) + ')' + (a2 ? ', usada na sessão 7' : '') : '');
    resumo = 'que as áreas que mais pesam hoje são ' + a1.nome + (t2[1] ? ' e ' + t2[1].nome : '');
    prox = A.prox;
    if(teste === 'autoestima' && tem('cobrar')) prox = 'Mapa do Dinheiro (a dificuldade de cobrar o valor justo apareceu alta)';
    if(tem('tristeza')) avisos.push('Autovalor e autocrítica muito altos: se vierem junto de tristeza que não passa, encaminhar para acompanhamento profissional adequado.');
    if(tem('financeiro')) avisos.push('Dívidas ou compras fora de controle: indicar orientação financeira profissional. O terapeuta cuida da relação emocional com o dinheiro, não dá consultoria de investimento.');
  }
  if(op.vida && teste !== 'vida'){ const tv = (op.vida.top3 || []).filter(a => a && a.mapa && a.mapa.indexOf(nomeMapa) < 0)[0]; if(tv) prox += ' · pelo Mapa da Vida, a próxima área é ' + tv.nome + (tv.mapa && !/^Plano/.test(tv.mapa) ? ' (' + tv.mapa + ')' : ''); }
  /* segurança */
  const semRegressao = !!cu.pensamentos, alerta = [];
  if(cu.pensamentos){
    alerta.push('Respondeu SIM para pensamentos de não querer mais viver ou de se machucar. Entre em contato hoje, passe o CVV (ligue 188, 24 horas, gratuito) e encaminhe para acompanhamento profissional adequado (médico ou serviço de saúde mental).');
    alerta.push('NÃO fazer regressão. Ponte afetiva, criança interior, linha do tempo e reparentalidade foram trocadas por trabalho no presente e só voltam depois do encaminhamento e da liberação de quem acompanha a pessoa.');
  }
  if(cu.substancias) alerta.push('Uso de álcool, remédios ou outras substâncias fora do controle: encaminhar para médico ou CAPS AD. A técnica de aversão só entra como apoio a um tratamento.');
  if(cu.tratamento) avisos.push('A pessoa está em tratamento médico ou psiquiátrico: este trabalho acontece junto com o tratamento, nunca no lugar dele.');
  /* sessões 5 a 8: as técnicas do tema */
  const usados = [], subst = ['estabilizacao', 'registro', 'respiracao', 'ancora', 'micro'];
  const pega = k => { usados.push(k); return k; };
  let k5 = pega(A.tecs[0]), k6 = pega(A.tecs[1]), k8 = pega(A.tecs[3]), k7 = A.tecs[2];
  if(B && !A.fixo7){ const kb = B.tecs.find(k => usados.indexOf(k) < 0 && k !== 'ponte'); if(kb) k7 = kb; }
  pega(k7);
  const sess5a8 = [k5, k6, k7, k8].map((k, i) => {
    let x = MA_TEC[k], nota = '', deB = i === 2 && B && k !== A.tecs[2];
    if(semRegressao && x.reg){ const s = subst.find(q => usados.indexOf(q) < 0) || 'estabilizacao'; usados.push(s); nota = 'Só depois do encaminhamento/liberação: ' + x.t.toLowerCase() + '.'; x = MA_TEC[s]; }
    let tec = x.tec;
    if(teste === 'profissional' && A.extra && (k === 'valores' || k === 'modelagem')) tec += (A.extra.ints.length ? ' Base: os interesses mais altos (' + A.extra.ints.join(', ') + ')' : '') + (A.extra.forcas.length ? (A.extra.ints.length ? ' e' : ' Base:') + ' as forças (' + A.extra.forcas.join(', ') + ')' : '') + (A.extra.ints.length || A.extra.forcas.length ? '.' : '');
    return { titulo:x.t, objetivo:x.o + (deB ? ' Nesta sessão, o trabalho é voltado para ' + B.tema + '.' : ''), falar:x.f, perguntas:[RT_REVISAO, x.p], tecnica:tec, tarefa:x.ta, nota };
  });
  const tema = A.tema;
  const s4 = semRegressao
    ? { titulo:'De onde vem: causa raiz pela conversa (sem regressão)', objetivo:'Levantar hipóteses sobre a origem ' + maDe(tema) + ' (Passo 4) pela entrevista e pelas análises de Traços de Caráter e Raízes em Família, sem regressão. Fechar o mês juntando motivo, meta, bloqueio e causa raiz.',
        falar:'O que a gente vive hoje costuma ter raízes na nossa história. Hoje vamos só conversar sobre isso, no presente e com calma.', perguntas:['O que você percebe que se repete na sua história?', 'O que ficou mais claro para você neste primeiro mês?'],
        tecnica:'Entrevista e leitura das análises, no presente.', tarefa:'Anotar, sem aprofundar, o que percebe que se repete e trazer para a sessão.', nota:'Só depois do encaminhamento/liberação: ponte afetiva.' }
    : { titulo:'De onde vem: causa raiz e fechamento do mapa', objetivo:'Formular a hipótese de causa raiz (Passo 4): a origem ' + maDe(tema) + '. Fechar o mês juntando motivo, meta, bloqueio e causa raiz e combinar o caminho do mês 2.',
        falar:'O que a gente vive hoje costuma ter raízes na nossa história. Vamos olhar com cuidado, sem buscar culpados.', perguntas:[A.raiz, 'O que ficou mais claro para você neste primeiro mês?'],
        tecnica:'Ponte afetiva a partir da emoção de hoje; cruzar com a análise de Traços de Caráter (dor central) e Raízes em Família.', tarefa:'Escrever, sem julgar, a lembrança ou a frase que apareceu na sessão e como ela ecoa hoje.', nota:'' };
  const reteste = teste === 'vida' ? 'o Mapa da Vida' : 'o ' + nomeMapa + (op.vida ? ' e o Mapa da Vida' : '');
  const j = rtJornada({ id:teste, nome:nomeMapa, nomeCurto:nomeMapa, fem:false, curto:'o Mapa', base, resumo, alerta, avisos, semRegressao,
    virada:Object.assign({ obj:'Ler o ' + nomeMapa + ' com a pessoa: a nota de impacto vira o indicador.' }, falar1 ? { falar:falar1 } : {}),
    destino:{ ponto:'Cuidar ' + maDe(tema) + '.' + (A.obj ? ' Aqui o objetivo claro já é parte da intervenção.' : ''), exemplo:A.meta, medida:'a nota de impacto do Mapa (0 a 10)' },
    mapa:[
      { titulo:'O que pesa: bloqueios e ganhos secundários', objetivo:'Mapear o que bloqueia (Passo 3): ' + A.bloq + ', e o que esse padrão protege ou garante.',
        falar:'O Mapa mostra ' + A.bloq + '. Todo padrão protege alguma coisa. Vamos descobrir o que este protege em você.', perguntas:['Em que situação da última semana isso apareceu?', 'O que você perderia, ou teria de enfrentar, se isso mudasse?'],
        tecnica:'Entrevista de bloqueios + ganhos secundários e intenção positiva.', tarefa:'Anotar cada vez que o padrão aparecer: o que estava acontecendo e o que ele evitou.' },
      s4],
    caminho:sess5a8.concat([
      { titulo:'Ambiente e frequência', objetivo:'Ajustar o ambiente e a frequência para que a mudança se sustente sem depender só de força de vontade.', falar:'A mudança fica mais fácil quando o ambiente ajuda. Vamos ajustar o seu.',
        perguntas:[RT_REVISAO, 'O que no seu ambiente puxa você de volta para o padrão antigo?'], tecnica:'Ajuste de ambiente + combinado de frequência (dias, horários e lugar).', tarefa:A.amb },
      { titulo:'Rotina e corpo', objetivo:'Cuidar do sono, da energia e das pausas, que sustentam todo o resto.', falar:'Sono, pausas e corpo sustentam todo o resto. Vamos olhar para eles.',
        perguntas:[RT_REVISAO, 'Que sinal o seu corpo dá quando você está passando do limite?'], tecnica:'Revisão da rotina (sono, alimentação, movimento e pausas) + micro-hábitos de corpo.', tarefa:A.rot, nota:nota10.join(' ') }]),
    reaplicar6:'refazer ' + reteste, reaplicar12:'refazer ' + reteste + ' (e o próximo Mapa, se houver)', proximo:prox,
    s:{ 1:{ tecnica:'Anamnese + leitura do ' + nomeMapa + ' com a pessoa.' }, 2:{ tecnica:'Meta de 90 dias (Passo 2). No fim, entregar o Plano de Ressignificação.' },
      11:{ tecnica:teste === 'vida' || op.vida ? 'Releitura do Mapa da Vida e planejamento por área no Plano (Passo 6).' : 'Apresentação do próximo Mapa sugerido e planejamento por área no Plano (Passo 6).' },
      12:{ titulo:'Reaplicar, comparar e contrato de autoliderança', tecnica:'Reaplicar ' + reteste + ' + contrato de autoliderança por escrito.', tarefa:'Assinar o contrato de autoliderança e marcar a data da revisão de 30 dias.' } } });
  return j;
}
const maTrilhaHTML = (tr, op) => tr && typeof rtHTML === 'function' ? rtHTML(tr, op) : '';
/* para o Plano: as 12 sessões no formato do campo 7 (o aviso de cuidado vai junto da técnica) */
const maTrilhaPlano = tr => tr ? tr.sessoes.map(s => ({ titulo:RT_ETAPA_NOME[s.etapa] + ' · ' + s.titulo, objetivo:s.objetivo + (s.levar && s.levar.length ? ' Levar para esta sessão: ' + s.levar.join('; ') + '.' : ''), tecnica:(s.tecnica || '') + (s.nota ? ' ' + s.nota : ''), falar:s.falar, pergunta:s.perguntas.join(' / '), tarefa:s.tarefa })) : null;
