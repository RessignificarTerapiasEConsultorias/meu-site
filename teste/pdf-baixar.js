/* ============================================================================
   PDF BAIXADO DIRETO · ajudante único das análises (Traços de Caráter individual e do casal, Ansiedade, DISC, MPCC,
   Raízes em Família, os 5 Mapas e o Plano de Ressignificação).
   Por que existe: com window.print() o nome do arquivo sai do título da aba (no iPhone, a lista de testes e o nome
   de quem atende). Aqui o PDF é montado com html2canvas + jsPDF e salvo com pdf.save(nome): o nome do arquivo é
   sempre "<Análise> - <Nome do cliente>.pdf" (ou "... (terapeuta).pdf"), em qualquer aparelho.
   Como funciona:
     1. o relatório vai para um quadro (iframe) invisível de 794px (A4 a 96 dpi), com as folhas de estilo da página
        e as regras de impressão (@media print) convertidas para a tela;
     2. mede os blocos (seções, meses do roteiro, cada sessão, cartões, parágrafos) e escolhe onde virar a página,
        sem cortar bloco nenhum ao meio (só um bloco mais alto que a página é fatiado);
     3. desenha em pedaços (cabe na memória do iPhone) e monta o A4, com margem de 12 mm.
   Se as bibliotecas não carregarem, cai na impressão de sempre, com o título da aba igual ao nome do arquivo.
   pdfBaixar({ nome, id:'an-impressao', classe:'an-imprimindo', html | no, botao, raizClasse })
   ============================================================================ */
const PDF_LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
const PDF_A4 = { L:210, A:297, M:12, PX:794 };
PDF_A4.MPX = Math.round(PDF_A4.M * PDF_A4.PX / PDF_A4.L);                          // margem em px (45)
PDF_A4.PAG = Math.floor((PDF_A4.A - 2 * PDF_A4.M) * PDF_A4.PX / PDF_A4.L);          // altura útil da página em px (1032)

/* "Análise - Nome do cliente.pdf": mantém acentos e espaços; tira só o que não pode em nome de arquivo */
function pdfNomeArquivo(analise, cliente, terapeuta){
  const limpa = t => String(t == null ? '' : t).replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const a = limpa(analise) || 'Relatório', c = limpa(cliente);
  return (a + (c ? ' - ' + c : '') + (terapeuta ? ' (terapeuta)' : '')).replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 180);
}
/* o botão mostra que está gerando (e não aceita um segundo toque) */
function pdfBotaoGerando(b){
  if(!b) return () => {};
  const rot = b.innerHTML; b.disabled = true;
  b.innerHTML = b.querySelector('.duas') ? '<span class="duas">Gerando o PDF...<small>só um instante</small></span>' : 'Gerando o PDF...';
  return () => { b.disabled = false; b.innerHTML = rot; };
}
function pdfPrazo(p, ms, motivo){ return Promise.race([p, new Promise((_, f) => setTimeout(() => f(new Error(motivo || 'demorou')), ms))]); }
function pdfLib(src){ return new Promise((ok, falha) => {
  const s = document.createElement('script'); s.src = src;
  const t = setTimeout(() => falha(new Error('demorou')), 15000);
  s.onload = () => { clearTimeout(t); ok(); }; s.onerror = () => { clearTimeout(t); falha(new Error('lib')); };
  document.head.appendChild(s);
}); }
async function pdfLibs(){
  if(!window.html2canvas) await pdfLib(PDF_LIBS[0]);
  if(!(window.jspdf && window.jspdf.jsPDF)) await pdfLib(PDF_LIBS[1]);
}

