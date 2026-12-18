// Publicador da Página do Facebook (Graph API, token de Página).
// Separado do publicador do Instagram de propósito: nada aqui altera instagram/publish.mjs.
// Sem dependências: Node 18+ (fetch nativo).
//
// Variáveis de ambiente:
//   FB_PAGE_TOKEN    (obrigatória, exceto em DRY_RUN)  token da Página (EAA…)
//   FB_PAGE_ID       (obrigatória, exceto em DRY_RUN)  ID numérico da Página
//   TYPE             image | reel | carousel | story
//   MEDIA_URLS       URLs públicas https, separadas por vírgula ou quebra de linha
//   CAPTION          texto do post (opcional; story não tem legenda)
//   DRY_RUN          "true" (padrão) só simula; "false" publica de verdade
//   ALLOW_REPEAT     "true" libera publicar texto idêntico a um post recente (padrão: bloqueia)
//   FB_API_BASE      opcional (testes)
//   FB_UPLOAD_BASE   opcional (testes) — servidor de upload de vídeo

const TOKEN = (process.env.FB_PAGE_TOKEN || '').trim();
const PAGE = (process.env.FB_PAGE_ID || '').trim();
const API = process.env.FB_API_BASE || 'https://graph.facebook.com/v23.0';
const TYPE = (process.env.TYPE || 'image').toLowerCase();
const CAPTION = process.env.CAPTION || '';
const DRY = (process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
const ALLOW_REPEAT = (process.env.ALLOW_REPEAT || '').toLowerCase() === 'true';
const MEDIA = (process.env.MEDIA_URLS || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const fail = msg => { console.error('ERRO: ' + msg); process.exit(1); };
const isVideo = u => /\.(mp4|mov)(\?|$)/i.test(u);

// ---------- validações ----------
if (!['image', 'reel', 'carousel', 'story'].includes(TYPE)) fail(`TYPE inválido: ${TYPE}`);
if (MEDIA.length === 0) fail('MEDIA_URLS vazio');
const urlOk = process.env.FB_API_BASE ? /^https?:\/\//i : /^https:\/\//i;
for (const u of MEDIA) if (!urlOk.test(u)) fail(`URL de mídia precisa ser https pública: ${u}`);
if (TYPE === 'carousel' && (MEDIA.length < 2 || MEDIA.length > 10)) fail('Carrossel exige de 2 a 10 imagens');
if (TYPE === 'carousel' && MEDIA.some(isVideo)) fail('Carrossel no Facebook: só imagens');
if (TYPE !== 'carousel' && MEDIA.length !== 1) fail(`${TYPE} exige exatamente 1 mídia`);
if (TYPE === 'reel' && !isVideo(MEDIA[0])) fail('Reel exige um vídeo .mp4/.mov');
if (TYPE === 'image' && isVideo(MEDIA[0])) fail('Tipo image recebeu um vídeo; use reel ou story');
if (TYPE === 'story' && CAPTION.trim()) console.log('  aviso: story não tem legenda; o texto será ignorado');
if (!DRY && (!TOKEN || !PAGE)) fail('FB_PAGE_TOKEN e FB_PAGE_ID são obrigatórios para publicar');

// ---------- chamadas à API (o token nunca é impresso) ----------
async function call(method, path, params = {}) {
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const url = `${API}/${path}`;
  const res = method === 'GET' ? await fetch(`${url}?${body}`) : await fetch(url, { method, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = data.error || {};
    fail(`API ${method} /${path.replace(PAGE, '{page}')} -> ${res.status} ${e.type || ''} ${e.code || ''} ${e.message || ''}`.trim());
  }
  return data;
}

// Envia o vídeo por URL ao servidor de upload (rupload) do Facebook.
async function uploadByUrl(uploadUrl, videoId, fileUrl) {
  const target = process.env.FB_UPLOAD_BASE ? `${process.env.FB_UPLOAD_BASE}/${videoId}` : uploadUrl;
  const res = await fetch(target, { method: 'POST', headers: { Authorization: `OAuth ${TOKEN}`, file_url: fileUrl } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error || data.success === false) fail(`Upload do vídeo falhou -> ${res.status} ${JSON.stringify(data.error || data).slice(0, 300)}`);
}

async function waitVideo(videoId) {
  for (let i = 0; i < 60; i++) {            // até ~5 min
    const r = await call('GET', videoId, { fields: 'status' });
    const s = r.status || {};
    const st = s.video_status || s.processing_phase?.status;
    if (st === 'ready' || s.publishing_phase?.status === 'complete') return;
    if (st === 'error' || s.processing_phase?.status === 'error' || s.uploading_phase?.status === 'error')
      fail(`Processamento do vídeo falhou: ${JSON.stringify(s).slice(0, 300)}`);
    await sleep(5000);
  }
  console.log('  aviso: o vídeo ainda está processando no Facebook; ele aparece quando terminar.');
}

async function checkMedia(url) {
  const res = await fetch(url, { method: 'HEAD', redirect: 'follow' }).catch(() => null);
  if (!res || !res.ok) fail(`Mídia inacessível publicamente (${res ? res.status : 'sem resposta'}): ${url}`);
}

async function checkNotRepeated() {
  if (!CAPTION.trim() || ALLOW_REPEAT || TYPE === 'story') return;
  const norm = t => (t || '').replace(/\s+/g, ' ').trim();
  const r = await call('GET', `${PAGE}/posts`, { fields: 'message,created_time,permalink_url', limit: '25' });
  const dup = (r.data || []).find(p => norm(p.message) === norm(CAPTION));
  if (dup) fail(`Já existe post na Página com este mesmo texto (${dup.created_time} ${dup.permalink_url || ''}). Nada foi publicado.`);
}

// ---------- execução ----------
console.log(`Facebook | tipo: ${TYPE} | mídias: ${MEDIA.length} | texto: ${CAPTION.length} caracteres | modo: ${DRY ? 'SIMULAÇÃO (nada será publicado)' : 'PUBLICAÇÃO REAL'}`);
MEDIA.forEach((u, i) => console.log(`  mídia ${i + 1}: ${u}`));
for (const u of MEDIA) await checkMedia(u);

if (DRY) {
  console.log('\nSimulação concluída: validações OK. Rode com DRY_RUN=false para publicar.');
  process.exit(0);
}

await checkNotRepeated();

let id;
if (TYPE === 'image') {
  id = (await call('POST', `${PAGE}/photos`, { url: MEDIA[0], message: CAPTION, published: 'true' })).post_id;
} else if (TYPE === 'carousel') {
  const fbids = [];
  for (const u of MEDIA) fbids.push((await call('POST', `${PAGE}/photos`, { url: u, published: 'false' })).id);
  const attached = Object.fromEntries(fbids.map((f, i) => [`attached_media[${i}]`, JSON.stringify({ media_fbid: f })]));
  id = (await call('POST', `${PAGE}/feed`, { message: CAPTION, ...attached })).id;
} else if (TYPE === 'reel') {
  const start = await call('POST', `${PAGE}/video_reels`, { upload_phase: 'start' });
  await uploadByUrl(start.upload_url, start.video_id, MEDIA[0]);
  await call('POST', `${PAGE}/video_reels`, { upload_phase: 'finish', video_id: start.video_id, video_state: 'PUBLISHED', description: CAPTION });
  await waitVideo(start.video_id);
  id = start.video_id;
} else if (isVideo(MEDIA[0])) {           // story em vídeo
  const start = await call('POST', `${PAGE}/video_stories`, { upload_phase: 'start' });
  await uploadByUrl(start.upload_url, start.video_id, MEDIA[0]);
  id = (await call('POST', `${PAGE}/video_stories`, { upload_phase: 'finish', video_id: start.video_id })).post_id || start.video_id;
} else {                                   // story em foto
  const photo = await call('POST', `${PAGE}/photos`, { url: MEDIA[0], published: 'false' });
  id = (await call('POST', `${PAGE}/photo_stories`, { photo_id: photo.id })).post_id || photo.id;
}

const quando = new Date().toLocaleString('pt-BR', { timeZone: 'America/Recife' });
console.log(`\nPUBLICADO NO FACEBOOK. id=${id} | ${quando} (Recife)`);
