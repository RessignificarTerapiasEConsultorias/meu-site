-- FASE 2, segunda parte · GRAVA. Rodar logo depois de 3-gravar-provas.sql e com o OK do Mauricio para aplicar.
-- Em 23/12/2026 o Mauricio confirmou que as pessoas que responderam a um modelo da Lia já aceitaram marketing.
-- A prova diz exatamente o que existe, sem inventar texto de aceite:
--   a) tocou num botão de interesse ("Quero ver o vídeo", "Quero participar"...): guarda o botão, o modelo e a data;
--   b) não tocou: guarda só a confirmação do dono, "sem registro do aceite no CRM".
-- Vale para quem respondeu até 23/12/2026. Quem só escreveu por conta própria, quem recusou e quem veio de planilha continuam fora.
begin;
with alvo as (
  select p.id, p.contato_id from public.wa_optin_provas p join public.wa_contatos c on c.optin_prova_id = p.id
   where p.tipo = 'resposta_modelo' and p.nivel = 'conversa' and p.retroativo and p.invalidada_em is null and p.ocorreu_em < '2026-12-24 00:00-03'
     and not c.optout and not (coalesce(c.etiquetas, '{}') && array['pediu-para-sair', 'nao-contatar-lgpd']) and private.wa_bloqueio_nome(c.telefone_chave) is null
), sim as (
  select a.id, m.msg, m.texto, m.criado_em,
         (select t.template_nome from public.wa_mensagens t where t.contato_id = a.contato_id and t.direcao = 'saida' and t.template_nome is not null and t.criado_em < m.criado_em order by t.criado_em desc limit 1) as modelo
    from alvo a left join lateral (
      select x.id as msg, x.texto, x.criado_em from public.wa_mensagens x
       where x.contato_id = a.contato_id and x.direcao = 'entrada' and x.tipo in ('button', 'interactive') and x.criado_em < '2026-12-24 00:00-03'
         and lower(btrim(x.texto)) ~ '^(quero (ver|assistir|fazer|participar|saber|o link|conhecer|rever)|uau, quero|entrar no grupo|ver como funciona|me conta mais|me manda o acesso|vou participar|vou estar l|estarei l)'
       order by x.criado_em limit 1) m on true
)
update public.wa_optin_provas p
   set nivel = 'marketing',
       validacao = case when s.msg is not null
         then 'Tocou em "' || left(btrim(s.texto), 60) || '" em ' || to_char(s.criado_em at time zone 'America/Recife', 'DD/MM/YYYY HH24:MI') || coalesce(', modelo ' || s.modelo, '') || ' (mensagem ' || s.msg || '). Aceite confirmado pelo dono em 23/12/2026.'
         else 'Aceite confirmado pelo dono em 23/12/2026; sem registro do aceite no CRM.' end
  from sim s where s.id = p.id;
commit;
