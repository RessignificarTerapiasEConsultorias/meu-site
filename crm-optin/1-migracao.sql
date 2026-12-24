-- =====================================================================
-- FASES 1 e 2 (versão 2) · prova de opt-in e envio de modelo por FINALIDADE
-- APLICADO EM PRODUÇÃO em 23/12/2026, com o OK do Mauricio. Para desfazer: 9-desfazer.sql
-- Substitui a versão de 20/12, que barrava todo modelo sem prova (inclusive cobrança e reunião).
--
-- Regras (23/12/2026):
--  a) Saiu da lista ou está em "não enviar": bloqueio geral na Lia, inclusive texto e envio individual pelo painel.
--     Se houver cobrança aberta ou reunião marcada, a resposta traz o aviso "fale você mesmo, fora da Lia".
--  b) Marketing: só com prova de nível "marketing" (formulário, diagnóstico, jogo, inscrição, ou validada pelo dono).
--     Quem só escreveu para o número tem prova de nível "conversa": é atendido em 24 h e não recebe marketing.
--  c) Cobrança, contrato, reunião e aula: passam com vínculo encontrado no banco, e o vínculo fica gravado como base transacional.
--  Modelo sem finalidade definida é tratado como marketing, mesmo que a Meta o chame de utilidade.
--  Contas de clientes do CRM (e a de demonstração, em análise na Meta): só o bloqueio geral vale. Prova e vínculo são da conta principal.
-- =====================================================================
begin;

-- 0) segurança: hoje nenhum contato tem optin_prova_id. Se algum tiver, para aqui.
do $$ begin
  if exists (select 1 from public.wa_contatos where optin_prova_id is not null) then
    raise exception 'Há contatos com optin_prova_id preenchido: revisar antes de trocar a referência.';
  end if;
end $$;

-- 1) registro de provas: uma linha por sinal de que a pessoa pediu contato
create table public.wa_optin_provas (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references public.crm_contas(id),
  contato_id uuid not null references public.wa_contatos(id) on delete cascade,
  tipo text not null constraint wa_optin_provas_tipo
    check (tipo in ('inscricao', 'formulario_site', 'raio_x', 'jogo', 'mensagem_recebida', 'anuncio', 'resposta_modelo', 'palavra_chave')),
  nivel text not null constraint wa_optin_provas_nivel check (nivel in ('conversa', 'marketing')),
  origem text,                              -- de onde a pessoa veio (botão do site, campanha, anúncio)
  referencia_tabela text not null,          -- tabela do registro original
  referencia_id text not null,              -- id do registro original
  aceite_texto text,                        -- texto que a pessoa aceitou, quando houve
  ocorreu_em timestamptz not null,          -- quando a pessoa deu o sinal
  retroativo boolean not null default false,
  validacao text,                           -- quando o dono validou à mão uma prova que não tem texto de aceite
  invalidada_em timestamptz,
  invalidada_motivo text,
  criado_em timestamptz not null default now()
);
comment on table public.wa_optin_provas is 'Prova de opt-in do WhatsApp: origem, data e referência do registro original. Grava só pelas funções private.wa_optin_prova_*.';
create index wa_optin_provas_contato on public.wa_optin_provas (contato_id, ocorreu_em);
create unique index wa_optin_provas_ref on public.wa_optin_provas (contato_id, referencia_tabela, referencia_id);
alter table public.wa_optin_provas enable row level security;
revoke all on public.wa_optin_provas from anon, authenticated;
grant select on public.wa_optin_provas to authenticated;
create policy "wa_optin_provas: master le" on public.wa_optin_provas for select to authenticated
  using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));

-- 2) o campo do contato passa a apontar para o registro de provas
alter table public.wa_contatos drop constraint wa_contatos_optin_prova_id_fkey;
alter table public.wa_contatos add constraint wa_contatos_optin_prova_id_fkey
  foreign key (optin_prova_id) references public.wa_optin_provas(id) on delete set null;

-- 3) funções de apoio
create or replace function private.wa_optin_prova_criar(p_contato uuid, p_tipo text, p_nivel text, p_origem text,
  p_ref_tabela text, p_ref_id text, p_aceite_texto text, p_ocorreu_em timestamptz, p_retroativo boolean default false)
