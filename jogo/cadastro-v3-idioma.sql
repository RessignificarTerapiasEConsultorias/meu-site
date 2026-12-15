-- Jogo do Empreendedor · cadastro v3: guarda o idioma escolhido no jogo.
-- Aplicada como migração "jogo_lead_idioma". Compatível com a versão publicada:
-- p_idioma é opcional (sem ele, nada muda). Com idioma diferente de pt-BR, a nota
-- do contato diz o idioma e o contato recebe a etiqueta idioma-<código>.
do $mig$
declare d text; o text;
begin
  d := pg_get_functiondef('public.jogo_lead_registrar(text,text,text,text,text,integer,text)'::regprocedure);
  o := d;
  d := replace(d, 'p_isca text DEFAULT NULL::text)', 'p_isca text DEFAULT NULL::text, p_idioma text DEFAULT NULL::text)');
  d := replace(d, 'v_origem text; v_codigo text;', 'v_origem text; v_codigo text; v_idioma text;');
  d := replace(d, 'v_chave := private.wa_fone_chave(v_tel);',
    'v_idioma := case when p_idioma in (''sv'',''en'',''es'',''fr'',''de'',''zh'',''pt-PT'') then p_idioma end;' || chr(10) || '  v_chave := private.wa_fone_chave(v_tel);');
  d := replace(d, 'insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)',
    'if v_idioma is not null then' || chr(10) ||
    '    update public.wa_contatos set etiquetas = (select coalesce(array_agg(e), ''{}'') from unnest(coalesce(etiquetas, ''{}'')) e where e !~ ''^idioma-'') || (''idioma-'' || v_idioma)' || chr(10) ||
    '     where id = c.id returning * into c;' || chr(10) ||
    '  end if;' || chr(10) || chr(10) ||
    '  insert into public.wa_contato_eventos (contato_id, conta_id, tipo, descricao, dados)');
  d := replace(d, 'coalesce('' · veio de: '' || v_origem, '''') || ''. '' || v_aceite',
                  'coalesce('' · veio de: '' || v_origem, '''') || coalesce('' · idioma: '' || v_idioma, '''') || ''. '' || v_aceite');
  d := replace(d, '''boneco'', p_boneco)))', '''boneco'', p_boneco, ''idioma'', coalesce(v_idioma, ''pt-BR''))))');
  if (length(d) - length(o)) < 400 or position('p_idioma text DEFAULT' in d) = 0 or position('idioma-'' || v_idioma' in d) = 0
     or position(''' · idioma: '' || v_idioma' in d) = 0 or position('''idioma'', coalesce(v_idioma' in d) = 0 then
    raise exception 'migração do idioma não encaixou no texto atual da função';
  end if;
  drop function public.jogo_lead_registrar(text,text,text,text,text,integer,text);
  execute d;
  grant execute on function public.jogo_lead_registrar(text,text,text,text,text,integer,text,text) to anon, authenticated, crm_executor, service_role;
end $mig$;