/* as regras @media print da página, valendo na tela dentro de .pdf-modo (assim o PDF baixado fica igual ao impresso) */
let pdfRegrasCache = null;
function pdfRegrasImpressao(){
  if(pdfRegrasCache != null) return pdfRegrasCache;
  const out = [];
  const conv = s => {
    s = s.trim(); if(!s || /:not\(/.test(s)) return '';
    const m = s.match(/^html(?:\.[\w-]+)*(?:\s+body(?:\.[\w-]+)*)?|^body(?:\.[\w-]+)*/);
    const ini = m ? m[0] : '';
    if(ini){
      const resto = s.slice(ini.length);
      if(!/^\s+/.test(resto) || /^\s*>/.test(resto)) return '';       // a própria página (body.x) ou "body > *": fica de fora
      return '.pdf-modo ' + resto.trim();
    }
    return '.pdf-modo ' + s;
  };
  const emite = regras => { for(const r of regras){ if(r.type === 1 && r.selectorText){ const sel = r.selectorText.split(',').map(conv).filter(Boolean); if(sel.length) out.push(sel.join(',') + '{' + r.style.cssText + '}'); } } };
  const varre = regras => { for(const r of regras){ if(r.type === 4){ const m = r.media.mediaText; if(/\bprint\b/.test(m) && !/\bscreen\b|\bnot\b/.test(m)) emite(r.cssRules); } } };
  for(const ss of Array.from(document.styleSheets)){ try{ varre(ss.cssRules); }catch(e){} }
  return (pdfRegrasCache = out.join('\n'));
}
/* o html2canvas acha a linha de base do texto com uma imagem de 1 px ao lado de um texto; a regra "img{display:block}"
   da página joga essa imagem para a linha de baixo e todo texto do PDF saía deslocado para baixo (títulos riscados,
   etiquetas e cartões com o texto fora do lugar). Esta regra devolve a imagem de medida para a linha do texto. */
const PDF_MEDIDA = 'body>div>img[src^="data:image/gif;base64,R0lGOD"]{display:inline!important;max-width:none!important;width:1px!important;height:1px!important;vertical-align:baseline}';
/* o tema escuro da página (títulos creme, cartões escuros) é para a tela: o PDF é papel branco */
const PDF_SEM_TEMA = c => String(c || '').replace(/\S+-imprimindo/g, '').split(/\s+/).filter(x => x && !/^(tp|tp-[\w-]+|p3d)$/.test(x)).join(' ');
const PDF_CSS = `html,body{margin:0!important;padding:0!important;min-width:0!important;background:#fff!important;overflow:visible!important}
*,*::before,*::after{animation:none!important;transition:none!important}
#pdf-caixa{width:${PDF_A4.PX}px;box-sizing:border-box;padding:0 ${PDF_A4.MPX}px;background:#fff;color:#1D2433;text-align:left}
#pdf-caixa .nao-imprimir{display:none!important}
#pdf-caixa .rt-print .rt-mes + .rt-mes{break-before:page}
#pdf-caixa .pl-rel-rodape{position:static!important;margin-top:14px}
#pdf-caixa .dc-capa,#pdf-caixa .an-capa,#pdf-caixa .ma-capa-pdf,#pdf-caixa .mp-capa{min-height:${PDF_A4.PAG - 60}px!important;box-sizing:border-box}
#pdf-caixa .ma-pag,#pdf-caixa .an-pag,#pdf-caixa .dc-pag,#pdf-caixa .mp-pag{break-after:auto!important;page-break-after:auto!important}
#pdf-caixa .rt-print{break-before:page}
#pdf-caixa .dv-roteiro .rt-print{break-before:auto}
#pdf-caixa>div,#pdf-caixa .ma-rel,#pdf-caixa .an-rel,#pdf-caixa .dc-rel,#pdf-caixa .mp-rel,#pdf-caixa .ma-pag:not(.ma-capa-pdf),#pdf-caixa .an-pag:not(.an-capa),#pdf-caixa .dc-pag:not(.dc-capa),#pdf-caixa .mp-pag:not(.mp-capa){background:#fff!important}
#pdf-caixa .ma-pag h2:not(:first-child),#pdf-caixa .an-pag h2:not(:first-child){margin-top:22px}
${PDF_MEDIDA}`;

/* o quadro invisível com o relatório, as folhas de estilo da página e as cores da terapeuta */
async function pdfQuadro(o){
  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
  fr.style.cssText = `position:fixed;left:-12000px;top:0;width:${PDF_A4.PX}px;height:1123px;border:0;pointer-events:none`;
  document.body.appendChild(fr);
  const d = fr.contentDocument, base = document.baseURI.replace(/"/g, '%22');
  const estilos = Array.from(document.querySelectorAll('link[rel~="stylesheet"], style')).map(e => e.outerHTML).join('\n');
  const carregou = new Promise(ok => { fr.addEventListener('load', ok, { once:true }); setTimeout(ok, 8000); });
  d.open();
  d.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><base href="${base}">${estilos}<style>${pdfRegrasImpressao()}\n${PDF_CSS}</style></head><body><div id="pdf-caixa" class="pdf-modo"></div></body></html>`);
  d.close();
  await carregou;
  /* as cores e classes da página da terapeuta (ficam no <html> e no <body>) */
  const h = document.documentElement;
  if(h.getAttribute('style')) d.documentElement.setAttribute('style', h.getAttribute('style'));
  d.documentElement.className = PDF_SEM_TEMA(h.className);
  d.body.className = PDF_SEM_TEMA(document.body.className);
  const caixa = d.getElementById('pdf-caixa'), miolo = d.createElement('div');
  miolo.id = o.id || 'pdf-miolo';
  if(o.no) miolo.appendChild(d.importNode(o.no, true)); else miolo.innerHTML = o.html || '';
  caixa.appendChild(miolo);
  await pdfPrazo(Promise.all(Array.from(caixa.querySelectorAll('img')).map(i => i.complete ? 1 : new Promise(ok => { i.onload = i.onerror = ok; }))), 8000).catch(() => {});
  try{ if(d.fonts && d.fonts.ready) await pdfPrazo(d.fonts.ready, 4000); }catch(e){}
  await new Promise(ok => setTimeout(ok, 60));
  return { fr, d, caixa };
}

/* mede os blocos e escolhe as quebras de página: nunca dentro de um bloco; título sempre junto do que vem depois */
function pdfPaginas(caixa, PH, inicio){
  inicio = inicio || 0;
  const w = caixa.ownerDocument.defaultView, top0 = caixa.getBoundingClientRect().top;
  const total = Math.ceil(caixa.getBoundingClientRect().height);
  const blocos = [], forcas = [];
  const quebra = v => /^(page|always|left|right|recto|verso)$/.test(v || '');
  const ATOMO = /^(P|H[1-6]|IMG|SVG|CANVAS|TR|FIGURE|BLOCKQUOTE|PRE|DT|DD|LI|SUMMARY|PICTURE|VIDEO)$/i;
  const temTexto = el => Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
  const caixaVisivel = cs => (!/^(transparent|rgba\(0, 0, 0, 0\)|rgb\(255, 255, 255\))$/.test(cs.backgroundColor)) || cs.backgroundImage !== 'none'
    || ['Top', 'Right', 'Bottom', 'Left'].some(l => parseFloat(cs['border' + l + 'Width']) > 0 && cs['border' + l + 'Style'] !== 'none');
  (function andar(el){
    for(const f of Array.from(el.children)){
      const cs = w.getComputedStyle(f);
      if(cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue;
      const r = f.getBoundingClientRect(), t = r.top - top0, b = r.bottom - top0, h = r.height;
      if(quebra(cs.breakBefore) || quebra(cs.pageBreakBefore)) forcas.push(t);
      if(h >= 1){
        const evita = /avoid/.test(cs.breakInside || '') || /avoid/.test(cs.pageBreakInside || '');
        const atomo = ATOMO.test(f.tagName) || temTexto(f) || !f.children.length || /^inline/.test(cs.display) || evita || (caixaVisivel(cs) && h <= PH * 0.6);
        const cola = /^(H[1-6]|SUMMARY)$/i.test(f.tagName) || f.classList.contains('rt-mes-tit') || /avoid/.test(cs.breakAfter || '') || /avoid/.test(cs.pageBreakAfter || '');
        if(atomo && h <= PH) blocos.push({ t, b, cola });
        else if(f.children.length && !/^(IMG|SVG|CANVAS)$/i.test(f.tagName)) andar(f);
        else blocos.push({ t, b, cola:false });
      }
      if(quebra(cs.breakAfter) || quebra(cs.pageBreakAfter)) forcas.push(b);
    }
  })(caixa);
  for(let i = blocos.length - 1; i >= 0; i--) if(blocos[i].t < inicio - 1) blocos.splice(i, 1);   // a capa já saiu em página própria
  blocos.sort((x, y) => x.t - y.t || x.b - y.b);
  /* título + o bloco seguinte viram uma zona sem quebra (se couber numa página) */
  const zonas = blocos.slice();
  blocos.forEach((x, i) => { if(!x.cola) return; const prox = blocos.slice(i + 1).find(y => y.t >= x.b - 2); if(prox && prox.b - x.t <= PH * 0.9) zonas.push({ t:x.t, b:prox.b }); });
  const valido = y => !zonas.some(z => z.t < y - 1 && z.b > y + 1);
  const cands = Array.from(new Set(blocos.map(x => Math.round(x.t)).concat(blocos.map(x => Math.round(x.b))))).filter(y => y > 0 && y < total && valido(y)).sort((a, b) => a - b);
  const fs = Array.from(new Set(forcas.map(Math.round))).filter(y => y > 0 && y < total - 2).sort((a, b) => a - b);
  const pags = []; let y = inicio;
  while(y < total - 2){
    const lim = y + PH;
    const f = fs.find(v => v > y + 20);
    let fim;
    if(f != null && f <= lim) fim = f;
    else if(lim >= total) fim = total;
    else { const c = cands.filter(v => v > y + 20 && v <= lim); fim = c.length ? c[c.length - 1] : lim; }
    pags.push([y, fim]); y = fim;
  }
  /* página que sobrou só com espaço em branco no fim: fora */
  return pags.filter(([a, b]) => b - a > 4 && blocos.some(x => x.b > a + 2 && x.t < b - 2));
}

/* desenha as páginas em pedaços de até ~4 páginas (o iPhone limita o tamanho de cada imagem) e monta o A4 */
/* a capa (quando é a primeira coisa do relatório) vira uma página A4 inteira, de ponta a ponta */
function pdfCapa(caixa){
  const el = caixa.querySelector('.ma-capa-pdf, .an-capa, .dc-capa, .mp-capa'); if(!el) return null;
  const top0 = caixa.getBoundingClientRect().top;
  if(el.getBoundingClientRect().top - top0 > 40) return null;
  const A = Math.round(PDF_A4.PX * PDF_A4.A / PDF_A4.L);   // 1123 px: a proporção do A4
  el.style.cssText += `;margin:0 -${PDF_A4.MPX}px!important;width:${PDF_A4.PX}px!important;max-width:none!important;height:${A}px!important;min-height:0!important;border:0!important;border-radius:0!important;box-sizing:border-box!important`;
  let p = el.parentElement; while(p && p !== caixa){ p.style.marginTop = '0'; p.style.paddingTop = '0'; p = p.parentElement; }
  const r = el.getBoundingClientRect();
  return { t:Math.max(0, Math.round(r.top - top0)), b:Math.round(r.bottom - top0) };
}
async function pdfMontar(q){
  const { caixa } = q, PH = PDF_A4.PAG, L = PDF_A4.L, k0 = 2;
  const medida = document.createElement('style'); medida.textContent = PDF_MEDIDA; document.head.appendChild(medida);
  try{ return await pdfMontarPaginas(q, caixa, PH, L, k0); } finally { medida.remove(); }
}
async function pdfMontarPaginas(q, caixa, PH, L, k0){
  const capa = pdfCapa(caixa);
  const pags = pdfPaginas(caixa, PH, capa ? capa.b : 0);
  if(!pags.length && !capa) throw new Error('vazio');
  const pdf = new window.jspdf.jsPDF({ unit:'mm', format:'a4', orientation:'portrait' });
  let primeira = true, i = 0;
  if(capa){
    const cv = await pdfPrazo(window.html2canvas(caixa, { scale:k0, backgroundColor:'#ffffff', useCORS:true, logging:false,
      x:0, y:capa.t, width:PDF_A4.PX, height:capa.b - capa.t, windowWidth:PDF_A4.PX, windowHeight:q.fr.clientHeight || 1123, scrollX:0, scrollY:0 }), 30000, 'html2canvas');
    pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, L, PDF_A4.A);
    cv.width = cv.height = 0; primeira = false;
  }
  while(i < pags.length){
    let j = i; while(j + 1 < pags.length && pags[j + 1][1] - pags[i][0] <= PH * 4) j++;
    const ini = pags[i][0], alt = Math.ceil(pags[j][1] - ini);
    const cv = await pdfPrazo(window.html2canvas(caixa, { scale:k0, backgroundColor:'#ffffff', useCORS:true, logging:false,
      x:0, y:ini, width:PDF_A4.PX, height:alt, windowWidth:PDF_A4.PX, windowHeight:q.fr.clientHeight || 1123, scrollX:0, scrollY:0 }), 30000, 'html2canvas');
    const k = cv.width / PDF_A4.PX;
    for(let p = i; p <= j; p++){
      const sy = Math.round((pags[p][0] - ini) * k), sh = Math.max(1, Math.min(cv.height - sy, Math.round((pags[p][1] - pags[p][0]) * k)));
      const fatia = document.createElement('canvas'); fatia.width = cv.width; fatia.height = sh;
      const g = fatia.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, fatia.width, sh); g.drawImage(cv, 0, sy, cv.width, sh, 0, 0, cv.width, sh);
      if(!primeira) pdf.addPage(); primeira = false;
      pdf.addImage(fatia.toDataURL('image/jpeg', 0.92), 'JPEG', 0, PDF_A4.M, L, sh * L / cv.width);
      fatia.width = fatia.height = 0;
    }
    cv.width = cv.height = 0;
    i = j + 1;
  }
  return pdf;
}

/* a rota antiga (janela de impressão), se as bibliotecas não carregarem: o título da aba vira o nome do arquivo
   e só volta ao normal quando a pessoa mexe de novo na página (no iPhone, o arquivo nasce depois, ao salvar) */
function pdfImprimir(o){
  const caixa = document.createElement('div'); caixa.id = o.id || 'pdf-impressao';
  if(o.no) caixa.appendChild(o.no.cloneNode(true)); else caixa.innerHTML = o.html || '';
  document.body.appendChild(caixa); if(o.classe){ document.body.classList.add(o.classe); if(o.raizClasse) document.documentElement.classList.add(o.classe); }
  const fim = () => { if(o.classe){ document.body.classList.remove(o.classe); document.documentElement.classList.remove(o.classe); } caixa.remove(); window.removeEventListener('afterprint', fim); };
  window.addEventListener('afterprint', fim);
  const titulo = document.title;
  const rodar = () => setTimeout(() => {
    document.title = o.nome; window.print();
    setTimeout(() => { if(caixa.isConnected) fim(); }, 1500);
    setTimeout(() => document.addEventListener('pointerdown', () => { document.title = titulo; }, { once:true }), 1600);
  }, 200);
  const imgs = Array.from(caixa.querySelectorAll('img')).filter(i => !i.complete);
  if(!imgs.length) rodar(); else pdfPrazo(Promise.all(imgs.map(i => new Promise(ok => { i.onload = i.onerror = ok; }))), 5000).catch(() => {}).then(rodar);
}

async function pdfBaixar(o){
  if(o.botao && o.botao.disabled) return;
  const volta = pdfBotaoGerando(o.botao);
  let q = null;
  try{
    if(typeof o.preparar === 'function'){ const extra = await o.preparar(); if(extra) Object.assign(o, extra); }
    await pdfLibs();
    q = await pdfQuadro(o);
    const pdf = await pdfMontar(q);
    pdf.save(o.nome + '.pdf');
  }catch(e){
    console.log('pdfBaixar', e);
    if(o.html != null || o.no) pdfImprimir(o);
  }finally{
    if(q && q.fr) q.fr.remove();
    volta();
  }
}
/* os dois botões da área de quem atende (data-pdf-modo: cliente | terapeuta) */
function pdfBotoes(classe, attr, extra){
  const c = classe || 'btn btn-contorno', a = attr ? ' ' + attr : '', duas = !/mini-btn/.test(c);
  const rot = (t, s) => duas ? `<span class="duas">${t}<small>${s}</small></span>` : t;
  return `<button type="button" class="${c}" data-pdf-modo="cliente"${a}>${rot('Baixar PDF do cliente', (extra && extra.cliente) || 'o resultado para enviar ao cliente, sem o roteiro das sessões')}</button>`
    + `<button type="button" class="${c}" data-pdf-modo="terapeuta"${a}>${rot('Baixar PDF do terapeuta', (extra && extra.terapeuta) || 'o resultado completo e a Jornada 12 Encontros, sessão por sessão')}</button>`;
}
window.pdfBaixar = pdfBaixar; window.pdfNomeArquivo = pdfNomeArquivo; window.pdfBotoes = pdfBotoes;
