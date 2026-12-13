import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const S = '/tmp/claude-0/s/085575095760/scratchpad', O = `${S}/semana`, SITE = '/home/user/meu-site';
const b64 = p => 'data:' + (p.endsWith('.png') ? 'image/png' : p.endsWith('.woff2') ? 'font/woff2' : 'image/jpeg') + ';base64,' + fs.readFileSync(p).toString('base64');
const F6 = b64(`${S}/fonts/package/files/oswald-latin-600-normal.woff2`), F7 = b64(`${S}/fonts/package/files/oswald-latin-700-normal.woff2`);
const LOGO = b64(`${SITE}/img/logo.png`);
const BG = k => b64(`${O}/cov/bg_${k}.jpg`);
const FR = n => b64(`${S}/res13/reels/${n}-f0.jpg`);
const base = `@font-face{font-family:Osw;font-weight:600;src:url(${F6})}@font-face{font-family:Osw;font-weight:700;src:url(${F7})}
*{margin:0;padding:0;box-sizing:border-box} .gold{color:#d4af37}
body{background:#0f172a;color:#f5f1e8;font-family:Inter,sans-serif;overflow:hidden;position:relative}`;
// ---------- carrossel (1080x1350) ----------
const ccss = base + `body{width:1080px;height:1350px}
.mid{position:absolute;left:96px;right:96px;top:300px;bottom:180px;display:flex;flex-direction:column;justify-content:flex-end}
.label{font-weight:600;font-size:26px;letter-spacing:.22em;text-transform:uppercase;color:#94a3b8}
.bg{position:absolute;inset:0;background-size:cover;filter:saturate(.9)}.veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,23,42,.28) 0%,rgba(15,23,42,.45) 28%,rgba(15,23,42,.86) 52%,rgba(15,23,42,.96) 100%)}
h1{font-family:Osw;font-weight:700;font-size:100px;line-height:1.05;text-transform:uppercase}
p{font-size:40px;line-height:1.42;color:#cbd5e1}
.big{font-size:44px;line-height:1.38;color:#f5f1e8;font-weight:600}
.rule{width:96px;height:6px;background:#d4af37;border-radius:3px}
.foot{position:absolute;left:96px;right:96px;bottom:64px;display:flex;justify-content:space-between;align-items:center;font-size:22px;letter-spacing:.3em;color:#64748b;font-weight:600}
.foot .brand{display:flex;align-items:center;gap:16px}.foot img{width:40px;height:40px;border-radius:50%}
.cta{display:inline-block;margin-top:56px;background:#d4af37;color:#0f172a;font-family:Osw;font-weight:700;font-size:40px;padding:22px 40px;border-radius:60px;text-transform:uppercase}`;
const ARROW = `<svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="none" stroke="#f5f1e8" stroke-width="2.5" opacity=".55"/><path d="M24 32h17M34 24l8 8-8 8" fill="none" stroke="#f5f1e8" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const cfoot = (i, N) => `<div class="foot"><div class="brand"><img src="${LOGO}">RESSIGNIFICAR</div><div style="display:flex;align-items:center;gap:22px"><span>${i}/${N}</span>${i < N ? ARROW : ''}</div></div>`;
const slide = (label, h, p, hs = 100) => `<div class="mid"><div class="label">${label}</div><h1 style="margin-top:44px;font-size:${hs}px">${h}</h1>${p ? `<p class="big" style="margin-top:64px">${p}</p>` : ''}</div>`;
const capa = (label, h, sub) => `<div class="mid"><div class="label">${label}</div><h1 style="margin-top:30px;font-size:118px">${h}</h1><p style="margin-top:50px;font-size:44px;color:#f5f1e8;font-weight:600">${sub}</p></div>`;
const fecho = (pre, q0) => { const q = q0.replace(/<span class="gold">(.*?)<\/span>/g,'$1'); return  `<div class="mid"><p style="font-size:42px;color:#f5f1e8">${pre}</p><h1 style="margin-top:56px;font-size:96px">${q}</h1><div><span class="cta">Sessão estratégica gratuita · link na bio</span></div></div>`; };
const CAR = {
 'carrossel-15dez-dre': [
  capa('Para terapeutas e donos de negócio', 'Você sabe se <span class="gold">lucrou</span> em novembro?', 'A DRE que cabe numa folha.'),
  slide('Antes de tudo', 'Faturamento <span class="gold">não é</span> lucro.', 'Entrar dinheiro na conta não quer dizer que sobrou dinheiro.', 112),
  slide('1 · Receita', 'Tudo que você vendeu no mês.', 'Atendimentos, pacotes, produtos. Tudo o que entrou de venda.'),
  slide('2 · Custos', 'O que só existe porque você vendeu.', 'Taxa de cartão, comissão, material, imposto sobre a venda.'),
  slide('3 · Despesas', 'O que você paga mesmo sem vender.', 'Aluguel, sistema, equipe, contador e a sua retirada fixa.'),
  slide('4 · Resultado', 'Receita − custos − despesas = <span class="gold">lucro</span>.', 'Faça uma vez por mês, sempre no mesmo dia.'),
  fecho('Se você é terapeuta ou dono de negócio e quer olhar os seus números comigo:', 'Você fecha o mês olhando o <span class="gold">extrato</span> ou um <span class="gold">resultado</span>?'),
 ],
 'carrossel-17dez-pop': [
  capa('Para quem não consegue se ausentar', 'Se está só na sua cabeça, <span class="gold">não é processo.</span>', 'Como escrevo um POP em 20 minutos.'),
  slide('1 · Nome da tarefa', 'Uma tarefa por POP.', 'Exemplo: confirmar os atendimentos do dia seguinte.'),
  slide('2 · Quem faz', 'Um responsável, com nome.', 'Se é de todo mundo, não é de ninguém.'),
  slide('3 · Quando', 'O gatilho e o prazo.', 'Exemplo: todo dia, até as 17h.'),
  slide('4 · Os passos', 'Um verbo, um passo por linha.', 'Abrir a agenda. Enviar a mensagem padrão. Marcar quem confirmou.'),
  slide('5 · O que é “pronto”', 'Como saber que terminou.', 'Exemplo: todos os atendimentos de amanhã confirmados ou remarcados.'),
  slide('6 · Teste com a equipe', 'Outra pessoa faz <span class="gold">sem te perguntar.</span>', 'Se ela travar, o POP ainda não está pronto. Ajuste e teste de novo.'),
  fecho('Se você é terapeuta ou dono de negócio e quer olhar os processos da sua empresa comigo:', 'Qual processo você escreveria <span class="gold">primeiro</span>?'),
 ],
};
// ---------- stories (1080x1920) ----------
const scss = base + `body{width:1080px;height:1920px;background:radial-gradient(120% 60% at 50% 0%,#1a2942 0%,#0f172a 60%)}
.blk{position:absolute;left:96px;right:96px;top:520px;bottom:470px;display:flex;flex-direction:column;justify-content:flex-end}
.label{font-weight:600;font-size:30px;letter-spacing:.2em;text-transform:uppercase;color:#cbd5e1}
.label.g{color:#cbd5e1}
.bg{position:absolute;inset:0;background-size:cover;filter:saturate(.9)}.veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,23,42,.25) 0%,rgba(15,23,42,.40) 30%,rgba(15,23,42,.86) 52%,rgba(15,23,42,.96) 100%)}
h1{font-family:Osw;font-weight:700;font-size:132px;line-height:1.06;text-transform:uppercase}
p{font-size:46px;line-height:1.4;color:#cbd5e1;margin-top:48px}
.rule{width:110px;height:8px;background:#d4af37;border-radius:4px;margin-bottom:46px}
.li{display:flex;align-items:center;gap:30px;font-family:Osw;font-weight:600;font-size:66px;text-transform:uppercase;margin-top:34px}
.li b{display:inline-flex;width:62px;height:62px;border:3px solid #64748b;border-radius:50%;align-items:center;justify-content:center;font-family:Inter;font-size:28px;color:#cbd5e1;font-weight:600}
.pill{align-self:flex-start;display:inline-flex;align-items:center;gap:18px;margin-top:60px;border:3px solid #cbd5e1;border-radius:60px;padding:22px 40px;font-size:40px;font-weight:600}
.cta{display:inline-flex;align-items:center;gap:16px;margin-top:64px;background:#d4af37;color:#0f172a;font-family:Osw;font-weight:700;font-size:52px;padding:26px 50px;border-radius:70px;text-transform:uppercase}
.foot{position:absolute;left:96px;right:96px;top:1500px;border-top:2px solid #1e293b;padding-top:34px;display:flex;justify-content:space-between;font-size:26px;letter-spacing:.24em;color:#64748b;font-weight:600}
.frame{position:absolute;left:0;top:0;width:1080px;height:1920px;background-size:cover;background-position:center}
.band{position:absolute;left:0;right:0;bottom:0;height:820px;background:linear-gradient(180deg,rgba(15,23,42,0),rgba(15,23,42,.92) 34%,#0f172a 52%)}`;
const DM = `<span class="pill"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#f5f1e8" stroke-width="2" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>Me responde por DM</span>`;
const sfoot = i => `<div class="foot"><span>MAURICIO PINHO</span><span>${i}/5</span></div>`;
const T = (label, h, extra = '', g = false, rule = false) => `<div class="blk">${label ? `<div class="label${g ? ' g' : ''}">${label}</div>` : ''}<h1 style="margin-top:${label ? 40 : 0}px">${h}</h1>${extra}</div>`;
const L = arr => arr.map((t, i) => `<div class="li"><b>${i + 1}</b>${t}</div>`).join('');
const CTA = T('Quando quem lidera se esgota,<br>a empresa sente.', 'Sessão estratégica gratuita', '<div><span class="cta">Link na bio ↗</span></div>');
const apoioReel = (fr, tag) => `<div class="frame" style="background-image:url(${FR(fr)})"></div><div class="band"></div>
 <div style="position:absolute;left:96px;right:96px;top:1500px"><div class="label g">${tag}</div><div style="font-family:Osw;font-weight:700;font-size:84px;text-transform:uppercase;margin-top:18px;line-height:1.05">Assista no perfil ↗</div></div>`;
const STO = {
 '14dez': [apoioReel('reel-14dez-agenda-cheia', 'Novo reel'),
  T('', 'Agenda cheia <span class="gold">não é lucro.</span>', '<p>Dá para trabalhar o mês inteiro e fechar no zero.</p>', false, true),
  T('Faça hoje', 'Quanto custa uma hora sua?', L(['Some o custo do mês', 'Divida pelas horas atendidas', 'Compare com o seu preço']), true),
  T('Pergunta sincera', 'Você sabe quanto custa a sua <span class="gold">hora?</span>', DM),
  CTA],
 '15dez': [T('Novo carrossel no perfil', 'Você sabe se <span class="gold">lucrou</span> em novembro?', '<p>A DRE que cabe numa folha. Arrasta lá no perfil.</p>', true, true),
  T('', 'Olhar o extrato <span class="gold">não é</span> saber se lucrou.', '', false, true),
  T('A conta', 'Receita − custos − despesas.', '<p>Uma folha, uma vez por mês, sempre no mesmo dia.</p>', true),
  T('Você fecha o mês olhando', '<span class="gold">Extrato</span> <span style="color:#64748b;font-size:.6em">ou</span><br>resultado?', DM),
  CTA],
 '16dez': [apoioReel('reel-16dez-dono-doente', 'Novo reel'),
  T('', 'Se ninguém resolve sem você, você não tem folga. <span class="gold">Tem plantão.</span>', '', false, true),
  T('Primeiro passo', 'Escreva uma tarefa que só está na sua cabeça.', L(['Quem faz', 'Quando', 'Os passos']), true),
  T('Me conta', 'Qual tarefa <span class="gold">só você</span> sabe fazer hoje?', DM),
  CTA],
 '17dez': [T('Novo carrossel no perfil', 'Se está só na sua cabeça, <span class="gold">não é processo.</span>', '<p>Como escrevo um POP em 20 minutos. Arrasta lá no perfil.</p>', true, true),
  T('', 'Explicar a mesma coisa toda semana cansa. <span class="gold">E não cresce.</span>', '', false, true),
  T('Teste simples', 'Outra pessoa faz sem te perguntar?', '<p>Se não, falta processo escrito.</p>', true),
  T('Me conta', 'Qual processo você escreveria <span class="gold">primeiro?</span>', DM),
  CTA],
 '18dez': [apoioReel('reel-18dez-natal', 'Novo reel'),
  T('', 'Dez opções confundem. <span class="gold">Uma certa fecha a venda.</span>', '', false, true),
  T('No Natal, antes de oferecer', '“É presente para <span class="gold">quem?</span>”', '<p>Escutar primeiro. Recomendar uma coisa só.</p>', true),
  T('Me conta', 'Qual foi a última compra em que você se sentiu <span class="gold">bem atendido?</span>', DM),
  CTA],
};
const CBG = {'carrossel-15dez-dre':['calculator3','laptop_finance4','credit_card_payment2','credit_card_payment1','budget4','bills0','office_night2'],
 'carrossel-17dez-pop':['sticky_notes0','writing_notebook0','teamwork_office0','calendar1','planner1','teamwork_office5','team_meeting3','teamwork_office3']};
const SBG = {'14dez':[null,'tired4','calculator2','calendar1','coffee_desk5'],'15dez':['calculator0','laptop_finance2','budget4','laptop_finance4','coffee_desk5'],
 '16dez':[null,'phone_call_office0','writing_notebook2','office_night0','coffee_desk5'],'17dez':['sticky_notes0','whiteboard3','teamwork_office4','writing_notebook0','coffee_desk5'],
 '18dez':[null,'clothing_store3','christmas_shopping1','clothing_store4','coffee_desk5']};
const POS = {tired4:'35% center',phone_call_office0:'38% center',office_night0:'62% center',whiteboard3:'78% center',teamwork_office4:'50% center',clothing_store4:'70% center',christmas_shopping1:'45% center',calendar1:'60% center',writing_notebook2:'55% center',calculator2:'40% center',calculator0:'45% center',laptop_finance2:'60% center',laptop_finance4:'40% center',bills3:'45% center',sticky_notes0:'55% center',writing_notebook0:'55% center',coffee_desk5:'55% center'};
const layer = k => k ? `<div class="bg" style="background-image:url(${BG(k)});background-position:${POS[k]||'center'}"></div><div class="veil"></div>` : '';
export const DATA = { CAR, STO };
const br = await chromium.launch();
const pc = await br.newPage({ viewport: { width: 1080, height: 1350 } });
for (const [k, arr] of Object.entries(CAR)) { fs.mkdirSync(`${O}/${k}`, { recursive: true });
  for (let i = 0; i < arr.length; i++) { await pc.setContent(`<html><head><style>${ccss}</style></head><body>${layer(CBG[k][i])}${arr[i]}${cfoot(i + 1, arr.length)}</body></html>`); await pc.evaluate(() => document.fonts.ready);
    const ov = await pc.evaluate(() => { const m = document.querySelector('.mid'); return m.scrollHeight > m.clientHeight + 2; }); if (ov) console.log('OVERFLOW', k, i + 1);
    await pc.screenshot({ path: `${O}/${k}/tela-${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 92 }); } }
const ps = await br.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [d, arr] of Object.entries(STO)) { fs.mkdirSync(`${O}/stories-${d}`, { recursive: true });
  for (let i = 0; i < 5; i++) { await ps.setContent(`<html><head><style>${scss}</style></head><body>${layer(SBG[d][i])}${arr[i]}${i ? sfoot(i + 1) : ''}</body></html>`); await ps.evaluate(() => document.fonts.ready);
    const ov = await ps.evaluate(() => { const m = document.querySelector('.blk'); return m && m.scrollHeight > m.clientHeight + 2; }); if (ov) console.log('OVERFLOW story', d, i + 1);
    await ps.screenshot({ path: `${O}/stories-${d}/story-0${i + 1}.jpg`, type: 'jpeg', quality: 92 }); } }
const strip=h=>h.replace(/<br>/g,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
fs.writeFileSync(`${O}/textos.json`,JSON.stringify({cbg:CBG,sbg:SBG,carh:CAR,car:Object.fromEntries(Object.entries(CAR).map(([k,a])=>[k,a.map(strip)])),sto:Object.fromEntries(Object.entries(STO).map(([k,a])=>[k,a.map(x=>strip(x.replace(/<div class="frame"[^>]*><\/div>/,'')))]))},null,1));
await br.close(); console.log('ok');
