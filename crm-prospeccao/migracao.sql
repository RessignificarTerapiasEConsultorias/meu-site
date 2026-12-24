-- =====================================================================
-- FASE 3 · PROSPECÇÃO B2B (abordagem humana, 1 a 1)
-- NO AR desde 24/12/2026 (migração crm_prospeccao_b2b_fase3), com o OK do Mauricio. Testado em banco local (crm-prospeccao/teste-local.sql) e ensaiado em produção sem deixar dados.
--
-- O que garante:
--  * empresa em prospecção mora em tabela própria e NÃO vira contato da Lia;
--  * nenhuma função daqui envia mensagem: só registra o que uma pessoa fez;
--  * teto de 15 abordagens por dia (horário de Recife) conferido no banco, não na tela;
--  * cruzamento com contatos, clientes, quem saiu da lista e lista de não enviar, ao cadastrar e DE NOVO na hora de abordar;
--  * só a conta principal usa (contas de clientes do CRM não enxergam nada);
--  * a busca do Google (Fase 4) só precisa gravar em crm_prospeccao_buscas e chamar prospeccao_salvar com fonte 'google_places'.
-- Para desfazer: crm-prospeccao/desfazer.sql
-- =====================================================================
begin;

-- ---------- tabelas ----------
create table public.crm_prospeccao_buscas (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references public.crm_contas(id),
  fonte text not null default 'google_places' check (fonte in ('google_places')),
  segmento text, palavra text, cidade text, uf text, bairro text,
  chave text not null,                       -- combinação normalizada: evita pagar duas vezes pela mesma busca
  paginas integer not null default 0,        -- cada página é uma consulta paga (Fase 4 conta para parar em 850/mês)
  encontradas integer not null default 0,
  criado_por uuid, criado_em timestamptz not null default now()
);
create index crm_prospeccao_buscas_chave on public.crm_prospeccao_buscas (conta_id, chave, criado_em desc);

create table public.crm_prospeccao_b2b (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references public.crm_contas(id),
  empresa text not null check (length(btrim(empresa)) between 2 and 120),
  responsavel text check (length(responsavel) <= 80),
  segmento text check (length(segmento) <= 60),
  cidade text check (length(cidade) <= 80), uf text check (uf ~ '^[A-Z]{2}$'), bairro text check (length(bairro) <= 80),
  endereco text check (length(endereco) <= 200),
  telefone text, telefone_tipo text check (telefone_tipo in ('celular','fixo','central')), telefone_chave text,
  site text check (site is null or site ~* '^https?://'), instagram text check (instagram ~ '^[a-z0-9._]{1,30}$'),
  maps_url text check (maps_url is null or maps_url ~* '^https://'),
  google_place_id text, nota_google numeric(2,1), avaliacoes integer, cnpj text check (cnpj ~ '^[0-9]{14}$'),
  fonte text not null default 'manual' check (fonte in ('manual','google_places')),
  busca_id uuid references public.crm_prospeccao_buscas(id) on delete set null,
  gancho text check (length(gancho) <= 400),
  status text not null default 'novo' check (status in ('novo','abordado','respondeu','descartado','promovido')),
  proximo_passo text check (length(proximo_passo) <= 160), proximo_em date,
  descarte_motivo text check (length(descarte_motivo) <= 200), nao_contatar boolean not null default false,
  convite_id uuid references public.raiox_express_convites(id) on delete set null,
  criado_por uuid, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  check ((telefone is null) = (telefone_chave is null))
);
create unique index crm_prospeccao_fone  on public.crm_prospeccao_b2b (conta_id, telefone_chave) where telefone_chave is not null;
create unique index crm_prospeccao_insta on public.crm_prospeccao_b2b (conta_id, instagram) where instagram is not null;
create unique index crm_prospeccao_place on public.crm_prospeccao_b2b (conta_id, google_place_id) where google_place_id is not null;
create index crm_prospeccao_status on public.crm_prospeccao_b2b (conta_id, status, proximo_em);

