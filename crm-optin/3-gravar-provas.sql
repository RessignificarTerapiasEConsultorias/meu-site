-- FASE 2 · preenchimento das provas que já existem no banco. GRAVA. Rodar só depois de 1-migracao.sql e com o OK do Mauricio.
-- Nível "marketing": só quem aceitou de forma explícita (site, Raio-X Express, Jogo, inscrição confirmada).
-- Nível "conversa": quem escreveu ou respondeu a um modelo. É atendido em 24 h e NÃO recebe marketing.
begin;
select private.wa_optin_prova_registrar(s.contato_id, 'formulario_site', 'marketing', s.origem, 'site_leads', s.id::text, s.aceite_texto, s.criado_em, true)
  from public.site_leads s where s.contato_id is not null order by s.criado_em;
select private.wa_optin_prova_registrar(r.contato_id, 'raio_x', 'marketing', 'raio-x-express', 'raiox_express', r.id::text,
  'Concordo que a Ressignificar (Mauricio Pinho) use minhas respostas para preparar a Sessão Estratégica e fale comigo pelo WhatsApp, conforme a LGPD. Nada é publicado nem compartilhado com terceiros.', r.criado_em, true)
  from public.raiox_express r where r.contato_id is not null order by r.criado_em;
select private.wa_optin_prova_registrar(j.contato_id, 'jogo', 'marketing', j.origem, 'jogo_leads', j.codigo,
  'Ao continuar, a pessoa autorizou a Ressignificar a mandar o mapa do Jogo do Empreendedor e falar com ela pelo WhatsApp. (jogo, versão 2)', j.criado_em, true)
  from public.jogo_leads j where j.contato_id is not null order by j.criado_em;
select private.wa_optin_prova_registrar(i.contato_id, 'inscricao', 'marketing', i.origem, 'crm_inscricoes', i.id::text, i.aceite_texto, i.confirmou_em, true)
  from public.crm_inscricoes i where i.contato_id is not null and i.status = 'confirmada' order by i.confirmou_em;
-- primeira mensagem de cada pessoa, se não for recusa
select private.wa_optin_prova_registrar(c.id, case when f.modelo then 'resposta_modelo' when c.origem = 'anuncio' then 'anuncio' else 'mensagem_recebida' end,
         'conversa', c.origem, 'wa_mensagens', f.id::text, null, f.criado_em, true)
  from public.wa_contatos c
  join lateral (select m.id, m.criado_em, m.texto,
                       exists (select 1 from public.wa_mensagens t where t.contato_id = c.id and t.direcao = 'saida' and t.template_nome is not null and t.criado_em < m.criado_em) as modelo
                  from public.wa_mensagens m where m.contato_id = c.id and m.direcao = 'entrada' order by m.criado_em limit 1) f on true
 where not c.optout and c.optin_prova_id is null
   and lower(btrim(coalesce(f.texto, ''))) !~ '^(parar|pare|sair|n[aã]o quero|agora n[aã]o|descadastr|remover)';
commit;
