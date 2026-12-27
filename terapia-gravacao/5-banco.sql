/* Pergunta do primeiro acesso: atende como psicólogo(a)? e para que vai usar? RASCUNHO: só com o OK do Mauricio, antes dos arquivos. */
begin;
alter table public.terapia_atuacao add column usos text[] not null default '{}'
  check (usos <@ array['atendimento','consultoria','reunioes','treinamento']);
create or replace function public.atuacao_ler() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('ok', auth.uid() is not null, 'psicologo', a.psicologo, 'usos', coalesce(to_jsonb(a.usos), '[]'::jsonb))
  from (select 1) x left join public.terapia_atuacao a on a.perfil_id = auth.uid()
$$;
create function public.atuacao_informar(p_psicologo boolean, p_usos text[]) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v text[];
begin
  if auth.uid() is null or p_psicologo is null then return jsonb_build_object('ok', false); end if;
  select array_agg(distinct x) into v from unnest(p_usos) x where x in ('atendimento','consultoria','reunioes','treinamento');
  if v is null then return jsonb_build_object('ok', false, 'motivo', 'usos'); end if;
  insert into public.terapia_atuacao (perfil_id, psicologo, usos) values (auth.uid(), p_psicologo, v)
    on conflict (perfil_id) do update set psicologo = excluded.psicologo, usos = excluded.usos, atualizado_em = now();
  return jsonb_build_object('ok', true, 'psicologo', p_psicologo, 'usos', to_jsonb(v));
end $$;
revoke all on function public.atuacao_informar(boolean, text[]) from public, anon;
grant execute on function public.atuacao_informar(boolean, text[]) to authenticated;
commit;