returns uuid language plpgsql security definer set search_path to '' as $f$
declare v_id uuid; v_conta uuid;
begin
  select conta_id into v_conta from public.wa_contatos where id = p_contato;
  if v_conta is null then return null; end if;
  insert into public.wa_optin_provas (conta_id, contato_id, tipo, nivel, origem, referencia_tabela, referencia_id, aceite_texto, ocorreu_em, retroativo)
  values (v_conta, p_contato, p_tipo, p_nivel, nullif(left(btrim(coalesce(p_origem, '')), 120), ''), p_ref_tabela, p_ref_id,
          nullif(left(btrim(coalesce(p_aceite_texto, '')), 600), ''), coalesce(p_ocorreu_em, now()), coalesce(p_retroativo, false))
  on conflict (contato_id, referencia_tabela, referencia_id) do update set ocorreu_em = public.wa_optin_provas.ocorreu_em
  returning id into v_id;
  return v_id;
end $f$;

create or replace function private.wa_optin_prova_valida(p_prova uuid, p_nivel text default 'conversa')
returns boolean language sql stable security definer set search_path to '' as $f$
  select exists (select 1 from public.wa_optin_provas p where p.id = p_prova and p.invalidada_em is null and (p_nivel = 'conversa' or p.nivel = 'marketing'))
$f$;

-- cria a prova e aponta o contato para ela (se não tinha, se a anterior foi invalidada, ou se a nova é de nível maior)
create or replace function private.wa_optin_prova_registrar(p_contato uuid, p_tipo text, p_nivel text, p_origem text,
  p_ref_tabela text, p_ref_id text, p_aceite_texto text, p_ocorreu_em timestamptz, p_retroativo boolean default false)
returns uuid language plpgsql security definer set search_path to '' as $f$
declare v_id uuid; v_atual public.wa_optin_provas;
begin
  v_id := private.wa_optin_prova_criar(p_contato, p_tipo, p_nivel, p_origem, p_ref_tabela, p_ref_id, p_aceite_texto, p_ocorreu_em, p_retroativo);
  if v_id is null then return null; end if;
  select p.* into v_atual from public.wa_contatos c join public.wa_optin_provas p on p.id = c.optin_prova_id where c.id = p_contato;
  if v_atual.id is null or v_atual.invalidada_em is not null or (p_nivel = 'marketing' and v_atual.nivel = 'conversa') then
    update public.wa_contatos set optin_prova_id = v_id where id = p_contato and optin_prova_id is distinct from v_id;
  end if;
  return v_id;
end $f$;

-- 4) finalidade de cada modelo. O que não estiver aqui (ou for MARKETING na Meta) é marketing.
create table public.wa_modelo_finalidades (
  conta_id uuid not null references public.crm_contas(id),
  template_nome text not null,
  finalidade text not null constraint wa_modelo_finalidades_tipo check (finalidade in ('cobranca', 'contrato', 'reuniao', 'aula', 'interno')),
  definida_em timestamptz not null default now(),
  primary key (conta_id, template_nome)
);
alter table public.wa_modelo_finalidades enable row level security;
revoke all on public.wa_modelo_finalidades from anon, authenticated;
grant select on public.wa_modelo_finalidades to authenticated;
create policy "wa_modelo_finalidades: ver" on public.wa_modelo_finalidades for select to authenticated
  using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
insert into public.wa_modelo_finalidades (conta_id, template_nome, finalidade)
select private.crm_conta_principal(), x.t, x.f from (values
  ('cobranca_lia_5dias','cobranca'),('cobranca_lia_5dias_link','cobranca'),('cobranca_lia_3dias','cobranca'),('cobranca_lia_3dias_link','cobranca'),
  ('cobranca_lia_amanha','cobranca'),('cobranca_lia_amanha_link','cobranca'),('cobranca_lia_hoje','cobranca'),('cobranca_lia_hoje_link','cobranca'),
  ('cobranca_lia_atraso1','cobranca'),('cobranca_lia_atraso1_link','cobranca'),('cobranca_lia_atraso3','cobranca'),('cobranca_lia_atraso3_link','cobranca'),
  ('cobranca_lia_atraso7','cobranca'),('cobranca_lia_atraso7_link','cobranca'),('pagamento_lembrete_antes','cobranca'),('pagamento_lembrete_hoje','cobranca'),
  ('pagamento_lembrete_atraso','cobranca'),('pagamento_lembrete_atraso_2','cobranca'),
  ('aviso_novo_numero_contrato','contrato'),('aviso_novo_numero_mentoria','contrato'),
  ('reuniao_lembrete_vespera','reuniao'),('reuniao_lembrete_hoje','reuniao'),('reuniao_lembrete_1h','reuniao'),('reuniao_lembrete_minutos','reuniao'),('reuniao_marcada_link','reuniao'),
  ('aulas_inscricao_confirmada','aula'),('aulas_lembrete_vespera','aula'),('aulas_lembrete_hoje','aula'),('aulas_proxima_aula','aula'),('aulas_comecando_agora','aula'),
  ('aulas_feedback','aula'),('aula_gravacao_link','aula'),('lia_aulas_acompanhamento','aula'),
  ('relatorio_operacao','interno')) x(t, f);

