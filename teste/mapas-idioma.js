/* ============================================================================
   MAPAS · IDIOMAS DA TELA DA PESSOA (por enquanto, o Mapa da Vida)
   ----------------------------------------------------------------------------
   - Português do Brasil é o texto do próprio código. Os outros idiomas ficam em
     teste/idiomas-mapas/<código>.js, como uma lista "frase em português" -> tradução.
     Frase sem tradução aparece em português (nunca quebra a tela).
   - O idioma vem do link (?lang=sv), que a terapeuta escolhe ao gerar o código,
     ou da caixa "Idioma" na primeira tela do Mapa. O WhatsApp acompanha o idioma
     (sueco -> 🇸🇪 +46), e a pessoa pode trocar o país.
   - A área da terapeuta, o painel e o PDF de quem atende continuam em português.
   - {n}, {nome}… dentro das frases são trocados pelo código. Não traduzir.
   ============================================================================ */
var MA_IDIOMAS = [
  ['pt-BR', 'Português (Brasil)'], ['sv', 'Svenska'], ['en', 'English'], ['es', 'Español'],
  ['fr', 'Français'], ['de', 'Deutsch'], ['zh', '中文'], ['pt-PT', 'Português (Portugal)']
];
var MA_IDIOMA_PAIS = { 'pt-BR':'BR', 'pt-PT':'PT', sv:'SE', en:'US', es:'ES', fr:'FR', de:'DE', zh:'CN' };   // igual ao Jogo
var MA_IDIOMA_MAPAS = ['vida'];          // os Mapas que já têm tradução
/* [19/12] país do WhatsApp -> idioma: quando a terapeuta escolhe o país de quem vai receber o link (🇸🇪 +46),
   o "Idioma do Mapa para a pessoa" acompanha (Svenska) e continua podendo ser trocado na mão.
   País que não está aqui (ou onde se fala mais de uma língua, como Suíça e Bélgica) não mexe no idioma. */
var MA_PAIS_IDIOMA = {
  BR:'pt-BR',
  PT:'pt-PT', AO:'pt-PT', MZ:'pt-PT', CV:'pt-PT', GW:'pt-PT', ST:'pt-PT', TL:'pt-PT',
  SE:'sv',
  US:'en', GB:'en', IE:'en', AU:'en', NZ:'en', CA:'en',
  ES:'es', MX:'es', AR:'es', CO:'es', CL:'es', PE:'es', VE:'es', EC:'es', BO:'es', PY:'es', UY:'es', CR:'es', PA:'es', GT:'es', HN:'es', SV:'es', NI:'es', DO:'es', CU:'es', PR:'es',
  FR:'fr', MC:'fr',
  DE:'de', AT:'de', LI:'de',
  CN:'zh'
};
var MA_I18N = window.MA_I18N || {};
var MA_LANG = 'pt-BR';                   // o idioma em uso agora na tela da pessoa
var MA_LANG_PEDIDO = (function(){        // o idioma pedido pelo link (?lang=sv)
  var q = ''; try{ q = (new URLSearchParams(location.search).get('lang') || '').trim(); }catch(e){}
  return MA_IDIOMAS.some(function(x){ return x[0] === q; }) ? q : 'pt-BR';
})();
function maIdiomaValido(c){ return MA_IDIOMAS.some(function(x){ return x[0] === c; }); }
function maT(s, v){
  var t = (MA_LANG !== 'pt-BR' && MA_I18N[MA_LANG] && MA_I18N[MA_LANG][s]) || s;
  if(v) t = String(t).replace(/\{(\w+)\}/g, function(m, k){ return v[k] != null ? v[k] : m; });
  return t;
}
function maLoc(){ return MA_LANG === 'zh' ? 'zh-CN' : MA_LANG; }
/* "A, B e C" no idioma da pessoa */
function maListaTxt(l){
  l = (l || []).filter(Boolean);
  if(MA_LANG !== 'pt-BR' && typeof Intl !== 'undefined' && Intl.ListFormat){ try{ return new Intl.ListFormat(maLoc(), { style:'long', type:'conjunction' }).format(l); }catch(e){} }
  return l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : (l[0] || '');
}
/* carrega o arquivo do idioma uma vez; devolve uma promessa */
var maIdiomaPromessas = {};
function maIdiomaCarregar(c){
  if(!maIdiomaValido(c) || c === 'pt-BR' || MA_I18N[c]) return Promise.resolve(true);
  if(maIdiomaPromessas[c]) return maIdiomaPromessas[c];
  maIdiomaPromessas[c] = new Promise(function(ok){
    var s = document.createElement('script');
    s.src = '/teste/idiomas-mapas/' + c + '.js?v=20261219a';
    s.onload = function(){ ok(!!MA_I18N[c]); };
    s.onerror = function(){ delete maIdiomaPromessas[c]; ok(false); };
    document.head.appendChild(s);
  });
  return maIdiomaPromessas[c];
}
/* textos fixos das telas: <x data-mt>texto em português</x> (ou data-mth, quando tem negrito/links) */
function maAplicarTextos(raiz){
  (raiz || document).querySelectorAll('[data-mt],[data-mth]').forEach(function(el){
    var html = el.hasAttribute('data-mth');
    if(el.__mtPt == null) el.__mtPt = html ? el.innerHTML : el.textContent;
    var t = maT(el.__mtPt);
    if(html){ if(el.innerHTML !== t) el.innerHTML = t; } else if(el.textContent !== t) el.textContent = t;
  });
}
/* a caixa "Idioma" (primeira tela do Mapa e área da terapeuta) */
function maIdiomaOpcoes(atual){
  return MA_IDIOMAS.map(function(x){ return '<option value="' + x[0] + '"' + (x[0] === atual ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
}
if(MA_LANG_PEDIDO !== 'pt-BR') maIdiomaCarregar(MA_LANG_PEDIDO);
/* em outro idioma, a barra fixa de venda da página (em português, com pagamento no Brasil) não aparece; a caixa "Idioma" segue o visual dos campos */
(function(){ var st = document.createElement('style');
  st.textContent = '.ma-outro-idioma .cv-barra{display:none!important}html[lang="en"] .ma-lang-en{display:none}.ma-idioma-campo{margin:0 0 12px}.ma-idioma-campo select{width:100%;min-height:48px;font-size:16px}';
  (document.head || document.documentElement).appendChild(st); })();
