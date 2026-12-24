-- Teste de 7 dias como vínculo: conferências em banco LOCAL e vazio, com pessoas inventadas. Uso: psql -f teste-7-dias.sql
\set ON_ERROR_STOP on
\ir 1-base.sql
\ir 2-funcoes-ao-vivo.sql
create temp table r (n serial, nome text, ok boolean);
create function pg_temp.t(p text, b boolean) returns void language plpgsql as $$ begin insert into r (nome, ok) values (p, coalesce(b, false)); raise notice '% %', case when coalesce(b, false) then 'ok    ' else 'FALHOU' end, p; end $$;
create function pg_temp.c(k text) returns uuid language sql as $$ select id from public.wa_contatos where nome = k $$;
create temp table antes as select p.oid::regprocedure::text f, pg_get_functiondef(p.oid) d from pg_proc p where p.proname in ('wa_disparo_reservar', 'wa_automacao_pode_enviar');
insert into crm_contas (id, nome, principal) values ('00000000-0000-0000-0000-0000000000aa', 'Principal', true), ('00000000-0000-0000-0000-0000000000bb', 'Outra', false);
-- objetos do teste de 7 dias, como na produção
alter table perfis add column if not exists email text;
create table private.a7_cadastro (contato_id uuid primary key, perfil_id uuid);
create table acessos_temporarios (id uuid primary key default gen_random_uuid(), perfil_id uuid not null, ate timestamptz not null, cobranca_id uuid, encerrado_em timestamptz);
create or replace function private.teste7d_contato(p_perfil uuid)
 returns uuid language sql stable security definer set search_path to ''
as $function$
  select coalesce(
    (select a.contato_id from private.a7_cadastro a where a.perfil_id = p_perfil limit 1),
    (select c.id from public.wa_contatos c join public.perfis pf on pf.id = p_perfil where pf.email is not null and lower(c.email) = lower(pf.email) order by c.ultima_entrada_em desc nulls last limit 1),
    (select c.id from public.wa_contatos c join public.perfis pf on pf.id = p_perfil where length(regexp_replace(coalesce(pf.telefone,''),'\D','','g')) >= 10 and right(c.telefone, 8) = right(regexp_replace(pf.telefone,'\D','','g'), 8) limit 1))
$function$;
insert into wa_contatos (conta_id, telefone, telefone_chave, nome, email, optin, optout, etiquetas)
select '00000000-0000-0000-0000-0000000000aa', '5581900000' || n, private.wa_fone_chave('5581900000' || n), k, m, false, k = 'saiu', e::text[]
from (values (701,'ativa',null,'{}'),(702,'por_email','Ana@X.com','{}'),(703,'por_cadastro',null,'{}'),(704,'acabou_hoje',null,'{}'),(705,'acabou_faz_5_dias',null,'{}'),(706,'encerrado_antes',null,'{}'),
  (707,'so_convidada',null,'{teste-7d}'),(708,'aceitou_sem_teste',null,'{}'),(709,'saiu',null,'{}'),(710,'bloqueada',null,'{}'),(711,'cuidado',null,'{cuidado-pendente}')) x(n, k, m, e);
insert into bloq select telefone_chave from wa_contatos where nome = 'bloqueada';
insert into perfis (id, telefone, email) values ('00000000-0000-0000-0000-000000000701','(81) 90000-0701',null),('00000000-0000-0000-0000-000000000702','11 98888-7777','ana@x.com'),('00000000-0000-0000-0000-000000000703',null,'outro@x.com'),
  ('00000000-0000-0000-0000-000000000704','81900000704',null),('00000000-0000-0000-0000-000000000705','81900000705',null),('00000000-0000-0000-0000-000000000706','81900000706',null),
  ('00000000-0000-0000-0000-000000000709','81900000709',null),('00000000-0000-0000-0000-000000000710','81900000710',null),('00000000-0000-0000-0000-000000000711','81900000711',null);
