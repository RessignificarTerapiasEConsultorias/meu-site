// Teste local do conectar.ts: Graph API de mentira e banco em memória. Não toca no Meta nem em produção.
// Rodar:  node --experimental-strip-types crm-conectar/servidor/teste.mjs
import { conectarMeta, continuarConexao, validarPedido, qualSegredo, destinosDoAviso, lerAccountUpdate, aplicarAccountUpdate } from "./conectar.ts";

let passou = 0, falhou = 0;
function ok(cond, nome) { if (cond) { passou++; console.log("  ok   ", nome); } else { falhou++; console.log("  FALHA", nome); } }
function grupo(n) { console.log("\n" + n); }

const PRINCIPAL = "11111111-1111-4111-8111-111111111111", CLIENTE = "22222222-2222-4222-8222-222222222222", OUTRA = "33333333-3333-4333-8333-333333333333";
const APP = "1105517745425380", SEGREDO = "SEGREDO-DE-MENTIRA-0123456789abcdef", CODE = "AQB" + "x".repeat(60), TOKEN = "EAAtoken-de-mentira-123";
const WABA = "524126980791429", NUM = "106540352242922";

/* mundo de mentira: o que o "Meta" responde e o que o "banco" guarda */
function mundo(opc = {}) {
  const m = {
    cfg: {
      [PRINCIPAL]: { conta_id: PRINCIPAL, phone_number_id: "900000000000001", waba_id: "800000000000001", token_configurado: true, conexao_tipo: "manual", verify_token: "vt-principal", api_versao: "v23.0" },
      [CLIENTE]: { conta_id: CLIENTE, verify_token: "vt-cliente", api_versao: "v23.0", conexao_tipo: "manual" },
      [OUTRA]: { conta_id: OUTRA, verify_token: "vt-outra", api_versao: "v23.0", conexao_tipo: "manual" },
      ...(opc.cfg || {}),
    },
    tokens: { [PRINCIPAL]: "token-da-principal", ...(opc.tokens || {}) },
    chamadas: [], logs: [], sincronizou: [],
    codigoUsado: false,
    // comportamento do Meta
    codigoVencido: !!opc.codigoVencido, semAcessoWaba: !!opc.semAcessoWaba, numerosDaWaba: opc.numerosDaWaba || [NUM],
    plataforma: opc.plataforma || "NOT_APPLICABLE", pinCerto: opc.pinCerto || null, overrideFalha: !!opc.overrideFalha, assinaturaFalha: !!opc.assinaturaFalha,
    gravarDuplicado: !!opc.gravarDuplicado, registrado: false,
  };
  m.dep = {
    appId: async () => APP,
    appSecret: async () => (opc.semSegredo ? "" : SEGREDO),
    ehPrincipal: async (c) => c === PRINCIPAL,
    lerConfig: async (c) => ({ ...(m.cfg[c] || { conta_id: c }) }),
    gravarConfig: async (c, campos) => {
      if (m.gravarDuplicado && campos.phone_number_id) return { ok: false, duplicado: true };
      if (campos.phone_number_id) for (const k of Object.keys(m.cfg)) if (k !== c && m.cfg[k].phone_number_id === campos.phone_number_id) return { ok: false, duplicado: true };
      m.cfg[c] = { ...(m.cfg[c] || { conta_id: c }), ...campos }; return { ok: true };
    },
    lerToken: async (c) => m.tokens[c] || "",
    gravarToken: async (c, t) => { m.tokens[c] = t; },
    contaDoNumero: async (id) => Object.keys(m.cfg).find((k) => m.cfg[k].phone_number_id === id) || null,
    http: async (url, init = {}) => {
      const u = new URL(url), metodo = init.method || "GET", corpo = init.body ? JSON.parse(init.body) : null;
      m.chamadas.push({ metodo, caminho: u.pathname, busca: u.search, corpo, auth: (init.headers || {}).Authorization || "" });
      const erro = (code, message, status = 400) => ({ status, json: { error: { code, message } } });
      if (u.pathname.endsWith("/oauth/access_token")) {
        if (u.searchParams.get("client_id") !== APP || u.searchParams.get("client_secret") !== SEGREDO) return erro(101, "Error validating client secret.");
        if (m.codigoVencido || m.codigoUsado || u.searchParams.get("code") !== CODE) return erro(100, "This authorization code has expired.");
        m.codigoUsado = true; return { status: 200, json: { access_token: TOKEN, token_type: "bearer" } };
      }
      if (init.headers?.Authorization !== "Bearer " + TOKEN) return erro(190, "Invalid OAuth access token.", 401);
      if (u.pathname.endsWith(`/${WABA}/phone_numbers`)) {
        if (m.semAcessoWaba) return erro(200, "Permissions error", 403);
        return { status: 200, json: { data: m.numerosDaWaba.map((id) => ({ id, display_phone_number: "+55 81 90000-0000", verified_name: "Cliente Teste" })) } };
      }
      if (u.pathname.endsWith(`/${WABA}/subscribed_apps`) && metodo === "POST") {
        if (m.assinaturaFalha) return erro(200, "Permissions error", 403);
        if (corpo && m.overrideFalha) return erro(100, "Invalid parameter");
        return { status: 200, json: { success: true } };
      }
      if (u.pathname.endsWith(`/${NUM}/register`) && metodo === "POST") {
        if (m.pinCerto && corpo.pin !== m.pinCerto) return erro(133005, "Two step verification PIN Mismatch");
        m.registrado = true; return { status: 200, json: { success: true } };
      }
      if (u.pathname.endsWith(`/${NUM}`) && metodo === "GET") {
        return { status: 200, json: { display_phone_number: "+55 81 90000-0000", verified_name: "Cliente Teste", quality_rating: "GREEN", name_status: "APPROVED", platform_type: m.registrado ? "CLOUD_API" : m.plataforma } };
      }
      return erro(100, "Unsupported request: " + u.pathname, 404);
    },
    sincronizarTemplates: async (c) => { m.sincronizou.push(c); return { ok: true }; },
    urlWebhook: (c) => "https://exemplo.supabase.co/functions/v1/whatsapp?conta=" + c,
    novoVerifyToken: () => "vt-novo",
    sha256: async (t) => "hash(" + t.length + ":" + t.slice(0, 3) + ")",
    agora: () => "2026-12-23T06:00:00.000Z",
    log: async (tipo, dados) => { m.logs.push({ tipo, dados }); },
  };
  m.fez = (trecho, metodo) => m.chamadas.filter((c) => c.caminho.endsWith(trecho) && (!metodo || c.metodo === metodo));
  return m;
}
const pedido = (extra = {}) => ({ code: CODE, waba_id: WABA, phone_number_id: NUM, business_id: "2729063490586005", pin: "123456", evento: "FINISH", ...extra });
const semSegredoEm = (m, r) => { const tudo = JSON.stringify([m.logs, r, m.cfg]); return !tudo.includes(SEGREDO) && !tudo.includes(TOKEN) && !tudo.includes(CODE); };

