-- CRM · Instagram, ETAPA 1 (aprovada pelo dono em 24/12/2026). Depende da Prospecção (crm-prospeccao/migracao.sql e 2-mensagem.sql).
-- 1) O limite do dia passa a contar EMPRESAS, não tentativas. 2) Lugar das regras da Lia no Instagram, sempre pausada.
-- Desfazer: crm-instagram/1-aba-desfazer.sql
begin;

-- ---------- 1. quinze empresas por dia: a mesma empresa conta uma vez só no dia, atendendo ou não ----------
create or replace function private.prospeccao_usadas(p_conta uuid) returns integer language sql stable security definer set search_path to '' as $$
  select count(distinct empresa_id)::integer from public.crm_prospeccao_eventos where conta_id = p_conta and dia = private.prospeccao_hoje() and tipo in ('abordagem','retorno','tentativa')
$$;

create or replace function public.prospeccao_abordar(p_id uuid, p_canal text, p_gancho text default null, p_texto text default null, p_resultado text default 'feita', p_proximo date default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); e public.crm_prospeccao_b2b; x jsonb; v_usadas integer; v_tipo text; v_gancho text; v_retornos integer;
begin
  if p_canal is null or p_canal not in ('instagram','telefone','whatsapp_externo') then return jsonb_build_object('ok', false, 'erro', 'Escolha o canal usado.'); end if;
  perform pg_advisory_xact_lock(hashtext('prospeccao:' || v::text));      -- duas abas abertas não passam do teto
  select * into e from public.crm_prospeccao_b2b where id = p_id and conta_id = v for update;
  if e.id is null then return jsonb_build_object('ok', false, 'erro', 'Empresa não encontrada.'); end if;
  if e.nao_contatar or e.status = 'descartado' then return jsonb_build_object('ok', false, 'codigo', 'descartada', 'erro', 'Esta empresa está descartada e não pode ser abordada.'); end if;
  if e.status = 'promovido' then return jsonb_build_object('ok', false, 'erro', 'Esta empresa já está no CRM. Continue pela conversa.'); end if;
  if e.status = 'respondeu' then return jsonb_build_object('ok', false, 'erro', 'Esta empresa já respondeu: continue a conversa e anote a resposta. Não conta como abordagem.'); end if;
  if (p_canal = 'instagram' and e.instagram is null) or (p_canal = 'telefone' and e.telefone is null) or (p_canal = 'whatsapp_externo' and coalesce(e.telefone_tipo, '') <> 'celular') then
    return jsonb_build_object('ok', false, 'erro', 'Este canal não está cadastrado para esta empresa.');
  end if;
  -- confere de novo: a pessoa pode ter saído da lista ou virado cliente depois do cadastro
  x := private.prospeccao_cruzar(v, e.telefone_chave, e.instagram, e.google_place_id, e.id);
  if x ->> 'acao' = 'bloqueia' then return jsonb_build_object('ok', false, 'codigo', 'cruzamento', 'erro', x ->> 'motivo', 'cruzamento', x); end if;
  v_gancho := coalesce(nullif(btrim(p_gancho), ''), e.gancho);
  if length(coalesce(v_gancho, '')) < 10 then return jsonb_build_object('ok', false, 'codigo', 'gancho', 'erro', 'Escreva o gancho: por que esta empresa, em uma frase.'); end if;
  if p_resultado = 'nao_atendeu' then
    if p_canal <> 'telefone' then return jsonb_build_object('ok', false, 'erro', '"Não atendeu" vale só para ligação.'); end if;
    v_tipo := 'tentativa';
  elsif e.status = 'novo' then v_tipo := 'abordagem';
  else
    select count(*) into v_retornos from public.crm_prospeccao_eventos where empresa_id = e.id and tipo = 'retorno';
    if v_retornos >= 1 then return jsonb_build_object('ok', false, 'codigo', 'retorno', 'erro', 'Esta empresa já recebeu a abordagem e um retorno. Espere ela responder ou descarte.'); end if;
    v_tipo := 'retorno';
  end if;
  v_usadas := private.prospeccao_usadas(v);
  -- empresa que já contou hoje pode ser tentada de novo sem gastar outra vaga
  if not exists (select 1 from public.crm_prospeccao_eventos where empresa_id = e.id and dia = private.prospeccao_hoje() and tipo in ('abordagem','retorno','tentativa'))
     and v_usadas >= private.prospeccao_teto() then
    return jsonb_build_object('ok', false, 'codigo', 'teto', 'erro', 'As ' || private.prospeccao_teto() || ' empresas de hoje já foram abordadas. Volte amanhã.', 'usadas', v_usadas, 'teto', private.prospeccao_teto());
  end if;
  insert into public.crm_prospeccao_eventos (conta_id, empresa_id, tipo, canal, texto, autor) values (v, e.id, v_tipo, p_canal, nullif(left(btrim(p_texto), 600), ''), auth.uid());
  update public.crm_prospeccao_b2b set gancho = v_gancho, status = case when v_tipo = 'tentativa' then status else 'abordado' end,
         proximo_passo = case when v_tipo = 'retorno' then 'Esperar resposta' when v_tipo = 'tentativa' then 'Tentar de novo' else 'Fazer o único retorno' end,
         proximo_em = case when v_tipo = 'retorno' then null else coalesce(p_proximo, private.prospeccao_hoje() + case when v_tipo = 'tentativa' then 1 else 3 end) end, atualizado_em = now() where id = e.id;
  return jsonb_build_object('ok', true, 'tipo', v_tipo, 'usadas', private.prospeccao_usadas(v), 'teto', private.prospeccao_teto());
end $$;

-- ---------- 2. Lia no Instagram: só o lugar das regras, sem nenhum caminho para ligar ----------
create table public.crm_instagram (
  conta_id uuid primary key references public.crm_contas(id) on delete cascade,
  regras text check (length(regras) <= 12000),            -- escritas pelo dono; separadas das regras do WhatsApp
  -- pausada por construção: ligar exige a etapa 2 (2-respostas.sql), que só entra com outro OK do dono
  lia_ativa boolean not null default false constraint crm_instagram_lia_pausada check (not lia_ativa),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
alter table public.crm_instagram enable row level security;
create policy "instagram: ver" on public.crm_instagram for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
revoke all on public.crm_instagram from anon, authenticated;
grant select on public.crm_instagram to authenticated;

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
revoke all on function public.instagram_estado(), public.instagram_regras_salvar(text) from public, anon;
grant execute on function public.instagram_estado(), public.instagram_regras_salvar(text) to authenticated;
commit;
