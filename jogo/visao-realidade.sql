-- Jogo do Empreendedor · Visão × Realidade (17/12/2026)
-- Migração "jogo_visao_realidade". Compatível com o jogo publicado (os parâmetros novos são opcionais).
-- 1) private.jogo_triagem_inicio(): quando a mensagem do botão verde traz "Visão estratégica: N de 8" (N >= 7) e
--    "o gargalo é: <área>", a abertura da triagem usa o contraste ("na visão estratégica você mandou muito bem,
--    mas na prática <área> é o que mais pesa hoje"). Sem gargalo e com "firme nas quatro áreas": parabeniza.
-- 2) public.jogo_lead_resultado(p_codigo, p_acertos, p_mapa, p_real default null): a nota do contato no CRM ganha
--    "Visão estratégica: N de 8. Gargalo real (rotina): <áreas>." (ou "Rotina real: firme nas quatro áreas.").
-- 3) Regra da Lia "JOGO, VISÃO × REALIDADE".
do $mig$
declare d text; o text;
begin
  -- 1) triagem
  d := pg_get_functiondef('private.jogo_triagem_inicio()'::regprocedure); o := d;
  d := replace(d, 'v_min int := 9;', 'v_min int := 9; v_visao int; v_garg text;');
  d := replace(d, '  -- etiquetas: Jogo, triagem nova', $ins$  -- visão x realidade: a abertura da triagem usa o contraste (jogo com as perguntas da rotina real)
  v_visao := nullif(substring(v_txt from '(?i)vis[aã]o estrat[eé]gica:\s*([0-8])\s+de\s+8'), '')::int;
  v_garg := rtrim(btrim(coalesce(substring(v_txt from '(?i)gargalo é:\s*([^\n]+)'), '')), '.');
  if v_visao is not null and v_visao >= 7 then
    if v_garg <> '' then
      v_frase := 'Vi que na visão estratégica você mandou muito bem (' || v_visao || ' de 8), mas na prática *' || v_garg || '* é o que mais pesa hoje.';
    elsif v_txt ~* 'firme nas quatro' then
      v_frase := 'Vi que na visão estratégica você mandou muito bem (' || v_visao || ' de 8) e a sua rotina real está firme nas quatro áreas. 👏';
    end if;
  end if;
  -- etiquetas: Jogo, triagem nova$ins$);
  if d = o or position('v_visao int' in d) = 0 or position('mandou muito bem' in d) = 0 then
    raise exception 'ponto de inserção não encontrado na triagem';
  end if;
  execute d;

  -- 2) registro do fim do jogo com a rotina real
  drop function public.jogo_lead_resultado(text, integer, jsonb);
  create function public.jogo_lead_resultado(p_codigo text, p_acertos integer, p_mapa jsonb, p_real jsonb default null)
   returns void language plpgsql security definer set search_path to ''
  as $f$
  declare l public.jogo_leads; v_txt text; v_nomes jsonb := '{"mente":"Mente de quem lidera","empresa":"Empresa organizada","captacao":"Captação e vendas","investir":"Investir mais"}';
    k text; n int; r int; v_partes text[] := '{}'; v_urg text[] := '{}'; v_aten text[] := '{}'; v_mapa jsonb := '{}';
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
      if n = 0 then v_urg := v_urg || (v_nomes ->> k); elsif n = 1 then v_aten := v_aten || (v_nomes ->> k); end if;
    end loop;
    if p_real is not null and jsonb_typeof(p_real) = 'object' then
      foreach k in array array['mente','empresa','captacao','investir'] loop
        r := case when jsonb_typeof(p_real -> k) = 'number' then least(greatest((p_real ->> k)::int, 0), 2) end;
        if r is null then continue; end if;
        v_real := v_real || jsonb_build_object(k, r);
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
    v_txt := '🎮 Terminou o Jogo do Empreendedor: ' || p_acertos || ' de 8. ' || array_to_string(v_partes, ' · ') || '.' ||
      case when cardinality(v_urg) > 0 then ' Urgente: ' || array_to_string(v_urg, ', ') || '.' else '' end ||
      case when cardinality(v_aten) > 0 then ' Pede atenção: ' || array_to_string(v_aten, ', ') || '.' else '' end ||
      case when v_real <> '{}'::jsonb then ' Visão estratégica: ' || p_acertos || ' de 8.' ||
        case when cardinality(v_garg) > 0 then ' Gargalo real (rotina): ' || array_to_string(v_garg, ', ') || '.' else ' Rotina real: firme nas quatro áreas.' end
      else '' end;
    v_dados := jsonb_build_object('codigo', l.codigo, 'acertos', p_acertos, 'mapa', v_mapa) ||
      case when v_real <> '{}'::jsonb then jsonb_build_object('real', v_real, 'gargalo', to_jsonb(v_garg)) else '{}'::jsonb end;
    insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)
    values (l.contato_id, l.conta_id, 'nota', left(v_txt, 600), jsonb_build_object('jogo', v_dados));
  end $f$;
  revoke execute on function public.jogo_lead_resultado(text, integer, jsonb, jsonb) from public;
  grant execute on function public.jogo_lead_resultado(text, integer, jsonb, jsonb) to anon, authenticated, crm_executor, service_role;

  -- 3) regra da Lia
  insert into public.crm_ia_regras (conta_id, texto, ativa, origem, motivo) values (
    '2f4d24fe-0f04-46b0-bbd4-4c104bd9195d',
    'JOGO, VISÃO × REALIDADE (mensagem do jogo com "Visão estratégica" e "gargalo", em qualquer idioma): abra com o contraste, nas palavras dela: foi muito bem na visão estratégica, mas na prática [área do gargalo] é o que mais pesa hoje. O gargalo não é falta de capacidade nem de curso: é virar processo toda semana. Se a rotina está firme nas quatro áreas, parabenize e fale de crescer com autonomia. Sem promessa de resultado. Depois siga a triagem.',
    true, 'dono', 'Parecer do estrategista aprovado pelo Mauricio (17/12/2026): contraste Visão x Realidade na abertura.');
end $mig$;
