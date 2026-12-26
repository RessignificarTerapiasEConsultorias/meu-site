/* Desfaz 1-banco.sql. Apaga o registro das gravações no site; os arquivos continuam no Drive. */
begin;
drop function public.minhas_gravacoes(), public.gravacao_guardar(uuid,text,text,integer,jsonb), public.atuacao_salvar(boolean), public.atuacao_ler();
drop table public.terapia_gravacoes, public.terapia_atuacao;
commit;
