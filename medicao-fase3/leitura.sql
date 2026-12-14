-- Fase 3 — leitura diária (só leitura). Janela: 14/12/2026 13:22 a 21/12/2026 13:22 (Brasília).
-- Testes ficam fora: origem 'teste' (links com ?origem=teste) e 'crm' (eventos internos da triagem).
-- Contatos de teste do Mauricio/Claude: conferir pelo nome/número antes de contar como cliente.

-- 1) Jogo por dia e origem (partidas = códigos distintos)
select (criado_em at time zone 'America/Sao_Paulo')::date dia, coalesce(nullif(origem, ''), 'direto') origem,
       count(distinct codigo) filter (where evento = 'jogo_aberto')       abriram,
       count(distinct codigo) filter (where evento = 'jogo_cadastro')     deram_nome_whats,
       count(distinct codigo) filter (where evento = 'jogo_inicio')       comecaram,
       count(distinct codigo) filter (where evento = 'jogo_fim')          concluiram,
       count(distinct codigo) filter (where evento = 'jogo_whatsapp')     whatsapp,
       count(distinct codigo) filter (where evento = 'jogo_compartilhar') compartilharam
from public.jogo_eventos
where criado_em >= '2026-12-14 13:22-03' and criado_em < '2026-12-21 13:22-03'
  and coalesce(origem, '') not in ('teste', 'crm')
group by 1, 2 order by 1, 2;

-- 2) Cadastros do jogo (nome + WhatsApp) por dia e origem, com quem concluiu
select (l.criado_em at time zone 'America/Sao_Paulo')::date dia, coalesce(nullif(l.origem, ''), 'direto') origem,
       count(*) cadastros, count(l.terminou_em) concluiram
from public.jogo_leads l
where l.criado_em >= '2026-12-14 13:22-03' and l.criado_em < '2026-12-21 13:22-03' and coalesce(l.origem, '') <> 'teste'
group by 1, 2 order by 1, 2;

-- 3) Triagem da Lia (jogo): iniciadas, aprovadas, não aprovadas, agendadas
select (iniciada_em at time zone 'America/Sao_Paulo')::date dia, count(*) iniciadas,
       count(*) filter (where resultado = 'aprovada') aprovadas,
       count(*) filter (where resultado is not null and resultado <> 'aprovada') nao_aprovadas,
       count(*) filter (where resultado is null) em_andamento,
       count(agendado_em) agendadas
from private.jogo_triagens
where iniciada_em >= '2026-12-14 13:22-03' and iniciada_em < '2026-12-21 13:22-03'
group by 1 order by 1;

-- 4) Formulários do site (home e /terapia) por dia, origem e situação
select (criado_em at time zone 'America/Sao_Paulo')::date dia, split_part(origem, '/', 1) botao,
       case when origem like 'terapia%' then 'terapia' else 'home' end pagina, status, count(*)
from public.site_leads
where criado_em >= '2026-12-14 13:22-03' and criado_em < '2026-12-21 13:22-03'
group by 1, 2, 3, 4 order by 1, 2, 3, 4;

-- 5) Sessões marcadas na agenda da Lia, com a origem do contato (site, jogo ou outra)
select (a.criado_em at time zone 'America/Sao_Paulo')::date dia, a.status,
       case when exists (select 1 from public.jogo_leads j where j.contato_id = a.contato_id) then 'jogo'
            when exists (select 1 from public.site_leads s where s.contato_id = a.contato_id) then 'site'
            else 'outra' end veio_de, count(*)
from public.wa_agenda a
where a.status in ('pendente', 'confirmado', 'opcao') and a.criado_em >= '2026-12-14 13:22-03' and a.criado_em < '2026-12-21 13:22-03'
group by 1, 2, 3 order by 1, 2, 3;

-- 6) Site (só depois que o contador do site for aprovado e ligado): por dia, página, evento, origem
select (criado_em at time zone 'America/Sao_Paulo')::date dia, pagina, evento, coalesce(origem, 'direto') origem,
       coalesce(ref, '') botao, celular, count(*) eventos, count(distinct visita) visitas
from public.site_eventos
where criado_em >= '2026-12-14 13:22-03' and criado_em < '2026-12-21 13:22-03' and coalesce(origem, '') <> 'teste'
group by 1, 2, 3, 4, 5, 6 order by 1, 2, 3, 4, 5, 6;

-- 7) Período anterior disponível, para comparação honesta: sessões criadas na agenda da Lia por semana (todas as origens)
select date_trunc('week', criado_em at time zone 'America/Sao_Paulo')::date semana, status, coalesce(origem, '') como_marcou, count(*)
from public.wa_agenda where status <> 'livre' and criado_em >= '2026-11-01'
group by 1, 2, 3 order by 1, 2, 3;