create or replace function private.wa_modelo_finalidade(p_conta uuid, p_template text)
returns text language sql stable security definer set search_path to '' as $f$
  select case when p_template is null
           or exists (select 1 from public.wa_templates t where t.conta_id = p_conta and t.nome = p_template and upper(coalesce(t.categoria, '')) = 'MARKETING') then 'marketing'
         else coalesce((select f.finalidade from public.wa_modelo_finalidades f where f.conta_id = p_conta and f.template_nome = p_template), 'marketing') end
$f$;

-- 5) vínculo que justifica o modelo operacional. Devolve null quando não acha.
create or replace function private.wa_vinculo(p_contato uuid, p_finalidade text)
returns jsonb language plpgsql stable security definer set search_path to '' as $f$
declare c public.wa_contatos; v jsonb; v_perfis uuid[];
begin
  select * into c from public.wa_contatos where id = p_contato;
  if c.id is null then return null; end if;
  if p_finalidade = 'reuniao' then
    select jsonb_build_object('tipo', 'reuniao', 'tabela', 'wa_agenda', 'id', a.id, 'em', a.inicio,
             'texto', 'Reunião marcada para ' || to_char(a.inicio at time zone 'America/Recife', 'DD/MM "às" HH24:MI')) into v
      from public.wa_agenda a where a.contato_id = c.id and a.status = 'confirmado' and a.inicio > now() - interval '1 hour' order by a.inicio limit 1;
    return v;
  elsif p_finalidade = 'aula' then   -- inscrição recente: a etiqueta vale 60 dias, para não virar passe livre em turma futura
    select jsonb_build_object('tipo', 'aula', 'tabela', 'wa_etiqueta_entradas', 'id', e.etiqueta, 'em', e.em,
             'texto', 'Inscrição na aula em ' || to_char(e.em at time zone 'America/Recife', 'DD/MM')) into v
      from public.wa_etiqueta_entradas e where e.contato_id = c.id and (e.etiqueta in ('aulas-inscrito', 'aulas-no-grupo') or e.etiqueta like 'aulas-etapa:%') and e.removida_em is null
       and e.etiqueta = any (coalesce(c.etiquetas, '{}')) and e.em > now() - interval '60 days' order by e.em desc limit 1;
    return v;
  elsif p_finalidade = 'interno' then
    select jsonb_build_object('tipo', 'interno', 'tabela', 'wa_alerta_destinos', 'id', d.id, 'em', d.criado_em, 'texto', 'Número da equipe') into v
      from public.wa_alerta_destinos d where d.contato_id = c.id and d.ativo limit 1;
    return v;
  end if;
  if p_finalidade not in ('cobranca', 'contrato') or c.conta_id is distinct from private.crm_conta_principal() then return null; end if;
  -- mesma pessoa no painel: ligação direta, ou o mesmo número (com ou sem o nono dígito)
  select array_agg(p.id) into v_perfis from public.perfis p
   where p.id = c.perfil_id or private.wa_fone_chave(coalesce(private.crm_celular_br(p.telefone), regexp_replace(coalesce(p.telefone, ''), '\D', '', 'g'))) = c.telefone_chave;
  if v_perfis is null then return null; end if;
  select jsonb_build_object('tipo', 'cobranca', 'tabela', 'cobrancas', 'id', b.id, 'em', b.vencimento,
           'texto', 'Cobrança em aberto, vencimento ' || to_char(b.vencimento, 'DD/MM')) into v
    from public.cobrancas b left join public.contratos k on k.id = b.contrato_id
   where b.perfil_id = any (v_perfis) and b.pago_em is null and coalesce(k.ativo, true) order by b.vencimento limit 1;
  if v is null and p_finalidade = 'contrato' then
    select jsonb_build_object('tipo', 'contrato', 'tabela', 'contratos', 'id', k.id, 'em', k.data_inicio, 'texto', 'Contrato ativo') into v
      from public.contratos k where k.perfil_id = any (v_perfis) and k.ativo order by k.data_inicio desc nulls last limit 1;
  end if;
  return v;
