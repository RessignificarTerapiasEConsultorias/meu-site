// Verifica o token do Instagram (e renova quando for do tipo IGAA).
// Nunca imprime o token. Falha (o GitHub avisa por e-mail) se o token estiver inválido.
const TOKEN = (process.env.IG_ACCESS_TOKEN || '').trim();
const USER = (process.env.IG_USER_ID || '').trim();
if (!TOKEN) { console.error('ERRO: IG_ACCESS_TOKEN ausente'); process.exit(1); }

const isIG = TOKEN.startsWith('IG');
const HOST = isIG ? 'https://graph.instagram.com' : 'https://graph.facebook.com/v23.0';
console.log(`Tipo do token: ${isIG ? 'login do Instagram (IGAA)' : 'login do Facebook (EAA)'} | ${TOKEN.length} caracteres`);

const path = isIG ? 'me' : USER;
if (!isIG && !USER) { console.error('ERRO: IG_USER_ID ausente'); process.exit(1); }
const res = await fetch(`${HOST}/${path}?fields=username&access_token=${encodeURIComponent(TOKEN)}`);
const data = await res.json().catch(() => ({}));
if (!res.ok || data.error) {
  const e = data.error || {};
  console.error(`Resposta da Meta: HTTP ${res.status} | tipo=${e.type || '-'} | código=${e.code || '-'} | subcódigo=${e.error_subcode || '-'} | ${e.message || 'sem mensagem'}`);
  console.error('ERRO: token inválido, expirado ou sem acesso a esta conta. Gere um novo token e atualize o secret IG_ACCESS_TOKEN.');
  process.exit(1);
}
console.log(`Token válido para @${data.username || '(sem username)'}`);

if (isIG) {
  const r = await fetch(`${HOST}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(TOKEN)}`);
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) console.log('Aviso: renovação não realizada agora: ' + (d.error?.message || r.status));
  else {
    console.log(`Renovado: novo prazo de ${Math.round(d.expires_in / 86400)} dias.`);
    if (d.access_token && d.access_token !== TOKEN) { console.error('ATENÇÃO: a Meta devolveu um token diferente. Atualize o secret IG_ACCESS_TOKEN.'); process.exit(1); }
  }
} else {
  console.log('Observação: token do tipo EAA não é renovado por este script; confira a validade no painel da Meta.');
}
