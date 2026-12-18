-- Raio-X Empresarial · refino de 18/12/2026
-- PRÉVIA: ainda NÃO aplicada no banco. Aplicar só com o OK do Mauricio, ANTES de publicar as páginas novas.
-- (As páginas novas também funcionam sem esta migração: sem as colunas e funções novas, contam como hoje
--  e o link público do Express avisa que ainda não está disponível.)
--
-- Parte 1 · contexto e versão da rodada (Completo e Express dos clientes com login)
--   - raiox_rodadas.contexto: 'cliente' (consultoria ativa, padrão) ou 'captacao' (lead indo para a Sessão Estratégica).
--   - raiox_rodadas.versao: as rodadas que já existem ficam com 1; as novas nascem com 2.
--   - raiox_criar_rodada aceita p_contexto (opcional). Rodada de captação já nasce com o resultado liberado.
-- Parte 2 · Raio-X Express público (lead sem login, pelo celular)
--   - raiox_express_convites: convites gerados na gestão (link /raio-x-express/?c=CODIGO), com a opção de NÃO
--     mostrar o resultado na hora (para apresentar ao vivo na Sessão Estratégica).
--   - raiox_express: cada Raio-X Express público. Só é acessado por funções; quem não tem login nunca lê a tabela.
--     O lead recebe um token secreto (48 caracteres) ao começar e só consegue salvar, enviar e ler o PRÓPRIO Raio-X.
--   - Proteção contra abuso no mesmo padrão do Jogo: campo isca, tempo mínimo, limite por hora (geral e por
--     aparelho/rede) e por dia (por número).
--   - CRM: o contato fica com o primeiro nome e a etiqueta "Raio-X Express"; a nota guarda o nome completo e,
--     ao enviar, o resumo dos pilares (críticos primeiro) e um alerta para o Mauricio.
-- Parte 3 · blindagem: quem não tem login (anon) perde qualquer acesso direto às tabelas do Raio-X dos clientes.
-- Parte 4 · WhatsApp com o 9 (+55 81 99286-4351) nas páginas de Mapas do Mauricio guardadas no banco.
--
-- Nada é apagado: nenhuma rodada, resposta, resultado, liberação ou login muda.

begin;

-- ===================================================================== Parte 1
alter table public.raiox_rodadas
  add column if not exists contexto text not null default 'cliente',
  add column if not exists versao smallint not null default 1;