grupo("1. Caminho feliz: conta nova, código válido");
{
  const m = mundo(), r = await conectarMeta(m.dep, CLIENTE, "usuario-1", pedido());
  ok(r.ok === true, "resposta ok");
  ok(m.fez("/oauth/access_token").length === 1, "trocou o código uma vez");
  ok(m.cfg[CLIENTE].phone_number_id === NUM && m.cfg[CLIENTE].waba_id === WABA && m.cfg[CLIENTE].conexao_tipo === "meta", "IDs e tipo gravados na conta do cliente");
  ok(m.cfg[CLIENTE].token_configurado === true && m.tokens[CLIENTE] === TOKEN, "token gravado na conta do cliente");
  ok(m.tokens[PRINCIPAL] === "token-da-principal" && m.cfg[PRINCIPAL].phone_number_id === "900000000000001" && !m.tokens[OUTRA], "conta principal e outra conta intactas");
  const s = m.fez(`/${WABA}/subscribed_apps`, "POST");
  ok(s.length === 1 && s[0].corpo.override_callback_uri.endsWith("?conta=" + CLIENTE) && s[0].corpo.verify_token === "vt-cliente", "webhook assinado com o endereço e o token da própria conta");
  ok(m.fez(`/${NUM}/register`, "POST").length === 1 && m.fez(`/${NUM}/register`)[0].corpo.pin === "123456", "número registrado com o PIN");
  ok(m.sincronizou.join() === CLIENTE, "templates sincronizados para a conta do cliente");
  ok(m.cfg[CLIENTE].conexao_situacao === "ok" && m.cfg[CLIENTE].ultimo_teste_ok === true && m.cfg[CLIENTE].conexao_por === "usuario-1", "situação ok e quem ligou registrados");
  ok(m.chamadas.every((c) => !c.caminho.includes("/oauth/") || c.auth === ""), "a troca do código não leva token de ninguém");
  ok(semSegredoEm(m, r), "token, chave secreta e código não aparecem em log, resposta nem config");
}

