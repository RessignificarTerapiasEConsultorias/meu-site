"""Fases 1 e 2: aplica a trava única na função "whatsapp" do servidor. Não publica nada: só gera o arquivo novo.
Uso: python3 remendo.py <index.ts de hoje> <index.ts novo>. Se algum trecho não existir mais, para sem gerar.
Serve para a versão no ar (v17), para o rascunho v18 (Conectar WhatsApp) e para a cópia "whatsapp-teste"."""
import sys
s = open(sys.argv[1], encoding="utf-8").read()
def troca(a, b):
    global s
    if s.count(a) != 1: sys.exit("Trecho não encontrado (ou repetido): " + a[:90])
    s = s.replace(a, b)
troca('/* mídia na conversa (dentro das 24 h)', '''/* [Fase 1] trava única de envio. "texto" (24 h): barra quem saiu ou está em não enviar. "modelo": confere também a finalidade
   (marketing com prova; cobrança, contrato, reunião e aula com vínculo). Se não der para conferir, não envia. */
async function travaEnvio(contatoId: string, modo: "modelo" | "texto", modelo: string | null = null): Promise<Obj | null> {
  const { data, error } = await admin.rpc("wa_modelo_pode_enviar", { p_contato: contatoId, p_modo: modo, p_template: modelo });
  if (error || !data) return { ok: false, erro: "Não consegui conferir a trava de envio. Nada foi enviado.", bloqueio: "indisponivel" };
  if (data.pode === true) return null;
  const humano = data.contato_humano?.aviso ? " " + data.contato_humano.aviso : "";
  return { ok: false, erro: (data.motivo || "Envio bloqueado.") + humano, bloqueio: data.codigo || "bloqueado", contato_humano: data.contato_humano || null };
}

/* mídia na conversa (dentro das 24 h)''')
troca('''  if (!c) return { ok: false, erro: "Contato não encontrado." };
  const dentro =''', '''  if (!c) return { ok: false, erro: "Contato não encontrado." };
  const travaM = await travaEnvio(c.id, "texto"); if (travaM) return travaM;
  const dentro =''')
troca('''      if (!c) return { ok: false, erro: "Contato não encontrado." };
      const dentro =''', '''      if (!c) return { ok: false, erro: "Contato não encontrado." };
      const travaX = await travaEnvio(c.id, "texto"); if (travaX) return travaX;
      const dentro =''')
troca('''  if (c.optout) return { ok: false, erro: "Este contato pediu para sair da lista. Escolha outro para o teste." };
  if (!c.optin) return { ok: false, erro: "Este contato não tem aceite para receber mensagens. Marque o aceite no cadastro dele ou escolha outro." };
''', '''  if (!c.optin && cfg.conta_id !== await contaPrincipal()) return { ok: false, erro: "Este contato não tem aceite para receber mensagens. Marque o aceite no cadastro dele ou escolha outro." };
  const travaT = await travaEnvio(c.id, "modelo", String(base.template_nome || "") || null); if (travaT) return travaT;
''')
troca('''      if (c.optout) return { ok: false, erro: "Esta pessoa pediu para sair da lista." };
''', '''      const travaE = await travaEnvio(c.id, "modelo", t.nome); if (travaE) return travaE;
''')
# robô de palavras: quem saiu ou está bloqueado só recebe a confirmação do próprio pedido (sair ou voltar)
troca('''  if (!(podeResponder || (confirmaSempre && cfg.phone_number_id))) return null;
''', '''  if (!(podeResponder || (confirmaSempre && cfg.phone_number_id))) return null;
  if (!confirmaSempre && await travaEnvio(c.id, "texto")) return "bloqueado (saiu da lista ou não enviar)";
''')
# cadastro antigo, sem registro do aceite: nenhuma página usa mais
troca('''if (d.acao === "inscrever") return await inscrever(req, d);''', '''if (d.acao === "inscrever") return resp({ ok: false, erro: "Esta inscrição mudou de lugar. Use a página de inscrição nova." }, 410);   // [Fase 1]''')
open(sys.argv[2], "w", encoding="utf-8").write(s)
print("ok")