alter table public.raiox_rodadas alter column versao set default 2;   -- as que já existem ficaram com 1

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'raiox_rodadas_contexto_chk') then
    alter table public.raiox_rodadas add constraint raiox_rodadas_contexto_chk check (contexto in ('cliente', 'captacao'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'raiox_rodadas_versao_chk') then
    alter table public.raiox_rodadas add constraint raiox_rodadas_versao_chk check (versao between 1 and 20);
  end if;
end $$;

drop function if exists public.raiox_criar_rodada(uuid, text);

create or replace function public.raiox_criar_rodada(p_perfil uuid, p_modo text default 'completo', p_contexto text default null)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_id uuid; v_n int; v_emp uuid; v_modo text := coalesce(nullif(p_modo, ''), 'completo'); v_ctx text;
begin
  if not private.raiox_pode('criar') then raise exception 'Sem permissão para criar o Raio-X.'; end if;
  if v_modo not in ('completo', 'express') then raise exception 'Tipo de Raio-X inválido.'; end if;
  v_ctx := coalesce(nullif(p_contexto, ''), case when v_modo = 'express' then 'captacao' else 'cliente' end);
  if v_ctx not in ('cliente', 'captacao') then raise exception 'Contexto do Raio-X inválido.'; end if;
  if not exists (select 1 from public.perfis where id = p_perfil and papel = 'cliente') then raise exception 'O Raio-X é só para perfis de cliente.'; end if;
  select coalesce(max(numero), 0) + 1 into v_n from public.raiox_rodadas where perfil_id = p_perfil;
  select empresa_id into v_emp from public.empresa_membros where perfil_id = p_perfil limit 1;
  insert into public.raiox_rodadas (perfil_id, empresa_id, numero, modo, contexto, versao)
    values (p_perfil, v_emp, v_n, v_modo, v_ctx, 2) returning id into v_id;
  insert into public.raiox_liberacoes (rodada_id, pode_ver_resultado) values (v_id, v_ctx = 'captacao');
  return v_id;
end $function$;

revoke all on function public.raiox_criar_rodada(uuid, text, text) from public, anon;
grant execute on function public.raiox_criar_rodada(uuid, text, text) to authenticated, service_role;

-- ===================================================================== Parte 2
create table if not exists public.raiox_express_convites (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[A-Z0-9]{6}$'),
  nome text check (nome is null or char_length(nome) <= 120),
  mostrar_resultado boolean not null default true,
  ativo boolean not null default true,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

create table if not exists public.raiox_express (
  id uuid primary key default gen_random_uuid(),
  token text not null unique check (token ~ '^[0-9a-f]{48}$'),
  convite_id uuid references public.raiox_express_convites(id) on delete set null,
  conta_id uuid,
  contato_id uuid,
  nome text, nome_completo text, telefone text, email text, empresa text, uf text, cidade text,
  estado jsonb,
  dados jsonb,
  mostrar_resultado boolean not null default true,
  status text not null default 'em_andamento' check (status in ('em_andamento', 'concluida')),
  versao smallint not null default 2,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  concluido_em timestamptz
);
create index if not exists raiox_express_criado_idx on public.raiox_express (criado_em desc);
create index if not exists raiox_express_convite_idx on public.raiox_express (convite_id);

alter table public.raiox_express enable row level security;
alter table public.raiox_express_convites enable row level security;
-- ninguém escreve direto nas tabelas: só pelas funções abaixo. Quem tem login de equipe só LÊ, pela política.
revoke all on public.raiox_express, public.raiox_express_convites from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'crm_executor') then
    revoke all on public.raiox_express, public.raiox_express_convites from crm_executor;
  end if;
end $$;
grant select on public.raiox_express, public.raiox_express_convites to authenticated;
grant all on public.raiox_express, public.raiox_express_convites to service_role;
drop policy if exists "raiox_express equipe ver" on public.raiox_express;
create policy "raiox_express equipe ver" on public.raiox_express for select to authenticated using (private.raiox_pode('ver_respostas'));
drop policy if exists "raiox_express_convites equipe ver" on public.raiox_express_convites;
create policy "raiox_express_convites equipe ver" on public.raiox_express_convites for select to authenticated using (private.raiox_staff());

-- começar: valida, protege contra abuso, grava o contato no CRM e devolve o token secreto do lead
create or replace function public.raiox_express_iniciar(p_nome text, p_telefone text, p_email text default null, p_empresa text default null,
  p_uf text default null, p_cidade text default null, p_convite text default null, p_ms integer default 0, p_isca text default null,
  p_nome_completo text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_conta uuid := private.crm_conta_principal(); c public.wa_contatos; v_nome text; v_comp text; v_bruto text; v_dig text; v_tel text;
  v_intl boolean := false; v_chave text; v_ip text; v_ipbruto text; n_glob int; n_ip int := 0; n_tel int;
  v_conv public.raiox_express_convites; v_token text; v_id uuid; v_email text; v_emp text; v_uf text; v_cid text;
  v_aceite constant text := 'Ao continuar, a pessoa autorizou a Ressignificar (Mauricio Pinho) a usar as respostas do Raio-X Express para preparar a Sessão Estratégica e a falar com ela pelo WhatsApp. (raio-x express, versão 1)';
begin
  if v_conta is null then return jsonb_build_object('ok', false, 'codigo', 'rede'); end if;
  perform private.crm_conta_fixar(v_conta);

  v_nome := regexp_replace(btrim(coalesce(p_nome, '')), '[[:space:]]+', ' ', 'g');
  if length(v_nome) < 2 or length(v_nome) > 80 or v_nome !~ '[[:alpha:]]' or v_nome ~* '(https?:|www\.|<|>|[0-9])' then
    return jsonb_build_object('ok', false, 'codigo', 'nome', 'erro', 'Escreva o seu nome.');
  end if;
  v_comp := nullif(left(regexp_replace(btrim(coalesce(p_nome_completo, '')), '[[:space:]]+', ' ', 'g'), 120), '');
  if v_comp is not null and (v_comp ~* '(https?:|www\.|<|>|[0-9])' or lower(v_comp) = lower(v_nome)) then v_comp := null; end if;

  v_bruto := btrim(coalesce(p_telefone, ''));
  if v_bruto ~ '^(\+|00)' then
    v_dig := regexp_replace(regexp_replace(v_bruto, '[^0-9]', '', 'g'), '^00', '');
    if v_dig ~ '^55' then v_tel := private.crm_celular_br(v_dig);
    elsif v_dig ~ '^[1-9][0-9]{7,14}$' then v_tel := v_dig; v_intl := true; end if;
  else
    v_tel := private.crm_celular_br(v_bruto);
  end if;
  if v_tel is null then
    return jsonb_build_object('ok', false, 'codigo', 'telefone', 'erro', 'Confira o seu WhatsApp com DDI e DDD. Exemplo: +55 81 99999-0000.');
  end if;

  v_email := nullif(lower(btrim(coalesce(p_email, ''))), '');
  if v_email is not null and (length(v_email) > 120 or v_email !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[a-z]{2,}$') then
    return jsonb_build_object('ok', false, 'codigo', 'email', 'erro', 'Confira o seu e-mail. Exemplo: nome@email.com');
  end if;
  v_emp := nullif(left(regexp_replace(btrim(coalesce(p_empresa, '')), '[[:space:]]+', ' ', 'g'), 120), '');
  if v_emp ~* '(https?:|www\.|<|>)' then v_emp := null; end if;
  v_uf := case when upper(btrim(coalesce(p_uf, ''))) ~ '^[A-Z]{2}$' then upper(btrim(p_uf)) end;
  v_cid := nullif(left(regexp_replace(btrim(coalesce(p_cidade, '')), '[[:space:]]+', ' ', 'g'), 80), '');
  if v_cid ~* '(https?:|www\.|<|>|[0-9])' then v_cid := null; end if;

  -- robô (campo isca preenchido ou rápido demais): segue sem gravar nada
  if coalesce(btrim(p_isca), '') <> '' or coalesce(p_ms, 0) < 3000 then return jsonb_build_object('ok', true); end if;

  v_chave := private.wa_fone_chave(v_tel);
  begin v_ipbruto := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1); exception when others then v_ipbruto := ''; end;
  v_ip := case when btrim(v_ipbruto) <> '' then
            left(encode(extensions.digest(btrim(v_ipbruto) || coalesce((select valor from private.crm_inscricao_segredos where chave = 'ip_sal'), ''), 'sha256'), 'hex'), 32) end;
  n_glob := private.crm_inscricao_conta('rxe:global', date_trunc('hour', now()));
  if v_ip is not null then n_ip := private.crm_inscricao_conta('rxe:ip:' || v_ip, date_trunc('hour', now())); end if;
  n_tel := private.crm_inscricao_conta('rxe:tel:' || v_chave, date_trunc('day', now()));
  if n_glob > 150 or n_ip > 8 or n_tel > 4 then
    perform private.wa_alerta('raiox', null, '⚠️ O Raio-X Express público recebeu envios demais (' ||
      case when n_glob > 150 then 'total por hora' when n_ip > 8 then 'mesmo aparelho ou rede' else 'mesmo número no dia' end ||
      '). Os excedentes não foram gravados.', 3, 'rxe-limite:' || to_char(now(), 'YYYYMMDDHH24'));
    return jsonb_build_object('ok', false, 'codigo', 'limite', 'erro', 'Recebemos muitos envios agora. Tente de novo mais tarde ou fale com o Mauricio pelo WhatsApp.');
  end if;

  if upper(btrim(coalesce(p_convite, ''))) ~ '^[A-Z0-9]{6}$' then
    select * into v_conv from public.raiox_express_convites where codigo = upper(btrim(p_convite)) and ativo;
  end if;

  select * into c from public.wa_contatos where conta_id = v_conta and telefone_chave = v_chave order by criado_em limit 1;
  if c.id is null then
    if v_intl then perform set_config('wa.fone_internacional', '1', true); end if;
    insert into public.wa_contatos (conta_id, telefone, nome, origem, optin, optin_em, etiquetas)
    values (v_conta, v_tel, v_nome, 'raio-x', true, now(), array['Raio-X Express'])
    returning * into c;
  else
    update public.wa_contatos set
      nome = coalesce(nullif(btrim(nome), ''), v_nome),
      etiquetas = case when 'Raio-X Express' = any(etiquetas) then etiquetas else etiquetas || 'Raio-X Express'::text end,
      optin = case when optout then optin else true end,
      optin_em = case when optout or optin then optin_em else now() end
    where id = c.id returning * into c;
  end if;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.raiox_express (token, convite_id, conta_id, contato_id, nome, nome_completo, telefone, email, empresa, uf, cidade, mostrar_resultado)
  values (v_token, v_conv.id, v_conta, c.id, v_nome, coalesce(v_comp, v_nome), v_tel, v_email, v_emp, v_uf, v_cid, coalesce(v_conv.mostrar_resultado, true))
  returning id into v_id;

  insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)
  values (c.id, v_conta, 'nota', left('🧭 Começou o Raio-X Express (site)' || coalesce(' · empresa: ' || v_emp, '') ||
          coalesce(' · ' || v_cid || coalesce('/' || v_uf, ''), '') || coalesce(' · nome completo: ' || v_comp, '') ||
          coalesce(' · e-mail: ' || v_email, '') || coalesce(' · convite ' || v_conv.codigo, '') || '. ' || v_aceite, 600),
          jsonb_build_object('raiox_express', jsonb_build_object('id', v_id, 'convite', v_conv.codigo, 'nome_completo', v_comp)));

  return jsonb_build_object('ok', true, 'token', v_token, 'mostrar', coalesce(v_conv.mostrar_resultado, true));
end $function$;

-- salvar o andamento (só com o token, só enquanto não foi enviado)
create or replace function public.raiox_express_salvar(p_token text, p_estado jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{48}$' or p_estado is null or jsonb_typeof(p_estado) <> 'object' or octet_length(p_estado::text) > 300000 then
    return jsonb_build_object('ok', false);
  end if;
  update public.raiox_express set estado = p_estado, atualizado_em = now()
   where token = p_token and status = 'em_andamento' and criado_em > now() - interval '30 days';
  return jsonb_build_object('ok', found);
end $function$;

-- enviar: guarda o resultado, escreve o resumo na ficha do CRM e avisa o Mauricio (uma vez só)
create or replace function public.raiox_express_concluir(p_token text, p_estado jsonb, p_dados jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare r public.raiox_express; k text; n int; v_st text; v_partes text[] := '{}'; v_crit text[] := '{}'; v_aten text[] := '{}'; v_au int; v_txt text;
  v_nomes constant jsonb := '{"g":"Gestão e Processos","f":"Financeiro","o":"Produto e Oferta","p":"Pessoas","m":"Marketing","v":"Vendas"}';
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{48}$' then return jsonb_build_object('ok', false, 'codigo', 'token'); end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' or octet_length(p_dados::text) > 200000
     or p_estado is null or jsonb_typeof(p_estado) <> 'object' or octet_length(p_estado::text) > 300000 then
    return jsonb_build_object('ok', false, 'codigo', 'dados');
  end if;
  select * into r from public.raiox_express where token = p_token for update;
  if r.id is null then return jsonb_build_object('ok', false, 'codigo', 'token'); end if;
  if r.status = 'concluida' then return jsonb_build_object('ok', true, 'mostrar', r.mostrar_resultado, 'ja', true); end if;
  update public.raiox_express set estado = p_estado, dados = p_dados, status = 'concluida', concluido_em = now(), atualizado_em = now() where id = r.id;

  foreach k in array array['g', 'f', 'o', 'p', 'm', 'v'] loop
    if jsonb_typeof(p_dados -> 'sx' -> 'r' -> k) = 'number' then
      n := round(least(greatest((p_dados -> 'sx' -> 'r' ->> k)::numeric, 0), 100));
      v_st := case when n < 40 then 'crítico' when n < 70 then 'atenção' else 'estruturado' end;
      v_partes := v_partes || ((v_nomes ->> k) || ' ' || n || '% (' || v_st || ')');
      if n < 40 then v_crit := v_crit || (v_nomes ->> k); elsif n < 70 then v_aten := v_aten || (v_nomes ->> k); end if;
    end if;
  end loop;
  if jsonb_typeof(p_dados -> 'sx' -> 'au') = 'number' then v_au := round(least(greatest((p_dados -> 'sx' ->> 'au')::numeric, 0), 100)); end if;
  v_txt := '🧭 Concluiu o Raio-X Express. ' ||
    case when cardinality(v_crit) > 0 then 'Pilares críticos: ' || array_to_string(v_crit, ', ') || '. '
         when cardinality(v_aten) > 0 then 'Pedem atenção: ' || array_to_string(v_aten, ', ') || '. ' else 'Todos os pilares estruturados. ' end ||
    array_to_string(v_partes, ' · ') || coalesce(' · Autonomia do dono ' || v_au || '%', '') || '.' ||
    coalesce(' Nome completo: ' || r.nome_completo || '.', '') || coalesce(' Empresa: ' || r.empresa || '.', '') ||
    case when r.mostrar_resultado then ' O lead já viu o resultado.' else ' Resultado guardado para apresentar ao vivo.' end;

  if r.contato_id is not null then
    perform private.crm_conta_fixar(r.conta_id);
    insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)
    values (r.contato_id, r.conta_id, 'nota', left(v_txt, 600),
            jsonb_build_object('raiox_express', jsonb_build_object('id', r.id, 'pilares', p_dados -> 'sx', 'criticos', to_jsonb(v_crit), 'atencao', to_jsonb(v_aten))));
    update public.wa_contatos set etiquetas = case when 'raiox-express-concluiu' = any(etiquetas) then etiquetas else etiquetas || 'raiox-express-concluiu'::text end
     where id = r.contato_id;
    perform private.wa_alerta('raiox', r.contato_id, '🧭 ' || coalesce(r.nome, 'Um lead') || ' concluiu o Raio-X Express' ||
      case when cardinality(v_crit) > 0 then ' (crítico: ' || array_to_string(v_crit, ', ') || ')' else '' end || '.', 3, 'raiox-express:' || r.id);
  end if;
  return jsonb_build_object('ok', true, 'mostrar', r.mostrar_resultado);
end $function$;

-- ler o próprio Raio-X (só com o token): o andamento sempre; o resultado só se estiver liberado
create or replace function public.raiox_express_ler(p_token text)
 returns jsonb
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
declare r public.raiox_express;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{48}$' then return jsonb_build_object('ok', false); end if;
  select * into r from public.raiox_express where token = p_token;
  if r.id is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'status', r.status, 'estado', r.estado, 'mostrar', r.mostrar_resultado,
    'dados', case when r.status = 'concluida' and r.mostrar_resultado then r.dados end);
end $function$;

-- gestão: gerar convite (com ou sem resultado na hora)
create or replace function public.raiox_express_convite_criar(p_nome text default null, p_mostrar boolean default true)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_cod text; v_id uuid; i int := 0; a constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if not private.raiox_pode('criar') then raise exception 'Sem permissão para gerar convites do Raio-X.'; end if;
  loop
    v_cod := (select string_agg(substr(a, 1 + (get_byte(b, g) % length(a)), 1), '' order by g)
              from (select extensions.gen_random_bytes(6) b) x, generate_series(0, 5) g);
    exit when not exists (select 1 from public.raiox_express_convites where codigo = v_cod);
    i := i + 1; if i > 20 then raise exception 'Não foi possível gerar o convite. Tente de novo.'; end if;
  end loop;
  insert into public.raiox_express_convites (codigo, nome, mostrar_resultado)
  values (v_cod, nullif(left(btrim(coalesce(p_nome, '')), 120), ''), coalesce(p_mostrar, true)) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'codigo', v_cod);
