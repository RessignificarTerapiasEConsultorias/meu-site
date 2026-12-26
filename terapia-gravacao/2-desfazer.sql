/* Desfaz 2-banco.sql. Voltar os arquivos do site antes. Os resultados já puxados continuam na ficha. */
begin;
drop function public.gravacao_desautorizar(uuid), public.gravacao_autorizados(uuid), public.mapa_puxar(uuid,text,uuid), public.mapas_feitos(uuid), private.mapa_converter(text,jsonb);
drop index public.testes_resultados_puxado; alter table public.testes_resultados drop column resposta_id;
commit;
