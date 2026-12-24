-- Parte do teste local. Roda dentro de crm-prospeccao/teste-local.sql: psql -v instagram=1 -f crm-prospeccao/teste-local.sql
-- Aplica esta mudança por cima da Prospecção, como vai ser em produção (e confere que o desfazer volta).
\ir migracao.sql
\ir desfazer.sql
\ir migracao.sql
delete from crm_prospeccao_eventos; delete from crm_prospeccao_b2b;
set t.uid = '00000000-0000-0000-0000-000000000001';
set role authenticated;
select prospeccao_salvar(jsonb_build_object('empresa', 'Dia ' || lpad(g::text, 2, '0'), 'telefone', '8196666' || lpad(g::text, 4, '0'), 'instagram', 'dia.' || g)) from generate_series(1, 17) g \g /dev/null
create temp view dia as select * from crm_prospeccao_b2b;
select t('ligou e não atendeu: conta 1 empresa', r->>'usadas' = '1') from dia, prospeccao_abordar(id, 'telefone', 'gancho com tamanho', null, 'nao_atendeu') r where empresa = 'Dia 01';
select t('segunda tentativa na mesma empresa: continua 1', r->>'usadas' = '1') from dia, prospeccao_abordar(id, 'telefone', 'gancho com tamanho', null, 'nao_atendeu') r where empresa = 'Dia 01';
select t('mandou DM para a mesma empresa: continua 1', r->>'usadas' = '1' and r->>'tipo' = 'abordagem') from dia, prospeccao_abordar(id, 'instagram', 'gancho com tamanho') r where empresa = 'Dia 01';
select t('o contador da tela mostra 1', prospeccao_placar()->>'usadas' = '1');
select prospeccao_abordar(id, 'instagram', 'gancho com tamanho') from dia where empresa between 'Dia 02' and 'Dia 14' \g /dev/null
select t('a 15ª empresa ainda entra', r->>'ok' = 'true' and r->>'usadas' = '15') from dia, prospeccao_abordar(id, 'telefone', 'gancho com tamanho', null, 'nao_atendeu') r where empresa = 'Dia 15';
select t('a 16ª empresa é recusada', r->>'codigo' = 'teto' and r->>'erro' like 'As 15 empresas%') from dia, prospeccao_abordar(id, 'telefone', 'gancho com tamanho') r where empresa = 'Dia 16';
select t('com 15 feitas, dá para tentar de novo uma das 15', r->>'ok' = 'true' and r->>'usadas' = '15') from dia, prospeccao_abordar(id, 'instagram', 'gancho com tamanho') r where empresa = 'Dia 15';
select t('continua valendo um retorno só', (prospeccao_abordar(id, 'instagram')->>'ok') = 'true') from dia where empresa = 'Dia 02';
select t('segundo retorno segue recusado', r->>'codigo' = 'retorno') from dia, prospeccao_abordar(id, 'instagram') r where empresa = 'Dia 02';
reset role; update crm_prospeccao_eventos set dia = dia - 1; set role authenticated;
select t('no outro dia zera', prospeccao_placar()->>'usadas' = '0');
select t('e a mesma empresa conta de novo em outro dia', r->>'usadas' = '1') from dia, prospeccao_abordar(id, 'instagram') r where empresa = 'Dia 03';
-- Lia no Instagram
select t('começa pausada, sem roteiro e sem conta', e->>'lia_ativa' = 'false' and e->>'conectado' = 'false' and e->>'roteiro' = '') from instagram_estado() e;
select t('salva o roteiro', instagram_roteiro_salvar('  Oi, eu sou a Lia.  ')->>'ok' = 'true');
select t('e continua pausada', e->>'lia_ativa' = 'false' and e->>'roteiro' = 'Oi, eu sou a Lia.') from instagram_estado() e;
select t('salvar de novo troca o texto', instagram_roteiro_salvar('Outro')->>'ok' = 'true');
select t('uma linha só por conta', count(*) = 1 and bool_and(roteiro = 'Outro')) from crm_instagram;
select t('roteiro grande demais é recusado', instagram_roteiro_salvar(repeat('a', 12001))->>'ok' = 'false');
select t('a tela não escreve direto na tabela', erro($q$update crm_instagram set roteiro = 'x'$q$) is not null);
reset role;
select t('nem o banco aceita ligar a Lia por engano', erro($q$update crm_instagram set lia_ativa = true$q$) is not null);
select t('visitante sem login não usa as funções', not has_function_privilege('anon', 'public.instagram_estado()', 'execute') and not has_function_privilege('anon', 'public.instagram_roteiro_salvar(text)', 'execute') and not has_table_privilege('anon', 'public.crm_instagram', 'select'));
drop view dia;
\ir desfazer.sql
select t('desfazer volta a contar por tentativa e tira o Instagram', not exists (select 1 from pg_class where relname = 'crm_instagram') and pg_get_functiondef('private.prospeccao_usadas(uuid)'::regprocedure) not like '%distinct%');