end $f$;

-- 6) a trava única. p_modo 'texto' (conversa em 24 h) confere só o bloqueio geral; 'modelo' confere também a finalidade.
--    Sem o nome do modelo, vale a regra mais dura (marketing).
create or replace function public.wa_modelo_pode_enviar(p_contato uuid, p_modo text default 'modelo', p_template text default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $f$
declare c public.wa_contatos; v_bq text; p public.wa_optin_provas; v_fin text; v_vin jsonb; v_hum jsonb; v_cod text; v_mot text;
begin
  if (select auth.uid()) is not null and not private.crm_membro_algum() then
    raise exception 'Só o master pode ver.' using errcode = '42501';
  end if;
  select * into c from public.wa_contatos where id = p_contato;
  if c.id is null or ((select auth.uid()) is not null and not (c.conta_id = any ((select private.crm_minhas_contas())::uuid[]))) then
    return jsonb_build_object('pode', false, 'codigo', 'nao_encontrado', 'motivo', 'Pessoa não encontrada.');
  end if;
  -- número da própria equipe (recebe alertas, relatórios e testes): passa mesmo fora da lista. Campanha e automação continuam conferindo a saída por conta própria.
  v_vin := private.wa_vinculo(c.id, 'interno');
  if v_vin is not null then
    return jsonb_build_object('pode', true, 'codigo', 'ok', 'finalidade', private.wa_modelo_finalidade(c.conta_id, p_template), 'base', 'transacional', 'vinculo', v_vin);
  end if;
  -- a) bloqueio geral
  v_bq := private.wa_bloqueio_nome(c.telefone_chave);
  if coalesce(c.optout, false) or 'nao-contatar-lgpd' = any (coalesce(c.etiquetas, '{}')) then
    v_cod := 'optout'; v_mot := 'Esta pessoa saiu da lista. A Lia não envia nada para ela.';
  elsif v_bq is not null then
    v_cod := 'bloqueado'; v_mot := 'Esta pessoa está na lista de não enviar ("' || v_bq || '"). A Lia não envia nada para ela.';
  end if;
  if v_cod is not null then
    v_hum := coalesce(private.wa_vinculo(c.id, 'cobranca'), private.wa_vinculo(c.id, 'reuniao'));
    return jsonb_build_object('pode', false, 'codigo', v_cod, 'motivo', v_mot)
        || case when v_hum is null then '{}'::jsonb else jsonb_build_object('contato_humano', v_hum || jsonb_build_object('aviso', (v_hum ->> 'texto') || '. Fale você mesmo, por ligação ou outro aparelho.')) end;
  end if;
  if lower(coalesce(p_modo, 'modelo')) = 'texto' then return jsonb_build_object('pode', true, 'codigo', 'ok'); end if;
  -- conta de cliente do CRM: segue a regra de hoje, com a marca de aceite conferida na fila e no teste
  if c.conta_id is distinct from private.crm_conta_principal() then return jsonb_build_object('pode', true, 'codigo', 'ok'); end if;
  v_fin := private.wa_modelo_finalidade(c.conta_id, p_template);
  -- c) operacional: só com vínculo encontrado no banco. Aceite de marketing não substitui o vínculo (evita cobrar quem não deve).
  if v_fin <> 'marketing' then
    v_vin := private.wa_vinculo(c.id, v_fin);
    if v_vin is not null then
      return jsonb_build_object('pode', true, 'codigo', 'ok', 'finalidade', v_fin, 'base', 'transacional', 'vinculo', v_vin);
    end if;
    return jsonb_build_object('pode', false, 'codigo', 'sem_vinculo', 'finalidade', v_fin, 'motivo',
      case v_fin when 'cobranca' then 'Este modelo é de cobrança e não encontrei cobrança em aberto desta pessoa.'
                 when 'contrato' then 'Este modelo é de contrato e não encontrei contrato ativo desta pessoa.'
                 when 'reuniao' then 'Este modelo é de reunião e não encontrei reunião marcada com esta pessoa.'
                 when 'aula' then 'Este modelo é de aula e não encontrei inscrição recente desta pessoa.'
                 else 'Este modelo é só para a equipe.' end);
  end if;
  -- b) marketing: só com prova de aceite
  if 'pediu-para-sair' = any (coalesce(c.etiquetas, '{}')) then
    return jsonb_build_object('pode', false, 'codigo', 'sem_marketing', 'finalidade', v_fin, 'motivo', 'Esta pessoa pediu para parar as promoções.');
  end if;
  select * into p from public.wa_optin_provas x where x.id = c.optin_prova_id and x.invalidada_em is null and x.nivel = 'marketing';
  if p.id is not null then
    return jsonb_build_object('pode', true, 'codigo', 'ok', 'finalidade', v_fin, 'base', 'consentimento',
      'prova', jsonb_build_object('id', p.id, 'tipo', p.tipo, 'em', p.ocorreu_em, 'validacao', p.validacao));
  end if;
  return jsonb_build_object('pode', false, 'codigo', 'sem_prova', 'finalidade', v_fin, 'motivo',
    'Sem prova de opt-in para marketing: esta pessoa ainda não aceitou por formulário, diagnóstico, jogo ou inscrição.');
