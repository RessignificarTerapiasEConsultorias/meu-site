-- Fases 1 e 2: conferências em banco LOCAL e vazio, com pessoas inventadas. Uso: psql -f teste.sql
\set ON_ERROR_STOP on
\ir 1-base.sql
\ir 2-funcoes-ao-vivo.sql
create trigger crm_ia_mensagem_chegou after insert on wa_mensagens for each row execute function private.crm_ia_mensagem_chegou();
create temp table r (n serial, nome text, ok boolean);
create function pg_temp.t(p text, b boolean) returns void language plpgsql as $$ begin insert into r (nome, ok) values (p, coalesce(b, false)); raise notice '% %', case when coalesce(b, false) then 'ok    ' else 'FALHOU' end, p; end $$;
create temp table antes as select p.oid::regprocedure::text f, pg_get_functiondef(p.oid) d from pg_proc p where p.proname in ('wa_disparo_reservar', 'wa_automacao_pode_enviar', 'crm_inscricao_efetivar', 'crm_ia_mensagem_chegou', 'wa_disparo_analise');
insert into crm_contas (id, nome, principal) values ('00000000-0000-0000-0000-0000000000aa', 'Principal', true), ('00000000-0000-0000-0000-0000000000bb', 'Outra', false);
insert into wa_config (conta_id) values ('00000000-0000-0000-0000-0000000000aa');
insert into crm_ia_config values ('00000000-0000-0000-0000-0000000000aa', true, true);
insert into wa_segredos values ('cron_token', 'x', '00000000-0000-0000-0000-0000000000aa');
create function pg_temp.c(k text) returns uuid language sql as $$ select id from public.wa_contatos where nome = k $$;
insert into wa_contatos (conta_id, telefone, telefone_chave, nome, origem, optin, optout, etiquetas)
select '00000000-0000-0000-0000-0000000000aa', '55819000000' || lpad(n::text, 2, '0'), private.wa_fone_chave('55819000000' || lpad(n::text, 2, '0')), k, o, true, k like 'saiu%', e::text[]
from (values (1,'planilha','painel','{}'),(2,'escreveu','whatsapp','{}'),(3,'respondeu','painel','{}'),(4,'site','site','{}'),(5,'jogo','jogo','{}'),(6,'raiox','raio-x','{}'),(7,'inscrita','inscricao','{}'),
  (8,'saiu','painel','{}'),(9,'saiu_devendo','painel','{}'),(10,'bloqueada','painel','{}'),(11,'bloqueada_reuniao','painel','{}'),(12,'devedora','painel','{}'),(13,'contrato','painel','{}'),(14,'reuniao','painel','{}'),
  (15,'aula','painel','{aulas-inscrito}'),(16,'aula_velha','painel','{aulas-inscrito}'),(17,'parou_promo','jogo','{pediu-para-sair}'),(18,'equipe','painel','{}'),(19,'lgpd','painel','{nao-contatar-lgpd}'),(20,'retro_jogo','jogo','{}'),(21,'retro_resp','painel','{}'),(22,'retro_recusa','painel','{}'),(23,'retro_texto','painel','{}')) x(n, k, o, e);
