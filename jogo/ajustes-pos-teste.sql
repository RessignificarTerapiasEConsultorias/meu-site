-- Jogo do Empreendedor · ajustes pós-teste (18/12/2026) · PRÉVIA, ainda NÃO aplicada no banco.
-- Aplicar só com o OK do Mauricio e ANTES de publicar o jogo novo. Sem esta parte o jogo novo continua gravando
-- (ele tenta mandar o nome completo e, se o banco ainda não aceitar, grava como antes, só com o primeiro nome).
--
-- 1) Cadastro: o contato fica com o PRIMEIRO nome (é ele que a Lia usa na saudação) e a nota do CRM guarda o nome
--    completo que o autopreenchimento colocou (ex.: "MAURICIO ANTONIO MELO PINHO JUNIOR").
-- 2) Resultado: a nota do CRM leva o placar X/8 e a rotina real de cada área (urgente, pede atenção, firme).
-- 3) Lia, regra 117: lê o placar X/8 e a linha "Minha rotina real"; com 8/8, parabeniza e liga à rotina.
-- 4) Lia, regra 133: quem joga em outro idioma e não fala português ganha a etiqueta lead-internacional-sem-pt.
--    A etiqueta só é gravada de fato quando a função crm-ia também aceitar o campo "etiqueta" (alteração preparada
--    à parte, sem publicar). Até lá, a regra funciona igual à de hoje.
begin;