end $f$;
revoke all on function public.wa_modelo_pode_enviar(uuid, text, text) from public, anon;
grant execute on function public.wa_modelo_pode_enviar(uuid, text, text) to authenticated, service_role;

-- contagem da tela de campanha: "sem aceite" passa a ser quem a trava barraria (saída e lista de não enviar já têm contagem própria)
create or replace function private.wa_modelo_tem_base(p_contato uuid, p_template text)
returns boolean language sql stable security definer set search_path to '' as $f$
  select case when c.conta_id is distinct from private.crm_conta_principal() then coalesce(c.optin, false)
              else coalesce(public.wa_modelo_pode_enviar(p_contato, 'modelo', p_template) ->> 'codigo', '') in ('ok', 'bloqueado') end
    from public.wa_contatos c where c.id = p_contato
$f$;

-- 7) registro da base de cada modelo enviado (consentimento ou vínculo). Vale para qualquer porta de saída, porque olha a mensagem gravada.
create table public.wa_envio_bases (
  id bigint generated always as identity primary key,
  conta_id uuid not null references public.crm_contas(id),
  contato_id uuid not null references public.wa_contatos(id) on delete cascade,
  mensagem_id uuid not null unique,
  template_nome text not null,
  finalidade text not null,
  base text not null constraint wa_envio_bases_base check (base in ('consentimento', 'transacional', 'sem_base')),
  prova_id uuid references public.wa_optin_provas(id) on delete set null,
  vinculo_tabela text, vinculo_id text, vinculo_texto text,
  criado_em timestamptz not null default now()
);
create index wa_envio_bases_contato on public.wa_envio_bases (contato_id, criado_em desc);
create index wa_envio_bases_sem on public.wa_envio_bases (conta_id, criado_em desc) where base = 'sem_base';
alter table public.wa_envio_bases enable row level security;
revoke all on public.wa_envio_bases from anon, authenticated;
grant select on public.wa_envio_bases to authenticated;
create policy "wa_envio_bases: ver" on public.wa_envio_bases for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
create or replace function private.wa_envio_base_registrar()
returns trigger language plpgsql security definer set search_path to '' as $f$
declare g jsonb; v_conta uuid;
begin
  begin
    select conta_id into v_conta from public.wa_contatos where id = new.contato_id;
    if v_conta is distinct from private.crm_conta_principal() then return new; end if;
    g := public.wa_modelo_pode_enviar(new.contato_id, 'modelo', new.template_nome);
    insert into public.wa_envio_bases (conta_id, contato_id, mensagem_id, template_nome, finalidade, base, prova_id, vinculo_tabela, vinculo_id, vinculo_texto)
    values (v_conta, new.contato_id, new.id, new.template_nome, coalesce(g ->> 'finalidade', 'bloqueado'), coalesce(g ->> 'base', 'sem_base'),
            (g -> 'prova' ->> 'id')::uuid, g -> 'vinculo' ->> 'tabela', g -> 'vinculo' ->> 'id', coalesce(g -> 'vinculo' ->> 'texto', g ->> 'motivo'))
    on conflict (mensagem_id) do nothing;
  exception when others then   -- nunca atrapalha o envio
    begin insert into public.wa_log (tipo, dados) values ('erro_envio_base', jsonb_build_object('mensagem', new.id, 'erro', left(sqlerrm, 300))); exception when others then null; end;
  end;
  return new;