grupo("2. Código vencido ou já usado");
{
  const m = mundo({ codigoVencido: true }), r = await conectarMeta(m.dep, CLIENTE, "u", pedido());
  ok(r.ok === false && r.codigo === "codigo_vencido", "recusa com aviso de código vencido");
  ok(!m.tokens[CLIENTE] && !m.cfg[CLIENTE].phone_number_id, "nada gravado");
  ok(m.chamadas.length === 1, "nenhuma outra chamada ao Meta");
  ok(semSegredoEm(m, r), "sem segredo no log");
}

grupo("3. Conta errada: o token não enxerga a conta do WhatsApp ou o número");
{
  const m = mundo({ semAcessoWaba: true }), r = await conectarMeta(m.dep, CLIENTE, "u", pedido());
  ok(r.ok === false && r.codigo === "conta_errada" && !m.tokens[CLIENTE] && !m.cfg[CLIENTE].waba_id, "sem acesso à conta do WhatsApp: recusa e nada gravado");
  const m2 = mundo({ numerosDaWaba: ["999999999999999"] }), r2 = await conectarMeta(m2.dep, CLIENTE, "u", pedido());
  ok(r2.ok === false && r2.codigo === "conta_errada" && !m2.tokens[CLIENTE] && !m2.cfg[CLIENTE].phone_number_id, "número fora da conta autorizada: recusa e nada gravado");
  ok(m2.fez("subscribed_apps").length === 0 && m2.fez("/register").length === 0, "não assina nem registra");
}

grupo("4. A conta vem de quem está logado, nunca do pedido");
{
  const m = mundo(), r = await conectarMeta(m.dep, CLIENTE, "u", pedido({ conta: OUTRA, conta_id: OUTRA }));
  ok(r.ok === true && m.tokens[CLIENTE] === TOKEN && !m.tokens[OUTRA] && !m.cfg[OUTRA].phone_number_id, "conta no corpo do pedido é ignorada");
}

grupo("5. Número já ligado a outra conta do CRM");
{
  const m = mundo({ cfg: { [OUTRA]: { conta_id: OUTRA, phone_number_id: NUM, waba_id: WABA, conexao_tipo: "meta", token_configurado: true } } });
  const r = await conectarMeta(m.dep, CLIENTE, "u", pedido());
  ok(r.ok === false && r.codigo === "numero_em_outra_conta", "recusa");
  ok(m.chamadas.length === 0, "nem chega a gastar o código");
  const m2 = mundo({ gravarDuplicado: true }), r2 = await conectarMeta(m2.dep, CLIENTE, "u", pedido());
  ok(r2.ok === false && r2.codigo === "numero_em_outra_conta" && !m2.tokens[CLIENTE], "corrida entre duas contas: o índice único barra e o token não é gravado");
}

