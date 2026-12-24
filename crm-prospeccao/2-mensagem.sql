-- Complemento da Fase 3: mensagem pronta na ficha, de onde veio o cadastro e edição que não apaga o que a tela não mostra.
-- Desfazer: crm-prospeccao/desfazer.sql (remove a prospecção inteira).
begin;
alter table public.crm_prospeccao_b2b add column mensagem text check (length(mensagem) <= 900);
alter table public.crm_prospeccao_b2b drop constraint crm_prospeccao_b2b_fonte_check;
alter table public.crm_prospeccao_b2b add constraint crm_prospeccao_b2b_fonte_check check (fonte in ('manual','google_places','pesquisa'));

create or replace function public.prospeccao_salvar(p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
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
      cidade = nullif(btrim(p ->> 'cidade'), ''), uf = nullif(upper(btrim(p ->> 'uf')), ''), bairro = case when p ? 'bairro' then nullif(btrim(p ->> 'bairro'), '') else bairro end, endereco = nullif(btrim(p ->> 'endereco'), ''),
      telefone = f.numero, telefone_tipo = f.tipo, telefone_chave = f.chave, site = nullif(btrim(p ->> 'site'), ''), instagram = v_insta,
      maps_url = nullif(btrim(p ->> 'maps_url'), ''), gancho = nullif(btrim(p ->> 'gancho'), ''), mensagem = case when p ? 'mensagem' then nullif(btrim(p ->> 'mensagem'), '') else mensagem end, atualizado_em = now()
     where id = v_id;
  else
    insert into public.crm_prospeccao_b2b (conta_id, empresa, responsavel, segmento, cidade, uf, bairro, endereco, telefone, telefone_tipo, telefone_chave, site, instagram, maps_url,
      google_place_id, nota_google, avaliacoes, cnpj, fonte, busca_id, gancho, mensagem, criado_por)
    values (v, btrim(p ->> 'empresa'), nullif(btrim(p ->> 'responsavel'), ''), nullif(btrim(p ->> 'segmento'), ''), nullif(btrim(p ->> 'cidade'), ''), nullif(upper(btrim(p ->> 'uf')), ''),
      nullif(btrim(p ->> 'bairro'), ''), nullif(btrim(p ->> 'endereco'), ''), f.numero, f.tipo, f.chave, nullif(btrim(p ->> 'site'), ''), v_insta, nullif(btrim(p ->> 'maps_url'), ''),
      nullif(p ->> 'google_place_id', ''), (p ->> 'nota_google')::numeric, (p ->> 'avaliacoes')::integer, nullif(p ->> 'cnpj', ''), coalesce(nullif(p ->> 'fonte', ''), 'manual'), nullif(p ->> 'busca_id', '')::uuid,
      nullif(btrim(p ->> 'gancho'), ''), nullif(btrim(p ->> 'mensagem'), ''), auth.uid()) returning id into v_id;
    insert into public.crm_prospeccao_eventos (conta_id, empresa_id, tipo, texto, autor) values (v, v_id, 'cadastro',
      case coalesce(nullif(p ->> 'fonte', ''), 'manual') when 'manual' then 'Cadastro manual' when 'pesquisa' then left('Pesquisa em fontes públicas' || coalesce(': ' || nullif(btrim(p ->> 'origem_texto'), ''), ''), 600) else 'Veio da busca do Google' end, auth.uid());
  end if;
  return jsonb_build_object('ok', true, 'id', v_id, 'cruzamento', x);
end $$;
commit;