insert into bloq select telefone_chave from wa_contatos where nome like 'bloqueada%';
insert into wa_templates (conta_id, nome, categoria, status) values ('00000000-0000-0000-0000-0000000000aa','aulas_10x_dezembro','MARKETING','APPROVED'),('00000000-0000-0000-0000-0000000000aa','cobranca_lia_hoje_link','UTILITY','APPROVED'),('00000000-0000-0000-0000-0000000000aa','video_sistema_disponivel','UTILITY','APPROVED');
insert into perfis (id, telefone) values ('00000000-0000-0000-0000-000000000901','(81) 90000-0012'),('00000000-0000-0000-0000-000000000902','81 90000-0013'),('00000000-0000-0000-0000-000000000903','5581900000009');
insert into contratos (id, perfil_id) values ('00000000-0000-0000-0000-000000000c01','00000000-0000-0000-0000-000000000902');
insert into cobrancas (perfil_id, vencimento) values ('00000000-0000-0000-0000-000000000901', current_date), ('00000000-0000-0000-0000-000000000903', current_date - 3);
insert into wa_agenda (conta_id, contato_id, inicio, status) select conta_id, id, now() + interval '1 day', 'confirmado' from wa_contatos where nome in ('reuniao', 'bloqueada_reuniao');
insert into wa_etiqueta_entradas (conta_id, contato_id, etiqueta, em) select conta_id, id, 'aulas-inscrito', case when nome = 'aula' then now() - interval '5 days' else now() - interval '90 days' end from wa_contatos where nome in ('aula', 'aula_velha');
insert into wa_alerta_destinos (conta_id, contato_id) select conta_id, id from wa_contatos where nome = 'equipe';
-- o que já existia antes das fases
insert into jogo_leads (codigo, contato_id, origem) values ('J-VELHO', pg_temp.c('retro_jogo'), 'instagram');
insert into wa_mensagens (contato_id, conta_id, direcao, tipo, template_nome, criado_em) select id, conta_id, 'saida', 'template', 'aulas_10x_dezembro', '2026-12-10 10:00-03' from wa_contatos where nome in ('retro_resp', 'retro_recusa', 'retro_texto');
insert into wa_mensagens (contato_id, conta_id, direcao, tipo, texto, criado_em) values (pg_temp.c('retro_resp'), '00000000-0000-0000-0000-0000000000aa', 'entrada', 'button', 'Quero participar', '2026-12-11 10:00-03'), (pg_temp.c('retro_recusa'), '00000000-0000-0000-0000-0000000000aa', 'entrada', 'button', 'Parar promoções', '2026-12-11 10:00-03'), (pg_temp.c('retro_texto'), '00000000-0000-0000-0000-0000000000aa', 'entrada', 'text', 'bom dia', '2026-12-11 10:00-03');

\ir ../1-migracao.sql
\set ON_ERROR_STOP on
delete from private.chamadas;
-- portas de entrada
insert into wa_mensagens (contato_id, conta_id, direcao, tipo, texto) values (pg_temp.c('escreveu'), '00000000-0000-0000-0000-0000000000aa', 'entrada', 'text', 'Oi, quero saber da consultoria');
select pg_temp.t('quem escreve é atendido pela Lia', (select count(*) = 1 from private.chamadas));
insert into wa_mensagens (contato_id, conta_id, direcao, tipo, template_nome, criado_em) values (pg_temp.c('respondeu'), '00000000-0000-0000-0000-0000000000aa', 'saida', 'template', 'aulas_10x_dezembro', now() - interval '1 hour');
insert into wa_mensagens (contato_id, conta_id, direcao, tipo, texto) values (pg_temp.c('respondeu'), '00000000-0000-0000-0000-0000000000aa', 'entrada', 'button', 'Quero ver o vídeo');
insert into site_leads (contato_id, origem, aceite_texto) values (pg_temp.c('site'), 'home', 'Ao enviar, você autoriza esse contato.');
insert into jogo_leads (codigo, contato_id, origem) values ('J-A', pg_temp.c('jogo'), 'instagram'), ('J-B', pg_temp.c('parou_promo'), 'instagram');
insert into raiox_express_convites (id, codigo) values ('00000000-0000-0000-0000-000000000e01', 'ABC123');
insert into raiox_express (contato_id, convite_id) values (pg_temp.c('raiox'), '00000000-0000-0000-0000-000000000e01');
insert into crm_inscricao_paginas (id, nome, slug) values ('00000000-0000-0000-0000-000000000f01', 'Página', 'pagina');
insert into crm_inscricoes (id, pagina_id, origem, aceite_texto, confirmou_em, contato_id) values ('00000000-0000-0000-0000-000000000f02', '00000000-0000-0000-0000-000000000f01', 'pagina-x', 'Quero receber as mensagens.', now(), pg_temp.c('inscrita'));
select private.crm_inscricao_efetivar('00000000-0000-0000-0000-000000000f02');
delete from private.chamadas;
insert into wa_mensagens (contato_id, conta_id, direcao, tipo, texto) select id, conta_id, 'entrada', 'text', 'oi, tudo bem?' from wa_contatos where nome in ('saiu', 'bloqueada');
select pg_temp.t('a Lia não responde sozinha quem saiu ou está bloqueado', (select count(*) = 0 from private.chamadas));
select pg_temp.t('Raio-X Express grava prova com data, origem, convite e texto do aceite', exists (select 1 from wa_optin_provas p join wa_contatos c on c.optin_prova_id = p.id where c.nome = 'raiox' and p.tipo = 'raio_x' and p.nivel = 'marketing' and p.origem like '%ABC123' and p.aceite_texto like 'Concordo%terceiros.' and p.ocorreu_em is not null));
select pg_temp.t('inscrição grava a prova no registro novo', exists (select 1 from wa_optin_provas p join wa_contatos c on c.optin_prova_id = p.id where c.nome = 'inscrita' and p.tipo = 'inscricao' and p.nivel = 'marketing'));

