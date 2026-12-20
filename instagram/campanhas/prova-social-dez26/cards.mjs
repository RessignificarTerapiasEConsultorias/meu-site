import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const S='/tmp/claude-0/s/085575095760/scratchpad', SITE='/home/user/meu-site';
const b64=p=>'data:'+(p.endsWith('.png')?'image/png':'font/woff2')+';base64,'+fs.readFileSync(p).toString('base64');
const F6=b64(`${S}/fonts/package/files/oswald-latin-600-normal.woff2`),F7=b64(`${S}/fonts/package/files/oswald-latin-700-normal.woff2`),LOGO=b64(`${SITE}/img/logo.png`);
const css=`@font-face{font-family:Osw;font-weight:600;src:url(${F6})}@font-face{font-family:Osw;font-weight:700;src:url(${F7})}
*{margin:0;padding:0;box-sizing:border-box}body{width:1080px;height:1920px;background:#0f172a;color:#f5f1e8;font-family:Inter,sans-serif;position:relative;overflow:hidden}
.wrap{position:absolute;left:96px;right:96px;top:250px;bottom:250px;display:flex;flex-direction:column;justify-content:center}
.tag{font-weight:700;font-size:30px;letter-spacing:.2em;text-transform:uppercase;color:#d4af37}
h1{font-family:Osw;font-weight:700;font-size:96px;line-height:1.06;text-transform:uppercase;margin-top:40px}
.box{background:#1a2942;border-radius:28px;padding:44px 48px;margin-top:56px;font-size:42px;line-height:1.42;color:#f5f1e8}
.box b{font-family:Osw;font-weight:700;font-size:54px;letter-spacing:.04em;text-transform:uppercase}
.sig{position:absolute;left:96px;right:96px;bottom:270px;display:flex;align-items:center;gap:16px;font-size:24px;letter-spacing:.28em;color:#64748b;font-weight:600}.sig img{width:40px;height:40px;border-radius:50%}`;
const D=[
['21dez-barbara','Bastidor real · Posicionamento','Ela passou 1 ano travada nos 283 seguidores e com medo de gravar.','Quando ajustamos a leitura de dor e a direção estratégica, o perfil saltou primeiro para mais de 12 mil seguidores — e hoje já passa de 41 mil. Veja o relato da Bárbara no próximo Story →',
 'Próximo passo · 2027 com direção','Não falta esforço no seu negócio ou consultório. Falta método e leitura certa.','DIREÇÃO'],
['22dez-cida','Bastidor real · Comprometimento','Cansado de promessas caras que te deixam sozinho na hora de executar?','Ouça o que fez a Cida Miquilino decidir estruturar o processo comercial dela junto conosco →',
 'Acompanhamento de verdade','Olhamos para os números, a operação e quem lidera — até o processo rodar na prática.','ESTRUTURA'],
['23dez-marcia','Bastidor real · Prática vs. teoria','“Eu já fiz várias mentorias com pessoas famosas e comprei muitos cursos...”','Veja o que a Márcia Rosa notou de diferente quando aplicou nossa estrutura na prática →',
 'Execução que fecha venda','Pare de acumular teoria solta e monte um processo comercial claro antes de 2027.','MAPA'],
['24dez-ceissa','Bastidor real · Tirar do papel','Mente cheia de ideias, mas travada na hora de estruturar e vender seu produto?','Veja como a Ceissa Viana saiu da dispersão e estruturou seu grupo piloto com clareza →',
 'Clareza para começar o ano','Ideia boa sem formato comercial e sem processo vira só cansaço mental.','CLAREZA'],
['26dez-kelly','Bastidor real · Próximos passos','Quando você enxerga o caminho com nitidez, a insegurança dá lugar à execução.','Ouça o relato espontâneo da Kelly Oliveira sobre o direcionamento prático do acompanhamento →',
 'Planejamento 2027 · Sessão estratégica','Quer entrar em janeiro sabendo exatamente o que ajustar nos números e nas vendas?','2027'],
];
const CTA={
DIREÇÃO:'Me responde aqui neste Story, na DM, contando onde você sente que falta direção (ou acesse o link da minha bio) para agendarmos sua Sessão Estratégica Gratuita.',
ESTRUTURA:'Me responde aqui neste Story, na DM (ou toque no link da minha bio), e olhamos juntos a sua operação numa Sessão Estratégica Gratuita.',
MAPA:'Me responde aqui neste Story, na DM (ou acesse o link da minha bio), para conhecer nossas ferramentas e agendarmos sua Sessão Estratégica Gratuita.',
CLAREZA:'Me responde aqui neste Story, na DM (ou acesse o link da minha bio), e estruturamos juntos o seu próximo passo numa Sessão Estratégica Gratuita.',
'2027':'Me responde aqui neste Story, na DM (ou toque no link da minha bio), para agendarmos sua Sessão Estratégica Gratuita antes de janeiro.'};
const sig=`<div class="sig"><img src="${LOGO}">MAURICIO PINHO · RESSIGNIFICAR</div>`;
const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
const OUT=process.argv[2]||'cards';fs.mkdirSync(OUT,{recursive:true});
for(const [k,t1,h1,sub,t3,h3,kw] of D){
 const fit=async()=>p.evaluate(()=>{const w=document.querySelector('.wrap');const h=document.querySelector('h1');let f=96;while(w.scrollHeight>w.clientHeight+2&&f>60){f-=4;h.style.fontSize=f+'px'}return f});
 await p.setContent(`<html><head><style>${css}</style></head><body><div class="wrap"><div class="tag">${t1}</div><h1>${h1}</h1><div class="box">${sub}</div></div>${sig}</body></html>`);await p.evaluate(()=>document.fonts.ready);console.log(k,'1',await fit());
 await p.screenshot({path:`${OUT}/${k}-1-contexto.png`});
 await p.setContent(`<html><head><style>${css}</style></head><body><div class="wrap"><div class="tag">${t3}</div><h1>${h3}</h1><div class="box">${CTA[kw]}</div></div>${sig}</body></html>`);await p.evaluate(()=>document.fonts.ready);console.log(k,'3',await fit());
 await p.screenshot({path:`${OUT}/${k}-3-cta.png`});
}
await br.close();
