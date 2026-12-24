-- Parte do teste local. Roda dentro de crm-prospeccao/teste-local.sql: psql -v instagram=1 -f crm-prospeccao/teste-local.sql
-- Aplica esta mudança por cima da Prospecção, como vai ser em produção (e confere que o desfazer volta).
create table public.crm_ia_uso (tipo text, constraint crm_ia_uso_tipo_check check (tipo in ('auto')));
create temp table antes as select md5(pg_get_functiondef('private.prospeccao_usadas(uuid)'::regprocedure)) || md5(replace(pg_get_functiondef('public.prospeccao_abordar(uuid,text,text,text,text,date)'::regprocedure), ' ', '')) m;
\ir 1-aba.sql
\ir 1-aba-desfazer.sql
select t('desfazer a etapa 1 devolve as funções idênticas', m = md5(pg_get_functiondef('private.prospeccao_usadas(uuid)'::regprocedure)) || md5(replace(pg_get_functiondef('public.prospeccao_abordar(uuid,text,text,text,text,date)'::regprocedure), ' ', ''))) from antes;
\ir 1-aba.sql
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
-- Etapa 1: só as regras, pausada
select t('etapa 1: começa pausada, regras vazias e sem conta', e->>'lia_ativa' = 'false' and e->>'conectado' = 'false' and e->>'regras' = '') from instagram_estado() e;
select t('etapa 1: salva as regras', r->>'ok' = 'true' and r->>'lia_ativa' = 'false') from instagram_regras_salvar('  Texto de teste.  ') r;
select t('etapa 1: guarda o texto e segue pausada', e->>'regras' = 'Texto de teste.' and e->>'lia_ativa' = 'false') from instagram_estado() e;
select t('etapa 1: regras grandes demais são recusadas', instagram_regras_salvar(repeat('a', 12001))->>'ok' = 'false');
select t('etapa 1: a tela não escreve direto na tabela', erro($q$update crm_instagram set regras = 'x'$q$) is not null);
reset role;
select t('etapa 1: nem o banco aceita ligar a Lia', erro($q$update crm_instagram set lia_ativa = true$q$) is not null);
select t('etapa 1: não existe função de ligar', to_regprocedure('public.instagram_lia(boolean)') is null and to_regclass('public.crm_ig_mensagens') is null);
select t('etapa 1: visitante sem login não usa nada', not has_function_privilege('anon', 'public.instagram_estado()', 'execute') and not has_function_privilege('anon', 'public.instagram_regras_salvar(text)', 'execute') and not has_table_privilege('anon', 'public.crm_instagram', 'select'));
delete from crm_instagram;
\ir 2-respostas.sql
set role authenticated;
-- Lia no Instagram
select t('começa pausada, sem regras e sem conta', e->>'lia_ativa' = 'false' and e->>'conectado' = 'false' and e->>'regras' = '' and e->'esperando' = '[]') from instagram_estado() e;
select t('sem nada, não liga', r->>'erro' like 'Escreva as regras%') from instagram_lia(true) r;
select t('salva as regras e segue pausada', r->>'ok' = 'true' and r->>'lia_ativa' = 'false') from instagram_regras_salvar('  Regra de teste, só para conferir o tamanho mínimo.  ') r;
select t('sem conta conectada, não liga', r->>'erro' like 'Conecte a conta%') from instagram_lia(true) r;
select t('regras grandes demais são recusadas', instagram_regras_salvar(repeat('a', 12001))->>'ok' = 'false');
select t('a tela não escreve direto na tabela', erro($q$update crm_instagram set lia_ativa = true$q$) is not null);
reset role;
select t('nem o banco aceita ligar sem a conta conectada', erro($q$update crm_instagram set lia_ativa = true$q$) is not null);
update crm_instagram set ig_user_id = '178', ig_usuario = 'conta.teste', conectado_em = now();
insert into crm_ig_conversas (conta_id, pessoa_id, usuario, precisa_voce, motivo) values ('00000000-0000-0000-0000-00000000000a', '900', 'pessoa.teste', true, 'pediu preço');
set role authenticated;
select t('conectar não liga sozinho', e->>'conectado' = 'true' and e->>'lia_ativa' = 'false' and e->>'usuario' = 'conta.teste') from instagram_estado() e;
select t('mostra quem espera por você', e->'esperando'->0->>'usuario' = 'pessoa.teste') from instagram_estado() e;
select t('com tudo pronto, o dono liga', r->>'lia_ativa' = 'true') from instagram_lia(true) r;
select t('e pausa', r->>'lia_ativa' = 'false') from instagram_lia(false) r;
select instagram_lia(true) \g /dev/null
select t('apagar as regras pausa sozinha', r->>'ok' = 'true' and r->>'lia_ativa' = 'false') from instagram_regras_salvar('') r;
select t('marca como resolvido', instagram_resolvido((select id from crm_ig_conversas))->>'ok' = 'true' and instagram_estado()->'esperando' = '[]' is not null);
reset role;
insert into crm_conta_membros values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000003', 'atendente');
set t.uid = '00000000-0000-0000-0000-000000000003'; set role authenticated;
select t('atendente não escreve regra nem liga, mas pode pausar', instagram_regras_salvar('Regra de outra pessoa, com tamanho bastante para valer.')->>'ok' = 'false' and instagram_lia(true)->>'ok' = 'false' and instagram_lia(false)->>'ok' = 'true');
reset role; set t.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
select t('outra conta não vê nada', (select count(*) from crm_instagram) = 0 and (select count(*) from crm_ig_conversas) = 0 and erro('select instagram_estado()') is not null);
reset role; set t.uid = '00000000-0000-0000-0000-000000000001';
select t('visitante sem login não usa nada', not has_function_privilege('anon', 'public.instagram_estado()', 'execute') and not has_function_privilege('anon', 'public.instagram_lia(boolean)', 'execute') and not has_function_privilege('anon', 'public.instagram_regras_salvar(text)', 'execute') and not has_table_privilege('anon', 'public.crm_ig_mensagens', 'select'));
drop view dia;
\ir 2-respostas-desfazer.sql
select t('desfazer a etapa 2 volta para a aba com a Lia pausada', to_regclass('public.crm_ig_mensagens') is null and to_regprocedure('public.instagram_lia(boolean)') is null and to_regprocedure('private.instagram_dono(uuid)') is null and erro($q$update crm_instagram set lia_ativa = true$q$) is not null);
\ir 1-aba-desfazer.sql
select t('desfazer volta a contar por tentativa e tira o Instagram', not exists (select 1 from pg_class where relname = 'crm_instagram') and pg_get_functiondef('private.prospeccao_usadas(uuid)'::regprocedure) not like '%distinct%');
