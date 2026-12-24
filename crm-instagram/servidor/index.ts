// Função "instagram" (PRÉVIA, não publicada). Liga o nucleo.ts ao banco, à Meta e à IA. verify_jwt = false: a Meta assina os avisos; o painel manda o login.
// GET  ?conta=<id>&hub.mode=subscribe...  verificação da Meta       POST ?conta=<id>  avisos da Meta (assinados)
// POST {acao: "preparar"} endereço e senha de verificação para colar na Meta (dono)    POST {acao: "conectar", token, segredo_app} (dono)
import Anthropic from "npm:@anthropic-ai/sdk@1.14.0";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { assinaturaOk, conectar, FORMATO, GRAPH, INSTRUCOES, lerAviso, type Obj, receber, renovarSePreciso, VERSAO } from "./nucleo.ts";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const URL_SB = Deno.env.get("SUPABASE_URL")!, db = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const resp = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const uuid = (x: unknown) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(x || ""));
const certo = <T>(r: { data: T; error: unknown }): T => { if (r.error) throw new Error(String((r.error as Obj).message || r.error)); return r.data; };

/* mesmos níveis e preços da função crm-ia: [entrada, leitura de cache, escrita de cache, saída] em US$ por milhão */
const NIVEIS: Record<string, { modelo: string; esforco: string; max: number; preco: number[] }> = {
  basico: { modelo: "claude-haiku-5-5", esforco: "high", max: 8000, preco: [0.10, 0.01, 0.125, 0.50] },
  medio: { modelo: "claude-sonnet-5-5", esforco: "medium", max: 8000, preco: [2, 0.10, 2.5, 10] },
};
const lerSegredo = async (conta: string, chave: string) => String((certo(await db.from("wa_segredos").select("valor").eq("conta_id", conta).eq("chave", chave).maybeSingle()) as Obj)?.valor || "");
async function graph(metodo: string, caminho: string, token: string, corpo?: Obj) {
  const base = caminho.startsWith("/refresh_access_token") ? GRAPH + caminho + "&access_token=" + encodeURIComponent(token) : GRAPH + "/" + VERSAO + caminho;
  try {
    const r = await fetch(base, { method: metodo, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(15000) });
    const d = await r.json().catch(() => ({})); return { ok: r.ok && !d.error, d, codigo: d.error?.code, erro: String(d.error?.message || (r.ok ? "" : "HTTP " + r.status)).slice(0, 300) };
  } catch (e) { return { ok: false, d: {} as Obj, codigo: 0, erro: String((e as Error).name) }; }
}
const dep: Obj = {
  agora: () => Date.now(), esperar: (ms: number) => new Promise((r) => setTimeout(r, ms)), graph, lerSegredo,
  porConta: async (ig: string) => certo(await db.from("crm_instagram").select("*").eq("ig_user_id", ig).maybeSingle()),
  segredo: async (conta: string, chave: string, valor: string) => {   // nunca aparece em registro nem em resposta
    const linha = { valor, atualizado_em: new Date().toISOString() };
    const mudou = certo(await db.from("wa_segredos").update(linha).eq("conta_id", conta).eq("chave", chave).select("chave")) as Obj[];
    if (!mudou.length) certo(await db.from("wa_segredos").insert({ conta_id: conta, chave, ...linha }));
  },
  gravarConexao: async (conta: string, c: Obj) => { certo(await db.from("crm_instagram").upsert({ conta_id: conta, ...c }, { onConflict: "conta_id" })); },
  erroConexao: async (conta: string, e: string) => { certo(await db.from("crm_instagram").update({ conexao_erro: e, lia_ativa: false }).eq("conta_id", conta)); },
  conversa: async (conta: string, pessoa: string) => {
    const ja = certo(await db.from("crm_ig_conversas").select("*").eq("conta_id", conta).eq("pessoa_id", pessoa).maybeSingle()) as Obj | null; if (ja?.usuario) return ja;
    const p = await graph("GET", "/" + pessoa + "?fields=name,username", await lerSegredo(conta, "ig_token"));
    return certo(await db.from("crm_ig_conversas").upsert({ conta_id: conta, pessoa_id: pessoa, usuario: p.d?.username ? String(p.d.username).toLowerCase() : null, nome: p.d?.name || null }, { onConflict: "conta_id,pessoa_id" }).select("*").single());
  },
  mudarConversa: async (id: string, c: Obj) => { certo(await db.from("crm_ig_conversas").update(c).eq("id", id)); },
  existe: async (conta: string, mid: string) => !!certo(await db.from("crm_ig_mensagens").select("id").eq("conta_id", conta).eq("mid", mid).maybeSingle()),
  guardar: async (conta: string, conversa_id: string, mid: string, autor: string, texto: string) => ((certo(await db.from("crm_ig_mensagens").upsert({ conta_id: conta, conversa_id, mid, autor, texto: texto.slice(0, 4000) }, { onConflict: "conta_id,mid", ignoreDuplicates: true }).select("id")) as Obj[]) || []).length > 0,
  ultima: async (c: string) => certo(await db.from("crm_ig_mensagens").select("mid").eq("conversa_id", c).order("id", { ascending: false }).limit(1).maybeSingle()),
  historico: async (c: string) => ((certo(await db.from("crm_ig_mensagens").select("autor,texto,criado_em").eq("conversa_id", c).order("id", { ascending: false }).limit(30)) as Obj[]) || []).reverse(),
  respostasHoje: async (c: string) => { const r = await db.from("crm_ig_mensagens").select("id", { count: "exact", head: true }).eq("conversa_id", c).eq("autor", "lia").gte("criado_em", new Date(Date.now() - 86400_000).toISOString()); if (r.error) throw new Error(r.error.message); return r.count || 0; },
  naProspeccao: async (conta: string, u: string) => !!(certo(await db.from("crm_prospeccao_b2b").select("id").eq("conta_id", conta).eq("instagram", u).limit(1)) as Obj[])?.length,
  log: async (tipo: string, erro: string) => { await db.from("wa_log").insert({ tipo, dados: { erro: String(erro).slice(0, 300) } }); },
  enviar: async (conta: string, ig: string, pessoa: string, texto: string) => {
    const r = await graph("POST", "/" + ig + "/messages", await lerSegredo(conta, "ig_token"), { recipient: { id: pessoa }, message: { text: texto } });
    return { ok: r.ok && !!r.d?.message_id, mid: r.d?.message_id, erro: r.erro, token: r.codigo === 190 };
  },
  pensar: async (cfg: Obj, _c: Obj, hist: Obj[]) => {
    const chave = Deno.env.get("ANTHROPIC_API_KEY"); if (!chave) throw new Error("sem chave da IA");
    const ia = certo(await db.from("crm_ia_config").select("ativo").eq("conta_id", cfg.conta_id).maybeSingle()) as Obj | null; if (!ia?.ativo) throw new Error("assistente de IA desligado");
    let nv = "medio"; try { const { data } = await db.rpc("crm_ia_credito"); if (data?.definido && data.economia) nv = "basico"; } catch (_) { /* segue */ }
    const n = NIVEIS[nv], quem: Obj = { pessoa: "Pessoa", lia: "Lia", humano: "Equipe" };
    const r: Obj = await new Anthropic({ apiKey: chave }).messages.create({ model: n.modelo, max_tokens: n.max, output_config: { effort: n.esforco, format: FORMATO },
      system: [{ type: "text", text: INSTRUCOES }, { type: "text", text: "# Regras do dono\n" + cfg.regras, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: "# Conversa no Instagram (mais antiga primeiro)\n" + hist.map((h) => quem[h.autor] + ": " + h.texto).join("\n") + "\n\nDecida o que fazer com a última mensagem da pessoa." }] } as any);
    const u = r.usage || {}, p = n.preco; let j: Obj | null = null;
    if (r.stop_reason !== "refusal") try { j = JSON.parse((r.content || []).filter((b: Obj) => b.type === "text").map((b: Obj) => b.text).join("")); } catch (_) { /* inválida */ }
    await db.from("crm_ia_uso").insert({ conta_id: cfg.conta_id, tipo: "instagram", nivel: nv, modelo: n.modelo, tokens_entrada: u.input_tokens || 0, tokens_cache: u.cache_read_input_tokens || 0, tokens_cache_escrita: u.cache_creation_input_tokens || 0, tokens_saida: u.output_tokens || 0,
      custo_usd: ((u.input_tokens || 0) * p[0] + (u.cache_read_input_tokens || 0) * p[1] + (u.cache_creation_input_tokens || 0) * p[2] + (u.output_tokens || 0) * p[3]) / 1e6, ok: !!j });
    return j;
  },
};
async function dono(req: Request): Promise<string | null> {
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""); if (!jwt) return null;
  const { data } = await db.auth.getUser(jwt); if (!data?.user) return null;
  const p = certo(await db.from("crm_contas").select("id").eq("principal", true).maybeSingle()) as Obj | null; if (!p) return null;
  const m = certo(await db.from("crm_conta_membros").select("papel").eq("conta_id", p.id).eq("usuario", data.user.id).maybeSingle()) as Obj | null;
  return m?.papel === "dono" ? String(p.id) : null;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const q = new URL(req.url).searchParams, conta = String(q.get("conta") || "");
    if (req.method === "GET") {
      if (q.get("hub.mode") !== "subscribe" || !uuid(conta)) return new Response("ok");
      const v = await lerSegredo(conta, "ig_verify_token");
      return v && q.get("hub.verify_token") === v ? new Response(q.get("hub.challenge") || "") : new Response("não confere", { status: 403 });
    }
    if (req.method !== "POST") return resp({ ok: false }, 405);
    const bruto = await req.text(), cab = req.headers.get("x-hub-signature-256") || "";
    if (uuid(conta)) {
      if (!(await assinaturaOk(await lerSegredo(conta, "ig_app_secret"), bruto, cab))) return resp({ ok: false }, 401);
      const avisos = lerAviso(JSON.parse(bruto)), tarefa = (async () => {
        for (const ig of new Set(avisos.map((a) => a.conta_ig))) await renovarSePreciso(dep, ig);
        await Promise.all(avisos.map(async (a) => { const c = await dep.porConta(a.conta_ig); if (c?.conta_id === conta) await receber(dep, a); }));
      })().catch((e) => dep.log("ig_erro", String(e?.message || e)));
      const er = (globalThis as any).EdgeRuntime; if (er?.waitUntil) er.waitUntil(tarefa); else await tarefa;
      return resp({ ok: true });                              // responde logo: a Meta reenvia o que demora
    }
    const c = await dono(req); if (!c) return resp({ ok: false, erro: "Só o dono da conta conecta o Instagram." }, 403);
    const d = JSON.parse(bruto || "{}");
    if (d.acao === "preparar") {
      let v = await lerSegredo(c, "ig_verify_token"); if (!v) { v = crypto.randomUUID().replaceAll("-", ""); await dep.segredo(c, "ig_verify_token", v); }
      return resp({ ok: true, endereco: URL_SB + "/functions/v1/instagram?conta=" + c, senha: v });
    }
    if (d.acao === "conectar") return resp(await conectar(dep, c, d));
    return resp({ ok: false, erro: "acao" }, 400);
  } catch (e) { await dep.log("ig_erro", String((e as Error)?.message || e)).catch(() => {}); return resp({ ok: false, erro: "Erro inesperado no servidor." }, 500); }
});
