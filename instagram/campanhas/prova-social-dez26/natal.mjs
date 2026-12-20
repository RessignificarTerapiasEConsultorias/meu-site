import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const S='/tmp/claude-0/s/085575095760/scratchpad', SITE='/home/user/meu-site';
const b64=p=>'data:'+(p.endsWith('.png')?'image/png':'font/woff2')+';base64,'+fs.readFileSync(p).toString('base64');
const F7=b64(`${S}/fonts/package/files/oswald-latin-700-normal.woff2`),LOGO=b64(`${SITE}/img/logo.png`);
const html=`<html><head><style>@font-face{font-family:Osw;font-weight:700;src:url(${F7})}*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;background:#0f172a;color:#f5f1e8;font-family:Inter,sans-serif;position:relative;overflow:hidden}
.wrap{position:absolute;left:110px;right:110px;top:250px;bottom:250px;display:flex;flex-direction:column;justify-content:center}
.tag{font-weight:600;font-size:28px;letter-spacing:.24em;text-transform:uppercase;color:#d4af37}
h1{font-family:Osw;font-weight:700;font-size:118px;line-height:1.04;text-transform:uppercase;margin-top:36px}
.rule{width:90px;height:3px;background:#f5f1e8;opacity:.35;margin:56px 0}
p{font-size:46px;line-height:1.48;color:#f5f1e8;opacity:.92}
.sig{margin-top:72px;display:flex;align-items:center;gap:18px;font-size:30px;color:#cbd5e1}.sig img{width:52px;height:52px;border-radius:50%}
</style></head><body><div class="wrap">
<div class="tag">25 de dezembro</div>
<h1>Feliz Natal.</h1>
<div class="rule"></div>
<p>Que o seu negócio sirva à sua vida, e não o contrário.</p>
<p style="margin-top:36px">Que sobre tempo para a família, presença para quem você ama e paz para descansar sem culpa.</p>
<div class="sig"><img src="${LOGO}">Mauricio Pinho e equipe Ressignificar</div>
</div></body></html>`;
const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
await p.setContent(html);await p.evaluate(()=>document.fonts.ready);
await p.screenshot({path:'natal-25dez.jpg',type:'jpeg',quality:93});await br.close();
