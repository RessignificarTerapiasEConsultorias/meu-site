create or replace function public.pessoas_grupos()
returns table(perfil_id uuid, terapeuta_id uuid, loja text)
language plpgsql stable security definer set search_path to '' as $f$
begin
  if private.meu_papel() is null or private.meu_papel()::text not in ('master','suporte') then
    raise exception 'Sem acesso.' using errcode = '42501';
  end if;
  return query
    select p.id, t.terapeuta_id,
      coalesce((select l.loja_nome from public.vendedores_loja l where l.perfil_id = p.id limit 1),
               (select e.nome from public.vendas v join public.empresas e on e.id = v.empresa_id where v.vendedor_id = p.id limit 1))
    from public.perfis p left join public.pacientes_terapeuta t on t.perfil_id = p.id
    where p.papel::text in ('paciente','vendedor');
end $f$;
revoke all on function public.pessoas_grupos() from public, anon;
grant execute on function public.pessoas_grupos() to authenticated;

-- o que existe no sistema ligado a esta pessoa (qualquer coluna uuid das tabelas do site)
create or replace function public.perfil_vinculos(p_perfil uuid)
returns jsonb language plpgsql security definer set search_path to '' as $f$
declare r record; n bigint; v jsonb := '[]'::jsonb;
begin
  for r in
    select s.nspname, c.relname, a.attname
      from pg_catalog.pg_attribute a join pg_catalog.pg_class c on c.oid = a.attrelid join pg_catalog.pg_namespace s on s.oid = c.relnamespace
     where s.nspname in ('public','private') and c.relkind in ('r','p') and not a.attisdropped and a.attnum > 0
       and a.atttypid = 'pg_catalog.uuid'::pg_catalog.regtype
       and not (c.relname = 'perfis' and a.attname = 'id')
       and c.relname not in ('preferencias','perfis_dados','agenda_assinaturas','chat_silenciados','servicos_contratados')
  loop
    execute pg_catalog.format('select count(*) from %I.%I where %I = $1', r.nspname, r.relname, r.attname) into n using p_perfil;
    if n > 0 then v := v || pg_catalog.jsonb_build_object('tabela', r.relname, 'coluna', r.attname, 'n', n); end if;
  end loop;
  return v;
end $f$;
revoke all on function public.perfil_vinculos(uuid) from public, anon, authenticated;
grant execute on function public.perfil_vinculos(uuid) to service_role;