create table public.crm_prospeccao_eventos (
  id bigint generated always as identity primary key,
  conta_id uuid not null references public.crm_contas(id),
  empresa_id uuid not null references public.crm_prospeccao_b2b(id) on delete cascade,
  tipo text not null check (tipo in ('cadastro','abordagem','retorno','tentativa','resposta','convite','proximo','descarte','reabertura')),
  canal text check (canal in ('instagram','telefone','whatsapp_externo')),
  texto text check (length(texto) <= 600),
  dia date not null default ((now() at time zone 'America/Recife')::date),
  autor uuid, criado_em timestamptz not null default now(),
  check (tipo not in ('abordagem','retorno','tentativa') or canal is not null)
);
create index crm_prospeccao_eventos_empresa on public.crm_prospeccao_eventos (empresa_id, criado_em desc);
create index crm_prospeccao_eventos_teto on public.crm_prospeccao_eventos (conta_id, dia) where tipo in ('abordagem','retorno','tentativa');

-- ler: só quem é da conta. gravar: só pelas funções abaixo (é isso que faz o teto valer de verdade).
alter table public.crm_prospeccao_buscas  enable row level security;
alter table public.crm_prospeccao_b2b     enable row level security;
alter table public.crm_prospeccao_eventos enable row level security;
revoke all on public.crm_prospeccao_buscas, public.crm_prospeccao_b2b, public.crm_prospeccao_eventos from public, anon, authenticated;
grant select on public.crm_prospeccao_buscas, public.crm_prospeccao_b2b, public.crm_prospeccao_eventos to authenticated;
create policy "prospeccao buscas: ver"  on public.crm_prospeccao_buscas  for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
create policy "prospeccao empresas: ver" on public.crm_prospeccao_b2b    for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));
create policy "prospeccao eventos: ver" on public.crm_prospeccao_eventos for select to authenticated using (conta_id = any ((select private.crm_minhas_contas())::uuid[]));

-- ---------- apoio ----------
create function private.prospeccao_teto() returns integer language sql immutable set search_path to '' as $$ select 15 $$;
create function private.prospeccao_hoje() returns date language sql stable set search_path to '' as $$ select (now() at time zone 'America/Recife')::date $$;

-- só gente da conta principal
create function private.prospeccao_exigir() returns uuid language plpgsql stable security definer set search_path to '' as $$
declare v uuid := private.crm_conta_principal();
begin
  if auth.uid() is null or v is null or not (v = any (private.crm_minhas_contas())) then
    raise exception 'A prospecção não está disponível para este acesso.' using errcode = '42501';
  end if;
  return v;
end $$;

-- celular, fixo ou central (0800, 4004…). Devolve número com 55 e a chave igual à dos contatos da Lia.
create function private.prospeccao_fone(p text) returns table (numero text, tipo text, chave text)
language plpgsql immutable set search_path to '' as $$
declare d text := regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'); c text;
begin
  if d ~ '^0(800|300|500)[0-9]{6,7}$' or d ~ '^(4004|3003|4003|4020)[0-9]{4}$' then numero := d; tipo := 'central'; chave := d; return next; return; end if;
  c := private.crm_celular_br(d);
  if c is not null then numero := c; tipo := 'celular'; chave := private.wa_fone_chave(c); return next; return; end if;
  d := regexp_replace(d, '^0+', '');
  if length(d) = 10 then d := '55' || d; end if;
  if d ~ '^55[1-9][1-9][2-5][0-9]{7}$' then numero := d; tipo := 'fixo'; chave := d; return next; end if;
end $$;

