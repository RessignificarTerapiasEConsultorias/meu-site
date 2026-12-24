-- Desfaz a ETAPA 2 e volta para a etapa 1 (aba com as regras, Lia pausada). As regras ficam; as conversas do Instagram guardadas são perdidas.
begin;
drop function if exists public.instagram_lia(boolean), public.instagram_resolvido(uuid);
drop table if exists public.crm_ig_mensagens, public.crm_ig_conversas;
update public.crm_instagram set lia_ativa = false where lia_ativa;
alter table public.crm_instagram drop constraint crm_instagram_lia_so_com_tudo, add constraint crm_instagram_lia_pausada check (not lia_ativa),
  drop column ig_user_id, drop column ig_usuario, drop column conectado_em, drop column token_renovado_em, drop column conexao_erro;
-- o tipo 'instagram' fica na lista de gastos (os registros antigos continuam valendo no crédito)
create or replace function public.instagram_estado() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); c public.crm_instagram;
begin
  select * into c from public.crm_instagram where conta_id = v;
  return jsonb_build_object('regras', coalesce(c.regras, ''), 'lia_ativa', false, 'conectado', false, 'atualizado_em', c.atualizado_em);
end $$;

create or replace function public.instagram_regras_salvar(p_regras text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir();
begin
  if length(coalesce(p_regras, '')) > 12000 then return jsonb_build_object('ok', false, 'erro', 'As regras passaram de 12 mil caracteres. Encurte um pouco.'); end if;
  insert into public.crm_instagram (conta_id, regras, atualizado_por) values (v, nullif(btrim(p_regras), ''), auth.uid())
  on conflict (conta_id) do update set regras = excluded.regras, atualizado_em = now(), atualizado_por = excluded.atualizado_por;
  return jsonb_build_object('ok', true, 'lia_ativa', false);
end $$;
drop function if exists private.instagram_dono(uuid);
commit;