end $f$;
create trigger zz_wa_envio_base after insert on public.wa_mensagens
  for each row when (new.direcao = 'saida' and new.template_nome is not null) execute function private.wa_envio_base_registrar();

-- 8) portas de entrada gravam a prova sozinhas (gatilhos; as funções das portas não mudam)
-- 8a) mensagem que a pessoa manda: nível "conversa", não libera marketing (inclui anúncio que abre o WhatsApp e resposta a um modelo)
create or replace function private.wa_optin_prova_mensagem()
returns trigger language plpgsql security definer set search_path to '' as $f$
declare c public.wa_contatos; v_modelo boolean;
begin
  begin
    if new.direcao <> 'entrada' or new.contato_id is null then return new; end if;
    select * into c from public.wa_contatos where id = new.contato_id;
    if c.id is null or c.optout or private.wa_optin_prova_valida(c.optin_prova_id) then return new; end if;
    -- recusa não é prova ("Parar promoções", "não quero receber", "agora não", "sair")
    if lower(btrim(coalesce(new.texto, ''))) ~ '^(parar|pare|sair|n[aã]o quero|agora n[aã]o|descadastr|remover)' then return new; end if;
    v_modelo := exists (select 1 from public.wa_mensagens t where t.contato_id = c.id and t.direcao = 'saida'
                           and t.template_nome is not null and t.criado_em < new.criado_em);
    perform private.wa_optin_prova_registrar(c.id,
      case when v_modelo then 'resposta_modelo' when c.origem = 'anuncio' then 'anuncio' else 'mensagem_recebida' end,
      'conversa', c.origem, 'wa_mensagens', new.id::text, null, new.criado_em, false);
  exception when others then   -- nunca atrapalha o recebimento da mensagem
    begin insert into public.wa_log (tipo, dados) values ('erro_optin_prova', jsonb_build_object('mensagem', new.id, 'erro', left(sqlerrm, 300))); exception when others then null; end;
  end;
  return new;
end $f$;
create trigger wa_optin_prova_msg after insert on public.wa_mensagens
  for each row execute function private.wa_optin_prova_mensagem();

-- 8b) formulário do site (Sessão Estratégica e /terapia): o texto do aceite já fica em site_leads
create or replace function private.wa_optin_prova_site()
returns trigger language plpgsql security definer set search_path to '' as $f$
begin
  begin
    if new.contato_id is not null then
      perform private.wa_optin_prova_registrar(new.contato_id, 'formulario_site', 'marketing', new.origem, 'site_leads', new.id::text, new.aceite_texto, new.criado_em, false);
    end if;
  exception when others then
    begin insert into public.wa_log (tipo, dados) values ('erro_optin_prova', jsonb_build_object('site_lead', new.id, 'erro', left(sqlerrm, 300))); exception when others then null; end;
  end;
  return new;
end $f$;
create trigger wa_optin_prova_site after insert on public.site_leads
  for each row execute function private.wa_optin_prova_site();

-- 8c) Jogo do Empreendedor
create or replace function private.wa_optin_prova_jogo()
returns trigger language plpgsql security definer set search_path to '' as $f$
begin
  begin
    if new.contato_id is not null then
      perform private.wa_optin_prova_registrar(new.contato_id, 'jogo', 'marketing', new.origem, 'jogo_leads', new.codigo,
        'Ao continuar, a pessoa autorizou a Ressignificar a mandar o mapa do Jogo do Empreendedor e falar com ela pelo WhatsApp. (jogo, versão 2)', new.criado_em, false);
    end if;
  exception when others then
    begin insert into public.wa_log (tipo, dados) values ('erro_optin_prova', jsonb_build_object('jogo', new.codigo, 'erro', left(sqlerrm, 300))); exception when others then null; end;
  end;
  return new;
end $f$;
create trigger wa_optin_prova_jogo after insert on public.jogo_leads
  for each row execute function private.wa_optin_prova_jogo();