-- 1) cadastro com o nome completo na nota --------------------------------------------------------------------------
drop function if exists public.jogo_lead_registrar(text, text, text, text, text, integer, text, text);
create function public.jogo_lead_registrar(p_nome text, p_telefone text, p_codigo text, p_origem text default null::text,
  p_boneco text default null::text, p_ms integer default 0, p_isca text default null::text, p_idioma text default null::text,
  p_nome_completo text default null::text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_conta uuid := private.crm_conta_principal(); c public.wa_contatos; v_nome text; v_bruto text; v_dig text; v_tel text;
  v_intl boolean := false; v_chave text; v_ip text; v_ipbruto text; n_glob int; n_ip int := 0; n_tel int; v_origem text; v_codigo text; v_idioma text;
  v_completo text;
  v_aceite constant text := 'Ao continuar, a pessoa autorizou a Ressignificar (Mauricio Pinho) a mandar o mapa do Jogo do Empreendedor e falar com ela pelo WhatsApp. (jogo, versão 2)';
begin
  if v_conta is null then return jsonb_build_object('ok', false, 'codigo', 'rede'); end if;
  perform private.crm_conta_fixar(v_conta);

  -- nome: o primeiro nome sozinho já basta (sobrenome é bem-vindo, não obrigatório)
  v_nome := regexp_replace(btrim(coalesce(p_nome, '')), '[[:space:]]+', ' ', 'g');
  if length(v_nome) < 2 or length(v_nome) > 80 or v_nome !~ '[[:alpha:]]' or v_nome ~* '(https?:|www\.|<|>|[0-9])' then
    return jsonb_build_object('ok', false, 'codigo', 'nome', 'erro', 'Escreva o seu nome.');
  end if;
  -- nome completo (vem do autopreenchimento): só vai para a nota, nunca para o nome do contato
  v_completo := nullif(left(regexp_replace(btrim(coalesce(p_nome_completo, '')), '[[:space:]]+', ' ', 'g'), 120), '');
  if v_completo is not null and (v_completo ~* '(https?:|www\.|<|>|[0-9])' or lower(v_completo) = lower(v_nome)) then v_completo := null; end if;

  -- telefone: com + ou 00 é sempre lido como DDI + número (Brasil ou outro país);
  -- sem + continua aceitando o Brasil com ou sem 55 (versão publicada do jogo)
  v_bruto := btrim(coalesce(p_telefone, ''));
  if v_bruto ~ '^(\+|00)' then
    v_dig := regexp_replace(regexp_replace(v_bruto, '[^0-9]', '', 'g'), '^00', '');
    if v_dig ~ '^55' then
      v_tel := private.crm_celular_br(v_dig);
    elsif v_dig ~ '^[1-9][0-9]{7,14}$' then
      v_tel := v_dig; v_intl := true;
    end if;
  else
    v_tel := private.crm_celular_br(v_bruto);
  end if;
  if v_tel is null then
    return jsonb_build_object('ok', false, 'codigo', 'telefone', 'erro', 'Confira o seu WhatsApp com DDI e DDD. Exemplo: +55 81 99999-0000.');
  end if;

  if coalesce(btrim(p_isca), '') <> '' or coalesce(p_ms, 0) < 2500 then return jsonb_build_object('ok', true); end if;

  v_codigo := case when p_codigo ~ '^J-[A-Z0-9]{5}$' then p_codigo end;
  v_origem := nullif(btrim(left(regexp_replace(lower(btrim(coalesce(p_origem, ''))), '[^a-z0-9_-]+', '-', 'g'), 40), '-'), '');

  v_idioma := case when p_idioma in ('sv','en','es','fr','de','zh','pt-PT') then p_idioma end;
  v_chave := private.wa_fone_chave(v_tel);
  begin v_ipbruto := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1); exception when others then v_ipbruto := ''; end;
  v_ip := case when btrim(v_ipbruto) <> '' then
            left(encode(extensions.digest(btrim(v_ipbruto) || coalesce((select valor from private.crm_inscricao_segredos where chave = 'ip_sal'), ''), 'sha256'), 'hex'), 32) end;
  n_glob := private.crm_inscricao_conta('jogo:global', date_trunc('hour', now()));
  if v_ip is not null then n_ip := private.crm_inscricao_conta('jogo:ip:' || v_ip, date_trunc('hour', now())); end if;
  n_tel := private.crm_inscricao_conta('jogo:tel:' || v_chave, date_trunc('day', now()));
  if n_glob > 300 or n_ip > 10 or n_tel > 6 then
    perform private.wa_alerta('jogo', null, '⚠️ O cadastro do Jogo do Empreendedor recebeu envios demais (' ||
      case when n_glob > 300 then 'total por hora' when n_ip > 10 then 'mesmo aparelho ou rede' else 'mesmo número no dia' end ||
      '). Os excedentes não foram gravados.', 3, 'jogo-limite:' || to_char(now(), 'YYYYMMDDHH24'));
    return jsonb_build_object('ok', true);
  end if;

  select * into c from public.wa_contatos where conta_id = v_conta and telefone_chave = v_chave order by criado_em limit 1;
  if c.id is null then
    if v_intl then perform set_config('wa.fone_internacional', '1', true); end if;
    insert into public.wa_contatos (conta_id, telefone, nome, origem, optin, optin_em, etiquetas)
    values (v_conta, v_tel, v_nome, 'jogo', true, now(), array['Jogo'])
    returning * into c;
  else
    update public.wa_contatos set
      nome = coalesce(nullif(btrim(nome), ''), v_nome),
      etiquetas = case when 'Jogo' = any(etiquetas) then etiquetas else etiquetas || 'Jogo'::text end,
      optin = case when optout then optin else true end,
      optin_em = case when optout or optin then optin_em else now() end
    where id = c.id returning * into c;
  end if;

  if v_idioma is not null then
    update public.wa_contatos set etiquetas = (select coalesce(array_agg(e), '{}') from unnest(coalesce(etiquetas, '{}')) e where e !~ '^idioma-') || ('idioma-' || v_idioma)
     where id = c.id returning * into c;
  end if;

  insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)
  values (c.id, v_conta, 'nota', left('🎮 Começou o Jogo do Empreendedor (site)' || coalesce(' · código ' || v_codigo, '') ||
          coalesce(' · veio de: ' || v_origem, '') || coalesce(' · idioma: ' || v_idioma, '') ||
          coalesce(' · nome completo digitado: ' || v_completo, '') || '. ' || v_aceite, 600),
          jsonb_build_object('jogo', jsonb_build_object('codigo', v_codigo, 'origem', v_origem, 'boneco', p_boneco, 'idioma', coalesce(v_idioma, 'pt-BR'),
            'nome_completo', v_completo)));

  if v_codigo is not null then
    insert into public.jogo_leads (codigo, conta_id, contato_id, origem, boneco)
    values (v_codigo, v_conta, c.id, v_origem, case when p_boneco in ('boneco','boneca') then p_boneco end)
    on conflict (codigo) do nothing;
  end if;

  perform private.wa_alerta('jogo', c.id, '🎮 ' || v_nome || ' começou o Jogo do Empreendedor' || coalesce(' (veio de: ' || v_origem || ')', '') || '.',
    4, 'jogo-lead:' || coalesce(v_codigo, v_chave || to_char(now(), 'YYYYMMDD')));
  return jsonb_build_object('ok', true);
end $function$;
grant execute on function public.jogo_lead_registrar(text, text, text, text, text, integer, text, text, text) to anon, authenticated, service_role, crm_executor;