-- cruzamento. acao: livre | avisa | bloqueia
create function private.prospeccao_cruzar(p_conta uuid, p_chave text, p_instagram text, p_place text, p_ignorar uuid default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare c public.wa_contatos; e public.crm_prospeccao_b2b; v_cli boolean; v_perfil boolean;
begin
  if p_chave is not null then
    select * into c from public.wa_contatos where conta_id = p_conta and telefone_chave = p_chave order by coalesce(optout, false) desc, criado_em limit 1;
    if c.id is not null and (coalesce(c.optout, false) or coalesce(c.etiquetas, '{}') && array['nao-contatar-lgpd','reclamacao-formal']) then
      return jsonb_build_object('nivel','saiu','acao','bloqueia','contato_id',c.id,'motivo','Este número pediu para sair da lista. Não pode ser abordado por nenhum canal.');
    end if;
    if private.wa_bloqueio_nome(p_chave) is not null then
      return jsonb_build_object('nivel','bloqueado','acao','bloqueia','contato_id',c.id,'motivo','Este número está na lista de não enviar. Não pode ser abordado por nenhum canal.');
    end if;
  end if;
  -- já cadastrada (por telefone, Instagram ou ficha do Google)
  select * into e from public.crm_prospeccao_b2b x where x.conta_id = p_conta and x.id is distinct from p_ignorar
     and ((p_chave is not null and x.telefone_chave = p_chave) or (p_instagram is not null and x.instagram = p_instagram) or (p_place is not null and x.google_place_id = p_place))
   order by x.nao_contatar desc, x.criado_em limit 1;
  if e.id is not null then
    return jsonb_build_object('nivel', case when e.nao_contatar then 'nao_contatar' else 'repetida' end,'acao','bloqueia','empresa_id',e.id,
      'motivo', case when e.nao_contatar then 'Esta empresa pediu para não ser contatada.' else 'Esta empresa já está na prospecção: ' || e.empresa || '.' end);
  end if;
  if p_chave is null then return jsonb_build_object('nivel','sem_telefone','acao','avisa','motivo','Sem telefone não dá para conferir se já é cliente ou se saiu da lista. Confira pelo nome.'); end if;
  select exists (select 1 from public.perfis p cross join lateral private.prospeccao_fone(p.telefone) f where f.chave = p_chave
                   and (exists (select 1 from public.contratos k where k.perfil_id = p.id and k.ativo)
                     or exists (select 1 from public.cobrancas b where b.perfil_id = p.id and b.pago_em is null))) into v_perfil;
  v_cli := v_perfil or coalesce(c.etiquetas, '{}') && array['clientes-ativos','cliente-nao-lancamento']
        or exists (select 1 from public.travas_pedidos t cross join lateral private.prospeccao_fone(t.whatsapp) f where t.pago_em is not null and not coalesce(t.teste, false) and f.chave = p_chave);
  if v_cli then
    return jsonb_build_object('nivel','cliente','acao','bloqueia','contato_id',c.id,'motivo','Este número já é cliente. Fale pela conversa que já existe, não pela prospecção.');
  end if;
  if c.id is not null then
    return jsonb_build_object('nivel','contato','acao','avisa','contato_id',c.id,'conversa_em',c.ultima_entrada_em,
      'motivo','Este número já é contato da Lia' || case when c.ultima_entrada_em is not null then ' e já escreveu para vocês' else '' end || '. Veja a conversa antes de abordar.');
  end if;
  return jsonb_build_object('nivel','livre','acao','livre','motivo','Não é cliente, não saiu da lista e não está bloqueado.');
end $$;

create function private.prospeccao_usadas(p_conta uuid) returns integer language sql stable security definer set search_path to '' as $$
  select count(*)::integer from public.crm_prospeccao_eventos where conta_id = p_conta and dia = private.prospeccao_hoje() and tipo in ('abordagem','retorno','tentativa')
$$;

-- ---------- funções da tela ----------
create function public.prospeccao_placar() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir();
begin
  return jsonb_build_object('teto', private.prospeccao_teto(), 'usadas', private.prospeccao_usadas(v),
    'contatos_conferidos', (select count(*) from public.wa_contatos where conta_id = v),
    'retornos_vencidos', (select count(*) from public.crm_prospeccao_b2b where conta_id = v and status in ('abordado','respondeu') and proximo_em <= private.prospeccao_hoje()));
end $$;

create function public.prospeccao_conferir(p_telefone text default null, p_instagram text default null, p_place text default null, p_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); f record;
begin
  select * into f from private.prospeccao_fone(p_telefone);
  if nullif(btrim(coalesce(p_telefone, '')), '') is not null and f.numero is null then
    return jsonb_build_object('nivel','invalido','acao','bloqueia','motivo','Confira o telefone com DDD.');
  end if;
  return private.prospeccao_cruzar(v, f.chave, nullif(lower(p_instagram), ''), nullif(p_place, ''), p_id) || jsonb_build_object('telefone', f.numero, 'telefone_tipo', f.tipo);
end $$;

-- cadastra (sem id) ou edita (com id). A Fase 4 usa a mesma porta com fonte google_places.
create function public.prospeccao_salvar(p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); f record; x jsonb; e public.crm_prospeccao_b2b; v_id uuid := nullif(p ->> 'id', '')::uuid; v_insta text; v_novo boolean;
begin
  v_insta := nullif(lower(regexp_replace(regexp_replace(btrim(coalesce(p ->> 'instagram', '')), '^(https?://)?(www\.)?instagram\.com/', '', 'i'), '^@|[/?].*$', '', 'g')), '');
  select * into f from private.prospeccao_fone(p ->> 'telefone');
  if nullif(btrim(coalesce(p ->> 'telefone', '')), '') is not null and f.numero is null then return jsonb_build_object('ok', false, 'erro', 'Confira o telefone com DDD.'); end if;
  if length(btrim(coalesce(p ->> 'empresa', ''))) < 2 then return jsonb_build_object('ok', false, 'erro', 'Escreva o nome da empresa.'); end if;
  if f.numero is null and v_insta is null then return jsonb_build_object('ok', false, 'erro', 'Informe o telefone ou o Instagram: sem um dos dois não há como abordar.'); end if;
  perform pg_advisory_xact_lock(hashtext('prospeccao:' || v::text));
  x := private.prospeccao_cruzar(v, f.chave, v_insta, nullif(p ->> 'google_place_id', ''), v_id);
  if x ->> 'acao' = 'bloqueia' then return jsonb_build_object('ok', false, 'erro', x ->> 'motivo', 'cruzamento', x); end if;
  v_novo := v_id is null;
  if not v_novo then
    select * into e from public.crm_prospeccao_b2b where id = v_id and conta_id = v for update;
    if e.id is null then return jsonb_build_object('ok', false, 'erro', 'Empresa não encontrada.'); end if;
    if e.nao_contatar then return jsonb_build_object('ok', false, 'erro', 'Esta empresa pediu para não ser contatada.'); end if;
    update public.crm_prospeccao_b2b set empresa = btrim(p ->> 'empresa'), responsavel = nullif(btrim(p ->> 'responsavel'), ''), segmento = nullif(btrim(p ->> 'segmento'), ''),
      cidade = nullif(btrim(p ->> 'cidade'), ''), uf = nullif(upper(btrim(p ->> 'uf')), ''), bairro = nullif(btrim(p ->> 'bairro'), ''), endereco = nullif(btrim(p ->> 'endereco'), ''),
      telefone = f.numero, telefone_tipo = f.tipo, telefone_chave = f.chave, site = nullif(btrim(p ->> 'site'), ''), instagram = v_insta,
      maps_url = nullif(btrim(p ->> 'maps_url'), ''), gancho = nullif(btrim(p ->> 'gancho'), ''), atualizado_em = now()
     where id = v_id;
  else
    insert into public.crm_prospeccao_b2b (conta_id, empresa, responsavel, segmento, cidade, uf, bairro, endereco, telefone, telefone_tipo, telefone_chave, site, instagram, maps_url,
      google_place_id, nota_google, avaliacoes, cnpj, fonte, busca_id, gancho, criado_por)
    values (v, btrim(p ->> 'empresa'), nullif(btrim(p ->> 'responsavel'), ''), nullif(btrim(p ->> 'segmento'), ''), nullif(btrim(p ->> 'cidade'), ''), nullif(upper(btrim(p ->> 'uf')), ''),
      nullif(btrim(p ->> 'bairro'), ''), nullif(btrim(p ->> 'endereco'), ''), f.numero, f.tipo, f.chave, nullif(btrim(p ->> 'site'), ''), v_insta, nullif(btrim(p ->> 'maps_url'), ''),
      nullif(p ->> 'google_place_id', ''), (p ->> 'nota_google')::numeric, (p ->> 'avaliacoes')::integer, nullif(p ->> 'cnpj', ''), coalesce(nullif(p ->> 'fonte', ''), 'manual'), nullif(p ->> 'busca_id', '')::uuid,
      nullif(btrim(p ->> 'gancho'), ''), auth.uid()) returning id into v_id;
    insert into public.crm_prospeccao_eventos (conta_id, empresa_id, tipo, texto, autor) values (v, v_id, 'cadastro',
      case when coalesce(p ->> 'fonte', 'manual') = 'manual' then 'Cadastro manual' else 'Veio da busca do Google' end, auth.uid());
  end if;
  return jsonb_build_object('ok', true, 'id', v_id, 'cruzamento', x);
end $$;

-- registra uma abordagem FEITA por uma pessoa. p_resultado: feita | nao_atendeu
create function public.prospeccao_abordar(p_id uuid, p_canal text, p_gancho text default null, p_texto text default null, p_resultado text default 'feita', p_proximo date default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); e public.crm_prospeccao_b2b; x jsonb; v_usadas integer; v_tipo text; v_gancho text; v_retornos integer;
begin
  if p_canal is null or p_canal not in ('instagram','telefone','whatsapp_externo') then return jsonb_build_object('ok', false, 'erro', 'Escolha o canal usado.'); end if;
  perform pg_advisory_xact_lock(hashtext('prospeccao:' || v::text));      -- duas abas abertas não passam do teto
  select * into e from public.crm_prospeccao_b2b where id = p_id and conta_id = v for update;
  if e.id is null then return jsonb_build_object('ok', false, 'erro', 'Empresa não encontrada.'); end if;
  if e.nao_contatar or e.status = 'descartado' then return jsonb_build_object('ok', false, 'codigo', 'descartada', 'erro', 'Esta empresa está descartada e não pode ser abordada.'); end if;
  if e.status = 'promovido' then return jsonb_build_object('ok', false, 'erro', 'Esta empresa já está no CRM. Continue pela conversa.'); end if;
  if e.status = 'respondeu' then return jsonb_build_object('ok', false, 'erro', 'Esta empresa já respondeu: continue a conversa e anote a resposta. Não conta como abordagem.'); end if;
  if (p_canal = 'instagram' and e.instagram is null) or (p_canal = 'telefone' and e.telefone is null) or (p_canal = 'whatsapp_externo' and coalesce(e.telefone_tipo, '') <> 'celular') then
    return jsonb_build_object('ok', false, 'erro', 'Este canal não está cadastrado para esta empresa.');
  end if;
  -- confere de novo: a pessoa pode ter saído da lista ou virado cliente depois do cadastro
  x := private.prospeccao_cruzar(v, e.telefone_chave, e.instagram, e.google_place_id, e.id);
  if x ->> 'acao' = 'bloqueia' then return jsonb_build_object('ok', false, 'codigo', 'cruzamento', 'erro', x ->> 'motivo', 'cruzamento', x); end if;
  v_gancho := coalesce(nullif(btrim(p_gancho), ''), e.gancho);
  if length(coalesce(v_gancho, '')) < 10 then return jsonb_build_object('ok', false, 'codigo', 'gancho', 'erro', 'Escreva o gancho: por que esta empresa, em uma frase.'); end if;
  if p_resultado = 'nao_atendeu' then
    if p_canal <> 'telefone' then return jsonb_build_object('ok', false, 'erro', '"Não atendeu" vale só para ligação.'); end if;
    v_tipo := 'tentativa';
  elsif e.status = 'novo' then v_tipo := 'abordagem';
  else
    select count(*) into v_retornos from public.crm_prospeccao_eventos where empresa_id = e.id and tipo = 'retorno';
    if v_retornos >= 1 then return jsonb_build_object('ok', false, 'codigo', 'retorno', 'erro', 'Esta empresa já recebeu a abordagem e um retorno. Espere ela responder ou descarte.'); end if;
    v_tipo := 'retorno';
  end if;
  v_usadas := private.prospeccao_usadas(v);
  if v_usadas >= private.prospeccao_teto() then
    return jsonb_build_object('ok', false, 'codigo', 'teto', 'erro', 'As ' || private.prospeccao_teto() || ' abordagens de hoje já foram feitas. Volte amanhã.', 'usadas', v_usadas, 'teto', private.prospeccao_teto());
  end if;
  insert into public.crm_prospeccao_eventos (conta_id, empresa_id, tipo, canal, texto, autor) values (v, e.id, v_tipo, p_canal, nullif(left(btrim(p_texto), 600), ''), auth.uid());
  update public.crm_prospeccao_b2b set gancho = v_gancho, status = case when v_tipo = 'tentativa' then status else 'abordado' end,
         proximo_passo = case when v_tipo = 'retorno' then 'Esperar resposta' when v_tipo = 'tentativa' then 'Tentar de novo' else 'Fazer o único retorno' end,
         proximo_em = case when v_tipo = 'retorno' then null else coalesce(p_proximo, private.prospeccao_hoje() + case when v_tipo = 'tentativa' then 1 else 3 end) end, atualizado_em = now() where id = e.id;
  return jsonb_build_object('ok', true, 'tipo', v_tipo, 'usadas', v_usadas + 1, 'teto', private.prospeccao_teto());
end $$;

create function public.prospeccao_anotar(p_id uuid, p_tipo text, p_texto text default null, p_canal text default null, p_proximo date default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); e public.crm_prospeccao_b2b;
begin
  select * into e from public.crm_prospeccao_b2b where id = p_id and conta_id = v for update;
  if e.id is null then return jsonb_build_object('ok', false, 'erro', 'Empresa não encontrada.'); end if;
  if e.nao_contatar then return jsonb_build_object('ok', false, 'erro', 'Esta empresa pediu para não ser contatada.'); end if;
  if p_tipo = 'resposta' then
    if e.status not in ('abordado','respondeu') then return jsonb_build_object('ok', false, 'erro', 'Registre a abordagem antes da resposta.'); end if;
    update public.crm_prospeccao_b2b set status = 'respondeu', proximo_passo = 'Continuar a conversa', proximo_em = p_proximo, atualizado_em = now() where id = e.id;
  elsif p_tipo = 'proximo' then
    if e.status = 'abordado' and exists (select 1 from public.crm_prospeccao_eventos where empresa_id = e.id and tipo = 'retorno') then
      return jsonb_build_object('ok', false, 'erro', 'O único retorno já foi feito. Espere a resposta.');
    end if;
    update public.crm_prospeccao_b2b set proximo_passo = nullif(left(btrim(p_texto), 160), ''), proximo_em = p_proximo, atualizado_em = now() where id = e.id;
  elsif p_tipo = 'reabertura' then
    if e.status <> 'descartado' then return jsonb_build_object('ok', false, 'erro', 'Só dá para reabrir uma empresa descartada.'); end if;
    update public.crm_prospeccao_b2b set status = case when exists (select 1 from public.crm_prospeccao_eventos where empresa_id = e.id and tipo in ('abordagem','retorno')) then 'abordado' else 'novo' end,
           descarte_motivo = null, atualizado_em = now() where id = e.id;
  else return jsonb_build_object('ok', false, 'erro', 'Anotação desconhecida.'); end if;
  insert into public.crm_prospeccao_eventos (conta_id, empresa_id, tipo, canal, texto, autor) values (v, e.id, p_tipo, p_canal, nullif(left(btrim(p_texto), 600), ''), auth.uid());
  return jsonb_build_object('ok', true);
end $$;

-- descartar. Quando a empresa pede para não ser contatada, é definitivo e o número também entra na lista de não enviar da Lia.
create function public.prospeccao_descartar(p_id uuid, p_motivo text, p_nao_contatar boolean default false)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); e public.crm_prospeccao_b2b; v_lista uuid;
begin
  select * into e from public.crm_prospeccao_b2b where id = p_id and conta_id = v for update;
  if e.id is null then return jsonb_build_object('ok', false, 'erro', 'Empresa não encontrada.'); end if;
  if e.status = 'promovido' then return jsonb_build_object('ok', false, 'erro', 'Esta empresa já está no CRM.'); end if;
  update public.crm_prospeccao_b2b set status = 'descartado', descarte_motivo = nullif(left(btrim(p_motivo), 200), ''), nao_contatar = nao_contatar or coalesce(p_nao_contatar, false),
         proximo_passo = null, proximo_em = null, atualizado_em = now() where id = e.id;
  insert into public.crm_prospeccao_eventos (conta_id, empresa_id, tipo, texto, autor)
  values (v, e.id, 'descarte', left(case when p_nao_contatar then 'Pediu para não ser contatada. ' else '' end || coalesce(p_motivo, ''), 600), auth.uid());
  if coalesce(p_nao_contatar, false) and e.telefone_chave is not null then
    select id into v_lista from public.wa_bloqueios where conta_id = v and nome = 'Prospecção: pediu para não ser contatada' limit 1;
    if v_lista is null then insert into public.wa_bloqueios (nome, conta_id, criado_por) values ('Prospecção: pediu para não ser contatada', v, auth.uid()) returning id into v_lista; end if;
    insert into public.wa_bloqueio_itens (lista_id, conta_id, telefone_chave, telefone, nome)
    select v_lista, v, e.telefone_chave, e.telefone, e.empresa where not exists (select 1 from public.wa_bloqueio_itens where lista_id = v_lista and telefone_chave = e.telefone_chave);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- convite do Raio-X Express desta empresa (um por empresa, sempre o mesmo código)
