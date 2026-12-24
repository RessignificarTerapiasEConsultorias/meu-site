-- CRM · Instagram, ETAPA 2: receber e responder mensagens (RASCUNHO, NÃO APLICADO). Entra por cima de 1-aba.sql, só com o OK do dono.
-- A Lia continua pausada: só liga com regras escritas, conta conectada e o dono tocando em Ligar. Desfazer: 2-respostas-desfazer.sql
begin;
alter table public.crm_instagram
  add column ig_user_id text unique, add column ig_usuario text, add column conectado_em timestamptz, add column token_renovado_em timestamptz, add column conexao_erro text,
  drop constraint crm_instagram_lia_pausada,
  add constraint crm_instagram_lia_so_com_tudo check (not lia_ativa or (length(btrim(coalesce(regras, ''))) >= 40 and conectado_em is not null and ig_user_id is not null));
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
alter table public.crm_ig_conversas enable row level security;
alter table public.crm_ig_mensagens enable row level security;
create policy "instagram conversas: ver" on public.crm_ig_conversas for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
create policy "instagram mensagens: ver" on public.crm_ig_mensagens for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
revoke all on public.crm_ig_conversas, public.crm_ig_mensagens from anon, authenticated;
grant select on public.crm_ig_conversas, public.crm_ig_mensagens to authenticated;

-- o gasto da Lia no Instagram entra no mesmo controle de crédito
alter table public.crm_ia_uso drop constraint crm_ia_uso_tipo_check;
alter table public.crm_ia_uso add constraint crm_ia_uso_tipo_check check (tipo in ('sugestao','resumo','proximo','classificar','auto','bob_estudo','bob_ficha','bob_revisao','bob_rodada','bob_conversa','bob_auditoria','instagram'));

create function private.instagram_dono(p_conta uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.crm_conta_membros where conta_id = p_conta and usuario = auth.uid() and papel = 'dono')
$$;

create or replace function public.instagram_estado() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); c public.crm_instagram;
begin
  select * into c from public.crm_instagram where conta_id = v;
  return jsonb_build_object('regras', coalesce(c.regras, ''), 'lia_ativa', coalesce(c.lia_ativa, false), 'conectado', c.conectado_em is not null, 'usuario', c.ig_usuario, 'conexao_erro', c.conexao_erro,
    'dono', private.instagram_dono(v),
    'esperando', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'usuario', usuario, 'nome', nome, 'motivo', motivo, 'em', ultima_entrada_em) order by ultima_entrada_em desc)
       from (select * from public.crm_ig_conversas where conta_id = v and precisa_voce order by ultima_entrada_em desc limit 20) x), '[]'::jsonb));
end $$;

create or replace function public.instagram_regras_salvar(p_regras text) returns jsonb language plpgsql security definer set search_path to '' as $$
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
