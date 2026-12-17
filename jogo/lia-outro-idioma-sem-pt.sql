-- Jogo do Empreendedor: regra da Lia para quem joga em outro idioma (PRÉVIA, ainda não aplicada no banco).
-- O que muda: quem não fala português recebe o resumo no chat e o contato ganha a etiqueta
-- "lead-internacional-sem-pt". A etiqueta só é gravada quando a função crm-ia também for atualizada
-- (campo "etiqueta" na resposta da Lia); sem essa atualização, a regra funciona igual à de hoje.
-- Aplicar só com o OK do Mauricio.
update public.crm_ia_regras
   set texto = 'JOGO, OUTRO IDIOMA, RESULTADO: dona, sócia ou terapeuta: antes de horário, pergunte com leveza, no idioma dela, se fala ou entende português (a sessão estratégica gratuita com o Mauricio é em português). Fala: ofereça 2 horários da Agenda do Mauricio. Não fala: agradeça, dê no chat um resumo útil do foco principal do mapa, não agende e marque a etiqueta lead-internacional-sem-pt. Quem não passa: deixe a sessão à disposição. Nunca mande Mapa da Vida nem material em português.'
 where id = 133
   and texto like 'JOGO, OUTRO IDIOMA, RESULTADO%';
