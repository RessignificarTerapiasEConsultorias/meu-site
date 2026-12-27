begin;
drop function public.atuacao_informar(boolean, text[]);
create or replace function public.atuacao_ler() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('ok', auth.uid() is not null, 'psicologo', (select a.psicologo from public.terapia_atuacao a where a.perfil_id = auth.uid()))
$$;
alter table public.terapia_atuacao drop column usos;
commit;