-- 8d) Raio-X Express: a página só deixa começar com a caixinha de aceite marcada (areademembros/raio-x.html).
--     Aqui fica guardado o texto exato da caixinha. Se o texto da página mudar, mudar aqui também.
create or replace function private.wa_optin_prova_raiox()
returns trigger language plpgsql security definer set search_path to '' as $f$
begin
  begin
    if new.contato_id is not null then
      perform private.wa_optin_prova_registrar(new.contato_id, 'raio_x', 'marketing',
        'raio-x-express' || coalesce((select ' · convite ' || v.codigo from public.raiox_express_convites v where v.id = new.convite_id), ''), 'raiox_express', new.id::text,
        'Concordo que a Ressignificar (Mauricio Pinho) use minhas respostas para preparar a Sessão Estratégica e fale comigo pelo WhatsApp, conforme a LGPD. Nada é publicado nem compartilhado com terceiros.',
        new.criado_em, false);
    end if;
  exception when others then
    begin insert into public.wa_log (tipo, dados) values ('erro_optin_prova', jsonb_build_object('raiox', new.id, 'erro', left(sqlerrm, 300))); exception when others then null; end;
  end;
  return new;
end $f$;
create trigger wa_optin_prova_raiox after insert on public.raiox_express
  for each row execute function private.wa_optin_prova_raiox();

