-- Teste de 7 dias como vínculo (OK do Mauricio em 23/12/2026). Rodar depois de 1-migracao.sql.
-- Os avisos do teste passam a exigir o acesso de teste registrado em acessos_temporarios, e não mais aceite de marketing.
-- A etiqueta "teste-7d" NÃO serve de vínculo: ela marca também quem só foi convidado.
-- Voltar atrás: delete from public.wa_modelo_finalidades where finalidade in ('teste', 'teste_pagamento');  (os avisos voltam a contar como marketing)
begin;
alter table public.wa_modelo_finalidades drop constraint wa_modelo_finalidades_tipo;
alter table public.wa_modelo_finalidades add constraint wa_modelo_finalidades_tipo
  check (finalidade in ('cobranca', 'contrato', 'reuniao', 'aula', 'interno', 'teste', 'teste_pagamento'));

-- acesso de teste desta pessoa. Página liberada e fim do teste: só com o teste valendo.
-- Pagamento: a rotina manda logo depois do fim, então vale também até 3 dias depois. Teste encerrado antes da hora não conta.
create or replace function private.wa_vinculo_teste(p_contato uuid, p_finalidade text)
returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object('tipo', 'teste', 'tabela', 'acessos_temporarios', 'id', a.id, 'em', a.ate,
           'texto', case when a.ate > now() then 'Teste de 7 dias ativo até ' else 'Teste de 7 dias encerrado em ' end || to_char(a.ate at time zone 'America/Recife', 'DD/MM "às" HH24:MI'))
    from public.wa_contatos c
    join public.perfis p on lower(p.email) = lower(c.email) or right(regexp_replace(coalesce(p.telefone, ''), '\D', '', 'g'), 8) = right(c.telefone, 8)
                         or exists (select 1 from private.a7_cadastro k where k.perfil_id = p.id and k.contato_id = c.id)
    join public.acessos_temporarios a on a.perfil_id = p.id
   where c.id = p_contato and c.conta_id = private.crm_conta_principal()
     and case when a.ate > now() then a.encerrado_em is null
              else p_finalidade = 'teste_pagamento' and a.ate > now() - interval '3 days' and (a.encerrado_em is null or a.encerrado_em >= a.ate) end
     and private.teste7d_contato(p.id) = c.id   -- a mesma ligação que as rotinas do teste usam para escolher o WhatsApp
   order by a.ate desc, a.id limit 1
$f$;
revoke all on function private.wa_vinculo_teste(uuid, text) from public, anon, authenticated;
grant execute on function private.wa_vinculo_teste(uuid, text) to service_role;
do $g$ begin if exists (select 1 from pg_roles where rolname = 'crm_executor') then grant execute on function private.wa_vinculo_teste(uuid, text) to crm_executor; end if; end $g$;

-- encaixa nas duas funções da trava; para sozinho se o texto delas tiver mudado
do $p$
declare v text;
  a1 constant text := E'  if p_finalidade not in (''cobranca'', ''contrato'') or';
  b1 constant text := E'  if p_finalidade in (''teste'', ''teste_pagamento'') then return private.wa_vinculo_teste(c.id, p_finalidade); end if;\n';
  a2 constant text := E'                 else ''Este modelo é só para a equipe.'' end);';
  b2 constant text := E'                 when ''teste'' then ''Este modelo é do teste de 7 dias e não encontrei teste ativo desta pessoa.''\n'
    || E'                 when ''teste_pagamento'' then ''Este modelo é do pagamento após o teste de 7 dias e não encontrei teste ativo, nem encerrado nos últimos 3 dias, desta pessoa.''\n';
begin
  v := pg_get_functiondef('private.wa_vinculo(uuid,text)'::regprocedure);
  if (length(v) - length(replace(v, a1, ''))) <> length(a1) or position('wa_vinculo_teste' in v) > 0 then raise exception 'wa_vinculo mudou: conferir antes'; end if;
  execute replace(v, a1, b1 || a1);
  v := pg_get_functiondef('public.wa_modelo_pode_enviar(uuid,text,text)'::regprocedure);
  if (length(v) - length(replace(v, a2, ''))) <> length(a2) or position('teste_pagamento' in v) > 0 then raise exception 'wa_modelo_pode_enviar mudou: conferir antes'; end if;
  execute replace(v, a2, b2 || a2);
end $p$;

insert into public.wa_modelo_finalidades (conta_id, template_nome, finalidade)
select private.crm_conta_principal(), x.t, x.f from (values
  ('mapas_teste_pagina_liberada', 'teste'), ('mapas_teste_fim_decisao', 'teste'), ('mapas_pagamento_apos_teste', 'teste_pagamento'),
  ('mapas_teste_passo_do_dia', 'teste'), ('mapas_cliente_respondeu', 'teste')) x(t, f);   -- estes dois com OK do Mauricio logo depois, em migração à parte
commit;
