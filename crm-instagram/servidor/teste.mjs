// Teste local: Meta, banco e IA de mentira. Rodar: node --experimental-strip-types crm-instagram/servidor/teste.mjs
import { assinaturaOk, comApresentacao, conectar, lerAviso, partir, receber, renovarSePreciso } from "./nucleo.ts";
let bom = 0, ruim = 0; const ok = (c, n) => { c ? bom++ : ruim++; console.log((c ? "ok     " : "FALHOU ") + n); };
const T0 = Date.parse("2026-12-24T12:00:00Z"), REGRAS = "Regra de mentira, só para o teste ter conteúdo suficiente.";
function mundo(o = {}) {
  const m = { t: T0, cfg: { conta_id: "A", ig_user_id: "178", lia_ativa: true, regras: REGRAS, token_renovado_em: new Date(T0).toISOString(), ...o.cfg }, conv: { id: "c1", usuario: "pessoa.teste", ...o.conv }, msgs: o.msgs || [], envios: [], pensou: 0, logs: [], seg: {}, graph: [], n: 0 };
  m.dep = { agora: () => m.t, esperar: async (ms) => { if (o.durante) await o.durante(m, ms); }, porConta: async (ig) => ig === m.cfg.ig_user_id ? { ...m.cfg } : null, conversa: async () => ({ ...m.conv }), mudarConversa: async (_i, c) => Object.assign(m.conv, c),
    existe: async (_c, mid) => m.msgs.some((x) => x.mid === mid), guardar: async (_c, _v, mid, autor, texto) => { if (m.msgs.some((x) => x.mid === mid)) return false; m.msgs.push({ mid, autor, texto, criado_em: new Date(m.t).toISOString() }); return true; },
    ultima: async () => m.msgs[m.msgs.length - 1], historico: async () => m.msgs.slice(-30), respostasHoje: async () => m.msgs.filter((x) => x.autor === "lia").length, naProspeccao: async (_c, u) => u === "clinica.exemplo", log: async (t, e) => m.logs.push([t, e]),
    pensar: async () => { m.pensou++; if (o.iaErro) throw new Error("caiu"); if (o.pensando) o.pensando(m); return o.saida === undefined ? { acao: "responder", resposta: "Posso te explicar por aqui.", motivo: "" } : o.saida; },
    enviar: async (_c, _i, pessoa, texto) => { m.envios.push([pessoa, texto]); return o.envioErro ? { ok: false, erro: "token vencido", token: true } : { ok: true, mid: "L" + (++m.n) }; }, erroConexao: async (_c, e) => { m.cfg.conexao_erro = e; m.cfg.lia_ativa = false; },
    segredo: async (_c, k, v) => { m.seg[k] = v; }, lerSegredo: async (_c, k) => m.seg[k] || "tk", gravarConexao: async (_c, x) => Object.assign(m.cfg, x), graph: async (met, cam) => { m.graph.push(met + " " + cam); return (o.graph || (() => ({ ok: true, d: cam.startsWith("/me") ? { data: [{ user_id: "178", username: "conta.teste" }] } : cam.startsWith("/refresh") ? { access_token: "novo" } : { success: true } })))(cam); } };
  return m;
}
const msg = (x = {}) => ({ conta_ig: "178", pessoa: "900", eco: false, mid: "m1", em: T0 - 5000, texto: "Oi, como funciona?", so_anexo: false, ...x });
let m, r;
// pausada
m = mundo({ cfg: { lia_ativa: false } }); r = await receber(m.dep, msg()); ok(r === "pausada" && !m.msgs.length && !m.pensou && !m.envios.length, "pausada: não guarda, não pensa, não responde");
m = mundo({ cfg: { regras: "  " } }); r = await receber(m.dep, msg()); ok(r === "pausada" && !m.envios.length, "ligada sem regras: age como pausada");
m = mundo(); r = await receber(m.dep, msg({ conta_ig: "999" })); ok(r === "conta desconhecida" && !m.envios.length, "conta que não é nossa: ignora");
// responde
m = mundo(); r = await receber(m.dep, msg()); ok(r === "respondida" && m.envios.length === 1 && m.envios[0][0] === "900", "ligada: responde quem escreveu"); ok(/assistente virtual/.test(m.envios[0][1]), "a primeira resposta diz que é assistente virtual");
r = await receber(m.dep, msg()); ok(r === "repetida" && m.envios.length === 1, "aviso repetido da Meta não gera segunda resposta");
r = await receber(m.dep, msg({ mid: "m2" })); ok(r === "respondida" && !/assistente virtual/.test(m.envios[1][1]), "na sequência não se apresenta de novo");
// quieta
m = mundo(); r = await receber(m.dep, msg({ em: T0 - 25 * 3600e3 })); ok(r === "fora das 24 h" && !m.envios.length, "depois de 24 h não responde");
m = mundo({ conv: { humano_ate: new Date(T0 + 3600e3).toISOString() } }); r = await receber(m.dep, msg()); ok(r === "humano na conversa" && !m.pensou, "alguém da equipe na conversa: fica quieta");
m = mundo({ conv: { usuario: "clinica.exemplo" } }); r = await receber(m.dep, msg()); ok(r === "equipe" && !m.envios.length && /prospecção/.test(m.conv.motivo), "empresa da prospecção: só avisa você");
m = mundo({ conv: { usuario: null } }); r = await receber(m.dep, msg()); ok(r === "equipe" && !m.pensou && !m.envios.length, "não sabe quem é a pessoa: não arrisca, chama você");
m = mundo(); r = await receber(m.dep, msg({ so_anexo: true, texto: "[image]" })); ok(r === "equipe" && !m.pensou, "foto ou áudio: chama você");
m = mundo({ msgs: Array.from({ length: 20 }, (_, i) => ({ mid: "x" + i, autor: "lia", texto: "x", criado_em: new Date(T0).toISOString() })) }); r = await receber(m.dep, msg()); ok(r === "equipe" && !m.envios.length, "passou de 20 respostas no dia: para e chama você");
m = mundo({ saida: { acao: "equipe", resposta: "", motivo: "Perguntou o preço" } }); r = await receber(m.dep, msg()); ok(r === "equipe" && m.conv.motivo === "Perguntou o preço" && !m.envios.length, "fora das regras: não inventa, chama você");
m = mundo({ saida: { acao: "silencio", resposta: "", motivo: "" } }); r = await receber(m.dep, msg({ texto: "obrigada" })); ok(r === "silencio" && !m.envios.length && !m.conv.precisa_voce, "agradecimento: silêncio");
m = mundo({ saida: null }); r = await receber(m.dep, msg()); ok(r === "equipe" && !m.envios.length, "IA sem resposta válida: chama você"); m = mundo({ iaErro: true }); r = await receber(m.dep, msg()); ok(r === "equipe" && m.logs.length === 1, "IA fora do ar: chama você e registra");
// corridas
m = mundo({ durante: async (w, ms) => { if (ms === 7000) w.msgs.push({ mid: "m9", autor: "pessoa", texto: "e outra coisa", criado_em: "" }); } }); r = await receber(m.dep, msg()); ok(r === "chegou outra" && !m.pensou, "mensagem em pedaços: espera a última");
m = mundo({ pensando: (w) => { w.cfg.lia_ativa = false; } }); r = await receber(m.dep, msg()); ok(r === "pausada" && !m.envios.length, "pausou enquanto ela pensava: não envia");
m = mundo({ pensando: (w) => { w.conv.humano_ate = new Date(T0 + 3600e3).toISOString(); } }); r = await receber(m.dep, msg()); ok(r === "chegou outra" && !m.envios.length, "você respondeu enquanto ela pensava: não envia");
// eco
m = mundo(); r = await receber(m.dep, msg({ eco: true, mid: "h1", texto: "Eu respondo" })); ok(r === "humano respondeu" && Date.parse(m.conv.humano_ate) === T0 + 12 * 3600e3, "resposta sua pelo Instagram: Lia quieta por 12 h");
m = mundo({ msgs: [{ mid: "L1", autor: "lia", texto: "x", criado_em: "" }] }); r = await receber(m.dep, msg({ eco: true, mid: "L1" })); ok(r === "eco da Lia" && !m.conv.humano_ate, "a cópia da resposta da Lia não conta como sua");
// falha no envio
m = mundo({ envioErro: true }); r = await receber(m.dep, msg()); ok(r === "equipe" && m.cfg.lia_ativa === false && m.cfg.conexao_erro, "token vencido: pausa sozinha e avisa");
// textos
ok(partir("a".repeat(900)).length === 1 && partir(("Frase com ç e ã. ").repeat(80)).every((x) => new TextEncoder().encode(x).length <= 1000) && partir(("Frase com ç e ã. ").repeat(400)).length === 2, "respeita 1000 bytes por mensagem, no máximo 2");
ok(comApresentacao("Oi, sou a Lia, assistente virtual.", true) === "Oi, sou a Lia, assistente virtual." && comApresentacao("Oi", false) === "Oi", "não repete a apresentação");
// aviso da Meta
const av = (message, extra = {}) => ({ object: "instagram", entry: [{ id: "178", time: 1, messaging: [{ sender: { id: "900" }, recipient: { id: "178" }, timestamp: T0, message, ...extra }] }] });
ok(lerAviso(av({ mid: "a", text: "Oi" }))[0].pessoa === "900" && lerAviso(av({ mid: "a", attachments: [{ type: "image", payload: { url: "x" } }] }))[0].so_anexo === true, "lê texto e anexo");
ok(!lerAviso(av({ mid: "a", text: "x", is_deleted: true })).length && !lerAviso(av({ mid: "a", text: "x", is_self: true })).length && !lerAviso(av(undefined, { reaction: {} })).length && !lerAviso({ object: "page" }).length, "ignora apagada, teste, reação e outros avisos");
// assinatura
const h = async (s, t) => "sha256=" + Buffer.from(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", new TextEncoder().encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), new TextEncoder().encode(t))).toString("hex");
ok(await assinaturaOk("s", "{}", await h("s", "{}")) && !(await assinaturaOk("s", "{} ", await h("s", "{}"))) && !(await assinaturaOk("", "{}", await h("s", "{}"))) && !(await assinaturaOk("s", "{}", "")), "só aceita aviso assinado pela Meta");
// conexão
const TK = "IG" + "a".repeat(60), SG = "ab".repeat(16);
m = mundo({ cfg: { lia_ativa: false, conectado_em: null } }); r = await conectar(m.dep, "A", { token: TK, segredo_app: SG }); ok(r.ok && r.usuario === "conta.teste" && m.cfg.conectado_em && m.cfg.lia_ativa === false && !JSON.stringify(r).includes(TK), "conecta, não liga a Lia e não devolve o token");
m = mundo(); r = await conectar(m.dep, "A", { token: "curto", segredo_app: SG }); ok(!r.ok && !m.graph.length, "token cortado: recusa antes de chamar a Meta"); r = await conectar(m.dep, "B", { token: TK, segredo_app: SG }); ok(!r.ok && !m.seg.ig_token, "Instagram de outra conta: recusa e não guarda nada");
m = mundo({ graph: (c) => c.startsWith("/me") ? { ok: true, d: { user_id: "178" } } : { ok: false, d: {} } }); r = await conectar(m.dep, "A", { token: TK, segredo_app: SG }); ok(!r.ok && !m.seg.ig_token, "sem permissão de mensagens: explica e não guarda");
m = mundo(); ok(await renovarSePreciso(m.dep, "178") === "em dia" && !m.graph.length, "token recente: não mexe"); m = mundo({ cfg: { token_renovado_em: new Date(T0 - 8 * 86400e3).toISOString() } }); ok(await renovarSePreciso(m.dep, "178") === "renovado" && m.seg.ig_token === "novo", "token com mais de 7 dias: renova sozinho");
console.log(bom + " de " + (bom + ruim) + " passaram"); process.exit(ruim ? 1 : 0);
