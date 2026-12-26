/* Mapas já feitos na ficha do cliente e autorização que vale para as próximas gravações. */
begin;
alter table public.testes_resultados add column resposta_id uuid;   /* de qual resposta veio, quando foi puxado */
create unique index testes_resultados_puxado on public.testes_resultados (perfil_id, resposta_id) where resposta_id is not null;

/* mesma conversão de private.terapia_teste_concluido() (que segue igual): mudou lá, mude aqui */
create function private.mapa_converter(tab text, r jsonb) returns jsonb language plpgsql stable set search_path to '' as $$
declare v_nome text; v_pont numeric; v_dims jsonb := '[]'::jsonb; v_menor boolean := false; v_obs text; d jsonb;
  ROT constant jsonb := '{"D":"Dominância (D)","I":"Influência (I)","S":"Estabilidade (S)","C":"Conformidade (C)",
    "sono":"Sono","corpo":"Corpo","mente":"Mente","rotina":"Rotina","recursos":"Recursos","intensidade":"Intensidade",
    "cobranca":"Cobrança","controle":"Controle","explosao":"Explosão","distancia":"Distância","esgotamento":"Esgotamento",
    "telas":"Telas","emocoes":"Emoções","aprendizagem":"Aprendizagem"}';
begin
  d := coalesce(case when tab = 'familia' then r->'notas' else r->'dados' end, '{}'::jsonb);
  if tab = 'travas' then v_nome := 'Teste de Travas Mentais'; v_menor := true; v_pont := private.num_ou_nulo(d->>'geral');
  elsif tab = 'tracos' then v_nome := 'Teste de Traços de Caráter';
  elsif tab = 'mpcc' then v_nome := 'MPCC · Perfil Comportamental'; v_pont := private.num_ou_nulo(d->'geral'->>'media');
  elsif tab = 'disc' then
    v_nome := 'Análise Comportamental DISC';
    select coalesce(jsonb_agg(jsonb_build_object('nome', ROT->>k, 'nota', private.num_ou_nulo(d->'natural'->>k)) order by o), '[]') into v_dims
      from unnest(array['D','I','S','C']) with ordinality u(k, o) where d->'natural' ? k;
    v_obs := nullif('Estilo: ' || coalesce(d->>'estilo', ''), 'Estilo: ');
  elsif tab = 'ansiedade' then
    v_nome := 'Teste de Ansiedade'; v_menor := true; v_pont := private.num_ou_nulo(d->>'geral');
    select coalesce(jsonb_agg(jsonb_build_object('nome', coalesce(ROT->>e.key, initcap(e.key)), 'nota', private.num_ou_nulo(e.value #>> '{}'))), '[]') into v_dims
      from jsonb_each(case when jsonb_typeof(d->'areas') = 'object' then d->'areas' else '{}'::jsonb end) e;
    if d ? 'gad_total' then v_obs := 'GAD-7: ' || (d->>'gad_total') || coalesce(' (' || (d->>'gad_classe') || ')', ''); end if;
  elsif tab = 'familia' then
    v_nome := 'Raízes em Família'; v_menor := true; v_pont := private.num_ou_nulo(d->>'indice_adulto');
    select coalesce(jsonb_agg(x), '[]') into v_dims from (
      select jsonb_build_object('nome', 'Trava · ' || coalesce(ROT->>e.key, initcap(e.key)), 'nota', private.num_ou_nulo(e.value #>> '{}')) x
        from jsonb_each(case when jsonb_typeof(d->'travas') = 'object' then d->'travas' else '{}'::jsonb end) e
      union all
      select jsonb_build_object('nome', 'Filho · ' || coalesce(ROT->>e.key, initcap(e.key)), 'nota', private.num_ou_nulo(e.value #>> '{}'))
        from jsonb_each(case when jsonb_typeof(d->'areas') = 'object' then d->'areas' else '{}'::jsonb end) e) z;
    v_obs := nullif(concat_ws(' · ', 'Índice do filho: ' || (d->>'indice_filho'), 'Conexão: ' || (d->>'conexao')), '');
  elsif tab = 'profissional' then
    v_nome := 'Mapa Profissional'; v_menor := true; v_pont := private.num_ou_nulo(d->>'energia_geral');
    v_obs := nullif('Interesses mais altos: ' || coalesce((select string_agg(x->>'nome', ', ') from jsonb_array_elements(case when jsonb_typeof(d->'top3') = 'array' then d->'top3' else '[]'::jsonb end) x where jsonb_typeof(x) = 'object'), ''), 'Interesses mais altos: ');
  elsif tab in ('vida','procrastinacao','autoestima','dinheiro') then
    v_nome := case tab when 'vida' then 'Mapa da Vida' when 'procrastinacao' then 'Mapa da Procrastinação' when 'autoestima' then 'Mapa da Autoestima' else 'Mapa do Dinheiro' end;
    v_menor := true; v_pont := private.num_ou_nulo(d->>'geral');
    if d ? 'impacto' then v_obs := 'Impacto na vida hoje: ' || (d->>'impacto') || ' de 10'; end if;
  else return null; end if;
  if tab not in ('disc','ansiedade','familia') then   /* os que guardam uma lista de { nome, nota } */
    select coalesce(jsonb_agg(jsonb_build_object('nome', x->>'nome', 'nota', private.num_ou_nulo(x->>(case tab when 'mpcc' then 'media' else 'nota' end)))), '[]') into v_dims
      from (select case tab when 'travas' then d->'travas' when 'tracos' then d->'tracos' when 'mpcc' then d->'dimensoes' when 'profissional' then d->'energia' else d->'areas' end l) y,
        jsonb_array_elements(case when jsonb_typeof(y.l) = 'array' then y.l else '[]'::jsonb end) x where jsonb_typeof(x) = 'object';
  end if;
  return jsonb_build_object('nome', v_nome, 'menor', v_menor, 'pont', v_pont, 'dims', v_dims, 'obs', v_obs);
end $$;

/* os mapas que as pessoas já fizeram com quem está logado; "dele" = mesmo e-mail do cliente */
create function public.mapas_feitos(p_perfil uuid) returns table (mapa text, id uuid, nome text, em timestamptz, dele boolean, ja boolean)
language plpgsql stable security definer set search_path to '' as $$
declare t text; v_email text;
begin
  if auth.uid() is null or not private.cuida_de(p_perfil) then return; end if;
  select nullif(lower(btrim(p.email)), '') into v_email from public.perfis p where p.id = p_perfil;
  foreach t in array array['travas','tracos','mpcc','disc','ansiedade','familia','vida','procrastinacao','profissional','autoestima','dinheiro'] loop
    return query execute format('select %L::text, r.id, coalesce(nullif(btrim(r.nome), ''''), ''Sem nome'')::text, r.criado_em,
        coalesce(lower(btrim(r.%I->>''email'')) = $2, false), exists (select 1 from public.testes_resultados x where x.perfil_id = $3 and x.resposta_id = r.id)
      from public.%I r where r.terapeuta_id = $1 order by r.criado_em desc limit 300', t, case when t = 'familia' then 'cadastro' else 'dados' end, t || '_respostas')
      using auth.uid(), v_email, p_perfil;
  end loop;
end $$;

/* copia o resultado para a ficha. Nasce fechado: o cliente só vê se quem atende liberar */
create function public.mapa_puxar(p_perfil uuid, p_mapa text, p_resposta uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare r jsonb; m jsonb; v_id uuid;
begin
  if auth.uid() is null or not private.cuida_de(p_perfil) then return jsonb_build_object('ok', false, 'motivo', 'cliente'); end if;
  if p_mapa is null or p_mapa <> all (array['travas','tracos','mpcc','disc','ansiedade','familia','vida','procrastinacao','profissional','autoestima','dinheiro']) then return jsonb_build_object('ok', false, 'motivo', 'mapa'); end if;
  execute format('select to_jsonb(x) from public.%I x where x.id = $1 and x.terapeuta_id = $2', p_mapa || '_respostas') into r using p_resposta, auth.uid();
  if r is null then return jsonb_build_object('ok', false, 'motivo', 'resposta'); end if;
  m := private.mapa_converter(p_mapa, r);
  insert into public.testes_resultados (perfil_id, teste, data, pontuacao, menor_melhor, dimensoes, observacao, visivel_cliente, resposta_id)
    values (p_perfil, m->>'nome', ((r->>'criado_em')::timestamptz at time zone 'America/Sao_Paulo')::date, (m->>'pont')::numeric, (m->>'menor')::boolean, m->'dims', m->>'obs', false, p_resposta)
    on conflict do nothing returning id into v_id;
  return jsonb_build_object('ok', true, 'novo', v_id is not null);
end $$;

/* quem deste cliente já autorizou também as próximas gravações: vale a gravação mais recente */
create function public.gravacao_autorizados(p_sessao uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce((select (select jsonb_agg(x) from jsonb_array_elements(g.autorizacoes) x where x->>'proximas' = 'true')
    from public.terapia_gravacoes g join public.terapia_sessoes s on s.id = g.sessao_id
    where private.cuida_da_sessao(p_sessao) and g.dono_id = auth.uid() and s.perfil_id = (select a.perfil_id from public.terapia_sessoes a where a.id = p_sessao)
    order by g.criado_em desc limit 1), '[]'::jsonb)
$$;
/* a pessoa parou a gravação: na próxima, pede de novo */
create function public.gravacao_desautorizar(p_sessao uuid) returns void language sql security definer set search_path to '' as $$
  update public.terapia_gravacoes g set autorizacoes = (select coalesce(jsonb_agg(x - 'proximas'), '[]'::jsonb) from jsonb_array_elements(g.autorizacoes) x)
  from public.terapia_sessoes s where s.id = g.sessao_id and private.cuida_da_sessao(p_sessao) and g.dono_id = auth.uid()
    and s.perfil_id = (select a.perfil_id from public.terapia_sessoes a where a.id = p_sessao)
$$;
revoke all on function private.mapa_converter(text,jsonb), public.mapas_feitos(uuid), public.mapa_puxar(uuid,text,uuid), public.gravacao_autorizados(uuid), public.gravacao_desautorizar(uuid) from public, anon;
grant execute on function public.mapas_feitos(uuid), public.mapa_puxar(uuid,text,uuid), public.gravacao_autorizados(uuid), public.gravacao_desautorizar(uuid) to authenticated;
commit;