-- 2) nota do resultado com o placar X/8 e a rotina real de cada área ----------------------------------------------------
create or replace function public.jogo_lead_resultado(p_codigo text, p_acertos integer, p_mapa jsonb, p_real jsonb default null::jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
  declare l public.jogo_leads; v_txt text; v_nomes jsonb := '{"mente":"Mente de quem lidera","empresa":"Empresa organizada","captacao":"Captação e vendas","investir":"Investir mais"}';
    k text; n int; r int; v_partes text[] := '{}'; v_mapa jsonb := '{}'; v_rot text[] := '{}';
    v_real jsonb := '{}'; v_menor int := 3; v_garg text[] := '{}'; v_dados jsonb;
  begin
    if p_codigo !~ '^J-[A-Z0-9]{5}$' or p_acertos is null or p_acertos not between 0 and 8 then return; end if;
    select * into l from public.jogo_leads where codigo = p_codigo and terminou_em is null and criado_em > now() - interval '1 day';
    if l.codigo is null then return; end if;
    perform private.crm_conta_fixar(l.conta_id);
    foreach k in array array['mente','empresa','captacao','investir'] loop
      n := case when jsonb_typeof(p_mapa -> k) = 'number' then least(greatest((p_mapa ->> k)::int, 0), 2) end;
      if n is null then continue; end if;
      v_mapa := v_mapa || jsonb_build_object(k, n);
      v_partes := v_partes || ((v_nomes ->> k) || ' ' || n || '/2');
    end loop;
    if p_real is not null and jsonb_typeof(p_real) = 'object' then
      foreach k in array array['mente','empresa','captacao','investir'] loop
        r := case when jsonb_typeof(p_real -> k) = 'number' then least(greatest((p_real ->> k)::int, 0), 2) end;
        if r is null then continue; end if;
        v_real := v_real || jsonb_build_object(k, r);
        v_rot := v_rot || ((v_nomes ->> k) || ' ' || case r when 0 then 'urgente' when 1 then 'pede atenção' else 'firme' end);
        v_menor := least(v_menor, r);
      end loop;
      if v_menor < 2 then
        foreach k in array array['mente','empresa','captacao','investir'] loop
          if (v_real ->> k) is not null and (v_real ->> k)::int = v_menor and cardinality(v_garg) < 2 then v_garg := v_garg || (v_nomes ->> k); end if;
        end loop;
      end if;
    end if;
    update public.jogo_leads set acertos = p_acertos, mapa = v_mapa, terminou_em = now() where codigo = l.codigo;
    update public.wa_contatos set etiquetas = case when 'jogo-terminou' = any(etiquetas) then etiquetas else etiquetas || 'jogo-terminou'::text end
     where id = l.contato_id;
    v_txt := '🎮 Terminou o Jogo do Empreendedor: ' || p_acertos || ' de 8 (placar ' || p_acertos || '/8' ||
      case when p_acertos = 8 then ', acertou todas' else '' end || '). ' ||
      'Cenários do quiz: ' || array_to_string(v_partes, ' · ') || '.' ||
      case when v_real <> '{}'::jsonb then ' Visão estratégica: ' || p_acertos || ' de 8. Rotina real: ' || array_to_string(v_rot, ' · ') || '.' ||
        case when cardinality(v_garg) > 0 then ' Gargalo real (rotina): ' || array_to_string(v_garg, ', ') || '.' else ' Rotina real: firme nas quatro áreas.' end ||
        case when p_acertos = 8 and cardinality(v_garg) > 0 then ' Com 8/8: parabenizar e ligar à rotina (sabe decidir; falta virar processo).' else '' end
      else '' end;
    v_dados := jsonb_build_object('codigo', l.codigo, 'acertos', p_acertos, 'placar', p_acertos || '/8', 'mapa', v_mapa) ||
      case when v_real <> '{}'::jsonb then jsonb_build_object('real', v_real, 'gargalo', to_jsonb(v_garg)) else '{}'::jsonb end;
    insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)
    values (l.contato_id, l.conta_id, 'nota', left(v_txt, 600), jsonb_build_object('jogo', v_dados));
  end $function$;

-- 3) Lia, regra 117: placar X/8 e rotina real ---------------------------------------------------------------------------
update public.crm_ia_regras
   set texto = 'JOGO DO EMPREENDEDOR, RESULTADO (mensagem com "Código do jogo: J-"): a pessoa jogou o jogo do site. Não peça para refazer. Leia o placar (X/8), a linha "Minha rotina real" e a área de "O que mais pede atenção" e cite essa área sem usar "trava". Com 8/8: parabenize pelo placar e ligue à rotina: ela já sabe decidir; falta virar processo no dia a dia. 8/8 e rotina firme: parabenize. Jogo não é diagnóstico. Com triagem-jogo na ficha, quem conduz é a regra JOGO, TRIAGEM.'
 where id = 117 and texto like 'JOGO DO EMPREENDEDOR, RESULTADO%';

-- 4) Lia, regra 133: etiqueta lead-internacional-sem-pt (até 500 caracteres) --------------------------------------------
update public.crm_ia_regras
   set texto = 'JOGO, OUTRO IDIOMA, RESULTADO: dona, sócia ou terapeuta que atende clientes: antes de horário, pergunte com gentileza, no idioma dela, se fala ou entende português (a sessão gratuita com o Mauricio, 50 min online, é em português). Fala: ofereça 2 horários da Agenda do Mauricio. Não fala: agradeça, dê no chat um resumo do foco do mapa, não agende e marque a etiqueta lead-internacional-sem-pt. Quem não passa: deixe a sessão à disposição. Nunca mande Mapa da Vida nem material em português.'
 where id = 133 and texto like 'JOGO, OUTRO IDIOMA, RESULTADO%';

commit;
