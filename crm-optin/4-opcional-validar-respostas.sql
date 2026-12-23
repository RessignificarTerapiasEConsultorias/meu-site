-- OPCIONAL, SÓ COM UM "SIM" ESPECÍFICO DO MAURICIO. Não faz parte da Fase 2.
-- Libera marketing para quem respondeu a um modelo da Lia (não há aceite explícito dessas pessoas).
-- Fica escrito na prova que foi uma decisão do dono, e não um aceite. Quem só escreveu por conta própria continua fora.
begin;
update public.wa_optin_provas p
   set nivel = 'marketing', validacao = 'Validado pelo dono: respondeu a um modelo da Lia, sem aceite explícito'
  from public.wa_contatos c
 where c.optin_prova_id = p.id and p.tipo = 'resposta_modelo' and p.nivel = 'conversa' and p.retroativo and p.invalidada_em is null
   and not c.optout and not ('pediu-para-sair' = any (coalesce(c.etiquetas, '{}')));
commit;
