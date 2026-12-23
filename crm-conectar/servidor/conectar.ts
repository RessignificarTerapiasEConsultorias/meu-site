// CRM · Conectar WhatsApp pelo Meta (Embedded Signup v4), parte do servidor.
// RASCUNHO: ainda não publicado. Entra como arquivo "conectar.ts" ao lado do index.ts da função "whatsapp".
//
// O que faz, na ordem que o Meta documenta para Tech Provider:
//   1. troca o código devolvido pelo Embedded Signup pelo token da empresa cliente (GET /oauth/access_token; o código vale 5 minutos)
//   2. confere, com esse token, que o número e a conta do WhatsApp informados pela tela são mesmo do cliente
//   3. guarda os IDs e o token SÓ na conta do CRM de quem pediu
//   4. assina o app nos webhooks da conta do WhatsApp do cliente (POST /<WABA>/subscribed_apps), com o endereço próprio da conta (?conta=<id>)
//   5. registra o número na API (POST /<NUMERO>/register), quando ainda não está registrado
//   6. testa a conexão e sincroniza os templates
//
// Regras de segurança:
//   - a conta do CRM nunca vem do pedido: quem chama passa a conta do usuário logado (quemPede, no index.ts)
//   - nada é gravado antes de o Meta confirmar que o token enxerga o número e a conta do WhatsApp informados
//   - a conta principal (ligada pelo modo manual) nunca é mexida por aqui
//   - um número só pode estar em uma conta do CRM
//   - repetir o mesmo pedido não troca o código de novo: continua de onde parou
//   - o token, a chave secreta e o código nunca vão para o log nem para a resposta
//
// Tudo o que toca banco ou internet entra por "Deps", para o teste local rodar sem Meta e sem produção.

export type Obj = Record<string, any>;

export interface Deps {
  appId(): Promise<string>;                                  // ID do app do Meta da plataforma
  appSecret(): Promise<string>;                              // chave secreta desse app (um lugar só)
  ehPrincipal(conta: string): Promise<boolean>;
  lerConfig(conta: string): Promise<Obj>;                    // linha de wa_config da conta
  gravarConfig(conta: string, campos: Obj): Promise<{ ok: boolean; duplicado?: boolean; erro?: string }>;
  lerToken(conta: string): Promise<string>;
  gravarToken(conta: string, token: string): Promise<void>;
  contaDoNumero(phoneId: string): Promise<string | null>;    // conta do CRM que já usa este número (ou null)
  http(url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }): Promise<{ status: number; json: Obj }>;
  sincronizarTemplates(conta: string): Promise<{ ok: boolean; erro?: string }>;
  urlWebhook(conta: string): string;                         // endereço do webhook desta conta (?conta=<id>)
  novoVerifyToken(): string;
  sha256(txt: string): Promise<string>;
  agora(): string;
  log(tipo: string, dados: Obj): Promise<void>;
}

export interface Passo { id: string; ok: boolean; msg: string; pendente?: boolean }
export interface Resultado extends Obj { ok: boolean; erro?: string; codigo?: string; passos?: Passo[] }

const GRAPH = "https://graph.facebook.com";
const SO_NUMEROS = /^\d{6,25}$/;
export const EVENTOS_FIM = ["FINISH", "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"];

const versaoDe = (cfg: Obj) => (/^v\d{2}\.0$/.test(String(cfg?.api_versao || "")) ? String(cfg.api_versao) : "v23.0");