insert into private.a7_cadastro values (pg_temp.c('por_cadastro'), '00000000-0000-0000-0000-000000000703');
insert into acessos_temporarios (perfil_id, ate, encerrado_em) select ('00000000-0000-0000-0000-000000000' || n)::uuid, now() + a, now() + e
from (values (701, interval '3 days', null::interval),(701, '3 days', null),(702, '3 days', null),(703, '3 days', null),(704, '-10 hours', '-10 hours'),(705, '-5 days', '-5 days'),(706, '3 days', '-1 hour'),(709, '3 days', null),(710, '3 days', null),(711, '3 days', null)) x(n, a, e);
insert into wa_templates (conta_id, nome, categoria, status) select '00000000-0000-0000-0000-0000000000aa', n, c, 'APPROVED' from (values ('mapas_teste_pagina_liberada','UTILITY'),('mapas_teste_fim_decisao','UTILITY'),('mapas_pagamento_apos_teste','UTILITY'),('mapas7d_teste_gratis','MARKETING'),('mapas_teste_passo_do_dia','UTILITY'),('mapas_cliente_respondeu','UTILITY'),('mapas_cadastro_continuar','UTILITY')) x(n, c);
\ir ../1-migracao.sql
\set ON_ERROR_STOP on
\ir ../5-teste-7-dias.sql
\set ON_ERROR_STOP on
create function pg_temp.g(k text, m text) returns jsonb language sql as $$ select public.wa_modelo_pode_enviar(pg_temp.c(k), 'modelo', m) $$;
create function pg_temp.p(k text) returns text language sql as $$ select string_agg(coalesce(pg_temp.g(k, m) ->> 'codigo', '?'), ',' order by n) from (values (1,'mapas_teste_pagina_liberada'),(2,'mapas_teste_fim_decisao'),(3,'mapas_pagamento_apos_teste')) x(n, m) $$;
select private.wa_optin_prova_registrar(pg_temp.c('aceitou_sem_teste'), 'raio_x', 'marketing', 'teste', 'texto', 'r1', 'x', now(), true);
select pg_temp.t('teste ativo: os 3 avisos saem sem aceite de marketing', pg_temp.p('ativa') = 'ok,ok,ok' and pg_temp.g('ativa', 'mapas_teste_fim_decisao') ->> 'base' = 'transacional');
select pg_temp.t('o vínculo mostra até quando vai o teste', pg_temp.g('ativa', 'mapas_teste_fim_decisao') -> 'vinculo' ->> 'texto' like 'Teste de 7 dias ativo até %');
select pg_temp.t('acha a pessoa pelo e-mail e pelo cadastro do teste', pg_temp.p('por_email') = 'ok,ok,ok' and pg_temp.p('por_cadastro') = 'ok,ok,ok');
select pg_temp.t('teste acabou hoje: só o aviso de pagamento', pg_temp.p('acabou_hoje') = 'sem_vinculo,sem_vinculo,ok');
select pg_temp.t('teste acabou há 5 dias: nada', pg_temp.p('acabou_faz_5_dias') = 'sem_vinculo,sem_vinculo,sem_vinculo');
select pg_temp.t('teste encerrado antes da hora: nada', pg_temp.p('encerrado_antes') = 'sem_vinculo,sem_vinculo,sem_vinculo');
select pg_temp.t('só convidada (etiqueta teste-7d): nada', pg_temp.p('so_convidada') = 'sem_vinculo,sem_vinculo,sem_vinculo');
select pg_temp.t('aceite de marketing não substitui o teste', pg_temp.p('aceitou_sem_teste') = 'sem_vinculo,sem_vinculo,sem_vinculo');
select pg_temp.t('o motivo é claro', pg_temp.g('so_convidada', 'mapas_teste_fim_decisao') ->> 'motivo' = 'Este modelo é do teste de 7 dias e não encontrei teste ativo desta pessoa.');
select pg_temp.t('saiu ou está bloqueada: nada, mesmo com teste ativo', pg_temp.p('saiu') = 'optout,optout,optout' and pg_temp.p('bloqueada') = 'bloqueado,bloqueado,bloqueado');
select pg_temp.t('teste ativo não libera marketing', pg_temp.g('ativa', 'mapas7d_teste_gratis') ->> 'codigo' = 'sem_prova' and pg_temp.g('ativa', 'mapas_cadastro_continuar') ->> 'codigo' = 'sem_prova');
select pg_temp.t('passo do dia e cliente respondeu: só com o teste valendo', (select string_agg(pg_temp.g(k, m) ->> 'codigo', ',' order by k, m) from (values ('acabou_hoje'), ('ativa'), ('so_convidada')) a(k), (values ('mapas_teste_passo_do_dia'), ('mapas_cliente_respondeu')) b(m)) = 'sem_vinculo,sem_vinculo,ok,ok,sem_vinculo,sem_vinculo');
update wa_templates set categoria = 'MARKETING' where nome = 'mapas_teste_fim_decisao';
select pg_temp.t('se a Meta mudar o aviso para marketing, volta a exigir aceite', pg_temp.g('ativa', 'mapas_teste_fim_decisao') ->> 'codigo' = 'sem_prova');
update wa_templates set categoria = 'UTILITY' where nome = 'mapas_teste_fim_decisao';
insert into wa_disparos (id, conta_id, template_nome, categoria) values ('00000000-0000-0000-0000-000000000d07', '00000000-0000-0000-0000-0000000000aa', 'mapas_teste_fim_decisao', 'UTILITY');
insert into wa_disparo_itens (disparo_id, contato_id) select '00000000-0000-0000-0000-000000000d07', id from wa_contatos where nome in ('ativa', 'so_convidada', 'cuidado', 'saiu');
select pg_temp.t('fila de envio: só a pessoa em teste recebe; cuidado e saída continuam fora', (select string_agg(c.nome || '=' || (public.wa_disparo_reservar(i.id) ->> 'acao'), ',' order by c.nome) from wa_disparo_itens i join wa_contatos c on c.id = i.contato_id) = 'ativa=enviar,cuidado=pulado,saiu=pulado,so_convidada=pulado');
insert into wa_mensagens (contato_id, conta_id, direcao, tipo, template_nome) values (pg_temp.c('ativa'), '00000000-0000-0000-0000-0000000000aa', 'saida', 'template', 'mapas_teste_fim_decisao');
select pg_temp.t('o envio registra o teste como base', (select finalidade || '/' || base || '/' || vinculo_tabela from wa_envio_bases) = 'teste/transacional/acessos_temporarios');
select pg_temp.t('função nova fechada para quem está logado no painel', not has_function_privilege('authenticated', 'private.wa_vinculo_teste(uuid,text)', 'execute') and has_function_privilege('service_role', 'private.wa_vinculo_teste(uuid,text)', 'execute'));
begin;
delete from public.wa_modelo_finalidades where finalidade in ('teste', 'teste_pagamento');
select pg_temp.t('voltar atrás: os avisos contam como marketing de novo', pg_temp.p('ativa') = 'sem_prova,sem_prova,sem_prova');
commit;
\ir ../9-desfazer.sql
select pg_temp.t('desfazer geral devolve ' || a.f, a.d = pg_get_functiondef(a.f::regprocedure)) from antes a;
select pg_temp.t('desfazer geral tira a função do teste', to_regprocedure('private.wa_vinculo_teste(uuid,text)') is null);
select count(*) filter (where ok) || ' de ' || count(*) || ' passaram' as resultado from r;
