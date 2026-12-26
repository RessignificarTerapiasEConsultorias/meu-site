/* Gravar e transcrever sozinho. RASCUNHO: não rodar em produção sem o OK do Mauricio. Rodar antes de publicar os arquivos. */
begin;
alter table public.terapeuta_ajustes
  add column gravar_auto boolean not null default false,
  add column gravar_tipo text not null default 'video' check (gravar_tipo in ('video','audio')),
  add column transcrever_auto boolean not null default false;

/* o texto da conversa: só de quem atendeu. O cliente nunca lê esta tabela */
create table public.terapia_transcricoes (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid not null references public.terapia_sessoes(id) on delete cascade,
  dono_id uuid not null references public.perfis(id) on delete cascade,
  texto text not null check (length(texto) <= 400000),
  segundos integer not null default 0 check (segundos between 0 and 86400),
  completa boolean not null default false,
  autorizacoes jsonb not null default '[]'::jsonb,
  sugestao jsonb,                                   /* tema, resumo e tarefa escritos pela IA; quem escreve é o servidor */
  usada boolean not null default false,             /* quem atende já revisou */
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '6 months',
  unique (sessao_id, dono_id)
);
create index terapia_transcricoes_dono on public.terapia_transcricoes (dono_id);
alter table public.terapia_transcricoes enable row level security;
revoke all on public.terapia_transcricoes from anon, authenticated, public;
grant select, delete on public.terapia_transcricoes to authenticated;
grant update (usada) on public.terapia_transcricoes to authenticated;
create policy "transcricoes: quem atendeu ve" on public.terapia_transcricoes for select to authenticated
  using (dono_id = (select auth.uid()) and private.cuida_da_sessao(sessao_id));
create policy "transcricoes: quem atendeu marca" on public.terapia_transcricoes for update to authenticated
  using (dono_id = (select auth.uid()) and private.cuida_da_sessao(sessao_id)) with check (dono_id = (select auth.uid()) and private.cuida_da_sessao(sessao_id));
create policy "transcricoes: quem atendeu apaga" on public.terapia_transcricoes for delete to authenticated
  using (dono_id = (select auth.uid()) and private.cuida_da_sessao(sessao_id));

create function public.transcricao_guardar(p_sessao uuid, p_texto text, p_segundos integer, p_completa boolean, p_autorizacoes jsonb) returns jsonb
language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null or not private.cuida_da_sessao(p_sessao) then return jsonb_build_object('ok', false, 'motivo', 'sessao'); end if;
  if not exists (select 1 from public.terapia_atuacao a where a.perfil_id = auth.uid() and not a.psicologo) then return jsonb_build_object('ok', false, 'motivo', 'atuacao'); end if;
  if jsonb_typeof(p_autorizacoes) is distinct from 'array' or jsonb_array_length(p_autorizacoes) = 0 or length(p_autorizacoes::text) > 4000 then return jsonb_build_object('ok', false, 'motivo', 'autorizacao'); end if;
  if coalesce(btrim(p_texto), '') = '' then return jsonb_build_object('ok', false, 'motivo', 'vazio'); end if;
  insert into public.terapia_transcricoes as t (sessao_id, dono_id, texto, segundos, completa, autorizacoes)
    values (p_sessao, auth.uid(), left(p_texto, 400000), least(86400, greatest(0, coalesce(p_segundos, 0))), coalesce(p_completa, false), p_autorizacoes)
    on conflict (sessao_id, dono_id) do update set texto = excluded.texto, segundos = excluded.segundos, completa = excluded.completa, autorizacoes = excluded.autorizacoes, atualizado_em = now();
  return jsonb_build_object('ok', true);
end $$;
/* quem já autorizou transcrever as próximas sessões deste cliente */
create function public.transcricao_autorizados(p_sessao uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce((select (select jsonb_agg(x) from jsonb_array_elements(g.autorizacoes) x where x->>'proximas' = 'true')
    from public.terapia_transcricoes g join public.terapia_sessoes s on s.id = g.sessao_id
    where private.cuida_da_sessao(p_sessao) and g.dono_id = auth.uid() and s.perfil_id = (select a.perfil_id from public.terapia_sessoes a where a.id = p_sessao)
    order by g.atualizado_em desc limit 1), '[]'::jsonb)
$$;
create function public.transcricao_desautorizar(p_sessao uuid) returns void language sql security definer set search_path to '' as $$
  update public.terapia_transcricoes g set autorizacoes = (select coalesce(jsonb_agg(x - 'proximas'), '[]'::jsonb) from jsonb_array_elements(g.autorizacoes) x)
  from public.terapia_sessoes s where s.id = g.sessao_id and private.cuida_da_sessao(p_sessao) and g.dono_id = auth.uid()
    and s.perfil_id = (select a.perfil_id from public.terapia_sessoes a where a.id = p_sessao)
$$;
revoke all on function public.transcricao_guardar(uuid,text,integer,boolean,jsonb), public.transcricao_autorizados(uuid), public.transcricao_desautorizar(uuid) from public, anon;
grant execute on function public.transcricao_guardar(uuid,text,integer,boolean,jsonb), public.transcricao_autorizados(uuid), public.transcricao_desautorizar(uuid) to authenticated;

/* o gasto do resumo entra na mesma conta de crédito da Lia */
alter table public.crm_ia_uso drop constraint crm_ia_uso_tipo_check;
alter table public.crm_ia_uso add constraint crm_ia_uso_tipo_check check (tipo = any (array['sugestao','resumo','proximo','classificar','auto','bob_estudo','bob_ficha','bob_revisao','bob_rodada','bob_conversa','bob_auditoria','sessao']));
commit;