create function pg_temp.g(k text, m text) returns jsonb language sql as $$ select public.wa_modelo_pode_enviar(pg_temp.c(k), 'modelo', m) $$;
-- marketing
select pg_temp.t('marketing: ' || k || case when e then ' recebe' else ' não recebe' end, (pg_temp.g(k, 'aulas_10x_dezembro') ->> 'pode')::boolean = e)
from (values ('site', true), ('jogo', true), ('raiox', true), ('inscrita', true), ('equipe', true), ('escreveu', false), ('respondeu', false), ('planilha', false), ('devedora', false), ('reuniao', false), ('aula', false), ('parou_promo', false), ('saiu', false), ('bloqueada', false), ('lgpd', false)) x(k, e);
select pg_temp.t('marketing com prova sai com base consentimento', pg_temp.g('raiox', 'aulas_10x_dezembro') ->> 'base' = 'consentimento');
select pg_temp.t('modelo de utilidade sem finalidade definida vale como marketing', pg_temp.g('escreveu', 'video_sistema_disponivel') ->> 'codigo' = 'sem_prova' and (pg_temp.g('jogo', 'video_sistema_disponivel') ->> 'pode')::boolean);
select pg_temp.t('sem dizer o modelo, vale a regra mais dura', (public.wa_modelo_pode_enviar(pg_temp.c('devedora')) ->> 'pode')::boolean = false);
-- operacional
select pg_temp.t('cobrança aberta libera modelo de cobrança', pg_temp.g('devedora', 'cobranca_lia_hoje_link') -> 'vinculo' ->> 'tabela' = 'cobrancas' and pg_temp.g('devedora', 'cobranca_lia_hoje_link') ->> 'base' = 'transacional');
select pg_temp.t('sem cobrança aberta, modelo de cobrança não sai', pg_temp.g('escreveu', 'cobranca_lia_hoje_link') ->> 'codigo' = 'sem_vinculo' and pg_temp.g('contrato', 'cobranca_lia_hoje_link') ->> 'codigo' = 'sem_vinculo');
select pg_temp.t('aceite de marketing não autoriza cobrar quem não deve', pg_temp.g('raiox', 'cobranca_lia_hoje_link') ->> 'codigo' = 'sem_vinculo');
select pg_temp.t('contrato ativo libera aviso de contrato', pg_temp.g('contrato', 'aviso_novo_numero_contrato') -> 'vinculo' ->> 'tabela' = 'contratos');
select pg_temp.t('reunião marcada libera lembrete de reunião', pg_temp.g('reuniao', 'reuniao_lembrete_hoje') -> 'vinculo' ->> 'tabela' = 'wa_agenda' and (pg_temp.g('devedora', 'reuniao_lembrete_hoje') ->> 'pode')::boolean = false);
select pg_temp.t('inscrição recente libera lembrete de aula; antiga não', (pg_temp.g('aula', 'aulas_lembrete_hoje') ->> 'pode')::boolean and not (pg_temp.g('aula_velha', 'aulas_lembrete_hoje') ->> 'pode')::boolean);
update cobrancas set pago_em = current_date where perfil_id = '00000000-0000-0000-0000-000000000901';
select pg_temp.t('depois de pagar, a cobrança deixa de sair', (pg_temp.g('devedora', 'cobranca_lia_hoje_link') ->> 'pode')::boolean = false);
update cobrancas set pago_em = null where perfil_id = '00000000-0000-0000-0000-000000000901';
-- bloqueio geral
select pg_temp.t('saiu e deve: bloqueado até em cobrança, com aviso para falar pessoalmente', pg_temp.g('saiu_devendo', 'cobranca_lia_hoje_link') ->> 'codigo' = 'optout' and pg_temp.g('saiu_devendo', 'cobranca_lia_hoje_link') -> 'contato_humano' ->> 'aviso' like 'Cobrança em aberto%');
select pg_temp.t('bloqueada com reunião: aviso para falar pessoalmente', pg_temp.g('bloqueada_reuniao', 'reuniao_lembrete_hoje') -> 'contato_humano' ->> 'aviso' like 'Reunião marcada%');
select pg_temp.t('saiu sem pendência: sem aviso', not (pg_temp.g('saiu', 'aulas_10x_dezembro') ? 'contato_humano'));
select pg_temp.t('texto livre: barra saída e bloqueio, libera os outros', not (public.wa_modelo_pode_enviar(pg_temp.c('saiu'), 'texto') ->> 'pode')::boolean and not (public.wa_modelo_pode_enviar(pg_temp.c('bloqueada'), 'texto') ->> 'pode')::boolean and (public.wa_modelo_pode_enviar(pg_temp.c('escreveu'), 'texto') ->> 'pode')::boolean and (public.wa_modelo_pode_enviar(pg_temp.c('parou_promo'), 'texto') ->> 'pode')::boolean);
-- fila de campanha, com a função real
insert into wa_disparos (id, conta_id, template_nome, categoria) values ('00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-0000000000aa', 'aulas_10x_dezembro', 'MARKETING'), ('00000000-0000-0000-0000-000000000d02', '00000000-0000-0000-0000-0000000000aa', 'cobranca_lia_hoje_link', 'UTILITY');
insert into wa_disparo_itens (disparo_id, contato_id) select '00000000-0000-0000-0000-000000000d01', id from wa_contatos where nome in ('escreveu', 'raiox', 'saiu', 'devedora');
insert into wa_disparo_itens (disparo_id, contato_id) select '00000000-0000-0000-0000-000000000d02', id from wa_contatos where nome in ('devedora', 'saiu_devendo', 'raiox');
update wa_contatos set optin = false where nome = 'devedora';
create temp table fila as select i.id, c.nome, d.template_nome m, public.wa_disparo_reservar(i.id) ->> 'acao' acao from wa_disparo_itens i join wa_contatos c on c.id = i.contato_id join wa_disparos d on d.id = i.disparo_id;
select pg_temp.t('fila: ' || nome || ' / ' || m || ' = ' || acao, acao = case when nome = 'raiox' and m like 'aulas%' or nome = 'devedora' and m like 'cobr%' then 'enviar' else 'pulado' end) from fila;
select pg_temp.t('fila: quem saiu e deve fica com o aviso no motivo', exists (select 1 from wa_disparo_itens i join fila f on f.id = i.id where f.nome = 'saiu_devendo' and i.erro like '%saiu da lista%Fale você mesmo%'));
-- contagem da tela de campanha bate com a trava
select pg_temp.t('contagem de marketing: ' || x.p, x.p = (select count(*) filter (where (g ->> 'pode')::boolean) || ' recebem, ' || count(*) filter (where not optout and g ->> 'codigo' in ('sem_prova', 'sem_marketing', 'optout')) || ' sem prova, ' || count(*) filter (where optout) || ' saíram' from (select optout, pg_temp.g(nome, 'aulas_10x_dezembro') g from wa_contatos) y))
  from (select (a ->> 'vao_receber') || ' recebem, ' || (a ->> 'sem_aceite') || ' sem prova, ' || (a ->> 'sairam') || ' saíram' p from (select private.wa_disparo_analise('aulas_10x_dezembro', 'pt_BR', null, '[]', null) -> 'publico' a) z) x;