/* ---------- pedido que vem da tela ---------- */
export function validarPedido(d: Obj): { erro: string } | { code: string; waba: string; phone: string; business: string; pin: string; evento: string; trocar: boolean } {
  const code = String(d?.code || "").trim();
  const waba = String(d?.waba_id || "").trim();
  const phone = String(d?.phone_number_id || "").trim();
  const business = String(d?.business_id || "").trim();
  const pin = String(d?.pin || "").trim();
  const evento = String(d?.evento || "FINISH").trim().toUpperCase();
  if (code.length < 20 || code.length > 4000 || /\s/.test(code)) return { erro: "O Meta não devolveu o código de conexão. Toque em Conectar WhatsApp de novo." };
  if (!SO_NUMEROS.test(waba) || !SO_NUMEROS.test(phone)) return { erro: "O Meta não informou o número ou a conta do WhatsApp. Toque em Conectar WhatsApp e vá até o fim, no botão Concluir." };
  if (business && !SO_NUMEROS.test(business)) return { erro: "Dados do Meta em formato inesperado. Tente de novo." };
  if (pin && !/^\d{6}$/.test(pin)) return { erro: "O PIN tem 6 números." };
  if (!EVENTOS_FIM.includes(evento)) return { erro: "A conexão no Meta não foi concluída. Tente de novo." };
  return { code, waba, phone, business, pin, evento, trocar: d?.trocar === true };
}