grupo("6. Conta principal nunca é mexida");
{
  const m = mundo(), r = await conectarMeta(m.dep, PRINCIPAL, "u", pedido());
  ok(r.ok === false && r.codigo === "principal" && m.chamadas.length === 0 && m.tokens[PRINCIPAL] === "token-da-principal", "recusa sem chamar o Meta e sem trocar o token");
  const r2 = await continuarConexao(m.dep, PRINCIPAL, {});
  ok(r2.ok === false && r2.codigo === "principal", "continuar também recusa");
}

grupo("7. Conta que já estava ligada");
{
  const manual = { [CLIENTE]: { conta_id: CLIENTE, phone_number_id: "700000000000007", waba_id: "600000000000006", token_configurado: true, conexao_tipo: "manual", numero_exibicao: "+55 81 98888-0000", verify_token: "vt-cliente" } };
  const m = mundo({ cfg: manual, tokens: { [CLIENTE]: "token-manual" } }), r = await conectarMeta(m.dep, CLIENTE, "u", pedido());
  ok(r.ok === false && r.codigo === "confirmar_troca" && m.chamadas.length === 0 && m.tokens[CLIENTE] === "token-manual", "outro número: pede confirmação sem gastar o código e sem trocar o token");
  const r2 = await conectarMeta(m.dep, CLIENTE, "u", pedido({ trocar: true }));
  ok(r2.ok === true && m.cfg[CLIENTE].phone_number_id === NUM && m.tokens[CLIENTE] === TOKEN, "com a confirmação, troca");
  // já ligada pelo Meta: o mesmo pedido de novo não troca o código outra vez
  const m3 = mundo(); await conectarMeta(m3.dep, CLIENTE, "u", pedido());
  const antes = m3.fez("/oauth/access_token").length, r3 = await conectarMeta(m3.dep, CLIENTE, "u", pedido());
  ok(r3.ok === true && m3.fez("/oauth/access_token").length === antes, "pedido repetido: continua sem trocar o código de novo");
  ok(m3.fez(`/${NUM}/register`, "POST").length === 1, "pedido repetido: não registra o número de novo");
}

