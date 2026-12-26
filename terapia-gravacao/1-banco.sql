/* Gravações dentro da sessão. RASCUNHO: não rodar em produção sem o OK do Mauricio.
   O vídeo fica no Drive de quem atendeu; aqui fica só o código do arquivo, quem autorizou e o que foi liberado. */
begin;

/* como a pessoa trabalha: quem atende como psicólogo(a) fica com o Gravar desligado */
create table public.terapia_atuacao (
  perfil_id uuid primary key default auth.uid() references public.perfis(id) on delete cascade,
  psicologo boolean not null,
  atualizado_em timestamptz not null default now()
);
alter table public.terapia_atuacao enable row level security;
revoke all on public.terapia_atuacao from anon, authenticated, public;

create table public.terapia_gravacoes (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid not null references public.terapia_sessoes(id) on delete cascade,
  dono_id uuid not null references public.perfis(id) on delete cascade,
  drive_id text not null check (drive_id ~ '^[A-Za-z0-9_-]{10,120}$'),
  tipo text not null check (tipo in ('video','audio')),
  segundos integer not null default 0 check (segundos between 0 and 86400),
  autorizacoes jsonb not null default '[]'::jsonb,
  liberado boolean not null default false,       /* aparece na área do cliente */
  drive_aberto boolean not null default false,   /* o link do Drive está aberto */
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '6 months',   /* prazo no site; o arquivo do Drive não é apagado */
  unique (dono_id, drive_id)
);
create index terapia_gravacoes_sessao on public.terapia_gravacoes (sessao_id);
alter table public.terapia_gravacoes enable row level security;
revoke all on public.terapia_gravacoes from anon, authenticated, public;
grant select on public.terapia_gravacoes to authenticated;
grant update (liberado, drive_aberto) on public.terapia_gravacoes to authenticated;
/* só quem gravou, e enquanto cuida do cliente. O cliente não lê a tabela: usa minhas_gravacoes() */
create policy "gravacoes: quem gravou ve" on public.terapia_gravacoes for select to authenticated
  using (dono_id = (select auth.uid()) and private.cuida_da_sessao(sessao_id));
create policy "gravacoes: quem gravou libera" on public.terapia_gravacoes for update to authenticated
  using (dono_id = (select auth.uid()) and private.cuida_da_sessao(sessao_id))
  with check (dono_id = (select auth.uid()) and private.cuida_da_sessao(sessao_id));

create function public.atuacao_ler() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('ok', auth.uid() is not null, 'psicologo', (select a.psicologo from public.terapia_atuacao a where a.perfil_id = auth.uid()))
$$;
create function public.atuacao_salvar(p_psicologo boolean) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null or p_psicologo is null then return jsonb_build_object('ok', false); end if;
  insert into public.terapia_atuacao (perfil_id, psicologo) values (auth.uid(), p_psicologo)
    on conflict (perfil_id) do update set psicologo = excluded.psicologo, atualizado_em = now();
  return jsonb_build_object('ok', true, 'psicologo', p_psicologo);
end $$;

create function public.gravacao_guardar(p_sessao uuid, p_drive text, p_tipo text, p_segundos integer, p_autorizacoes jsonb) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.cuida_da_sessao(p_sessao) then return jsonb_build_object('ok', false, 'motivo', 'sessao'); end if;
  if not exists (select 1 from public.terapia_atuacao a where a.perfil_id = auth.uid() and not a.psicologo) then return jsonb_build_object('ok', false, 'motivo', 'atuacao'); end if;
  if jsonb_typeof(p_autorizacoes) is distinct from 'array' or jsonb_array_length(p_autorizacoes) = 0 or length(p_autorizacoes::text) > 4000 then return jsonb_build_object('ok', false, 'motivo', 'autorizacao'); end if;
  insert into public.terapia_gravacoes (sessao_id, dono_id, drive_id, tipo, segundos, autorizacoes)
    values (p_sessao, auth.uid(), p_drive, p_tipo, greatest(0, coalesce(p_segundos, 0)), p_autorizacoes)
    on conflict (dono_id, drive_id) do nothing returning id into v_id;   /* repetir o pedido não duplica */
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

/* o cliente vê só o que foi liberado nas sessões dele, dentro do prazo. Acompanhante não vê gravação. */
create function public.minhas_gravacoes() returns table (sessao_id uuid, drive_id text, tipo text, segundos integer, expira_em timestamptz)
language sql stable security definer set search_path to '' as $$
  select g.sessao_id, g.drive_id, g.tipo, g.segundos, g.expira_em
  from public.terapia_gravacoes g join public.terapia_sessoes s on s.id = g.sessao_id
  where s.perfil_id = auth.uid() and private.terapia_acessa(s.perfil_id, 'sessoes', 'ver')
    and g.liberado and g.drive_aberto and g.expira_em > now()
  order by g.criado_em
$$;
revoke all on function public.atuacao_ler(), public.atuacao_salvar(boolean), public.gravacao_guardar(uuid,text,text,integer,jsonb), public.minhas_gravacoes() from public, anon;
grant execute on function public.atuacao_ler(), public.atuacao_salvar(boolean), public.gravacao_guardar(uuid,text,text,integer,jsonb), public.minhas_gravacoes() to authenticated;
commit;
