-- Raio-X Empresarial · contexto e versão da rodada (refino de 18/12/2026)
-- PRÉVIA: ainda NÃO aplicada no banco. Aplicar só com o OK do Mauricio, ANTES de publicar as páginas novas.
-- (As páginas novas também funcionam sem esta migração: sem as colunas, contam como hoje.)
--
-- O que faz:
--   1. raiox_rodadas ganha duas colunas:
--      - contexto: 'cliente' (consultoria ativa, padrão) ou 'captacao' (lead que vai para a Sessão Estratégica).
--        Decide o fechamento do resultado: o lead leva o resumo para a Sessão Estratégica pelo WhatsApp;
--        o cliente ativo revisa no encontro de acompanhamento, sem oferta.
--      - versao: versão do questionário. As rodadas que já existem ficam com 1; as novas nascem com 2
--        (Express com 2 perguntas-chave por pilar). O cálculo de cada pilar usa só as perguntas respondidas
--        na própria rodada, então rodadas antigas continuam abrindo e calculando igual.
--   2. raiox_criar_rodada aceita p_contexto (opcional). Sem ele: Express vira 'captacao' e Completo vira 'cliente'.
--      Quem chama só com p_perfil, ou com p_perfil e p_modo (a página que está no ar hoje), continua funcionando.
--      Rodada de captação já nasce com o resultado liberado (o lead vê o diagnóstico assim que envia);
--      o Mauricio pode desligar na gestão.
--
-- Nada é apagado: nenhuma rodada, resposta, resultado, liberação ou login muda.

begin;

alter table public.raiox_rodadas
  add column if not exists contexto text not null default 'cliente',
  add column if not exists versao smallint not null default 1;

-- as rodadas que já existem ficaram com versao = 1 (acima); daqui para frente, o padrão é 2
alter table public.raiox_rodadas alter column versao set default 2;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'raiox_rodadas_contexto_chk') then
    alter table public.raiox_rodadas
      add constraint raiox_rodadas_contexto_chk check (contexto in ('cliente', 'captacao'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'raiox_rodadas_versao_chk') then
    alter table public.raiox_rodadas
      add constraint raiox_rodadas_versao_chk check (versao between 1 and 20);
  end if;
end $$;

drop function if exists public.raiox_criar_rodada(uuid, text);

create or replace function public.raiox_criar_rodada(p_perfil uuid, p_modo text default 'completo', p_contexto text default null)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_id uuid; v_n int; v_emp uuid; v_modo text := coalesce(nullif(p_modo, ''), 'completo'); v_ctx text;
begin
  if not private.raiox_pode('criar') then raise exception 'Sem permissão para criar o Raio-X.'; end if;
  if v_modo not in ('completo', 'express') then raise exception 'Tipo de Raio-X inválido.'; end if;
  v_ctx := coalesce(nullif(p_contexto, ''), case when v_modo = 'express' then 'captacao' else 'cliente' end);
  if v_ctx not in ('cliente', 'captacao') then raise exception 'Contexto do Raio-X inválido.'; end if;
  if not exists (select 1 from public.perfis where id = p_perfil and papel = 'cliente') then raise exception 'O Raio-X é só para perfis de cliente.'; end if;
  select coalesce(max(numero), 0) + 1 into v_n from public.raiox_rodadas where perfil_id = p_perfil;
  select empresa_id into v_emp from public.empresa_membros where perfil_id = p_perfil limit 1;
  insert into public.raiox_rodadas (perfil_id, empresa_id, numero, modo, contexto, versao)
    values (p_perfil, v_emp, v_n, v_modo, v_ctx, 2) returning id into v_id;
  insert into public.raiox_liberacoes (rodada_id, pode_ver_resultado) values (v_id, v_ctx = 'captacao');
  return v_id;
end $function$;

revoke all on function public.raiox_criar_rodada(uuid, text, text) from public, anon;
grant execute on function public.raiox_criar_rodada(uuid, text, text) to authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'crm_executor') then
    grant execute on function public.raiox_criar_rodada(uuid, text, text) to crm_executor;
  end if;
end $$;

commit;
