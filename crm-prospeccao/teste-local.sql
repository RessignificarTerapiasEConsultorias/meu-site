-- Teste em banco LOCAL e vazio (nunca em produção): imita só o que a Fase 3 usa e confere as regras. Tudo com dados inventados.
\set ON_ERROR_STOP on
\set QUIET on
do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$; create schema private; create schema auth; create schema extensions;
create extension pgcrypto schema extensions;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
grant usage on schema auth, private, public to authenticated;
create table crm_contas (id uuid primary key default gen_random_uuid(), principal boolean, ativa boolean default true);
create table crm_conta_membros (conta_id uuid, usuario uuid, papel text);
create table perfis (id uuid primary key default gen_random_uuid(), nome text, telefone text);
create table contratos (id uuid primary key default gen_random_uuid(), perfil_id uuid, ativo boolean);
create table cobrancas (id uuid primary key default gen_random_uuid(), perfil_id uuid, pago_em date);
create table travas_pedidos (id uuid primary key default gen_random_uuid(), whatsapp text, pago_em timestamptz, teste boolean);
create table wa_contatos (id uuid primary key default gen_random_uuid(), conta_id uuid, telefone text, telefone_chave text, nome text, origem text, etiquetas text[] default '{}', optin boolean default false, optout boolean default false, ultima_entrada_em timestamptz, criado_em timestamptz default now());
create table wa_bloqueios (id uuid primary key default gen_random_uuid(), nome text, conta_id uuid, criado_por uuid, criado_em timestamptz default now());
create table wa_bloqueio_itens (lista_id uuid, conta_id uuid, telefone_chave text, telefone text, nome text, sufixo text);
create table raiox_express_convites (id uuid primary key default gen_random_uuid(), codigo text, nome text, mostrar_resultado boolean, ativo boolean default true);
create table raiox_express (id uuid primary key default gen_random_uuid(), convite_id uuid, status text);
create function private.crm_conta_principal() returns uuid language sql stable security definer as $$ select id from public.crm_contas where principal $$;
create function private.crm_minhas_contas() returns uuid[] language sql stable security definer as $$ select coalesce(array_agg(conta_id), '{}') from public.crm_conta_membros where usuario = auth.uid() $$;
grant execute on function private.crm_minhas_contas() to authenticated;
create function private.crm_membro_algum() returns boolean language sql stable security definer as $$ select exists (select 1 from public.crm_conta_membros where usuario = auth.uid()) $$;
alter table wa_contatos add column if not exists perfil_id uuid;
grant select on raiox_express_convites to authenticated;
create function private.wa_bloqueio_nome(p_chave text) returns text language sql stable security definer as $$ select b.nome from public.wa_bloqueio_itens i join public.wa_bloqueios b on b.id = i.lista_id where i.telefone_chave = p_chave or (i.sufixo is not null and right(p_chave, 8) = i.sufixo) limit 1 $$;
create function private.wa_fone_chave(t text) returns text language sql immutable as $$ select case when t ~ '^55[1-9][1-9]9[0-9]{8}$' then left(t, 4) || right(t, 8) else t end $$;
create function private.crm_celular_br(p text) returns text language plpgsql immutable as $$ declare d text := regexp_replace(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '^0+', ''); begin
  if length(d) in (10, 11) then d := '55' || d; end if; if d ~ '^55[1-9][1-9]9[0-9]{8}$' then return d; end if;
  if d ~ '^55[1-9][1-9][6-9][0-9]{7}$' then return left(d, 4) || '9' || right(d, 8); end if; return null; end $$;
create function public.raiox_express_convite_criar(p_nome text, p_mostrar boolean) returns jsonb language plpgsql security definer as $$ declare v uuid; c text := upper(substr(md5(random()::text), 1, 6)); begin
  insert into public.raiox_express_convites (codigo, nome, mostrar_resultado) values (c, p_nome, p_mostrar) returning id into v; return jsonb_build_object('ok', true, 'id', v, 'codigo', c); end $$;

\ir migracao.sql
\ir 2-mensagem.sql