create function public.prospeccao_convite(p_id uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir(); e public.crm_prospeccao_b2b; r jsonb; v_cod text;
begin
  select * into e from public.crm_prospeccao_b2b where id = p_id and conta_id = v for update;
  if e.id is null then return jsonb_build_object('ok', false, 'erro', 'Empresa não encontrada.'); end if;
  if e.nao_contatar or e.status = 'descartado' then return jsonb_build_object('ok', false, 'erro', 'Esta empresa está descartada.'); end if;
  select codigo into v_cod from public.raiox_express_convites where id = e.convite_id and ativo;
  if v_cod is null then
    r := public.raiox_express_convite_criar(e.empresa, true);          -- já confere a permissão de gerar convite
    v_cod := r ->> 'codigo';
    update public.crm_prospeccao_b2b set convite_id = (r ->> 'id')::uuid, atualizado_em = now() where id = e.id;
    insert into public.crm_prospeccao_eventos (conta_id, empresa_id, tipo, texto, autor) values (v, e.id, 'convite', 'Convite do Raio-X Express gerado (' || v_cod || ')', auth.uid());
  end if;
  return jsonb_build_object('ok', true, 'codigo', v_cod, 'link', 'https://ressignificarterapiaseconsultorias.com/raio-x-express/?c=' || v_cod);
end $$;

-- lista para a tela, já com o cruzamento de agora
create function public.prospeccao_lista() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v uuid := private.prospeccao_exigir();
begin
  return coalesce((select jsonb_agg(to_jsonb(e) - 'conta_id' - 'criado_por' || jsonb_build_object(
      'cruzamento', case when e.status in ('promovido') or e.nao_contatar then null else private.prospeccao_cruzar(v, e.telefone_chave, e.instagram, e.google_place_id, e.id) end,
      'convite', (select codigo from public.raiox_express_convites where id = e.convite_id),
      'raiox', (select case when bool_or(r.status = 'concluida') then 'concluido' when count(*) > 0 then 'comecou' end from public.raiox_express r where r.convite_id = e.convite_id),
      'eventos', (select jsonb_agg(jsonb_build_object('tipo', h.tipo, 'canal', h.canal, 'texto', h.texto, 'em', h.criado_em) order by h.criado_em desc, h.id desc) from public.crm_prospeccao_eventos h where h.empresa_id = e.id))
    order by e.criado_em desc) from public.crm_prospeccao_b2b e where e.conta_id = v), '[]'::jsonb);
end $$;

-- ---------- isolamento: empresa em prospecção não entra na base da Lia pela mão de ninguém ----------
create function private.prospeccao_isolar() returns trigger language plpgsql security definer set search_path to '' as $$
declare v_manual boolean; v_empresa text;
begin
  if coalesce(new.origem, '') ilike 'prospec%' or exists (select 1 from unnest(coalesce(new.etiquetas, '{}')) t where t ilike 'prospec%') then
    raise exception 'Empresa em prospecção não vira contato da Lia. Ela entra quando escrever para o número ou preencher o Raio-X.' using errcode = '42501';
  end if;
  -- quem escreve ou preenche formulário entra por outra origem e passa; quem já tem cadastro de cliente (perfil_id) também passa
  if new.perfil_id is not null then return new; end if;
  -- cadastro à mão, planilha, ou lead criado no Funil por quem está logado no painel (ali a origem é escolhida numa lista)
  v_manual := new.origem is null or new.origem in ('painel','manual') or new.origem ilike 'planilha%' or new.origem ilike 'import%';
  if not v_manual and new.origem in ('indicacao','instagram','evento','site','outro') and not ('site-sessao' = any (coalesce(new.etiquetas, '{}'))) then
    v_manual := (select auth.uid()) is not null and private.crm_membro_algum();
  end if;
  if not v_manual then return new; end if;
  select e.empresa into v_empresa from public.crm_prospeccao_b2b e
   where e.conta_id = new.conta_id and e.status <> 'promovido' and e.telefone_chave = private.wa_fone_chave(coalesce(private.crm_celular_br(new.telefone), new.telefone)) limit 1;
  if v_empresa is not null then
    raise exception 'O número com final % (%) está na prospecção. Ele entra na Lia quando a empresa escrever para o número ou preencher o Raio-X. Se for uma lista, tire este número e tente de novo.', right(new.telefone, 4), v_empresa using errcode = '42501';
  end if;
  return new;
end $$;
create trigger zz_prospeccao_isolar before insert on public.wa_contatos for each row execute function private.prospeccao_isolar();

-- ---------- quem pode chamar ----------
revoke all on function private.prospeccao_teto(), private.prospeccao_hoje(), private.prospeccao_exigir(), private.prospeccao_fone(text), private.prospeccao_usadas(uuid),
  private.prospeccao_cruzar(uuid, text, text, text, uuid), private.prospeccao_isolar() from public, anon, authenticated;
revoke all on function public.prospeccao_placar(), public.prospeccao_conferir(text, text, text, uuid), public.prospeccao_salvar(jsonb), public.prospeccao_abordar(uuid, text, text, text, text, date),
  public.prospeccao_anotar(uuid, text, text, text, date), public.prospeccao_descartar(uuid, text, boolean), public.prospeccao_convite(uuid), public.prospeccao_lista() from public, anon;
grant execute on function public.prospeccao_placar(), public.prospeccao_conferir(text, text, text, uuid), public.prospeccao_salvar(jsonb), public.prospeccao_abordar(uuid, text, text, text, text, date),
  public.prospeccao_anotar(uuid, text, text, text, date), public.prospeccao_descartar(uuid, text, boolean), public.prospeccao_convite(uuid), public.prospeccao_lista() to authenticated;
commit;
