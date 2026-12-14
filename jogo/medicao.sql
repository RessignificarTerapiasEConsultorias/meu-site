-- ============================================================================
-- JOGO DO EMPREENDEDOR: contador próprio (Supabase "ressignificar-membros")
-- Aplicado em 13/12/2026 com o OK do Mauricio ("CONTADOR PRÓPRIO — pode rodar").
-- O jogo só envia eventos quando aberto em ressignificarterapiaseconsultorias.com
-- (prévias e testes não entram na conta).
--
-- O que guarda: um registro por evento do jogo (aberto, inicio, fim,
-- whatsapp, compartilhar), com o código da partida, a origem (site,
-- stories, legenda, indicacao, compartilhado...), o boneco escolhido,
-- os acertos e o mapa das 4 trilhas.
-- Nada pessoal: sem nome, telefone ou IP.
-- O site só consegue GRAVAR pela função; ninguém de fora consegue LER.
-- ============================================================================

create table if not exists public.jogo_eventos (
  id         bigint generated always as identity primary key,
  evento     text not null check (evento in ('jogo_aberto','jogo_inicio','jogo_fim','jogo_whatsapp','jogo_compartilhar')),
  codigo     text check (char_length(codigo) <= 12),
  origem     text check (char_length(origem) <= 40),
  boneco     text check (boneco in ('boneco','boneca')),
  acertos    smallint check (acertos between 0 and 8),
  mapa       jsonb,
  criado_em  timestamptz not null default now()
);
comment on table public.jogo_eventos is 'Jogo do Empreendedor (site /jogo): um evento por linha. Sem dado pessoal. Grava só pela função jogo_registrar.';
alter table public.jogo_eventos enable row level security;
create index if not exists jogo_eventos_criado_idx on public.jogo_eventos (criado_em desc);

create or replace function public.jogo_registrar(p_evento text, p_codigo text, p_origem text,
  p_acertos int default null, p_mapa jsonb default null, p_boneco text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.jogo_eventos (evento, codigo, origem, boneco, acertos, mapa)
  values (p_evento, left(p_codigo, 12), left(p_origem, 40),
          case when p_boneco in ('boneco','boneca') then p_boneco end,
          p_acertos,
          case when p_mapa is not null and pg_column_size(p_mapa) < 400 then p_mapa end);
end $$;
revoke all on function public.jogo_registrar(text,text,text,int,jsonb,text) from public;
grant execute on function public.jogo_registrar(text,text,text,int,jsonb,text) to anon, authenticated;

-- Leitura semanal (rodar no painel do Supabase):
-- select date_trunc('week', criado_em)::date as semana,
--        count(*) filter (where evento='jogo_aberto')       as abriram,
--        count(*) filter (where evento='jogo_inicio')       as comecaram,
--        count(*) filter (where evento='jogo_fim')          as terminaram,
--        count(*) filter (where evento='jogo_whatsapp')     as clicaram_whatsapp,
--        count(*) filter (where evento='jogo_compartilhar') as compartilharam
-- from public.jogo_eventos group by 1 order by 1 desc;
--
-- Por origem do link:
-- select origem, count(*) filter (where evento='jogo_aberto') abriram,
--        count(*) filter (where evento='jogo_whatsapp') whatsapp
-- from public.jogo_eventos group by 1 order by 2 desc;
--
-- Quem escolheu cada boneco:
-- select boneco, count(*) from public.jogo_eventos where evento='jogo_inicio' group by 1;
--
-- Agendamentos: no CRM, contatos com a etiqueta "Jogo" que foram agendados.

-- ── Triagem da Lia (WhatsApp) · ligada no CRM em 13/12/2026 22:17 (Recife) ──
-- Quem toca no botão verde e manda o resultado ("Código do jogo: J-XXXXX") passa por 3 perguntas
-- antes de qualquer horário. A conta vive no banco (gatilhos private.jogo_triagem_*), não no site.
-- Eventos novos em jogo_eventos (só gravam com travas_config.jogo_triagem_contar = 'sim';
-- fica 'nao' até o Mauricio publicar o jogo, para os testes dele não contarem):
--   jogo_triagem_inicio        a Lia começou as 3 perguntas
--   jogo_triagem_aprovada      dono, sócio ou terapeuta: recebeu 2 horários (sessão de 50 min)
--   jogo_triagem_nao_aprovada  recebeu o Mapa da Vida grátis + dica da área + convite aberto
--   jogo_agendamento           reservou um horário depois de aprovado
-- Chaves: travas_config.jogo_triagem ('ligada'/'desligada') e jogo_triagem_contar ('sim'/'nao').
-- Detalhe por pessoa (com quem é, tamanho e resposta): private.jogo_triagens.
--
-- Funil da conversa:
-- select date_trunc('day', criado_em) as dia,
--        count(*) filter (where evento='jogo_whatsapp')             as clicaram_whatsapp,
--        count(*) filter (where evento='jogo_triagem_inicio')       as triagem_comecou,
--        count(*) filter (where evento='jogo_triagem_aprovada')     as aprovados,
--        count(*) filter (where evento='jogo_triagem_nao_aprovada') as mapa_gratis,
--        count(*) filter (where evento='jogo_agendamento')          as agendaram
-- from public.jogo_eventos group by 1 order by 1 desc;