create table t_res (n serial, teste text, ok boolean);
create function t(p text, b boolean) returns void language sql security definer as $$ insert into public.t_res (teste, ok) values (p, coalesce(b, false)) $$;
create function erro(q text) returns text language plpgsql as $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
insert into crm_contas (id, principal) values ('00000000-0000-0000-0000-00000000000a', true), ('00000000-0000-0000-0000-00000000000b', false);
insert into crm_conta_membros values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 'dono'), ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000002', 'dono');
insert into wa_contatos (conta_id, telefone_chave, telefone, nome, origem, optout, etiquetas, ultima_entrada_em) values
 ('00000000-0000-0000-0000-00000000000a', '558190000001', '5581990000001', 'Saiu', 'painel', true, '{}', null),
 ('00000000-0000-0000-0000-00000000000a', '558190000002', '5581990000002', 'Cliente etiqueta', 'painel', false, '{clientes-ativos}', null),
 ('00000000-0000-0000-0000-00000000000a', '558190000003', '5581990000003', 'Conversa', 'whatsapp', false, '{}', now()),
 ('00000000-0000-0000-0000-00000000000a', '558190000004', '5581990000004', 'LGPD', 'painel', false, '{nao-contatar-lgpd}', null);
insert into wa_bloqueios (id, nome, conta_id) values ('00000000-0000-0000-0000-0000000000bb', 'Lista', '00000000-0000-0000-0000-00000000000a');
insert into wa_bloqueio_itens (lista_id, telefone_chave) values ('00000000-0000-0000-0000-0000000000bb', '558190000005');
insert into perfis (id, telefone) values ('00000000-0000-0000-0000-0000000000c1', '(81) 9 9000-0006'); insert into cobrancas (perfil_id) values ('00000000-0000-0000-0000-0000000000c1');
insert into perfis (id, telefone) values ('00000000-0000-0000-0000-0000000000c2', '81 3333-0007'); insert into contratos (perfil_id, ativo) values ('00000000-0000-0000-0000-0000000000c2', true);
insert into travas_pedidos (whatsapp, pago_em) values ('81990000008', now());