-- 9) remendos nas funções que já existem. Cada remendo acha um trecho exato da função atual;
--    se a função tiver mudado e o trecho não existir, a migration para e nada é aplicado.
do $p$
declare v text; n text;
  a_res constant text := E'  -- quem tocou em "Parar promoções" não recebe disparo de MARKETING (utilitários continuam)\n';
  b_res constant text := E'  -- [Fase 1] trava única por finalidade: marketing com prova, operacional com vínculo\n'
    || E'  v_g := public.wa_modelo_pode_enviar(c.id, ''modelo'', d.template_nome);\n'
    || E'  if c.optout or (v_g ->> ''pode'')::boolean is not true then\n'
    || E'    update public.wa_disparo_itens set status = ''pulado'', erro = coalesce(v_g ->> ''motivo'', ''Saiu da lista'') || coalesce('' '' || (v_g -> ''contato_humano'' ->> ''aviso''), '''') where id = i.id;\n'
    || E'    return jsonb_build_object(''acao'', ''pulado'');\n'
    || E'  end if;\n';
  -- a marca antiga "aceite" (optin) deixa de decidir: quem decide é a prova ou o vínculo
  a_opt constant text := E'if c.id is null or not c.optin or c.optout then';
  b_opt constant text := E'if c.id is null or (not c.optin and c.conta_id is distinct from private.crm_conta_principal()) then   -- [Fase 1] o resto é conferido logo abaixo, na trava única';
  a_dec constant text := E'm public.wa_mensagens; v_bq text;\n';
  b_dec constant text := E'm public.wa_mensagens; v_bq text; v_g jsonb;\n';
  a_aut constant text := E'  if v_tipo = ''marketing'' then\n    v_dias := ';
  b_aut constant text := E'  if v_tipo = ''marketing'' then\n'
    || E'    -- [Fase 1] marketing só com prova de opt-in de nível marketing\n'
    || E'    if c.conta_id = private.crm_conta_principal() and not private.wa_optin_prova_valida(c.optin_prova_id, ''marketing'') then\n'
    || E'      return jsonb_build_object(''pode'', false, ''acao'', ''parar'', ''motivo'', ''Sem prova de opt-in para marketing'');\n'
    || E'    end if;\n'
    || E'    v_dias := ';
  a_ia constant text := E'  if not exists (select 1 from public.crm_ia_config c join public.crm_contas k on k.id = c.conta_id where c.conta_id = new.conta_id and c.ativo and c.auto_ativo and k.ativa) then return new; end if;\n';
  b_ia constant text := E'  -- [Fase 1] quem saiu da lista ou está em não enviar: a Lia não responde sozinha, quem fala é uma pessoa\n'
    || E'  if (public.wa_modelo_pode_enviar(new.contato_id, ''texto'') ->> ''pode'')::boolean is false then return new; end if;\n';
  a_ins constant text := E'    optin_prova_id = i.id,\n';
  b_ins constant text := E'    optin_prova_id = private.wa_optin_prova_criar(c.id, ''inscricao'', ''marketing'', i.origem, ''crm_inscricoes'', i.id::text, i.aceite_texto, coalesce(i.confirmou_em, now()), false),\n';
begin
  -- 9a) fila de campanhas
  v := pg_get_functiondef('public.wa_disparo_reservar(uuid)'::regprocedure);
  if position('wa_modelo_pode_enviar' in v) = 0 then
    if position(a_res in v) = 0 or position(a_opt in v) = 0 or position(a_dec in v) = 0 then raise exception 'Trecho não encontrado em wa_disparo_reservar: a função mudou, revisar o remendo.'; end if;
    n := replace(replace(replace(v, a_res, b_res || a_res), a_opt, b_opt), a_dec, b_dec);
    if n = v then raise exception 'Trecho não encontrado em wa_disparo_reservar: a função mudou, revisar o remendo.'; end if;
    execute n;
  end if;
  -- 9b) automações e fluxos
  v := pg_get_functiondef('public.wa_automacao_pode_enviar(uuid,text,text)'::regprocedure);
  if position('wa_optin_prova_valida' in v) = 0 then
    n := replace(v, a_aut, b_aut);
    if n = v then raise exception 'Trecho não encontrado em wa_automacao_pode_enviar: a função mudou, revisar o remendo.'; end if;
    execute n;
  end if;
  -- 9c) página de inscrição: grava a prova no registro novo
  v := pg_get_functiondef('private.crm_inscricao_efetivar(uuid)'::regprocedure);
  if position('wa_optin_prova_criar' in v) = 0 then
    n := replace(v, a_ins, b_ins);
    if n = v then raise exception 'Trecho não encontrado em crm_inscricao_efetivar: a função mudou, revisar o remendo.'; end if;
    execute n;
  end if;
  -- 9d) resposta automática da Lia
  v := pg_get_functiondef('private.crm_ia_mensagem_chegou()'::regprocedure);
  if position('wa_modelo_pode_enviar' in v) = 0 then
    n := replace(v, a_ia, b_ia || a_ia);
    if n = v then raise exception 'Trecho não encontrado em crm_ia_mensagem_chegou: a função mudou, revisar o remendo.'; end if;
    execute n;
  end if;
  -- 9e) contagem de quem vai receber, na tela de campanha
  v := pg_get_functiondef('private.wa_disparo_analise(text,text,text,jsonb,uuid)'::regprocedure);
  if position('wa_modelo_tem_base' in v) = 0 then
    n := replace(replace(replace(v, 'filter (where c.optin and', 'filter (where fase1.base and'), 'filter (where not c.optin and', 'filter (where not fase1.base and'),
                 E'    from public.wa_contatos c where v_pub is null', E'    from public.wa_contatos c cross join lateral (select private.wa_modelo_tem_base(c.id, p_template) as base offset 0) fase1 where v_pub is null');
    n := replace(n, E'     where c.optin and not c.optout and not private.wa_sem_disparo', E'     where private.wa_modelo_tem_base(c.id, p_template) and not c.optout and not private.wa_sem_disparo');
    if position('c.optin' in n) > 0 or position('fase1 where' in n) = 0 then raise exception 'Trecho não encontrado em wa_disparo_analise: a função mudou, revisar o remendo.'; end if;
    execute n;
  end if;
end $p$;

-- 10) funções internas: só o banco e o servidor usam
do $g$
declare f text;
begin
  foreach f in array array[
    'private.wa_optin_prova_criar(uuid,text,text,text,text,text,text,timestamptz,boolean)',
    'private.wa_optin_prova_registrar(uuid,text,text,text,text,text,text,timestamptz,boolean)',
    'private.wa_optin_prova_valida(uuid,text)', 'private.wa_modelo_finalidade(uuid,text)', 'private.wa_vinculo(uuid,text)', 'private.wa_modelo_tem_base(uuid,text)',
    'private.wa_envio_base_registrar()', 'private.wa_optin_prova_mensagem()', 'private.wa_optin_prova_site()', 'private.wa_optin_prova_jogo()', 'private.wa_optin_prova_raiox()'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    if exists (select 1 from pg_roles where rolname = 'crm_executor') then execute 'grant execute on function ' || f || ' to crm_executor'; end if;
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $g$;

commit;
-- Depois de aplicar: 2-conferir-antes.sql (só leitura) e, com OK, 3-gravar-provas.sql e 4-aceites-confirmados.sql.
