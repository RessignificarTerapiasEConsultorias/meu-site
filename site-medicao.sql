-- ============================================================================
-- SITE OFICIAL: contador próprio da página principal e da página /terapia
-- (Supabase "ressignificar-membros"). Mesmo modelo do contador do jogo
-- (jogo/medicao.sql). Só rodar com o OK do Mauricio.
--
-- O que guarda: um registro por evento (visita, clique no card do jogo,
-- "Agendar sessão" aberto, triagem iniciada, formulário enviado, clique no
-- WhatsApp, clique em "Ver a trilha", chegada à seção da trilha), com a página,
-- a origem (instagram, stories, google, direto, teste...), qual botão, um código
-- aleatório da visita e se era celular.
-- Nada pessoal: sem nome, telefone ou IP.
-- O site só consegue GRAVAR pela função; ninguém de fora consegue LER.
-- ============================================================================

create table if not exists public.site_eventos (
  id         bigint generated always as identity primary key,
  evento     text not null check (evento in ('pagina_vista','clique_jogo','quiz_aberto','quiz_iniciado',
                                             'formulario_enviado','clique_whatsapp','clique_trilha','trilha_vista')),
  pagina     text not null check (pagina in ('home','terapia')),
  origem     text check (char_length(origem) <= 40),
  ref        text check (char_length(ref) <= 40),
  visita     text check (char_length(visita) <= 16),
  celular    boolean,
  criado_em  timestamptz not null default now()
);
comment on table public.site_eventos is 'Site oficial (home e /terapia): um evento por linha. Sem dado pessoal. Grava só pela função site_registrar.';
alter table public.site_eventos enable row level security;
create index if not exists site_eventos_criado_idx on public.site_eventos (criado_em desc);

create or replace function public.site_registrar(p_evento text, p_pagina text, p_origem text default null,
  p_ref text default null, p_visita text default null, p_celular boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_evento not in ('pagina_vista','clique_jogo','quiz_aberto','quiz_iniciado','formulario_enviado','clique_whatsapp','clique_trilha','trilha_vista')
     or p_pagina not in ('home','terapia') then
    return;
  end if;
  insert into public.site_eventos (evento, pagina, origem, ref, visita, celular)
  values (p_evento, p_pagina,
          nullif(left(regexp_replace(lower(coalesce(p_origem, '')), '[^a-z0-9_.-]', '', 'g'), 40), ''),
          nullif(left(regexp_replace(lower(coalesce(p_ref, '')), '[^a-z0-9_.-]', '', 'g'), 40), ''),
          nullif(left(regexp_replace(coalesce(p_visita, ''), '[^a-zA-Z0-9]', '', 'g'), 16), ''),
          p_celular);
end $$;
revoke all on function public.site_registrar(text, text, text, text, text, boolean) from public;
grant execute on function public.site_registrar(text, text, text, text, text, boolean) to anon, authenticated;

-- Leitura por dia (sem os testes):
-- select (criado_em at time zone 'America/Sao_Paulo')::date dia, pagina, evento, count(*) eventos, count(distinct visita) visitas
-- from public.site_eventos where coalesce(origem, '') <> 'teste' group by 1, 2, 3 order by 1, 2, 3;