-- acesso
select t('sem login não usa', erro('select prospeccao_placar()') is not null);
set t.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
select t('conta de cliente do CRM não usa', erro('select prospeccao_lista()') is not null);
reset role; set t.uid = '00000000-0000-0000-0000-000000000001'; set role authenticated;
-- cruzamento
select t('saiu da lista: bloqueia', r->>'nivel' = 'saiu' and r->>'acao' = 'bloqueia') from prospeccao_conferir('81 99000-0001') r;
select t('LGPD: bloqueia', r->>'nivel' = 'saiu') from prospeccao_conferir('+55 81 99000-0004') r;
select t('lista de não enviar: bloqueia', r->>'nivel' = 'bloqueado') from prospeccao_conferir('8199000-0005') r;
select t('cliente por etiqueta: bloqueia', r->>'nivel' = 'cliente' and r->>'acao' = 'bloqueia') from prospeccao_conferir('81990000002') r;
select t('cliente por cobrança aberta', r->>'nivel' = 'cliente') from prospeccao_conferir('81990000006') r;
select t('cliente por contrato, telefone fixo', r->>'nivel' = 'cliente' and r->>'telefone_tipo' = 'fixo') from prospeccao_conferir('(81) 3333-0007') r;
select t('cliente por compra', r->>'nivel' = 'cliente') from prospeccao_conferir('81990000008') r;
select t('já é contato: avisa', r->>'nivel' = 'contato' and r->>'acao' = 'avisa') from prospeccao_conferir('81990000003') r;
select t('sem o nono dígito é o mesmo número', r->>'nivel' = 'contato') from prospeccao_conferir('8190000003') r;
select t('livre', r->>'acao' = 'livre' and r->>'telefone_tipo' = 'celular') from prospeccao_conferir('81988880000') r;
select t('0800 é central', r->>'telefone_tipo' = 'central') from prospeccao_conferir('0800 123 4567') r;
select t('telefone torto é recusado', r->>'nivel' = 'invalido') from prospeccao_conferir('123') r;
-- salvar
select t('não salva quem saiu', r->>'ok' = 'false') from prospeccao_salvar('{"empresa":"X Ltda","telefone":"81990000001"}') r;
select t('não salva sem canal', r->>'ok' = 'false') from prospeccao_salvar('{"empresa":"X Ltda"}') r;
select t('salva com link inteiro do Instagram', r->>'ok' = 'true') from prospeccao_salvar('{"empresa":"Clínica Um","telefone":"81 98888-0001","instagram":"https://www.instagram.com/Clinica.Um/?hl=pt"}') r;
select t('instagram normalizado', instagram = 'clinica.um') from crm_prospeccao_b2b;
select t('não duplica por telefone', r->>'ok' = 'false' and r->'cruzamento'->>'nivel' = 'repetida') from prospeccao_salvar('{"empresa":"Outra","telefone":"8188880001"}') r;
select t('não duplica por Instagram', r->>'ok' = 'false') from prospeccao_salvar('{"empresa":"Outra","instagram":"@clinica.um"}') r;
select t('Fase 4 grava pela mesma porta', r->>'ok' = 'true') from prospeccao_salvar('{"empresa":"Do Google","telefone":"8133330100","fonte":"google_places","google_place_id":"abc","nota_google":"4.7","avaliacoes":"32"}') r;
select t('gravar direto na tabela é recusado', erro($$insert into crm_prospeccao_eventos (conta_id, empresa_id, tipo) select conta_id, id, 'cadastro' from crm_prospeccao_b2b limit 1$$) is not null);
-- mensagem pronta e pesquisa
select t('pesquisa grava mensagem, bairro e fonte', r->>'ok' = 'true') from prospeccao_salvar('{"empresa":"Da Pesquisa","telefone":"8133330200","fonte":"pesquisa","bairro":"Candeias","mensagem":"Oi! Posso te mandar?","origem_texto":"site da clínica"}') r;
select t('a mensagem e a origem ficam na lista', x->>'mensagem' = 'Oi! Posso te mandar?' and x->'eventos'->0->>'texto' = 'Pesquisa em fontes públicas: site da clínica') from jsonb_array_elements(prospeccao_lista()) x where x->>'empresa' = 'Da Pesquisa';
select t('editar pela tela não apaga mensagem nem bairro', r->>'ok' = 'true') from crm_prospeccao_b2b e, prospeccao_salvar(jsonb_build_object('id', e.id, 'empresa', 'Da Pesquisa 2', 'telefone', '8133330200')) r where e.empresa = 'Da Pesquisa';
select t('mensagem e bairro continuam', mensagem = 'Oi! Posso te mandar?' and bairro = 'Candeias') from crm_prospeccao_b2b where empresa = 'Da Pesquisa 2';
select t('cadastro manual segue com o nome antigo', x->'eventos'->(jsonb_array_length(x->'eventos')-1)->>'texto' = 'Cadastro manual') from jsonb_array_elements(prospeccao_lista()) x where x->>'empresa' = 'Clínica Um';
-- abordar
create temp view emp as select * from crm_prospeccao_b2b;
select t('sem gancho não registra', r->>'codigo' = 'gancho') from emp, prospeccao_abordar(id, 'instagram') r where empresa = 'Clínica Um';
select t('canal que a empresa não tem é recusado', r->>'ok' = 'false') from emp, prospeccao_abordar(id, 'instagram', 'gancho com tamanho') r where empresa = 'Do Google';
select t('WhatsApp em telefone fixo é recusado', r->>'ok' = 'false') from emp, prospeccao_abordar(id, 'whatsapp_externo', 'gancho com tamanho') r where empresa = 'Do Google';
select t('ligação que não atendeu conta no teto', r->>'tipo' = 'tentativa' and r->>'usadas' = '1') from emp, prospeccao_abordar(id, 'telefone', 'gancho com tamanho', null, 'nao_atendeu') r where empresa = 'Do Google';
select t('e não muda a situação', status = 'novo') from emp where empresa = 'Do Google';
select t('primeira abordagem', r->>'tipo' = 'abordagem') from emp, prospeccao_abordar(id, 'instagram', 'Abriu a segunda unidade este mês') r where empresa = 'Clínica Um';
select t('um retorno', r->>'tipo' = 'retorno') from emp, prospeccao_abordar(id, 'telefone') r where empresa = 'Clínica Um';
select t('segundo retorno é recusado', r->>'codigo' = 'retorno') from emp, prospeccao_abordar(id, 'telefone') r where empresa = 'Clínica Um';
select t('resposta', r->>'ok' = 'true') from emp, prospeccao_anotar(id, 'resposta', 'Quer saber mais') r where empresa = 'Clínica Um';
-- convite
select t('convite com link', r->>'link' like '%raio-x-express/?c=%') from emp, prospeccao_convite(id) r where empresa = 'Clínica Um';
select t('convite não se repete', (select prospeccao_convite(id)->>'codigo') = (select codigo from public.raiox_express_convites limit 1)) from emp where empresa = 'Clínica Um';
-- teto
select prospeccao_salvar(jsonb_build_object('empresa', 'Lote ' || g, 'telefone', '8197777' || lpad(g::text, 4, '0'))) from generate_series(1, 14) g \g /dev/null
select prospeccao_abordar(id, 'telefone', 'gancho com tamanho') from emp where empresa like 'Lote %' \g /dev/null
select t('para em 15 no dia', (select count(*) from crm_prospeccao_eventos where tipo in ('abordagem','retorno','tentativa')) = 15);
select t('a 16ª é recusada', r->>'codigo' = 'teto') from emp, prospeccao_abordar(id, 'telefone', 'gancho com tamanho') r where empresa like 'Lote %' and status = 'novo' limit 1;
reset role; update crm_prospeccao_eventos set dia = dia - 1; set role authenticated;
select t('amanhã zera', prospeccao_placar()->>'usadas' = '0');
-- virou saída depois do cadastro
reset role; insert into wa_contatos (conta_id, telefone_chave, telefone, origem, optout) values ('00000000-0000-0000-0000-00000000000a', '558177770014', '5581977770014', 'whatsapp', true); set role authenticated;
select t('saiu depois do cadastro: abordagem recusada', r->>'codigo' = 'cruzamento') from emp, prospeccao_abordar(id, 'telefone', 'gancho com tamanho') r where empresa = 'Lote 14';
-- pediu para não ser contatada
select t('descarta para sempre', r->>'ok' = 'true') from emp, prospeccao_descartar(id, 'Pediu por telefone', true) r where empresa = 'Lote 1';
select t('entra na lista de não enviar da Lia', r->>'nivel' = 'bloqueado') from prospeccao_conferir('81977770001') r;
select t('não reabre', r->>'ok' = 'false') from emp, prospeccao_anotar(id, 'reabertura') r where empresa = 'Lote 1';
-- isolamento
reset role;
select t('não importa para a Lia quem está na prospecção', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem) values ('00000000-0000-0000-0000-00000000000a', '5581977770002', '558177770002', 'painel')$$) like '%está na prospecção%');
select t('quem escreve para o número entra normal', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem) values ('00000000-0000-0000-0000-00000000000a', '5581977770002', '558177770002', 'whatsapp')$$) is null);
select t('quem preenche o Raio-X entra normal', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem) values ('00000000-0000-0000-0000-00000000000a', '5581977770003', '558177770003', 'raio-x')$$) is null);
select t('o erro diz qual número e qual empresa', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem) values ('00000000-0000-0000-0000-00000000000a', '5581977770005', '558177770005', 'painel')$$) like 'O número com final 0005 (Lote 5) está na prospecção%');
select t('lead criado no Funil por quem está logado também é barrado', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem) values ('00000000-0000-0000-0000-00000000000a', '5581977770005', '558177770005', 'instagram')$$) like '%está na prospecção%');
select t('sessão pedida no site entra normal, mesmo com o painel aberto', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem, etiquetas) values ('00000000-0000-0000-0000-00000000000a', '5581977770006', '558177770006', 'site', '{site-sessao}')$$) is null);
select t('quem já tem cadastro de cliente entra normal', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem, perfil_id) values ('00000000-0000-0000-0000-00000000000a', '5581977770007', '558177770007', 'painel', '00000000-0000-0000-0000-0000000000c1')$$) is null);
select t('número que não está na prospecção entra normal', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem) values ('00000000-0000-0000-0000-00000000000a', '5581966660001', '558166660001', 'painel')$$) is null);
set t.uid = '';
select t('inscrição pública com origem instagram entra normal', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem) values ('00000000-0000-0000-0000-00000000000a', '5581977770008', '558177770008', 'instagram')$$) is null);
set t.uid = '00000000-0000-0000-0000-000000000001';
select t('outra conta não é afetada', erro($$insert into wa_contatos (conta_id, telefone, telefone_chave, origem) values ('00000000-0000-0000-0000-00000000000b', '5581977770004', '558177770004', 'painel')$$) is null);
set role authenticated;
select t('lista da tela traz cruzamento e histórico', jsonb_array_length(prospeccao_lista()) = 17 and prospeccao_lista()->0 ? 'cruzamento');
reset role;
drop view emp;
-- com -v instagram=1 confere também a mudança do limite e a aba Instagram (crm-instagram/)
\if :{?instagram}
\ir ../crm-instagram/teste-parte.sql
\endif
\ir desfazer.sql
select t('desfazer remove tudo', not exists (select 1 from pg_class where relname like 'crm_prospeccao%') and not exists (select 1 from pg_proc where proname like 'prospeccao%'));
\pset format unaligned
\pset tuples_only on
select case when ok then 'ok    ' else 'FALHOU' end || ' ' || teste from t_res order by n;
select count(*) filter (where ok) || ' de ' || count(*) || ' passaram' from t_res;
