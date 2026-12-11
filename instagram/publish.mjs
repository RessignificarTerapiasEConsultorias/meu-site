// Publicador de Instagram (API do Instagram com login do Instagram).
// Sem dependências: Node 18+ (fetch nativo).
//
// Variáveis de ambiente:
//   IG_ACCESS_TOKEN  (obrigatória, exceto em DRY_RUN)  token do Instagram
//   IG_USER_ID       (obrigatória, exceto em DRY_RUN)  ID da conta profissional
//   TYPE             image | reel | carousel | story
//   MEDIA_URLS       URLs públicas, separadas por vírgula ou quebra de linha
//   CAPTION          legenda (opcional)
//   DRY_RUN          "true" (padrão) só simula; "false" publica de verdade
//   IG_API_BASE      opcional (testes)

const TOKEN = (process.env.IG_ACCESS_TOKEN || '').trim();
// Token "IGAA…" (login do Instagram) usa graph.instagram.com; token "EAA…" (login do Facebook) usa graph.facebook.com.
const API = process.env.IG_API_BASE ||
  (TOKEN.startsWith('IG') ? 'https://graph.instagram.com/v23.0' : 'https://graph.facebook.com/v23.0');
const USER = (process.env.IG_USER_ID || '').trim();
const TYPE = (process.env.TYPE || 'image').toLowerCase();
const CAPTION = process.env.CAPTION || '';
const DRY = (process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
const MEDIA = (process.env.MEDIA_URLS || '')
  .split(/[\n,]+/).map(s => s.trim()).filter(Boolean);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const fail = msg => { console.error('ERRO: ' + msg); process.exit(1); };
const isVideo = u => /\.(mp4|mov)(\?|$)/i.test(u);

// ---------- validações ----------
if (!['image', 'reel', 'carousel', 'story'].includes(TYPE)) fail(`TYPE inválido: ${TYPE}`);
if (MEDIA.length === 0) fail('MEDIA_URLS vazio');
const urlOk = process.env.IG_API_BASE ? /^https?:\/\//i : /^https:\/\//i; // http só em testes
for (const u of MEDIA) if (!urlOk.test(u)) fail(`URL de mídia precisa ser https pública: ${u}`);
if (TYPE === 'carousel' && (MEDIA.length < 2 || MEDIA.length > 10)) fail('Carrossel exige de 2 a 10 mídias');
if (TYPE !== 'carousel' && MEDIA.length !== 1) fail(`${TYPE} exige exatamente 1 mídia`);
if (TYPE === 'reel' && !isVideo(MEDIA[0])) fail('Reel exige um vídeo .mp4/.mov');
if (TYPE === 'image' && isVideo(MEDIA[0])) fail('Tipo image recebeu um vídeo; use reel ou story');
if (CAPTION.length > 2200) fail('Legenda acima de 2200 caracteres');
if ((CAPTION.match(/#\w+/g) || []).length > 30) fail('Mais de 30 hashtags');
if (!DRY && (!TOKEN || !USER)) fail('IG_ACCESS_TOKEN e IG_USER_ID são obrigatórios para publicar');

// ---------- chamadas à API (o token nunca é impresso) ----------
async function call(method, path, params = {}) {
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const url = `${API}/${path}`;
  const res = method === 'GET'
    ? await fetch(`${url}?${body}`)
    : await fetch(url, { method, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = data.error || {};
    fail(`API ${method} /${path.replace(USER, '{user}')} -> ${res.status} ${e.type || ''} ${e.code || ''} ${e.message || ''}`.trim());
  }
  return data;
}

async function checkMedia(url) {
  const res = await fetch(url, { method: 'HEAD', redirect: 'follow' }).catch(() => null);
  if (!res || !res.ok) fail(`Mídia inacessível publicamente (${res ? res.status : 'sem resposta'}): ${url}`);
}

async function waitFinished(id) {
  for (let i = 0; i < 60; i++) {           // até ~5 min
    const r = await call('GET', id, { fields: 'status_code,status' });
    if (r.status_code === 'FINISHED') return;
    if (r.status_code === 'ERROR' || r.status_code === 'EXPIRED') fail(`Processamento falhou: ${r.status_code} ${r.status || ''}`);
    await sleep(5000);
  }
  fail('Tempo esgotado aguardando o processamento da mídia');
}

function containerParams(url, extra = {}) {
  return isVideo(url) ? { video_url: url, ...extra } : { image_url: url, ...extra };
}

// ---------- plano ----------
function plan() {
  if (TYPE === 'image') return [{ kind: 'single', params: { image_url: MEDIA[0], caption: CAPTION } }];
  if (TYPE === 'reel')  return [{ kind: 'single', params: { media_type: 'REELS', video_url: MEDIA[0], caption: CAPTION, share_to_feed: 'true' } }];
  if (TYPE === 'story') return [{ kind: 'single', params: { media_type: 'STORIES', ...containerParams(MEDIA[0]) } }];
  return [{ kind: 'carousel', items: MEDIA, params: { media_type: 'CAROUSEL', caption: CAPTION } }];
}

const [step] = plan();
console.log(`Tipo: ${TYPE} | mídias: ${MEDIA.length} | legenda: ${CAPTION.length} caracteres | modo: ${DRY ? 'SIMULAÇÃO (nada será publicado)' : 'PUBLICAÇÃO REAL'}`);
MEDIA.forEach((u, i) => console.log(`  mídia ${i + 1}: ${u}`));

if (DRY) {
  console.log('\nSimulação concluída: validações OK. Rode com DRY_RUN=false para publicar.');
  process.exit(0);
}

// ---------- execução ----------
for (const u of MEDIA) await checkMedia(u);

let containerId;
if (step.kind === 'single') {
  containerId = (await call('POST', `${USER}/media`, step.params)).id;
} else {
  const children = [];
  for (const u of step.items) {
    const c = await call('POST', `${USER}/media`, containerParams(u, {
      is_carousel_item: 'true',
      ...(isVideo(u) ? { media_type: 'VIDEO' } : {}),
    }));
    children.push(c.id);
  }
  for (const c of children) await waitFinished(c);
  containerId = (await call('POST', `${USER}/media`, { ...step.params, children: children.join(',') })).id;
}

await waitFinished(containerId);
const pub = await call('POST', `${USER}/media_publish`, { creation_id: containerId });
const info = await call('GET', pub.id, { fields: 'permalink' }).catch(() => ({}));
console.log(`\nPUBLICADO. id=${pub.id}${info.permalink ? ' ' + info.permalink : ''}`);
