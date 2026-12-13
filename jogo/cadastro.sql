-- ============================================================================
-- JOGO DO EMPREENDEDOR: cadastro (nome + WhatsApp) -> CRM com a etiqueta "Jogo"
-- Pedido do Mauricio (13/12, item 8). Aplicado no Supabase "ressignificar-membros".
--
-- Depois de escolher o boneco, a pessoa informa nome e WhatsApp. O jogo chama
-- jogo_lead_registrar: o contato entra (ou é atualizado) no CRM com a etiqueta
-- "Jogo" e uma nota. Se ela terminar, jogo_lead_resultado põe a etiqueta
-- "jogo-terminou" e anota o mapa. Quem tem "Jogo" sem "jogo-terminou" parou no meio.
-- Nada é enviado automaticamente para a pessoa: só fica no CRM para retomar.
-- O contador anônimo (jogo_eventos) continua sem dado pessoal.
-- Proteções: campo-isca, tempo mínimo, limites por hora (total e por rede) e por
-- número no dia. A resposta nunca diz se o número já estava no CRM.
-- ============================================================================

create table if not exists public.jogo_leads (
  codigo      text primary key check (codigo ~ '^J-[A-Z0-9]{5}$'),
  conta_id    uuid not null,
  contato_id  uuid not null references public.wa_contatos(id) on delete cascade,
  origem      text,
  boneco      text,
  acertos     smallint,
  mapa        jsonb,
  criado_em   timestamptz not null default now(),
  terminou_em timestamptz
);
comment on table public.jogo_leads is 'Jogo do Empreendedor: quem informou nome e WhatsApp antes de jogar. Grava só pelas funções jogo_lead_*.';
alter table public.jogo_leads enable row level security;

create or replace function public.jogo_lead_registrar(p_nome text, p_telefone text, p_codigo text,
  p_origem text default null, p_boneco text default null, p_ms int default 0, p_isca text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_conta uuid := private.crm_conta_principal(); c public.wa_contatos; v_nome text; v_bruto text; v_dig text; v_tel text;
  v_intl boolean := false; v_chave text; v_ip text; v_ipbruto text; n_glob int; n_ip int := 0; n_tel int; v_origem text; v_codigo text;
  v_aceite constant text := 'Ao continuar, a pessoa autorizou a Ressignificar (Mauricio Pinho) a mandar o mapa do Jogo do Empreendedor e falar com ela pelo WhatsApp. (jogo, versão 1)';
begin
  if v_conta is null then return jsonb_build_object('ok', false, 'codigo', 'rede'); end if;
  perform private.crm_conta_fixar(v_conta);

  v_nome := regexp_replace(btrim(coalesce(p_nome, '')), '[[:space:]]+', ' ', 'g');
  if length(v_nome) < 3 or length(v_nome) > 80 or v_nome !~ ' ' or v_nome ~* '(https?:|www\.|<|>|[0-9])' then
    return jsonb_build_object('ok', false, 'codigo', 'nome', 'erro', 'Escreva o seu nome e sobrenome.');
  end if;

  v_bruto := btrim(coalesce(p_telefone, ''));
  v_tel := private.crm_celular_br(v_bruto);
  if v_tel is null and v_bruto ~ '^(\+|00)' then
    v_dig := regexp_replace(regexp_replace(v_bruto, '[^0-9]', '', 'g'), '^00', '');
    if v_dig !~ '^55' and v_dig ~ '^[1-9][0-9]{9,14}$' then v_tel := v_dig; v_intl := true; end if;
  end if;
  if v_tel is null then
    return jsonb_build_object('ok', false, 'codigo', 'telefone', 'erro', 'Confira o seu WhatsApp com DDD. Exemplo: (81) 99999-0000.');
  end if;

  -- campo-isca preenchido ou rápido demais: mesma resposta, nada gravado
  if coalesce(btrim(p_isca), '') <> '' or coalesce(p_ms, 0) < 2500 then return jsonb_build_object('ok', true); end if;

  v_codigo := case when p_codigo ~ '^J-[A-Z0-9]{5}$' then p_codigo end;
  v_origem := nullif(btrim(left(regexp_replace(lower(btrim(coalesce(p_origem, ''))), '[^a-z0-9_-]+', '-', 'g'), 40), '-'), '');

  -- limites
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

  -- contato no CRM: cria ou atualiza (nunca tira ninguém da lista de quem saiu)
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

  insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)
  values (c.id, v_conta, 'nota', left('🎮 Começou o Jogo do Empreendedor (site)' || coalesce(' · código ' || v_codigo, '') ||
          coalesce(' · veio de: ' || v_origem, '') || '. ' || v_aceite, 600),
          jsonb_build_object('jogo', jsonb_build_object('codigo', v_codigo, 'origem', v_origem, 'boneco', p_boneco)));

  if v_codigo is not null then
    insert into public.jogo_leads (codigo, conta_id, contato_id, origem, boneco)
    values (v_codigo, v_conta, c.id, v_origem, case when p_boneco in ('boneco','boneca') then p_boneco end)
    on conflict (codigo) do nothing;
  end if;

  perform private.wa_alerta('jogo', c.id, '🎮 ' || v_nome || ' começou o Jogo do Empreendedor' || coalesce(' (veio de: ' || v_origem || ')', '') || '.',
    4, 'jogo-lead:' || coalesce(v_codigo, v_chave || to_char(now(), 'YYYYMMDD')));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.jogo_lead_resultado(p_codigo text, p_acertos int, p_mapa jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.jogo_leads; v_txt text; v_nomes jsonb := '{"mente":"Mente de quem lidera","empresa":"Empresa organizada","captacao":"Captação e vendas","investir":"Investir mais"}';
  k text; n int; v_partes text[] := '{}'; v_urg text[] := '{}'; v_aten text[] := '{}'; v_mapa jsonb := '{}';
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
  update public.jogo_leads set acertos = p_acertos, mapa = v_mapa, terminou_em = now() where codigo = l.codigo;
  update public.wa_contatos set etiquetas = case when 'jogo-terminou' = any(etiquetas) then etiquetas else etiquetas || 'jogo-terminou'::text end
   where id = l.contato_id;
  v_txt := '🎮 Terminou o Jogo do Empreendedor: ' || p_acertos || ' de 8. ' || array_to_string(v_partes, ' · ') || '.' ||
    case when cardinality(v_urg) > 0 then ' Urgente: ' || array_to_string(v_urg, ', ') || '.' else '' end ||
    case when cardinality(v_aten) > 0 then ' Pede atenção: ' || array_to_string(v_aten, ', ') || '.' else '' end;
  insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)
  values (l.contato_id, l.conta_id, 'nota', left(v_txt, 600), jsonb_build_object('jogo', jsonb_build_object('codigo', l.codigo, 'acertos', p_acertos, 'mapa', v_mapa)));
end $$;

revoke all on function public.jogo_lead_registrar(text,text,text,text,text,int,text) from public;
revoke all on function public.jogo_lead_resultado(text,int,jsonb) from public;
grant execute on function public.jogo_lead_registrar(text,text,text,text,text,int,text) to anon, authenticated;
grant execute on function public.jogo_lead_resultado(text,int,jsonb) to anon, authenticated;

-- novos eventos no contador anônimo
alter table public.jogo_eventos drop constraint if exists jogo_eventos_evento_check;
alter table public.jogo_eventos add constraint jogo_eventos_evento_check
  check (evento in ('jogo_aberto','jogo_inicio','jogo_fim','jogo_whatsapp','jogo_compartilhar','jogo_cadastro','jogo_indicar'));