select pg_temp.t('contagem de cobrança: só quem tem cobrança aberta', private.wa_disparo_analise('cobranca_lia_hoje_link', 'pt_BR', null, '[]', null) -> 'publico' ->> 'vao_receber' = '2');
-- automações
select pg_temp.t('automação de marketing exige prova de marketing', (public.wa_automacao_pode_enviar(pg_temp.c('escreveu'), 'marketing') ->> 'motivo') like 'Sem prova%' and (public.wa_automacao_pode_enviar(pg_temp.c('raiox'), 'marketing') ->> 'pode')::boolean);
select pg_temp.t('atendimento em 24 h continua para quem escreveu', (public.wa_automacao_pode_enviar(pg_temp.c('escreveu'), 'resposta') ->> 'pode')::boolean);
-- registro da base
insert into wa_mensagens (contato_id, conta_id, direcao, tipo, template_nome) values (pg_temp.c('devedora'), '00000000-0000-0000-0000-0000000000aa', 'saida', 'template', 'cobranca_lia_hoje_link'), (pg_temp.c('raiox'), '00000000-0000-0000-0000-0000000000aa', 'saida', 'template', 'aulas_10x_dezembro'), (pg_temp.c('planilha'), '00000000-0000-0000-0000-0000000000aa', 'saida', 'template', 'aulas_10x_dezembro');
select pg_temp.t('envio grava a base: vínculo, consentimento ou sem base', (select string_agg(c.nome || ':' || b.base || ':' || coalesce(b.vinculo_tabela, '-'), ',' order by b.id) from wa_envio_bases b join wa_contatos c on c.id = b.contato_id where c.nome <> 'respondeu') = 'devedora:transacional:cobrancas,raiox:consentimento:-,planilha:sem_base:-');
-- preenchimento retroativo
\ir ../3-gravar-provas.sql
select pg_temp.t('retroativo: jogo vira marketing; resposta vira conversa; recusa não vira prova', (pg_temp.g('retro_jogo', 'aulas_10x_dezembro') ->> 'pode')::boolean and not (pg_temp.g('retro_resp', 'aulas_10x_dezembro') ->> 'pode')::boolean and exists (select 1 from wa_contatos where nome = 'retro_resp' and optin_prova_id is not null) and exists (select 1 from wa_contatos where nome = 'retro_recusa' and optin_prova_id is null));
\ir ../4-aceites-confirmados.sql
select pg_temp.t('confirmados: quem tocou num botão recebe, com botão, modelo e data na prova', (pg_temp.g('retro_resp', 'aulas_10x_dezembro') ->> 'pode')::boolean and pg_temp.g('retro_resp', 'aulas_10x_dezembro') -> 'prova' ->> 'validacao' like 'Tocou em "Quero participar" em 11/12/2026 10:00, modelo aulas_10x_dezembro%confirmado pelo dono%');
select pg_temp.t('confirmados: quem não tocou recebe, e a prova diz que não há registro', (pg_temp.g('retro_texto', 'aulas_10x_dezembro') ->> 'pode')::boolean and pg_temp.g('retro_texto', 'aulas_10x_dezembro') -> 'prova' ->> 'validacao' like '%sem registro do aceite no CRM.' and exists (select 1 from wa_optin_provas p join wa_contatos c on c.optin_prova_id = p.id where c.nome = 'retro_texto' and p.aceite_texto is null));
select pg_temp.t('confirmados: quem só escreveu, recusou, veio de planilha ou respondeu depois continua fora', not exists (select 1 from (values ('escreveu'), ('retro_recusa'), ('planilha'), ('respondeu')) x(k) where (pg_temp.g(k, 'aulas_10x_dezembro') ->> 'pode')::boolean));
insert into raiox_express (contato_id) values (pg_temp.c('escreveu'));
select pg_temp.t('quem só escreveu e depois faz o Raio-X passa a receber', (pg_temp.g('escreveu', 'aulas_10x_dezembro') ->> 'pode')::boolean);
select pg_temp.t('nenhum erro nos gatilhos', (select count(*) = 0 from wa_log));
-- número da equipe fora da lista (é o caso do número do Mauricio): conversa e testes passam; campanha e automação continuam barradas
insert into wa_contatos (conta_id, telefone, telefone_chave, nome, etiquetas, optin, optout) values ('00000000-0000-0000-0000-0000000000aa', '5581900000095', 'k95', 'equipe_saiu', '{nao-contatar-lgpd}', true, true);
insert into wa_alerta_destinos (conta_id, contato_id) select conta_id, id from wa_contatos where nome = 'equipe_saiu';
insert into wa_disparo_itens (disparo_id, contato_id) select '00000000-0000-0000-0000-000000000d01', id from wa_contatos where nome = 'equipe_saiu';
select pg_temp.t('equipe fora da lista: conversa e envio individual passam', (public.wa_modelo_pode_enviar(pg_temp.c('equipe_saiu'), 'texto') ->> 'pode')::boolean and (pg_temp.g('equipe_saiu', 'aulas_10x_dezembro') ->> 'pode')::boolean and pg_temp.g('equipe_saiu', 'aulas_10x_dezembro') ->> 'finalidade' = 'marketing');
select pg_temp.t('equipe fora da lista: campanha e automação não vão', (select public.wa_disparo_reservar(i.id) ->> 'acao' from wa_disparo_itens i where i.contato_id = pg_temp.c('equipe_saiu')) = 'pulado' and not (public.wa_automacao_pode_enviar(pg_temp.c('equipe_saiu'), 'resposta') ->> 'pode')::boolean);
-- conta de cliente do CRM (e a de demonstração): segue como hoje
insert into wa_contatos (conta_id, telefone, telefone_chave, nome, optin, optout) values ('00000000-0000-0000-0000-0000000000bb', '5581900000091', 'k91', 'cli_com', true, false), ('00000000-0000-0000-0000-0000000000bb', '5581900000092', 'k92', 'cli_sem', false, false), ('00000000-0000-0000-0000-0000000000bb', '5581900000093', 'k93', 'cli_saiu', true, true);
insert into wa_disparo_itens (disparo_id, contato_id) select '00000000-0000-0000-0000-000000000d01', id from wa_contatos where nome like 'cli%';
create temp table fila2 as select c.nome, public.wa_disparo_reservar(i.id) ->> 'acao' acao from wa_disparo_itens i join wa_contatos c on c.id = i.contato_id where c.nome like 'cli%';
select pg_temp.t('conta de cliente: fila segue a marca de aceite, sem exigir prova', (select string_agg(nome || '=' || acao, ',' order by nome) from fila2) = 'cli_com=enviar,cli_saiu=pulado,cli_sem=pulado');
select pg_temp.t('conta de cliente: envio individual continua; quem saiu fica bloqueado', (pg_temp.g('cli_com', 'teste_analise_app') ->> 'pode')::boolean and (pg_temp.g('cli_sem', 'teste_analise_app') ->> 'pode')::boolean and pg_temp.g('cli_saiu', 'teste_analise_app') ->> 'codigo' = 'optout');
select pg_temp.t('conta de cliente: automação e contagem seguem como hoje', (public.wa_automacao_pode_enviar(pg_temp.c('cli_com'), 'marketing') ->> 'pode')::boolean and private.wa_modelo_tem_base(pg_temp.c('cli_com'), 'x') and not private.wa_modelo_tem_base(pg_temp.c('cli_sem'), 'x'));
-- outra conta não vê
select set_config('t.uid', '00000000-0000-0000-0000-0000000000ff', false), set_config('t.conta', '00000000-0000-0000-0000-0000000000bb', false);
select pg_temp.t('conta de cliente não consulta pessoa da principal', pg_temp.g('raiox', 'aulas_10x_dezembro') ->> 'codigo' = 'nao_encontrado');
select set_config('t.uid', '', false);
\ir ../9-desfazer.sql
select pg_temp.t('desfazer devolve ' || a.f || ' igual ao que era', a.d = pg_get_functiondef(a.f::regprocedure)) from antes a;
select pg_temp.t('desfazer remove as tabelas', to_regclass('public.wa_optin_provas') is null and to_regclass('public.wa_envio_bases') is null and to_regclass('public.wa_modelo_finalidades') is null);
select count(*) filter (where ok) || ' de ' || count(*) || ' passaram' as resultado from r;
