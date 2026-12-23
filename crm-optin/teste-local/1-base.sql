-- Base mínima para testar as Fases 1 e 2 em Postgres local e vazio. Nunca rodar em produção.
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create schema private; create schema auth; create schema net;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
create table private.chamadas (corpo jsonb);
create function net.http_post(url text, body jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 1000) returns bigint language sql as $$ insert into private.chamadas values (body); select 1::bigint $$;
create table public.crm_contas (id uuid primary key default gen_random_uuid(), nome text, principal boolean default false, ativa boolean default true);
create table public.crm_inscricao_paginas (id uuid primary key default gen_random_uuid(), nome text, slug text, etiquetas text[] default '{}', boas_vindas_texto text);
create table public.crm_inscricoes (id uuid primary key default gen_random_uuid(), pagina_id uuid, nome text, email text, origem text, aceite_texto text, aceite_versao text, confirmou_em timestamptz, confirmada_em timestamptz, atualizado_em timestamptz, liberada_em timestamptz, liberada_por uuid, contato_id uuid, status text default 'aguardando_confirmacao');
create table public.perfis (id uuid primary key default gen_random_uuid(), telefone text);
create table public.wa_contatos (id uuid primary key default gen_random_uuid(), conta_id uuid not null references crm_contas(id), telefone text, telefone_chave text, nome text, origem text, origem_info jsonb,
  perfil_id uuid, email text, optin boolean not null default false, optin_em timestamptz, optout boolean not null default false, optout_em timestamptz, robo_pausado_ate timestamptz, precisa_humano boolean default false,
  ultima_entrada_em timestamptz, etiquetas text[] not null default '{}', criado_em timestamptz default now(),
  optin_prova_id uuid, constraint wa_contatos_optin_prova_id_fkey foreign key (optin_prova_id) references crm_inscricoes(id) on delete set null);
create table public.wa_disparos (id uuid primary key default gen_random_uuid(), conta_id uuid, nome text, template_nome text, categoria text, status text default 'enviando', idioma text, filtro_etiqueta text, criado_em timestamptz default now());
create table public.wa_disparo_itens (id uuid primary key default gen_random_uuid(), conta_id uuid, disparo_id uuid, contato_id uuid, status text default 'pendente', erro text, reservado_em timestamptz, wamid text, enviado_em timestamptz);
create table public.wa_mensagens (id uuid primary key default gen_random_uuid(), conta_id uuid, contato_id uuid references wa_contatos(id), direcao text, tipo text, texto text, template_nome text, origem text, disparo_id uuid, wamid text, status text, erro text, cobravel boolean, automatica boolean default false, criado_em timestamptz not null default now());
create table public.wa_templates (id uuid default gen_random_uuid(), conta_id uuid, nome text, categoria text, status text, atualizado_em timestamptz, idioma text default 'pt_BR', qtd_variaveis int default 0, cabecalho_tipo text, removido_no_meta boolean default false);
create table public.wa_config (conta_id uuid, automacoes_pausadas boolean, disparo_hora_inicio int default 0, disparo_hora_fim int default 24, marketing_dias_entre_envios int default 0, limite_diario int default 250, preco_marketing numeric, preco_utilidade numeric);
create table public.site_leads (id uuid primary key default gen_random_uuid(), conta_id uuid, contato_id uuid references wa_contatos(id), origem text, aceite_texto text not null, status text default 'novo', criado_em timestamptz not null default now());
create table public.jogo_leads (codigo text primary key, conta_id uuid, contato_id uuid references wa_contatos(id), origem text, criado_em timestamptz not null default now());
create table public.raiox_express_convites (id uuid primary key default gen_random_uuid(), codigo text);
create table public.raiox_express (id uuid primary key default gen_random_uuid(), convite_id uuid, conta_id uuid, contato_id uuid references wa_contatos(id), criado_em timestamptz not null default now());
create table public.wa_log (id bigserial primary key, tipo text, dados jsonb, criado_em timestamptz default now());
create table public.wa_contato_eventos (contato_id uuid, tipo text, descricao text, dados jsonb, autor uuid);
create table public.wa_segredos (chave text, valor text, conta_id uuid);
create table public.wa_agenda (id bigserial primary key, conta_id uuid, contato_id uuid, inicio timestamptz, status text);
create table public.wa_etiqueta_entradas (conta_id uuid, contato_id uuid, etiqueta text, em timestamptz default now(), removida_em timestamptz);
create table public.wa_alerta_destinos (id uuid primary key default gen_random_uuid(), conta_id uuid, contato_id uuid, ativo boolean default true, criado_em timestamptz default now());
create table public.wa_alertas (conta_id uuid, tipo text, contato_id uuid, texto text, prioridade int, chave text);
create table public.contratos (id uuid primary key default gen_random_uuid(), perfil_id uuid, ativo boolean default true, data_inicio date);
create table public.cobrancas (id uuid primary key default gen_random_uuid(), perfil_id uuid, contrato_id uuid, vencimento date, pago_em date);
create table public.crm_ia_config (conta_id uuid, ativo boolean, auto_ativo boolean);
create table public.crm_bob_config (conta_id uuid, ativo boolean);
create table private.wa_cobranca_envios (contato_id uuid, criado_em timestamptz);
create table private.a7_msgs (mensagem_id uuid);
create table public.bloq (telefone_chave text);
create function private.crm_conta_principal() returns uuid language sql stable security definer set search_path to '' as $$ select id from public.crm_contas where principal $$;
create function private.crm_conta_contexto() returns uuid language sql stable security definer set search_path to '' as $$ select id from public.crm_contas where principal $$;
create function private.crm_conta_fixar(p uuid) returns void language sql as $$ select $$;
create function private.crm_minhas_contas() returns uuid[] language sql stable as $$ select array(select id from public.crm_contas where id::text = current_setting('t.conta', true)) $$;
create function private.crm_membro_algum() returns boolean language sql stable as $$ select true $$;
create function private.wa_bloqueio_nome(p text) returns text language sql stable as $$ select 'Lista teste' from public.bloq b where b.telefone_chave = p limit 1 $$;
create function private.wa_pausa_eterna(p timestamptz) returns boolean language sql immutable as $$ select coalesce(p > '2090-01-01', false) $$;
create function private.wa_recebeu_marketing(p uuid, d int) returns boolean language sql stable as $$ select false $$;
create function private.crm_email_valido(p text) returns boolean language sql immutable as $$ select p like '%@%' $$;
create function private.wa_cuidado_mensagem(p uuid) returns boolean language sql stable as $$ select false $$;
create function private.wa_fone_chave(t text) returns text language sql immutable as $$ select case when t ~ '^55[1-9][1-9]9[0-9]{8}$' then left(t, 4) || right(t, 8) else t end $$;
create function private.crm_celular_br(p text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '^0+', '');
begin
  if length(d) in (10, 11) then d := '55' || d; end if;
  if d ~ '^55[1-9][1-9]9[0-9]{8}$' then return d; end if;
  if d ~ '^55[1-9][1-9][6-9][0-9]{7}$' then return left(d, 4) || '9' || right(d, 8); end if;
  return null;
end $$;
