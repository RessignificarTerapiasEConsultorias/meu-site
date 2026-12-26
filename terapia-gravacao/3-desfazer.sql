/* Volta os arquivos do site antes. Apaga as transcrições guardadas. */
begin;
drop function public.transcricao_guardar(uuid,text,integer,boolean,jsonb), public.transcricao_autorizados(uuid), public.transcricao_desautorizar(uuid);
drop table public.terapia_transcricoes;
alter table public.terapeuta_ajustes drop column gravar_auto, drop column gravar_tipo, drop column transcrever_auto;
commit;
/* o tipo 'sessao' em crm_ia_uso pode ficar: guarda o histórico do gasto */
