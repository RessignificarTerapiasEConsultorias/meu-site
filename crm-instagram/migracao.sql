-- CRM · Instagram (RASCUNHO, NÃO APLICADO). Depende da Prospecção (crm-prospeccao/migracao.sql e 2-mensagem.sql).
-- 1) O limite do dia passa a contar EMPRESAS, não tentativas. 2) Lugar do roteiro da Lia no Instagram, sempre pausada.
-- Desfazer: crm-instagram/desfazer.sql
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

-- ---------- 2. Lia no Instagram: tudo pronto, PAUSADA. Só liga com regras escritas, conta conectada e o dono ligando ----------
create table public.crm_instagram (
  conta_id uuid primary key references public.crm_contas(id) on delete cascade,
  regras text check (length(regras) <= 12000),            -- escritas pelo dono; separadas das regras do WhatsApp
  lia_ativa boolean not null default false,
  ig_user_id text unique, ig_usuario text, conectado_em timestamptz, token_renovado_em timestamptz, conexao_erro text,
  atualizado_em timestamptz not null default now(), atualizado_por uuid,
  constraint crm_instagram_lia_so_com_tudo check (not lia_ativa or (length(btrim(coalesce(regras, ''))) >= 40 and conectado_em is not null and ig_user_id is not null))
);
create table public.crm_ig_conversas (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references public.crm_contas(id) on delete cascade,
  pessoa_id text not null, usuario text, nome text,
  ultima_entrada_em timestamptz, humano_ate timestamptz,   -- alguém respondeu pelo Instagram: a Lia fica quieta até aqui
  precisa_voce boolean not null default false, motivo text, criado_em timestamptz not null default now(),
  unique (conta_id, pessoa_id)
);
create table public.crm_ig_mensagens (
  id bigint generated always as identity primary key,
  conta_id uuid not null references public.crm_contas(id) on delete cascade,
  conversa_id uuid not null references public.crm_ig_conversas(id) on delete cascade,
  mid text not null, autor text not null check (autor in ('pessoa','lia','humano')), texto text, criado_em timestamptz not null default now(),
  unique (conta_id, mid)                                    -- a Meta pode entregar o mesmo aviso mais de uma vez
);
create index crm_ig_mensagens_conversa on public.crm_ig_mensagens (conversa_id, id desc);
alter table public.crm_instagram enable row level security;
alter table public.crm_ig_conversas enable row level security;
alter table public.crm_ig_mensagens enable row level security;
create policy "instagram: ver" on public.crm_instagram for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
create policy "instagram conversas: ver" on public.crm_ig_conversas for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
create policy "instagram mensagens: ver" on public.crm_ig_mensagens for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
revoke all on public.crm_instagram, public.crm_ig_conversas, public.crm_ig_mensagens from anon, authenticated;
grant select on public.crm_instagram, public.crm_ig_conversas, public.crm_ig_mensagens to authenticated;

-- o gasto da Lia no Instagram entra no mesmo controle de crédito
alter table public.crm_ia_uso drop constraint crm_ia_uso_tipo_check;
alter table public.crm_ia_uso add constraint crm_ia_uso_tipo_check check (tipo in ('sugestao','resumo','proximo','classificar','auto','bob_estudo','bob_ficha','bob_revisao','bob_rodada','bob_conversa','bob_auditoria','instagram'));

create function private.instagram_dono(p_conta uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.crm_conta_membros where conta_id = p_conta and usuario = auth.uid() and papel = 'dono')
$$;

create function public.instagram_estado() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); c public.crm_instagram;
begin
  select * into c from public.crm_instagram where conta_id = v;
  return jsonb_build_object('regras', coalesce(c.regras, ''), 'lia_ativa', coalesce(c.lia_ativa, false), 'conectado', c.conectado_em is not null, 'usuario', c.ig_usuario, 'conexao_erro', c.conexao_erro,
    'dono', private.instagram_dono(v),
    'esperando', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'usuario', usuario, 'nome', nome, 'motivo', motivo, 'em', ultima_entrada_em) order by ultima_entrada_em desc)
       from (select * from public.crm_ig_conversas where conta_id = v and precisa_voce order by ultima_entrada_em desc limit 20) x), '[]'::jsonb));
end $$;

create function public.instagram_regras_salvar(p_regras text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); r text := nullif(btrim(p_regras), ''); v_ativa boolean;
begin
  if not private.instagram_dono(v) then return jsonb_build_object('ok', false, 'erro', 'Só o dono da conta escreve as regras da Lia.'); end if;
  if length(coalesce(r, '')) > 12000 then return jsonb_build_object('ok', false, 'erro', 'As regras passaram de 12 mil caracteres. Encurte um pouco.'); end if;
  insert into public.crm_instagram as i (conta_id, regras, atualizado_por) values (v, r, auth.uid())
  on conflict (conta_id) do update set regras = excluded.regras, atualizado_em = now(), atualizado_por = excluded.atualizado_por,
    lia_ativa = i.lia_ativa and length(coalesce(excluded.regras, '')) >= 40     -- apagou as regras: a Lia pausa sozinha
  returning lia_ativa into v_ativa;
  return jsonb_build_object('ok', true, 'lia_ativa', v_ativa);
end $$;

create function public.instagram_lia(p_ligar boolean) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); c public.crm_instagram;
begin
  if p_ligar is not true then    -- pausar é sempre permitido, para qualquer pessoa da equipe
    update public.crm_instagram set lia_ativa = false, atualizado_em = now(), atualizado_por = auth.uid() where conta_id = v;
    return jsonb_build_object('ok', true, 'lia_ativa', false);
  end if;
  if not private.instagram_dono(v) then return jsonb_build_object('ok', false, 'erro', 'Só o dono da conta liga a Lia.'); end if;
  select * into c from public.crm_instagram where conta_id = v for update;
  if length(coalesce(c.regras, '')) < 40 then return jsonb_build_object('ok', false, 'erro', 'Escreva as regras da Lia antes de ligar.'); end if;
  if c.conectado_em is null then return jsonb_build_object('ok', false, 'erro', 'Conecte a conta do Instagram antes de ligar.'); end if;
  if c.conexao_erro is not null then return jsonb_build_object('ok', false, 'erro', 'A conexão com o Instagram está com erro. Conecte de novo antes de ligar.'); end if;
  update public.crm_instagram set lia_ativa = true, atualizado_em = now(), atualizado_por = auth.uid() where conta_id = v;
  return jsonb_build_object('ok', true, 'lia_ativa', true);
end $$;

create function public.instagram_resolvido(p_conversa uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir();
begin
  update public.crm_ig_conversas set precisa_voce = false, motivo = null where id = p_conversa and conta_id = v;
  return jsonb_build_object('ok', found);
end $$;
revoke all on function private.instagram_dono(uuid) from public, anon, authenticated;
revoke all on function public.instagram_estado(), public.instagram_regras_salvar(text), public.instagram_lia(boolean), public.instagram_resolvido(uuid) from public, anon;
grant execute on function public.instagram_estado(), public.instagram_regras_salvar(text), public.instagram_lia(boolean), public.instagram_resolvido(uuid) to authenticated;
commit;
