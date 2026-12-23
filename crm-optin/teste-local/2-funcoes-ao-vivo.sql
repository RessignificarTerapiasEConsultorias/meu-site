CREATE OR REPLACE FUNCTION public.wa_disparo_reservar(p_item uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  i public.wa_disparo_itens; d public.wa_disparos; c public.wa_contatos; m public.wa_mensagens; v_bq text;
begin
  perform private.crm_conta_fixar((select conta_id from public.wa_disparo_itens where id = p_item));
  select * into i from public.wa_disparo_itens where id = p_item for update;
  if i.id is null or i.status <> 'pendente' then
    return jsonb_build_object('acao', 'ignorar', 'motivo', 'item já tratado');
  end if;
  select * into d from public.wa_disparos where id = i.disparo_id;
  if d.id is null or d.status <> 'enviando' then
    return jsonb_build_object('acao', 'parar', 'status', d.status);
  end if;
  if i.reservado_em is not null and i.reservado_em > now() - interval '3 minutes' then
    return jsonb_build_object('acao', 'ignorar', 'motivo', 'outra rodada está cuidando deste item');
  end if;
  select * into m from public.wa_mensagens x where x.disparo_id = i.disparo_id and x.contato_id = i.contato_id order by x.criado_em desc limit 1;
  if m.id is not null then
    if m.status = 'falhou' then
      update public.wa_disparo_itens set status = 'falhou', erro = coalesce(m.erro, 'Falhou'), enviado_em = m.criado_em where id = i.id;
    elsif m.wamid is not null then
      update public.wa_disparo_itens set status = case m.status when 'entregue' then 'entregue' when 'lida' then 'lido' else 'enviado' end,
             wamid = m.wamid, enviado_em = m.criado_em where id = i.id;
    else
      update public.wa_disparo_itens set status = 'falhou', enviado_em = m.criado_em,
             erro = 'Envio interrompido no meio: não dá para saber se a mensagem chegou. Confira a conversa antes de reenviar.' where id = i.id;
    end if;
    return jsonb_build_object('acao', 'ignorar', 'motivo', 'conferido pelo histórico de mensagens');
  end if;
  select * into c from public.wa_contatos where id = i.contato_id;
  if c.id is null or not c.optin or c.optout then
    update public.wa_disparo_itens set status = 'pulado', erro = case when c.optout then 'Saiu da lista' else 'Sem aceite' end where id = i.id;
    return jsonb_build_object('acao', 'pulado');
  end if;
  -- quem tocou em "Parar promoções" não recebe disparo de MARKETING (utilitários continuam)
  if upper(coalesce(d.categoria, (select t.categoria from public.wa_templates t where t.nome = d.template_nome order by t.atualizado_em desc nulls last limit 1), '')) = 'MARKETING'
     and coalesce(c.etiquetas, '{}'::text[]) && array['pediu-para-sair']::text[] then
    update public.wa_disparo_itens set status = 'pulado', erro = 'Pediu para parar as promoções' where id = i.id;
    return jsonb_build_object('acao', 'pulado');
  end if;
  -- [cuidado] marcou SIM na pergunta de cuidado do Mapa (ou está com RISCO): nenhum disparo, quem fala é o Mauricio
  if coalesce(c.etiquetas, '{}'::text[]) && array['cuidado-pendente', 'RISCO']::text[] then
    update public.wa_disparo_itens set status = 'pulado', erro = 'Cuidado: conversa de cuidado ou RISCO (sem disparos)' where id = i.id;
    return jsonb_build_object('acao', 'pulado');
  end if;
  if private.wa_pausa_eterna(c.robo_pausado_ate) then
    update public.wa_disparo_itens set status = 'pulado', erro = 'Bloqueado: robô pausado para sempre (sem disparos)' where id = i.id;
    return jsonb_build_object('acao', 'pulado');
  end if;
  v_bq := private.wa_bloqueio_nome(c.telefone_chave);
  if v_bq is not null then                                                     -- está numa lista de não enviar
    update public.wa_disparo_itens set status = 'pulado', erro = 'Bloqueado: lista de não enviar ("' || v_bq || '")' where id = i.id;
    return jsonb_build_object('acao', 'pulado');
  end if;
  if exists (select 1 from public.wa_mensagens x where x.contato_id = c.id and x.direcao = 'saida' and x.template_nome = d.template_nome
                and x.status <> 'falhou' and x.criado_em > now() - interval '10 minutes') then
    update public.wa_disparo_itens set status = 'pulado',
           erro = 'Já recebeu este mesmo template há menos de 10 minutos (proteção contra disparo repetido)' where id = i.id;
    return jsonb_build_object('acao', 'pulado');
  end if;
  update public.wa_disparo_itens set reservado_em = now() where id = i.id;
  return jsonb_build_object('acao', 'enviar', 'contato', to_jsonb(c));
end $function$
;
CREATE OR REPLACE FUNCTION public.wa_automacao_pode_enviar(p_contato uuid, p_tipo text DEFAULT 'seguimento'::text, p_canal text DEFAULT 'whatsapp'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c public.wa_contatos; cf public.wa_config; v_bq text; v_hora integer; v_janela boolean; v_usados integer; v_dias integer;
  v_tipo text := lower(coalesce(p_tipo, 'seguimento'));
begin
  perform private.crm_conta_fixar((select conta_id from public.wa_contatos where id = p_contato));
  if v_tipo not in ('resposta', 'seguimento', 'marketing') then
    return jsonb_build_object('pode', false, 'acao', 'parar', 'motivo', 'Tipo de envio desconhecido');
  end if;
  if lower(coalesce(p_canal, 'whatsapp')) <> 'whatsapp' then
    return jsonb_build_object('pode', false, 'acao', 'parar', 'motivo', 'Canal ainda não disponível para automações');
  end if;
  select * into cf from public.wa_config where conta_id = private.crm_conta_contexto();
  select * into c from public.wa_contatos where id = p_contato;
  if c.id is null then return jsonb_build_object('pode', false, 'acao', 'parar', 'motivo', 'Pessoa não encontrada'); end if;
  if c.optout then return jsonb_build_object('pode', false, 'acao', 'parar', 'motivo', 'Saiu da lista'); end if;
  v_bq := private.wa_bloqueio_nome(c.telefone_chave);
  if v_bq is not null then return jsonb_build_object('pode', false, 'acao', 'parar', 'motivo', 'Está em lista de não enviar ("' || v_bq || '")'); end if;
  if private.wa_pausa_eterna(c.robo_pausado_ate) then return jsonb_build_object('pode', false, 'acao', 'parar', 'motivo', 'Robô pausado para sempre com esta pessoa'); end if;
  if coalesce(cf.automacoes_pausadas, false) then
    return jsonb_build_object('pode', false, 'acao', 'adiar', 'adiar_min', 10, 'motivo', 'Automações pausadas (botão de emergência)');
  end if;
  v_janela := c.ultima_entrada_em is not null and c.ultima_entrada_em > now() - interval '24 hours';
  if not v_janela then  -- [16/12] a mensagem da pessoa já gravada vale, mesmo se o contato ainda não foi atualizado (corrida do webhook)
    v_janela := exists (select 1 from public.wa_mensagens m where m.contato_id = c.id and m.direcao = 'entrada' and m.criado_em > now() - interval '24 hours');
  end if;
  if v_tipo <> 'resposta' then
    if not coalesce(c.optin, false) then return jsonb_build_object('pode', false, 'acao', 'parar', 'motivo', 'Sem aceite para receber mensagens'); end if;
    v_hora := extract(hour from (now() at time zone 'America/Recife'))::integer;
    if v_hora < cf.disparo_hora_inicio or v_hora >= cf.disparo_hora_fim then
      return jsonb_build_object('pode', false, 'acao', 'adiar', 'adiar_min', 30, 'motivo', 'Fora do horário de envio');
    end if;
    if coalesce(c.precisa_humano, false) or (c.robo_pausado_ate is not null and c.robo_pausado_ate > now()) then
      return jsonb_build_object('pode', false, 'acao', 'adiar', 'adiar_min', 30, 'motivo', 'Você está conversando com esta pessoa');
    end if;
  end if;
  if v_tipo in ('resposta', 'seguimento') and not v_janela then
    return jsonb_build_object('pode', false, 'acao', 'parar', 'motivo', 'Janela de 24 h fechada: só template aprovado');
  end if;
  if v_tipo = 'marketing' then
    v_dias := coalesce(cf.marketing_dias_entre_envios, 3);
    if v_dias > 0 and private.wa_recebeu_marketing(c.id, v_dias) then
      return jsonb_build_object('pode', false, 'acao', 'adiar', 'adiar_min', 360, 'motivo', 'Recebeu marketing há menos de ' || v_dias || ' dias');
    end if;
    select count(distinct m.contato_id) into v_usados from public.wa_mensagens m where m.cobravel and m.criado_em > now() - interval '24 hours';
    if v_usados >= cf.limite_diario and not exists (select 1 from public.wa_mensagens m where m.cobravel and m.contato_id = c.id and m.criado_em > now() - interval '24 hours') then
      return jsonb_build_object('pode', false, 'acao', 'adiar', 'adiar_min', 60, 'motivo', 'Limite diário de ' || cf.limite_diario || ' pessoas atingido');
    end if;
  end if;
  return jsonb_build_object('pode', true, 'acao', 'enviar', 'janela_aberta', v_janela);
end $function$
;
CREATE OR REPLACE FUNCTION private.crm_inscricao_efetivar(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare i public.crm_inscricoes; pg public.crm_inscricao_paginas; c public.wa_contatos; v_token text;
begin
  select * into i from public.crm_inscricoes where id = p_id for update;
  if i.id is null or i.contato_id is null or i.confirmou_em is null or i.status = 'confirmada' then return; end if;
  select * into pg from public.crm_inscricao_paginas where id = i.pagina_id;
  select * into c from public.wa_contatos where id = i.contato_id for update;
  if c.id is null then return; end if;
  update public.wa_contatos set
    optin = true, optin_em = case when c.optin and not c.optout then c.optin_em else now() end,
    optout = case when i.liberada_em is not null then false else optout end,
    optin_prova_id = i.id,
    nome = coalesce(nullif(btrim(nome), ''), i.nome),
    etiquetas = (select coalesce(array_agg(distinct e), '{}') from unnest(c.etiquetas || pg.etiquetas) e),
    origem = case when origem is null or (origem = 'whatsapp' and criado_em > now() - interval '15 minutes') then 'inscricao' else origem end,
    origem_info = coalesce(origem_info, '{}'::jsonb) || jsonb_build_object('inscricao', jsonb_build_object('pagina', pg.slug, 'origem', i.origem, 'em', now())),
    email = case when email is null and i.email is not null and private.crm_email_valido(i.email) then i.email else email end
  where id = c.id;
  update public.crm_inscricoes set status = 'confirmada', confirmada_em = now(), atualizado_em = now() where id = i.id;
  insert into public.wa_contato_eventos (contato_id, tipo, descricao, dados, autor)
  values (c.id, 'inscricao', 'Autorizou receber mensagens pela página "' || pg.nome || '" e confirmou pelo próprio WhatsApp',
          jsonb_build_object('inscricao', i.id, 'pagina', pg.slug, 'aceite_versao', i.aceite_versao, 'origem', i.origem, 'liberada_por', i.liberada_por), i.liberada_por);
  if coalesce(btrim(pg.boas_vindas_texto), '') <> '' then
    begin
      select valor into v_token from public.wa_segredos where chave = 'cron_token';
      if v_token is not null then
        perform net.http_post(url := 'https://gobjhepmnijoceirwgow.supabase.co/functions/v1/crm-inscrever',
          body := jsonb_build_object('acao', 'boas_vindas', 'token', v_token, 'inscricao_id', i.id), headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 30000);
      end if;
    exception when others then null;
    end;
  end if;
end $function$
;
create or replace function private.crm_ia_mensagem_chegou() returns trigger language plpgsql security definer set search_path to '' as $function$
declare m text[]; r jsonb; v_token text;
begin
  if new.direcao <> 'entrada' then return new; end if;
  if exists (select 1 from public.wa_alerta_destinos d where d.contato_id = new.contato_id) then
    m := regexp_match(lower(coalesce(new.texto,'')), '^\s*(confirmar|outro hor[aá]rio|eu assumo)\s+a\s?([0-9]+)\s*$');
    if m is not null then
      perform private.crm_ia_pre_decidir(m[2]::bigint, case when m[1] like 'outro%' then 'outro horario' else m[1] end);
      return new;
    end if;
    if new.texto ~* '^\s*p\s?[0-9]+' then
      m := regexp_match(new.texto, '^\s*[Pp]\s?([0-9]+)[\s:.,-]*(.*)$', 's');
      if m is not null then
        r := private.crm_ia_pergunta_aplicar(m[1]::bigint, new.conta_id, m[2], 'faq', null);
        insert into public.wa_alertas (conta_id, tipo, contato_id, texto, prioridade, chave)
          values (new.conta_id, 'ia', null, case when (r ->> 'ok')::boolean then '✅ Aprendido (P' || m[1] || '). A IA já usa essa resposta nas próximas conversas.' else '⚠️ P' || m[1] || ': ' || coalesce(r ->> 'erro', 'não deu certo') end, 2, 'ia-resposta:' || new.id)
          on conflict do nothing;
      end if;
    end if;
    -- Bob: botões de aprovação de gasto e conversa livre do dono com o Bob
    m := regexp_match(lower(coalesce(new.texto,'')), '^\s*(aprovar|entender mais|agora n[aã]o)\s+m\s?([0-9]+)\s*$');
    if m is not null then
      perform private.crm_bob_aprovacao_decidir(m[2]::bigint, m[1]);
      return new;
    end if;
    if coalesce(new.tipo, '') = 'text' and length(btrim(coalesce(new.texto, ''))) >= 2
       and new.texto !~* '^\s*p\s?[0-9]+' and new.texto !~* '^\s*(confirmar|outro hor[aá]rio|eu assumo)\s+[ad]\s?[0-9]+'
       and exists (select 1 from public.crm_bob_config b where b.conta_id = new.conta_id and b.ativo) then
      perform private.crm_bob_chamar('crm-bob', jsonb_build_object('acao', 'conversa', 'mensagem_id', new.id));
    end if;
    return new;
  end if;
  if coalesce(new.tipo, '') not in ('text', 'audio') then return new; end if;   -- [13/12] áudio: a Lia responde uma vez pedindo para escrever (ainda não ouve áudio)
  -- [19/12, teste de 7 dias] e-mail, nome, especialidade ou foto pedidos pelo roteiro de ativação: é dado do cadastro, a Lia não responde
  if exists (select 1 from private.a7_msgs x where x.mensagem_id = new.id) then return new; end if;
  -- botões e "já paguei" dos lembretes de pagamento: quem responde é o roteiro da cobrança
  if btrim(coalesce(new.texto, '')) in ('Pagar agora', 'Já paguei', 'Ciente, ok', 'Lembrar só no dia', 'Combinar outra data', 'Preciso de ajuda', 'Quero conversar')
     or (new.texto ~* '^\s*(j[aá]\s+(paguei|fiz\s+o\s+pix|efetuei|transferi)|paguei|fiz\s+o\s+pix)\M'
         and exists (select 1 from private.wa_cobranca_envios e where e.contato_id = new.contato_id and e.criado_em > now() - interval '3 days')) then return new; end if;
  -- [cuidado] marcou SIM na pergunta de cuidado do Mapa ou está com RISCO: a Lia não responde sozinha; o Mauricio é avisado
  if private.wa_cuidado_mensagem(new.id) then return new; end if;
  if not exists (select 1 from public.crm_ia_config c join public.crm_contas k on k.id = c.conta_id where c.conta_id = new.conta_id and c.ativo and c.auto_ativo and k.ativa) then return new; end if;
  select valor into v_token from public.wa_segredos where chave = 'cron_token' and conta_id = private.crm_conta_principal();
  if v_token is null then return new; end if;
  perform net.http_post(url := 'https://gobjhepmnijoceirwgow.supabase.co/functions/v1/crm-ia',
    body := jsonb_build_object('acao', 'auto', 'token', v_token, 'mensagem_id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 60000);
  return new;
exception when others then return new;
end $function$;
CREATE OR REPLACE FUNCTION private.wa_sem_disparo(p_pausa timestamp with time zone, p_chave text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.wa_pausa_eterna(p_pausa) or private.wa_bloqueio_nome(p_chave) is not null
$function$
;
CREATE OR REPLACE FUNCTION private.wa_disparo_analise(p_template text, p_idioma text, p_publico text, p_variaveis jsonb, p_ignorar uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_pub text := nullif(btrim(coalesce(p_publico, '')), '');
  v_idi text := coalesce(nullif(btrim(coalesce(p_idioma, '')), ''), 'pt_BR');
  t public.wa_templates; cf public.wa_config;
  v_mkt boolean; v_dias integer; v_vars integer := 0; v_vazias integer := 0;
  v_vao integer; v_sem integer; v_fora integer; v_sem_nome integer; v_bloq integer; v_recentes integer := 0;
  v_usados integer; v_rep jsonb; v_pag timestamptz; v_pag_ok boolean := true; v_teste timestamptz; v_hora integer;
begin
  select * into cf from public.wa_config where conta_id = private.crm_conta_contexto();
  select * into t from public.wa_templates x where x.nome = p_template and x.idioma = v_idi and x.conta_id = private.crm_conta_contexto();
  v_mkt := upper(coalesce(t.categoria, 'MARKETING')) <> 'UTILITY';
  v_dias := coalesce(cf.marketing_dias_entre_envios, 3);
  if jsonb_typeof(p_variaveis) = 'array' then
    v_vars := jsonb_array_length(p_variaveis);
    select count(*) into v_vazias from jsonb_array_elements_text(p_variaveis) with ordinality e(v, n)
     where e.n <= coalesce(t.qtd_variaveis, 0) and btrim(coalesce(e.v, '')) = '';
  end if;
  -- mesmo critério do envio: aceite, sem saída, sem "robô pausado para sempre", e a etiqueta ou lista
  select count(*) filter (where c.optin and not c.optout and not private.wa_sem_disparo(c.robo_pausado_ate, c.telefone_chave)),
         count(*) filter (where not c.optin and not c.optout), count(*) filter (where c.optout),
         count(*) filter (where c.optin and not c.optout and not private.wa_sem_disparo(c.robo_pausado_ate, c.telefone_chave) and nullif(btrim(coalesce(c.nome, '')), '') is null),
         count(*) filter (where c.optin and not c.optout and private.wa_sem_disparo(c.robo_pausado_ate, c.telefone_chave))
    into v_vao, v_sem, v_fora, v_sem_nome, v_bloq
    from public.wa_contatos c where v_pub is null or c.etiquetas @> array[v_pub];
  if v_mkt and v_dias > 0 then
    select count(*) into v_recentes from public.wa_contatos c
     where c.optin and not c.optout and not private.wa_sem_disparo(c.robo_pausado_ate, c.telefone_chave) and (v_pub is null or c.etiquetas @> array[v_pub]) and private.wa_recebeu_marketing(c.id, v_dias);
  end if;
  select count(distinct m.contato_id) into v_usados from public.wa_mensagens m where m.cobravel and m.criado_em > now() - interval '24 hours';
  select jsonb_build_object('id', d.id, 'nome', d.nome, 'criado_em', d.criado_em, 'status', d.status,
           'enviados', (select count(*) from public.wa_disparo_itens i where i.disparo_id = d.id and i.status in ('enviado', 'entregue', 'lido')))
    into v_rep from public.wa_disparos d
   where d.template_nome = p_template and coalesce(d.idioma, 'pt_BR') = v_idi
     and coalesce(nullif(btrim(d.filtro_etiqueta), ''), '') = coalesce(v_pub, '')
     and (p_ignorar is null or d.id <> p_ignorar) and d.status <> 'rascunho'
     and (d.criado_em > now() - interval '24 hours' or exists (select 1 from public.wa_mensagens m where m.disparo_id = d.id and m.criado_em > now() - interval '24 hours'))
     and not (d.status = 'cancelado' and not exists (select 1 from public.wa_disparo_itens i where i.disparo_id = d.id and i.status in ('enviado', 'entregue', 'lido')))
   order by d.criado_em desc limit 1;
  select max(m.criado_em) into v_pag from public.wa_mensagens m
   where m.direcao = 'saida' and m.status = 'falhou' and m.erro like '%código 131042)%' and m.criado_em > now() - interval '7 days';
  if v_pag is not null then
    v_pag_ok := exists (select 1 from public.wa_mensagens m where m.direcao = 'saida' and m.cobravel and m.status in ('enviada', 'entregue', 'lida') and m.criado_em > v_pag);
  end if;
  select max(m.criado_em) into v_teste from public.wa_mensagens m
   where m.direcao = 'saida' and m.template_nome = p_template and m.disparo_id is null and m.status <> 'falhou' and m.criado_em > now() - interval '24 hours';
  v_hora := extract(hour from (now() at time zone 'America/Recife'))::integer;
  return jsonb_build_object(
    'template', case when t.id is null then null else jsonb_build_object('nome', t.nome, 'status', t.status, 'removido', t.removido_no_meta,
        'categoria', upper(coalesce(t.categoria, '')), 'qtd_variaveis', t.qtd_variaveis, 'cabecalho', upper(coalesce(t.cabecalho_tipo, ''))) end,
    'variaveis', jsonb_build_object('informadas', v_vars, 'vazias', v_vazias, 'ok', t.id is not null and v_vars >= coalesce(t.qtd_variaveis, 0) and v_vazias = 0),
    'publico', jsonb_build_object('vao_receber', v_vao, 'sem_aceite', v_sem, 'sairam', v_fora, 'sem_nome', v_sem_nome, 'bloqueados', v_bloq),
    'recentes', jsonb_build_object('dias', v_dias, 'pessoas', v_recentes, 'vale', v_mkt and v_dias > 0),
    'limite', jsonb_build_object('diario', cf.limite_diario, 'usados', v_usados, 'livres', greatest(cf.limite_diario - v_usados, 0)),
    'horario', jsonb_build_object('inicio', cf.disparo_hora_inicio, 'fim', cf.disparo_hora_fim, 'agora', v_hora, 'dentro', v_hora >= cf.disparo_hora_inicio and v_hora < cf.disparo_hora_fim),
    'repetida', v_rep,
    'pagamento', jsonb_build_object('erro_em', v_pag, 'bloqueia', v_pag is not null and not v_pag_ok),
    'teste', jsonb_build_object('enviado_em', v_teste),
    'preco', case when v_mkt then cf.preco_marketing else cf.preco_utilidade end);
end $function$
;