end $function$;

-- gestão: ligar/desligar o resultado na hora e desativar um convite
create or replace function public.raiox_express_convite_definir(p_id uuid, p_mostrar boolean default null, p_ativo boolean default null)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.raiox_pode('criar') then raise exception 'Sem permissão para alterar convites do Raio-X.'; end if;
  update public.raiox_express_convites set mostrar_resultado = coalesce(p_mostrar, mostrar_resultado), ativo = coalesce(p_ativo, ativo) where id = p_id;
end $function$;

-- gestão: liberar ou esconder o resultado de um Raio-X Express já respondido
create or replace function public.raiox_express_definir(p_id uuid, p_mostrar boolean)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.raiox_pode('resultado') then raise exception 'Sem permissão para liberar o resultado.'; end if;
  update public.raiox_express set mostrar_resultado = coalesce(p_mostrar, false), atualizado_em = now() where id = p_id;
end $function$;

revoke all on function public.raiox_express_iniciar(text, text, text, text, text, text, text, integer, text, text) from public;
revoke all on function public.raiox_express_salvar(text, jsonb) from public;
revoke all on function public.raiox_express_concluir(text, jsonb, jsonb) from public;
revoke all on function public.raiox_express_ler(text) from public;
grant execute on function public.raiox_express_iniciar(text, text, text, text, text, text, text, integer, text, text) to anon, authenticated, service_role;
grant execute on function public.raiox_express_salvar(text, jsonb) to anon, authenticated, service_role;
grant execute on function public.raiox_express_concluir(text, jsonb, jsonb) to anon, authenticated, service_role;
grant execute on function public.raiox_express_ler(text) to anon, authenticated, service_role;
revoke all on function public.raiox_express_convite_criar(text, boolean) from public, anon;
revoke all on function public.raiox_express_convite_definir(uuid, boolean, boolean) from public, anon;
revoke all on function public.raiox_express_definir(uuid, boolean) from public, anon;
grant execute on function public.raiox_express_convite_criar(text, boolean) to authenticated, service_role;
grant execute on function public.raiox_express_convite_definir(uuid, boolean, boolean) to authenticated, service_role;
grant execute on function public.raiox_express_definir(uuid, boolean) to authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'crm_executor') then
    revoke all on function public.raiox_express_iniciar(text, text, text, text, text, text, text, integer, text, text) from crm_executor;
    revoke all on function public.raiox_express_salvar(text, jsonb) from crm_executor;
    revoke all on function public.raiox_express_concluir(text, jsonb, jsonb) from crm_executor;
    revoke all on function public.raiox_express_ler(text) from crm_executor;
    revoke all on function public.raiox_express_convite_criar(text, boolean) from crm_executor;
    revoke all on function public.raiox_express_convite_definir(uuid, boolean, boolean) from crm_executor;
    revoke all on function public.raiox_express_definir(uuid, boolean) from crm_executor;
    grant execute on function public.raiox_criar_rodada(uuid, text, text) to crm_executor;
  end if;
end $$;

-- ===================================================================== Parte 3
-- quem não tem login não precisa de nenhuma tabela do Raio-X dos clientes (a Área de Membros sempre entra com login)
revoke all on public.raiox_rodadas, public.raiox_respostas, public.raiox_resultados, public.raiox_liberacoes, public.raiox_permissoes_suporte from anon;

-- ===================================================================== Parte 4
-- WhatsApp com o 9 nas páginas de Mapas do Mauricio (o botão de WhatsApp dessas páginas lê este campo)
update public.travas_paginas
   set dados = jsonb_set(dados, '{whatsapp}', to_jsonb(replace(dados ->> 'whatsapp', '558192864351', '5581992864351')))
 where slug in ('mauricio', 'demo-clinica-mauricio') and dados ->> 'whatsapp' like '%558192864351%';

commit;