grupo("8. Registro do número");
{
  const m = mundo({ plataforma: "CLOUD_API" }), r = await conectarMeta(m.dep, CLIENTE, "u", pedido());
  ok(r.ok === true && m.fez(`/${NUM}/register`).length === 0, "número já registrado: não chama o registro");
  const m2 = mundo({ pinCerto: "654321" }), r2 = await conectarMeta(m2.dep, CLIENTE, "u", pedido({ pin: "123456" }));
  ok(r2.ok === false && r2.pendente === true && m2.tokens[CLIENTE] === TOKEN && m2.cfg[CLIENTE].conexao_situacao === "pendente", "PIN diferente do antigo: conexão guardada e marcada como pendente");
  ok(/PIN antigo/.test(r2.erro || ""), "aviso em português sobre o PIN antigo");
  const r2b = await continuarConexao(m2.dep, CLIENTE, { pin: "654321" });
  ok(r2b.ok === true && m2.cfg[CLIENTE].conexao_situacao === "ok" && m2.fez("/oauth/access_token").length === 1, "Tentar de novo com o PIN certo: conclui sem novo código");
  const m3 = mundo(), r3 = await conectarMeta(m3.dep, CLIENTE, "u", pedido({ pin: "" }));
  ok(r3.ok === false && r3.pendente === true && m3.fez(`/${NUM}/register`).length === 0, "sem PIN: fica pendente e não chama o registro");
  const m4 = mundo(), r4 = await conectarMeta(m4.dep, CLIENTE, "u", pedido({ evento: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", pin: "" }));
  ok(r4.ok === true && m4.fez(`/${NUM}/register`).length === 0, "número do aplicativo WhatsApp Business: não registra");
}

grupo("9. Webhook");
{
  const m = mundo({ overrideFalha: true }), r = await conectarMeta(m.dep, CLIENTE, "u", pedido());
  const s = m.fez(`/${WABA}/subscribed_apps`, "POST");
  ok(r.ok === true && s.length === 2 && s[1].corpo === null, "endereço próprio recusado: assina pelo endereço geral do app");
  const m2 = mundo({ assinaturaFalha: true }), r2 = await conectarMeta(m2.dep, CLIENTE, "u", pedido());
  ok(r2.ok === false && r2.pendente === true && m2.cfg[CLIENTE].conexao_situacao === "pendente", "assinatura recusada: fica pendente");
}

grupo("10. Pedido inválido e servidor sem chave");
{
  ok("erro" in validarPedido({}), "sem código");
  ok("erro" in validarPedido(pedido({ waba_id: "abc" })), "conta do WhatsApp que não é número");
  ok("erro" in validarPedido(pedido({ pin: "12345" })), "PIN curto");
  ok("erro" in validarPedido(pedido({ evento: "CANCEL" })), "fluxo cancelado");
  ok(!("erro" in validarPedido(pedido())), "pedido certo passa");
  const m = mundo({ semSegredo: true }), r = await conectarMeta(m.dep, CLIENTE, "u", pedido());
  ok(r.ok === false && r.codigo === "sem_app" && m.chamadas.length === 0, "sem a chave do app no servidor: recusa sem chamar o Meta");
  const r2 = await continuarConexao(mundo().dep, CLIENTE, {});
  ok(r2.ok === false && r2.codigo === "sem_conexao", "continuar sem conexão feita: recusa");
}

grupo("11. Chave que confere a assinatura do webhook");
{
  ok(qualSegredo({ ehPrincipal: true, conexaoTipo: null, proprio: "P", plataforma: "" }).segredo === "P", "conta principal: a chave dela (igual a hoje)");
  const semChave = qualSegredo({ ehPrincipal: true, conexaoTipo: null, proprio: "", plataforma: "" });
  ok(semChave.segredo === "" && semChave.aceitarSemAssinatura === true, "conta principal sem chave: aceita (igual a hoje)");
  ok(qualSegredo({ ehPrincipal: false, conexaoTipo: "meta", proprio: "DELA", plataforma: "APP" }).segredo === "APP", "cliente ligado pelo Meta: chave do app da plataforma");
  ok(qualSegredo({ ehPrincipal: false, conexaoTipo: "manual", proprio: "DELA", plataforma: "" }).segredo === "DELA", "cliente no modo manual: a chave dele");
  const c = qualSegredo({ ehPrincipal: false, conexaoTipo: "manual", proprio: "", plataforma: "" });
  ok(c.segredo === "" && c.aceitarSemAssinatura === false, "cliente sem chave: recusa (igual a hoje)");
  const c2 = qualSegredo({ ehPrincipal: false, conexaoTipo: "meta", proprio: "", plataforma: "" });
  ok(c2.segredo === "" && c2.aceitarSemAssinatura === false, "cliente pelo Meta e servidor sem a chave do app: recusa");
}

grupo("12. Para qual conta vai cada aviso");
{
  const cfgP = { conta_id: PRINCIPAL, phone_number_id: "900000000000001", waba_id: "800000000000001" };
  const busca = { porNumero: async (id) => (id === NUM ? CLIENTE : null), porWaba: async (id) => (id === WABA ? [CLIENTE] : []) };
  const rota = (x) => destinosDoAviso({ contaUrl: PRINCIPAL, urlDoApp: true, cfgUrl: cfgP, wabaDoAviso: "", numeroDoAviso: "", campo: "messages", ...x }, busca);
  ok((await rota({ wabaDoAviso: "800000000000001", numeroDoAviso: "900000000000001" })).join() === PRINCIPAL, "mensagem do número da principal: principal (igual a hoje)");
  ok((await rota({ wabaDoAviso: WABA, numeroDoAviso: NUM })).join() === CLIENTE, "mensagem de número de cliente no endereço geral: vai para o cliente");
  ok((await rota({ wabaDoAviso: "123", numeroDoAviso: "456456456" })).length === 0, "mensagem de número desconhecido: ninguém (não cai na principal)");
  ok((await rota({ campo: "message_template_status_update", wabaDoAviso: "800000000000001" })).join() === PRINCIPAL, "template da principal: principal (igual a hoje)");
  ok((await rota({ campo: "message_template_status_update", wabaDoAviso: WABA })).join() === CLIENTE, "template de cliente: vai para o cliente e não para a principal");
  ok((await rota({ campo: "message_template_status_update", wabaDoAviso: "777" })).length === 0, "template de conta desconhecida: ninguém");
  ok((await rota({ campo: "account_update", wabaDoAviso: WABA })).join() === CLIENTE, "account_update de cliente: vai para o cliente");
  ok((await rota({ campo: "message_template_status_update", wabaDoAviso: "" })).join() === PRINCIPAL, "aviso sem identificação: principal (igual a hoje)");
  const direto = await destinosDoAviso({ contaUrl: CLIENTE, urlDoApp: false, cfgUrl: { phone_number_id: NUM, waba_id: WABA }, wabaDoAviso: "999", numeroDoAviso: "888", campo: "messages" }, busca);
  ok(direto.join() === CLIENTE, "endereço com ?conta= continua valendo só para a conta dele");
}

grupo("13. Aviso account_update");
{
  ok(lerAccountUpdate({ event: "PARTNER_APP_UNINSTALLED" }).situacao === "desconectada", "app removido: desconectada");
  ok(lerAccountUpdate({ event: "PARTNER_REMOVED" }).situacao === "desconectada", "parceiro removido: desconectada");
  ok(lerAccountUpdate({ event: "ACCOUNT_DELETED" }).situacao === "desconectada", "conta apagada: desconectada");
  ok(lerAccountUpdate({ event: "DISABLED_UPDATE", ban_info: { waba_ban_state: "DISABLE" } }).situacao === "banida", "conta desativada: banida");
  ok(lerAccountUpdate({ event: "DISABLED_UPDATE", ban_info: { waba_ban_state: "SCHEDULE_FOR_DISABLE" } }).situacao === "banimento_agendado", "banimento agendado");
  ok(lerAccountUpdate({ event: "DISABLED_UPDATE", ban_info: { waba_ban_state: "REINSTATE" } }).situacao === "ok", "reativada: ok");
  ok(lerAccountUpdate({ event: "ACCOUNT_RESTRICTION", restriction_info: [{ restriction_type: "RESTRICTED_BIZ_INITIATED_MESSAGING" }] }).situacao === "restrita", "restrição");
  ok(lerAccountUpdate({ event: "PARTNER_ADDED" }).situacao === null && lerAccountUpdate({ event: "VOLUME_BASED_PRICING_TIER_UPDATE" }).situacao === null, "outros avisos só ficam no registro");
  const m = mundo(); await conectarMeta(m.dep, CLIENTE, "u", pedido());
  const antes = { ...m.cfg[CLIENTE] };
  await aplicarAccountUpdate(m.dep, CLIENTE, { event: "PARTNER_APP_UNINSTALLED", waba_info: { waba_id: WABA } });
  const d = m.cfg[CLIENTE];
  ok(d.meta_situacao === "desconectada" && d.meta_evento === "PARTNER_APP_UNINSTALLED", "grava a situação na conta");
  ok(d.phone_number_id === antes.phone_number_id && d.token_configurado === antes.token_configurado && d.ultimo_teste_ok === antes.ultimo_teste_ok && m.tokens[CLIENTE] === TOKEN, "não mexe em número, token nem teste de conexão");
  const p = { ...m.cfg[PRINCIPAL] };
  await aplicarAccountUpdate(m.dep, PRINCIPAL, { event: "ACCOUNT_VIOLATION", violation_info: { violation_type: "SPAM" } });
  ok(m.cfg[PRINCIPAL].meta_situacao === "violacao" && m.cfg[PRINCIPAL].phone_number_id === p.phone_number_id && m.cfg[PRINCIPAL].token_configurado === true, "na conta principal: só anota o aviso");
}

console.log(`\nResultado: ${passou} passaram, ${falhou} falharam.`);
process.exit(falhou ? 1 : 0);
