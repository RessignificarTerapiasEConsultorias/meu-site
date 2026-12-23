-- CRM · Conectar WhatsApp pelo Meta (Embedded Signup)
-- RASCUNHO: NÃO FOI APLICADO NO BANCO. Aplicar antes de publicar a versão nova da função "whatsapp".
--
-- O que faz:
--   1. Colunas novas em wa_config para saber como a conta foi ligada (manual ou pelo Meta), a situação da conexão
--      e o que o Meta avisou sobre a conta do WhatsApp (desconectada, banida, restrita).
--   2. Um número do WhatsApp só pode estar em uma conta do CRM (índice único). Hoje não há número repetido.
--   3. As colunas novas, e também o ID do número, o ID da conta do WhatsApp, o ID do app e o número de exibição,
--      passam a ser gravadas só pelo servidor. Hoje o dono de uma conta consegue trocar esses IDs direto pelo banco,
--      sem passar pela conferência "este número já está em outra conta". A tela do CRM nunca grava esses campos direto
--      (usa a função do servidor), então nada muda para quem usa.
--
-- O que NÃO faz: não liga o botão "Conectar WhatsApp". O botão só aparece quando existir a linha
--   config_publica('meta_embedded_config_id'), criada à mão depois que o Meta aprovar (ver o fim deste arquivo).
--
-- Como desfazer (nesta ordem):
--   begin;
--   -- 1) voltar a função private.wa_config_protege() para a versão anterior (guardar a definição atual antes de aplicar:
--   --    select pg_get_functiondef('private.wa_config_protege()'::regprocedure);)
--   drop index if exists public.wa_config_um_numero_por_conta;
--   drop index if exists public.wa_config_waba;
--   alter table public.wa_config
--     drop column if exists conexao_tipo, drop column if exists conexao_em, drop column if exists conexao_por,
--     drop column if exists conexao_situacao, drop column if exists conexao_msg, drop column if exists meta_business_id,
--     drop column if exists meta_codigo_hash, drop column if exists meta_situacao, drop column if exists meta_situacao_em,
--     drop column if exists meta_situacao_msg, drop column if exists meta_evento, drop column if exists meta_evento_em;
--   delete from public.config_publica where chave in ('meta_embedded_config_id', 'meta_app_id');
--   commit;

begin;

alter table public.wa_config
  add column if not exists conexao_tipo      text not null default 'manual',   -- 'manual' (token colado) ou 'meta' (Conectar WhatsApp)
  add column if not exists conexao_em        timestamptz,                      -- quando foi ligada pelo Meta
  add column if not exists conexao_por       uuid,                             -- quem ligou
  add column if not exists conexao_situacao  text,                             -- 'conectando', 'ok' ou 'pendente' (falta algum passo)
  add column if not exists conexao_msg       text,                             -- o que falta, em português
  add column if not exists meta_business_id  text,                             -- portfólio empresarial do cliente no Meta
  add column if not exists meta_codigo_hash  text,                             -- impressão digital do último código trocado (para repetir o pedido sem trocar de novo)
  add column if not exists meta_situacao     text,                             -- o que o Meta avisou: 'ok', 'desconectada', 'banida', 'banimento_agendado', 'restrita', 'violacao'
  add column if not exists meta_situacao_em  timestamptz,
  add column if not exists meta_situacao_msg text,
  add column if not exists meta_evento       text,                             -- último aviso account_update recebido
  add column if not exists meta_evento_em    timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'wa_config_conexao_tipo_ck') then
    alter table public.wa_config add constraint wa_config_conexao_tipo_ck check (conexao_tipo in ('manual', 'meta'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'wa_config_conexao_situacao_ck') then
    alter table public.wa_config add constraint wa_config_conexao_situacao_ck check (conexao_situacao is null or conexao_situacao in ('conectando', 'ok', 'pendente'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'wa_config_meta_situacao_ck') then
    alter table public.wa_config add constraint wa_config_meta_situacao_ck
      check (meta_situacao is null or meta_situacao in ('ok', 'desconectada', 'banida', 'banimento_agendado', 'restrita', 'violacao'));
  end if;
end $$;

-- um número do WhatsApp em uma conta do CRM só (conferido em 23/12/2026: nenhum número repetido)
create unique index if not exists wa_config_um_numero_por_conta on public.wa_config (phone_number_id) where phone_number_id is not null;
-- os avisos de template e de conta chegam pelo endereço geral do app e são encaminhados pela conta do WhatsApp
create index if not exists wa_config_waba on public.wa_config (waba_id) where waba_id is not null;

-- Mesma função de hoje, com os campos novos e os IDs do Meta protegidos (linhas marcadas com "novo").
create or replace function private.wa_config_protege()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') <> 'service_role' then
    new.verify_token := old.verify_token;
    new.token_configurado := old.token_configurado;
    new.segredo_app_configurado := old.segredo_app_configurado;
    new.ultimo_teste_em := old.ultimo_teste_em;
    new.ultimo_teste_ok := old.ultimo_teste_ok;
    new.ultimo_teste_msg := old.ultimo_teste_msg;
    new.templates_sync_em := old.templates_sync_em;
    new.templates_sync_ok := old.templates_sync_ok;
    new.templates_sync_msg := old.templates_sync_msg;
    new.templates_sync_ok_em := old.templates_sync_ok_em;
    new.templates_sync_rodando_desde := old.templates_sync_rodando_desde;
    new.ultimo_aviso_template_em := old.ultimo_aviso_template_em;
    new.disparo_rodando_desde := old.disparo_rodando_desde;
    -- novo: os IDs do Meta só mudam pela função do servidor (que confere se o número já está em outra conta)
    new.phone_number_id := old.phone_number_id;
    new.waba_id := old.waba_id;
    new.app_id := old.app_id;
    new.numero_exibicao := old.numero_exibicao;
    -- novo: situação da conexão pelo Meta
    new.conexao_tipo := old.conexao_tipo;
    new.conexao_em := old.conexao_em;
    new.conexao_por := old.conexao_por;
    new.conexao_situacao := old.conexao_situacao;
    new.conexao_msg := old.conexao_msg;
    new.meta_business_id := old.meta_business_id;
    new.meta_codigo_hash := old.meta_codigo_hash;
    new.meta_situacao := old.meta_situacao;
    new.meta_situacao_em := old.meta_situacao_em;
    new.meta_situacao_msg := old.meta_situacao_msg;
    new.meta_evento := old.meta_evento;
    new.meta_evento_em := old.meta_evento_em;
    if coalesce(current_setting('wa.config_interno', true), '') <> '1' then
      new.automacoes_pausadas := old.automacoes_pausadas;
      new.automacoes_pausadas_em := old.automacoes_pausadas_em;
      new.automacoes_pausadas_por := old.automacoes_pausadas_por;
    end if;
  end if;
  new.atualizado_em := now();
  return new;
end $function$;

commit;

-- ============================================================================================================
-- PARA LIGAR O BOTÃO (só depois de o Meta aprovar o acesso avançado e de a função nova estar publicada).
-- Não faz parte da migração: rodar à mão, trocando o valor pelo ID da configuração criada em
-- developers.facebook.com > app CRM Ressignificar > Login do Facebook para Empresas > Configurações.
--
--   insert into public.config_publica (chave, valor) values ('meta_embedded_config_id', 'ID_DA_CONFIGURACAO')
--   on conflict (chave) do update set valor = excluded.valor;
--
-- Para desligar o botão na hora, sem publicar nada:
--   delete from public.config_publica where chave = 'meta_embedded_config_id';
-- ============================================================================================================
