-- Volta ao que está no ar: limite por tentativa e sem a parte do Instagram. As regras e as conversas guardadas são perdidas: copie antes.
begin;
drop function if exists public.instagram_estado(), public.instagram_regras_salvar(text), public.instagram_lia(boolean), public.instagram_resolvido(uuid), private.instagram_dono(uuid);
drop table if exists public.crm_ig_mensagens, public.crm_ig_conversas, public.crm_instagram;
-- o tipo 'instagram' fica na lista de gastos (os registros antigos continuam valendo no crédito)
create or replace function private.prospeccao_usadas(p_conta uuid) returns integer language sql stable security definer set search_path to '' as $$
  select count(*)::integer from public.crm_prospeccao_eventos where conta_id = p_conta and dia = private.prospeccao_hoje() and tipo in ('abordagem','retorno','tentativa')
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
  if v_usadas >= private.prospeccao_teto() then
    return jsonb_build_object('ok', false, 'codigo', 'teto', 'erro', 'As ' || private.prospeccao_teto() || ' abordagens de hoje já foram feitas. Volte amanhã.', 'usadas', v_usadas, 'teto', private.prospeccao_teto());
  end if;
  insert into public.crm_prospeccao_eventos (conta_id, empresa_id, tipo, canal, texto, autor) values (v, e.id, v_tipo, p_canal, nullif(left(btrim(p_texto), 600), ''), auth.uid());
  update public.crm_prospeccao_b2b set gancho = v_gancho, status = case when v_tipo = 'tentativa' then status else 'abordado' end,
         proximo_passo = case when v_tipo = 'retorno' then 'Esperar resposta' when v_tipo = 'tentativa' then 'Tentar de novo' else 'Fazer o único retorno' end,
         proximo_em = case when v_tipo = 'retorno' then null else coalesce(p_proximo, private.prospeccao_hoje() + case when v_tipo = 'tentativa' then 1 else 3 end) end, atualizado_em = now() where id = e.id;
  return jsonb_build_object('ok', true, 'tipo', v_tipo, 'usadas', v_usadas + 1, 'teto', private.prospeccao_teto());
end $$;
commit;
