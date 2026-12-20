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
//   COVER_URL        opcional: capa do Reel (JPEG https)
//   THUMB_OFFSET     opcional: ms do vídeo usado como capa se não houver COVER_URL
//   TRIAL            opcional, só reel: "manual" ou "automatico" = Reel de teste (só não seguidores)
//   FIRST_COMMENT    opcional: comentário do autor postado logo após publicar (falha não desfaz o post)
//   ALLOW_REPEAT     "true" libera publicar legenda idêntica a um post recente (padrão: bloqueia)
//   IG_API_BASE      opcional (testes)

const TOKEN = (process.env.IG_ACCESS_TOKEN || '').trim();
// Token "IGAA…" (login do Instagram) usa graph.instagram.com; token "EAA…" (login do Facebook) usa graph.facebook.com.
const API = process.env.IG_API_BASE ||
  (TOKEN.startsWith('IG') ? 'https://graph.instagram.com/v23.0' : 'https://graph.facebook.com/v23.0');
const USER = (process.env.IG_USER_ID || '').trim();
const TYPE = (process.env.TYPE || 'image').toLowerCase();
const CAPTION = process.env.CAPTION || '';
const DRY = (process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
const COVER = (process.env.COVER_URL || '').trim();
const THUMB = (process.env.THUMB_OFFSET || '').trim();
const TRIAL_IN = (process.env.TRIAL || '').trim().toLowerCase();
const TRIAL = { '': '', nao: '', 'não': '', manual: 'MANUAL', automatico: 'SS_PERFORMANCE', 'automático': 'SS_PERFORMANCE' }[TRIAL_IN];
const FIRST_COMMENT = (process.env.FIRST_COMMENT || '').trim();
const ALLOW_REPEAT = (process.env.ALLOW_REPEAT || '').toLowerCase() === 'true';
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
if (COVER && !urlOk.test(COVER)) fail(`COVER_URL precisa ser https pública: ${COVER}`);
if ((COVER || THUMB) && TYPE !== 'reel') fail('COVER_URL/THUMB_OFFSET só valem para reel');
if (TRIAL === undefined) fail(`TRIAL inválido: "${TRIAL_IN}" (use nao, manual ou automatico)`);
if (TRIAL && TYPE !== 'reel') fail('Reel de teste (TRIAL) só vale para reel');
if (THUMB && !/^\d+$/.test(THUMB)) fail('THUMB_OFFSET deve ser um número em milissegundos');
if (FIRST_COMMENT.length > 2200) fail('Comentário acima de 2200 caracteres');
if (FIRST_COMMENT && TYPE === 'story') fail('Story não aceita comentário do autor');
if (CAPTION.length > 2200) fail('Legenda acima de 2200 caracteres');
if ((CAPTION.match(/#[\p{L}\p{N}_]+/gu) || []).length > 30) fail('Mais de 30 hashtags');
if ((CAPTION.match(/@[\w.]+/g) || []).length > 20) fail('Mais de 20 marcações (@)');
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

// Lê largura/altura de um JPEG (marcadores SOF).
function jpegSize(b) {
  if (b[0] !== 0xFF || b[1] !== 0xD8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m))
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return { w: 0, h: 0 };
}

// Confere se a mídia está pública; imagens: JPEG e proporção aceita pelo Instagram.
async function checkMedia(url, role) {
  if (isVideo(url)) {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow' }).catch(() => null);
    if (!res || !res.ok) fail(`Mídia inacessível publicamente (${res ? res.status : 'sem resposta'}): ${url}`);
    const mb = Number(res.headers.get('content-length') || 0) / 1e6;
    if (mb > 300) fail(`Vídeo com ${mb.toFixed(0)} MB; o limite do Reel é 300 MB: ${url}`);
    return;
  }
  const res = await fetch(url, { redirect: 'follow' }).catch(() => null);
  if (!res || !res.ok) fail(`Mídia inacessível publicamente (${res ? res.status : 'sem resposta'}): ${url}`);
  const size = jpegSize(Buffer.from(await res.arrayBuffer()));
  if (!size) fail(`Imagem não é JPEG: ${url}`);
  if (!size.w || !size.h) { console.log(`  aviso: não consegui ler as dimensões de ${url}`); return; }
  const r = size.w / size.h;
  console.log(`  ${role}: ${size.w}x${size.h}`);
  if (role === 'feed' && (r < 0.8 - 0.005 || r > 1.91 + 0.005))
    fail(`Proporção ${size.w}x${size.h} fora do aceito no feed (entre 4:5 e 1.91:1): ${url}`);
}

// Evita publicar o mesmo post duas vezes: compara a legenda com os posts recentes.
async function checkNotRepeated() {
  if (!CAPTION.trim() || ALLOW_REPEAT) return;
  const norm = t => (t || '').replace(/\s+/g, ' ').trim();
  const r = await call('GET', `${USER}/media`, { fields: 'caption,timestamp,permalink', limit: '25' });
  const dup = (r.data || []).find(m => norm(m.caption) === norm(CAPTION));
  if (dup) fail(`Já existe post com esta mesma legenda (${dup.timestamp} ${dup.permalink || ''}). Nada foi publicado.`);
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
  if (TYPE === 'reel')  return [{ kind: 'single', params: { media_type: 'REELS', video_url: MEDIA[0], caption: CAPTION, share_to_feed: 'true',
    ...(COVER ? { cover_url: COVER } : {}), ...(THUMB ? { thumb_offset: THUMB } : {}),
    ...(TRIAL ? { trial_params: JSON.stringify({ graduation_strategy: TRIAL }) } : {}) } }];
  if (TYPE === 'story') return [{ kind: 'single', params: { media_type: 'STORIES', ...containerParams(MEDIA[0]) } }];
  return [{ kind: 'carousel', items: MEDIA, params: { media_type: 'CAROUSEL', caption: CAPTION } }];
}

const [step] = plan();
console.log(`Tipo: ${TYPE} | mídias: ${MEDIA.length} | legenda: ${CAPTION.length} caracteres | modo: ${DRY ? 'SIMULAÇÃO (nada será publicado)' : 'PUBLICAÇÃO REAL'}`);
MEDIA.forEach((u, i) => console.log(`  mídia ${i + 1}: ${u}`));
if (COVER) console.log(`  capa: ${COVER}`);
if (FIRST_COMMENT) console.log(`  comentário do autor: ${FIRST_COMMENT.length} caracteres`);
if (TRIAL) console.log(`  REEL DE TESTE: só para não seguidores (liberação ${TRIAL === 'MANUAL' ? 'manual, no app' : 'automática pelo Instagram'})`);

const role = TYPE === 'story' ? 'story' : 'feed';
for (const u of MEDIA) await checkMedia(u, role);
if (COVER) await checkMedia(COVER, 'capa');

if (DRY) {
  console.log('\nSimulação concluída: validações OK. Rode com DRY_RUN=false para publicar.');
  process.exit(0);
}

// ---------- execução ----------
await checkNotRepeated();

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
const quando = new Date().toLocaleString('pt-BR', { timeZone: 'America/Recife' });
console.log(`\nPUBLICADO. id=${pub.id}${info.permalink ? ' ' + info.permalink : ''} | ${quando} (Recife)`);
if (FIRST_COMMENT) {
  try {
    const body = new URLSearchParams({ message: FIRST_COMMENT, access_token: TOKEN });
    const r = await fetch(`${API}/${pub.id}/comments`, { method: 'POST', body });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.id) console.log(`COMENTARIO OK. id=${d.id} (fixar é manual no app: a API não fixa comentário)`);
    else console.log(`COMENTARIO FALHOU (post continua publicado): ${r.status} ${(d.error && (d.error.code + ' ' + d.error.message)) || ''}`);
  } catch (e) { console.log(`COMENTARIO FALHOU (post continua publicado): ${e.message}`); }
}