/* ---------- Meta ---------- */
function erroMeta(j: Obj): { cod: number; sub: number; msg: string } {
  const e = j?.error || {};
  return { cod: Number(e.code || 0), sub: Number(e.error_subcode || 0), msg: String(e.error_user_msg || e.message || "erro desconhecido").slice(0, 300) };
}
async function graph(dep: Deps, cfg: Obj, token: string, caminho: string, metodo = "GET", corpo?: Obj) {
  try {
    const r = await dep.http(`${GRAPH}/${versaoDe(cfg)}/${caminho}`, {
      method: metodo,
      headers: { Authorization: "Bearer " + token, ...(corpo ? { "Content-Type": "application/json" } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const ok = r.status >= 200 && r.status < 300 && !r.json?.error;
    return { ok, status: r.status, dados: r.json || {}, erro: ok ? null : erroMeta(r.json) };
  } catch (e) {
    return { ok: false, status: 0, dados: {} as Obj, erro: { cod: 0, sub: 0, msg: "Sem conexão com o Meta: " + String(e).slice(0, 160) } };
  }
}

/* troca o código pelo token da empresa cliente; a chave secreta vai só nesta chamada, de servidor para servidor */
async function trocarCodigo(dep: Deps, cfg: Obj, code: string): Promise<{ ok: boolean; token: string; erro: string; codigo: string }> {
  const appId = await dep.appId(), segredo = await dep.appSecret();
  if (!appId || !segredo) return { ok: false, token: "", erro: "A conexão automática ainda não está pronta no servidor. Fale com o suporte.", codigo: "sem_app" };
  const q = new URLSearchParams({ client_id: appId, client_secret: segredo, code });
  let r: { status: number; json: Obj };
  try { r = await dep.http(`${GRAPH}/${versaoDe(cfg)}/oauth/access_token?${q.toString()}`, { method: "GET" }); }
  catch (_) { return { ok: false, token: "", erro: "Sem conexão com o Meta. Toque em Conectar WhatsApp de novo.", codigo: "sem_rede" }; }
  const token = String(r.json?.access_token || "");
  if (r.status >= 200 && r.status < 300 && token) return { ok: true, token, erro: "", codigo: "" };
  const e = erroMeta(r.json);
  await dep.log("conectar_meta_troca_falhou", { status: r.status, cod: e.cod, sub: e.sub, msg: e.msg });   // a mensagem do Meta não leva o código nem a chave
  // código vencido (vale 5 minutos) ou já usado
  return { ok: false, token: "", erro: "O código de conexão do Meta venceu ou já foi usado. Toque em Conectar WhatsApp de novo e conclua em até 5 minutos.", codigo: "codigo_vencido" };
}

/* ---------- conexão ---------- */
export async function conectarMeta(dep: Deps, conta: string, usuario: string | null, d: Obj): Promise<Resultado> {
  const p = validarPedido(d);
  if ("erro" in p) return { ok: false, erro: p.erro, codigo: "pedido" };
  if (await dep.ehPrincipal(conta)) return { ok: false, erro: "A conta principal já está ligada pelo modo manual e não muda por aqui.", codigo: "principal" };
  const cfg = await dep.lerConfig(conta);
  const outra = await dep.contaDoNumero(p.phone);
  if (outra && outra !== conta) return { ok: false, erro: "Este número já está ligado a outra conta do CRM.", codigo: "numero_em_outra_conta" };

  // o mesmo pedido de novo (clique em dobro, internet que caiu): não troca o código outra vez, continua de onde parou
  const hash = await dep.sha256(p.code);
  const tokenSalvo = await dep.lerToken(conta);
  if (cfg.meta_codigo_hash === hash && tokenSalvo && cfg.phone_number_id === p.phone && cfg.waba_id === p.waba) {
    return await continuarConexao(dep, conta, { pin: p.pin, evento: p.evento });
  }

  // conta que já tem um número ligado: trocar o número ou sair do modo manual só com confirmação (antes de gastar o código)
  const jaLigada = !!(cfg.token_configurado && cfg.phone_number_id);
  const mesmaPeloMeta = jaLigada && cfg.conexao_tipo === "meta" && cfg.phone_number_id === p.phone && cfg.waba_id === p.waba;
  if (jaLigada && !mesmaPeloMeta && !p.trocar) {
    return {
      ok: false, codigo: "confirmar_troca", numero_atual: cfg.numero_exibicao || null,
      erro: cfg.phone_number_id === p.phone
        ? "Esta conta já está ligada a este número pelo modo manual. Confirme para passar a usar a conexão pelo Meta."
        : "Esta conta já está ligada a outro número" + (cfg.numero_exibicao ? " (" + cfg.numero_exibicao + ")" : "") + ". Confirme para trocar de número.",
    };
  }

  const troca = await trocarCodigo(dep, cfg, p.code);
  if (!troca.ok) return { ok: false, erro: troca.erro, codigo: troca.codigo };

  // o token precisa enxergar a conta do WhatsApp e o número informados pela tela; sem isso, nada é gravado
  const nums = await graph(dep, cfg, troca.token, `${p.waba}/phone_numbers?fields=id,display_phone_number,verified_name&limit=100`);
  if (!nums.ok) {
    await dep.log("conectar_meta_sem_acesso", { conta, cod: nums.erro?.cod, msg: nums.erro?.msg });
    return { ok: false, erro: "O Meta não liberou esta conta do WhatsApp para o CRM. Toque em Conectar WhatsApp de novo e escolha a conta certa.", codigo: "conta_errada" };
  }
  const achado = (Array.isArray(nums.dados?.data) ? nums.dados.data : []).find((n: Obj) => String(n?.id || "") === p.phone);
  if (!achado) {
    await dep.log("conectar_meta_numero_fora_da_conta", { conta });
    return { ok: false, erro: "O número escolhido não pertence à conta do WhatsApp autorizada. Toque em Conectar WhatsApp de novo.", codigo: "conta_errada" };
  }

  // grava: primeiro os IDs (a regra de um número por conta barra aqui), depois o token, e só então marca que há token
  const g1 = await dep.gravarConfig(conta, {
    phone_number_id: p.phone, waba_id: p.waba, app_id: await dep.appId(), conexao_tipo: "meta",
    meta_business_id: p.business || null, meta_codigo_hash: hash, numero_exibicao: String(achado.display_phone_number || "") || null,
    conexao_em: dep.agora(), conexao_por: usuario, conexao_situacao: "conectando", conexao_msg: null,
    meta_situacao: "ok", meta_situacao_em: dep.agora(), meta_situacao_msg: null,
    ...(cfg.verify_token ? {} : { verify_token: dep.novoVerifyToken() }),
  });
  if (!g1.ok) {
    return g1.duplicado
      ? { ok: false, erro: "Este número já está ligado a outra conta do CRM.", codigo: "numero_em_outra_conta" }
      : { ok: false, erro: "Não consegui guardar a conexão. Tente de novo.", codigo: "gravar" };
  }
  await dep.gravarToken(conta, troca.token);
  await dep.gravarConfig(conta, { token_configurado: true });
  await dep.log("conectar_meta_ligada", { conta, por: usuario, evento: p.evento });
  return await continuarConexao(dep, conta, { pin: p.pin, evento: p.evento });
}

/* Passos depois de o token estar guardado. Cada um pode ser repetido sem estrago; serve também para "Tentar de novo". */
export async function continuarConexao(dep: Deps, conta: string, d: Obj = {}): Promise<Resultado> {
  if (await dep.ehPrincipal(conta)) return { ok: false, erro: "A conta principal já está ligada pelo modo manual e não muda por aqui.", codigo: "principal" };
  const cfg = await dep.lerConfig(conta);
  const token = await dep.lerToken(conta);
  if (cfg.conexao_tipo !== "meta" || !token || !cfg.phone_number_id || !cfg.waba_id) {
    return { ok: false, erro: "Esta conta ainda não foi conectada pelo Meta. Toque em Conectar WhatsApp.", codigo: "sem_conexao" };
  }
  const pin = String(d?.pin || "").trim();
  if (pin && !/^\d{6}$/.test(pin)) return { ok: false, erro: "O PIN tem 6 números.", codigo: "pedido" };
  const coexistencia = String(d?.evento || "").toUpperCase() === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING";
  const passos: Passo[] = [];

  // 1) webhook: assina o app na conta do WhatsApp do cliente, com o endereço próprio desta conta do CRM
  let s = await graph(dep, cfg, token, `${cfg.waba_id}/subscribed_apps`, "POST", { override_callback_uri: dep.urlWebhook(conta), verify_token: String(cfg.verify_token || "") });
  let comEndereco = s.ok;
  if (!s.ok) s = await graph(dep, cfg, token, `${cfg.waba_id}/subscribed_apps`, "POST");   // sem endereço próprio: o Meta manda para o endereço do app e o servidor encaminha pelo número
  passos.push(s.ok
    ? { id: "webhook", ok: true, msg: comEndereco ? "Avisos do Meta ligados a esta conta." : "Avisos do Meta ligados pelo endereço geral do app." }
    : { id: "webhook", ok: false, msg: "Não consegui ligar os avisos do Meta: " + (s.erro?.msg || "erro") + (s.erro?.cod ? ` (código ${s.erro.cod})` : "") });

  // 2) situação do número (os mesmos campos do "Testar conexão")
  const n = await graph(dep, cfg, token, `${cfg.phone_number_id}?fields=display_phone_number,verified_name,quality_rating,name_status,code_verification_status,platform_type`);
  const jaRegistrado = n.ok && String(n.dados?.platform_type || "").toUpperCase() === "CLOUD_API";

  // 3) registro do número na API
  if (coexistencia) passos.push({ id: "registro", ok: true, msg: "Número do aplicativo WhatsApp Business: continua no celular e não precisa de registro." });
  else if (jaRegistrado) passos.push({ id: "registro", ok: true, msg: "O número já estava registrado na API." });
  else if (!pin) passos.push({ id: "registro", ok: false, pendente: true, msg: "Falta registrar o número: informe um PIN de 6 números e toque em Tentar de novo." });
  else {
    const r = await graph(dep, cfg, token, `${cfg.phone_number_id}/register`, "POST", { messaging_product: "whatsapp", pin });
    if (r.ok) passos.push({ id: "registro", ok: true, msg: "Número registrado na API." });
    else {
      const pinErrado = r.erro?.cod === 133005 || /pin/i.test(r.erro?.msg || "");
      passos.push({ id: "registro", ok: false, pendente: true, msg: pinErrado
        ? "O número já tinha um PIN de confirmação em duas etapas e ele é diferente do informado. Use o PIN antigo e toque em Tentar de novo."
        : "O Meta não registrou o número: " + (r.erro?.msg || "erro") + (r.erro?.cod ? ` (código ${r.erro.cod})` : "") });
    }
  }

  // 4) teste da conexão (mostra o número e o nome na tela)
  const registroOk = passos.find((x) => x.id === "registro")?.ok === true;
  const msgTeste = n.ok
    ? `Conectado: ${n.dados.display_phone_number || "-"} (${n.dados.verified_name || "-"}). Qualidade: ${n.dados.quality_rating || "-"}. Nome: ${n.dados.name_status || "-"}.`
    : "O Meta não respondeu sobre o número: " + (n.erro?.msg || "erro");
  passos.push({ id: "teste", ok: n.ok, msg: msgTeste });

  // 5) templates
  let sinc: { ok: boolean; erro?: string } = { ok: false, erro: "não rodou" };
  try { sinc = await dep.sincronizarTemplates(conta); } catch (e) { sinc = { ok: false, erro: String(e).slice(0, 160) }; }
  passos.push({ id: "templates", ok: !!sinc.ok, msg: sinc.ok ? "Templates conferidos com o Meta." : "Não consegui conferir os templates agora; o CRM tenta de novo sozinho em 15 minutos." });

  const essenciais = passos.filter((x) => ["webhook", "registro", "teste"].includes(x.id));
  const tudoOk = essenciais.every((x) => x.ok);
  const resumo = passos.filter((x) => !x.ok).map((x) => x.msg).join(" ").slice(0, 500);
  await dep.gravarConfig(conta, {
    conexao_situacao: tudoOk ? "ok" : "pendente", conexao_msg: tudoOk ? null : resumo,
    ultimo_teste_em: dep.agora(), ultimo_teste_ok: n.ok && registroOk, ultimo_teste_msg: (registroOk ? msgTeste : resumo || msgTeste).slice(0, 500),
    ...(n.ok && n.dados.display_phone_number ? { numero_exibicao: String(n.dados.display_phone_number) } : {}),
  });
  await dep.log("conectar_meta_passos", { conta, passos: passos.map((x) => ({ id: x.id, ok: x.ok })) });
  return {
    ok: tudoOk, passos, pendente: !tudoOk,
    numero: n.ok ? String(n.dados.display_phone_number || "") : (cfg.numero_exibicao || ""), nome: n.ok ? String(n.dados.verified_name || "") : "",
    ...(tudoOk ? {} : { erro: resumo || "A conexão ficou incompleta.", codigo: "incompleta" }),
  };
}

/* ---------- qual chave secreta confere a assinatura do webhook ----------
   Conta ligada pelo Meta: os avisos vêm do app da plataforma, então vale a chave do app da plataforma.
   Conta ligada pelo modo manual: vale a chave que a própria conta salvou (o app dela).
   Conta principal sem chave salva: aceita como sempre foi (comportamento antigo, sem mudança). */
export function qualSegredo(a: { ehPrincipal: boolean; conexaoTipo: string | null | undefined; proprio: string; plataforma: string }): { segredo: string; aceitarSemAssinatura: boolean } {
  if (a.conexaoTipo === "meta" && !a.ehPrincipal) return { segredo: a.plataforma, aceitarSemAssinatura: false };
  if (a.proprio) return { segredo: a.proprio, aceitarSemAssinatura: false };
  return { segredo: "", aceitarSemAssinatura: a.ehPrincipal };
}

/* ---------- para qual conta do CRM vai cada aviso do Meta ----------
   O endereço com ?conta=<id> continua valendo só para a conta dele.
   No endereço geral do app (o da conta principal) passam a chegar também avisos de contas de clientes:
   os de template e os de conta nunca usam o endereço próprio (regra do Meta), e os de mensagem chegam ali se o endereço próprio não pegou.
   Nesses casos o destino é achado pelo número (mensagens) ou pela conta do WhatsApp (o resto). Aviso de cliente nunca cai na conta principal. */
export interface Rota { contaUrl: string; urlDoApp: boolean; cfgUrl: Obj; wabaDoAviso: string; numeroDoAviso: string; campo: string }
export async function destinosDoAviso(r: Rota, busca: { porNumero(phoneId: string): Promise<string | null>; porWaba(wabaId: string): Promise<string[]> }): Promise<string[]> {
  if (!r.urlDoApp) return [r.contaUrl];
  const meuNumero = String(r.cfgUrl?.phone_number_id || ""), minhaWaba = String(r.cfgUrl?.waba_id || "");
  if (r.campo === "messages") {
    if (!r.numeroDoAviso || !meuNumero || r.numeroDoAviso === meuNumero) return [r.contaUrl];
    const outra = await busca.porNumero(r.numeroDoAviso);
    return outra && outra !== r.contaUrl ? [outra] : [];
  }
  if (!r.wabaDoAviso || !minhaWaba || r.wabaDoAviso === minhaWaba) return [r.contaUrl];
  return (await busca.porWaba(r.wabaDoAviso)).filter((c) => c !== r.contaUrl);
}

/* ---------- aviso "account_update": o que mudou na conta do WhatsApp do cliente ---------- */
export function lerAccountUpdate(v: Obj): { situacao: string | null; msg: string; evento: string } {
  const evento = String(v?.event || "").toUpperCase();
  switch (evento) {
    case "PARTNER_APP_UNINSTALLED": return { evento, situacao: "desconectada", msg: "O acesso do CRM foi removido no Meta. Para voltar a usar, toque em Conectar WhatsApp." };
    case "PARTNER_REMOVED": return { evento, situacao: "desconectada", msg: "A conta do WhatsApp deixou de estar compartilhada com o CRM. Para voltar a usar, toque em Conectar WhatsApp." };
    case "ACCOUNT_DELETED": return { evento, situacao: "desconectada", msg: "A conta do WhatsApp Business foi apagada no Meta." };
    case "ACCOUNT_OFFBOARDED": return { evento, situacao: "desconectada", msg: "O número saiu da API por troca de aparelho ou novo registro. Toque em Conectar WhatsApp para ligar de novo." };
    case "ACCOUNT_RECONNECTED": return { evento, situacao: "ok", msg: "O número voltou a ficar ligado." };
    case "DISABLED_UPDATE": {
      const st = String(v?.ban_info?.waba_ban_state || "").toUpperCase();
      if (st === "DISABLE") return { evento, situacao: "banida", msg: "O Meta desativou esta conta do WhatsApp por violação de política. Veja o Gerenciador do WhatsApp." };
      if (st === "SCHEDULE_FOR_DISABLE") return { evento, situacao: "banimento_agendado", msg: "O Meta marcou esta conta do WhatsApp para ser desativada. Veja o Gerenciador do WhatsApp o quanto antes." };
      if (st === "REINSTATE") return { evento, situacao: "ok", msg: "O Meta reativou a conta do WhatsApp." };
      return { evento, situacao: null, msg: "" };
    }
    case "ACCOUNT_RESTRICTION": {
      const tipos = (Array.isArray(v?.restriction_info) ? v.restriction_info : []).map((x: Obj) => String(x?.restriction_type || "")).filter(Boolean).join(", ");
      return { evento, situacao: "restrita", msg: "O Meta restringiu esta conta do WhatsApp" + (tipos ? " (" + tipos.slice(0, 200) + ")" : "") + ". Veja o Gerenciador do WhatsApp." };
    }
    case "ACCOUNT_VIOLATION": return { evento, situacao: "violacao", msg: "O Meta registrou uma violação de política nesta conta" + (v?.violation_info?.violation_type ? " (" + String(v.violation_info.violation_type).slice(0, 80) + ")" : "") + "." };
    default: return { evento, situacao: null, msg: "" };   // os outros (parceiro adicionado, preço, país etc.) só ficam no registro
  }
}
/* grava só as colunas novas de situação; não mexe em token, número nem no teste de conexão */
export async function aplicarAccountUpdate(dep: Pick<Deps, "gravarConfig" | "agora" | "log">, conta: string, v: Obj): Promise<{ situacao: string | null }> {
  const a = lerAccountUpdate(v);
  await dep.log("webhook_account_update", { conta, evento: a.evento, situacao: a.situacao });
  if (!a.evento) return { situacao: null };
  await dep.gravarConfig(conta, {
    meta_evento: a.evento, meta_evento_em: dep.agora(),
    ...(a.situacao ? { meta_situacao: a.situacao, meta_situacao_em: dep.agora(), meta_situacao_msg: a.msg || null } : {}),
  });
  return { situacao: a.situacao };
}
