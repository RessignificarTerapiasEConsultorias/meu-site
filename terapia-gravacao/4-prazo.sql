/* RASCUNHO: apaga de verdade a transcrição que passou de 6 meses. Todo dia, 3h40 em Recife. */
select cron.schedule('transcricoes-prazo', '40 6 * * *', $$delete from public.terapia_transcricoes where expira_em < now()$$);
/* desfazer: select cron.unschedule('transcricoes-prazo'); */
