// Verifica o token do Instagram e tenta renová-lo (válido por ~60 dias).
// Nunca imprime o token. Falha (e o GitHub avisa por e-mail) se o token estiver inválido.
const API = process.env.IG_API_HOST || 'https://graph.instagram.com';
const TOKEN = process.env.IG_ACCESS_TOKEN || '';
if (!TOKEN) { console.error('ERRO: IG_ACCESS_TOKEN ausente'); process.exit(1); }

// Diagnóstico seguro: só formato, nunca o valor.
const raw = TOKEN;
const clean = raw.trim();
console.log(`Formato do token: ${raw.length} caracteres, prefixo ${clean.slice(0, 4)}…, ` +
  `espaços/quebras nas pontas: ${raw !== clean ? 'SIM' : 'não'}, aspas: ${/^["']|["']$/.test(clean) ? 'SIM' : 'não'}`);

const me = await fetch(`${API}/me?fields=username&access_token=${encodeURIComponent(TOKEN)}`);
const meData = await me.json().catch(() => ({}));
if (!me.ok || meData.error) {
  const e = meData.error || {};
  console.error(`Resposta da Meta: HTTP ${me.status} | tipo=${e.type || '-'} | código=${e.code || '-'} | subcódigo=${e.error_subcode || '-'} | ${e.message || 'sem mensagem'}`);
  console.error('ERRO: token inválido ou expirado. Gere um novo token e atualize o secret IG_ACCESS_TOKEN.');
  process.exit(1);
}
console.log(`Token válido para @${meData.username}`);

const r = await fetch(`${API}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(TOKEN)}`);
const d = await r.json().catch(() => ({}));
if (!r.ok || d.error) {
  console.log('Aviso: renovação não realizada agora (o token precisa ter mais de 24h). Detalhe: ' + (d.error?.message || r.status));
} else {
  console.log(`Renovado: novo prazo de ${Math.round(d.expires_in / 86400)} dias.`);
  if (d.access_token && d.access_token !== TOKEN) {
    console.error('ATENÇÃO: a Meta devolveu um token diferente. Gere um novo no painel e atualize o secret IG_ACCESS_TOKEN.');
    process.exit(1);
  }
}
