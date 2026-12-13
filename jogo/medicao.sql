-- ============================================================================
-- JOGO DO EMPREENDEDOR: contador próprio (Supabase "ressignificar-membros")
-- NÃO APLICADO. Rodar só com o OK do Mauricio. Depois, em jogo/index.html,
-- trocar CONTADOR.ativo para true.
--
-- O que guarda: um registro por evento do jogo (aberto, inicio, fim,
-- whatsapp, compartilhar), com o código da partida, a origem (site,
-- stories, compartilhado...), os acertos e o mapa das 4 trilhas.
-- Nada pessoal: sem nome, telefone ou IP.
-- O site só consegue GRAVAR pela função; ninguém de fora consegue LER.
-- ============================================================================

create table if not exists public.jogo_eventos (
  id         bigint generated always as identity primary key,
  evento     text not null check (evento in ('jogo_aberto','jogo_inicio','jogo_fim','jogo_whatsapp','jogo_compartilhar')),
  codigo     text check (char_length(codigo) <= 12),
  origem     text check (char_length(origem) <= 40),
  acertos    smallint check (acertos between 0 and 8),
  mapa       jsonb,
  criado_em  timestamptz not null default now()
);
comment on table public.jogo_eventos is 'Jogo do Empreendedor (site /jogo): um evento por linha. Sem dado pessoal. Grava só pela função jogo_registrar.';
alter table public.jogo_eventos enable row level security;
create index if not exists jogo_eventos_criado_idx on public.jogo_eventos (criado_em desc);

create or replace function public.jogo_registrar(p_evento text, p_codigo text, p_origem text, p_acertos int default null, p_mapa jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.jogo_eventos (evento, codigo, origem, acertos, mapa)
  values (p_evento, left(p_codigo, 12), left(p_origem, 40), p_acertos,
          case when p_mapa is not null and pg_column_size(p_mapa) < 400 then p_mapa end);
end $$;
revoke all on function public.jogo_registrar(text,text,text,int,jsonb) from public;
grant execute on function public.jogo_registrar(text,text,text,int,jsonb) to anon, authenticated;

-- Leitura semanal (rodar no painel do Supabase):
-- select date_trunc('week', criado_em)::date as semana,
--        count(*) filter (where evento='jogo_aberto')   as abriram,
--        count(*) filter (where evento='jogo_fim')      as terminaram,
--        count(*) filter (where evento='jogo_whatsapp') as clicaram_whatsapp
-- from public.jogo_eventos group by 1 order by 1 desc;
-- Agendamentos: contar no CRM os contatos cuja 1ª mensagem tem "Código do jogo: J-".
