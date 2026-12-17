-- Raio-X Empresarial · modo da rodada (Completo ou Express)
-- AINDA NÃO APLICADA. Só aplicar no projeto ressignificar-membros com o OK do Mauricio.
--
-- O que faz:
--   1. raiox_rodadas ganha a coluna "modo": 'completo' (padrão, como hoje) ou 'express'
--      (Pré-Sessão Estratégica, 12 perguntas). As rodadas que já existem ficam como 'completo'.
--   2. raiox_criar_rodada passa a aceitar p_modo, opcional. Quem chama só com p_perfil
--      (a página que está no ar hoje) continua funcionando igual e cria 'completo'.
--
-- As páginas raio-x.html e raio-x-gestao.html da branch claude/raio-x-4-ajustes funcionam
-- com ou sem esta migração: sem ela, a escolha do Express fica escondida na gestão.

alter table public.raiox_rodadas
  add column if not exists modo text not null default 'completo';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'raiox_rodadas_modo_chk') then
    alter table public.raiox_rodadas
      add constraint raiox_rodadas_modo_chk check (modo in ('completo', 'express'));
  end if;
end $$;

drop function if exists public.raiox_criar_rodada(uuid);

create or replace function public.raiox_criar_rodada(p_perfil uuid, p_modo text default 'completo')
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_id uuid; v_n int; v_emp uuid; v_modo text := coalesce(nullif(p_modo, ''), 'completo');
begin
  if not private.raiox_pode('criar') then raise exception 'Sem permissão para criar o Raio-X.'; end if;
  if v_modo not in ('completo', 'express') then raise exception 'Tipo de Raio-X inválido.'; end if;
  if not exists (select 1 from public.perfis where id = p_perfil and papel = 'cliente') then raise exception 'O Raio-X é só para perfis de cliente.'; end if;
  select coalesce(max(numero), 0) + 1 into v_n from public.raiox_rodadas where perfil_id = p_perfil;
  select empresa_id into v_emp from public.empresa_membros where perfil_id = p_perfil limit 1;
  insert into public.raiox_rodadas (perfil_id, empresa_id, numero, modo) values (p_perfil, v_emp, v_n, v_modo) returning id into v_id;
  insert into public.raiox_liberacoes (rodada_id) values (v_id);
  return v_id;
end $function$;

revoke all on function public.raiox_criar_rodada(uuid, text) from public, anon;
grant execute on function public.raiox_criar_rodada(uuid, text) to authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'crm_executor') then
    grant execute on function public.raiox_criar_rodada(uuid, text) to crm_executor;
  end if;
end $$;
