-- Desfaz as Fases 1 e 2. Só faz sentido se 1-migracao.sql tiver sido aplicado. Volta as 5 funções ao texto de antes.
-- Perde o registro de provas e de bases de envio: exportar as duas tabelas antes, se já houver uso.
begin;
drop trigger if exists zz_wa_envio_base on public.wa_mensagens;
drop trigger if exists wa_optin_prova_msg on public.wa_mensagens;
drop trigger if exists wa_optin_prova_site on public.site_leads;
drop trigger if exists wa_optin_prova_jogo on public.jogo_leads;
drop trigger if exists wa_optin_prova_raiox on public.raiox_express;
do $p$
declare v text;
begin
  v := pg_get_functiondef('public.wa_disparo_reservar(uuid)'::regprocedure);
  v := regexp_replace(v, E'  -- \\[Fase 1\\] trava única por finalidade.*?  end if;\n', '');
  v := replace(v, E'if c.id is null or (not c.optin and c.conta_id is distinct from private.crm_conta_principal()) then   -- [Fase 1] o resto é conferido logo abaixo, na trava única', 'if c.id is null or not c.optin or c.optout then');
  execute replace(v, ' v_bq text; v_g jsonb;', ' v_bq text;');
  v := pg_get_functiondef('public.wa_automacao_pode_enviar(uuid,text,text)'::regprocedure);
  execute regexp_replace(v, E'    -- \\[Fase 1\\] marketing só com prova.*?    end if;\n', '');
  v := pg_get_functiondef('private.crm_inscricao_efetivar(uuid)'::regprocedure);
  execute regexp_replace(v, E'optin_prova_id = private\\.wa_optin_prova_criar\\([^\n]*\\),\n', E'optin_prova_id = i.id,\n');
  v := pg_get_functiondef('private.crm_ia_mensagem_chegou()'::regprocedure);
  execute regexp_replace(v, E'  -- \\[Fase 1\\] quem saiu da lista[^\n]*\n[^\n]*\n', '');
  v := pg_get_functiondef('private.wa_disparo_analise(text,text,text,jsonb,uuid)'::regprocedure);
  v := replace(replace(v, ' cross join lateral (select private.wa_modelo_tem_base(c.id, p_template) as base offset 0) fase1', ''), 'fase1.base', 'c.optin');
  execute replace(v, 'private.wa_modelo_tem_base(c.id, p_template)', 'c.optin');
end $p$;
update public.wa_contatos set optin_prova_id = null where optin_prova_id is not null;
alter table public.wa_contatos drop constraint wa_contatos_optin_prova_id_fkey;
alter table public.wa_contatos add constraint wa_contatos_optin_prova_id_fkey
  foreign key (optin_prova_id) references public.crm_inscricoes(id) on delete set null;
drop table if exists public.wa_envio_bases;
drop function if exists private.wa_envio_base_registrar();
drop function if exists private.wa_modelo_tem_base(uuid, text);
drop function if exists public.wa_modelo_pode_enviar(uuid, text, text);
drop function if exists private.wa_vinculo(uuid, text);
drop function if exists private.wa_vinculo_teste(uuid, text);
drop function if exists private.wa_modelo_finalidade(uuid, text);
drop table if exists public.wa_modelo_finalidades;
drop function if exists private.wa_optin_prova_mensagem();
drop function if exists private.wa_optin_prova_site();
drop function if exists private.wa_optin_prova_jogo();
drop function if exists private.wa_optin_prova_raiox();
drop function if exists private.wa_optin_prova_registrar(uuid, text, text, text, text, text, text, timestamptz, boolean);
drop function if exists private.wa_optin_prova_criar(uuid, text, text, text, text, text, text, timestamptz, boolean);
drop function if exists private.wa_optin_prova_valida(uuid, text);
drop table if exists public.wa_optin_provas;
commit;
