# Fases 1 e 2 · Prova de opt-in por finalidade (versão 2)

NO AR desde 23/12/2026, com OK do Mauricio: banco, provas, função `whatsapp` e painel. Substitui a prévia de 20/12 ("Etapa 1"), que barrava cobrança e reunião de quem não tinha prova. Não aplicar aquela versão: ela entra em conflito com estas regras.

## Regras
| Situação | Marketing | Cobrança, contrato, reunião, aula | Texto em 24 h |
|---|---|---|---|
| Saiu da lista, ou está em não enviar | não | não; se há cobrança ou reunião, avisa para falar pessoalmente | não |
| Aceite explícito (site, Raio-X Express, Jogo, inscrição) | sim | só com vínculo | sim |
| Tocou em "Parar promoções" | não | só com vínculo | sim |
| Respondeu a um modelo até 23/12 (aceite confirmado pelo Mauricio) | sim | só com vínculo | sim |
| Só escreveu, ou respondeu a um modelo depois disso | não | só com vínculo | sim |
| Sem rastro (planilha) | não | só com vínculo | sim |

- Vínculo: cobrança aberta, contrato ativo, reunião confirmada em `wa_agenda`, ou etiqueta de inscrição na aula dos últimos 60 dias. Fica gravado em `wa_envio_bases` como base transacional.
- Teste de 7 dias (OK do Mauricio em 23/12): o acesso registrado em `acessos_temporarios` é vínculo para `mapas_teste_pagina_liberada`, `mapas_teste_fim_decisao`, `mapas_teste_passo_do_dia` e `mapas_cliente_respondeu` (teste valendo) e para `mapas_pagamento_apos_teste` (teste valendo ou encerrado há até 3 dias, porque a rotina manda logo depois do fim). A etiqueta `teste-7d` não serve: marca também quem só foi convidado.
- `mapas_cadastro_continuar` conta como marketing: vai para quem ainda não terminou o cadastro, então não há teste valendo.
- `mapas_teste_passo_do_dia` e `mapas_cliente_respondeu` estavam em análise na Meta em 23/12. Se ela aprovar como marketing, passam a exigir aceite.
- Aceite de marketing não substitui vínculo: ninguém recebe cobrança sem ter cobrança.
- Modelo fora da tabela `wa_modelo_finalidades` conta como marketing, mesmo que a Meta diga "utilidade". Caso do `video_sistema_disponivel`.
- Contas de clientes do CRM, inclusive a de demonstração em análise na Meta: só o bloqueio geral vale. Prova e vínculo são só da conta principal.
- O número da equipe (destino de alertas) recebe conversa e envio individual, para testes, mesmo fora da lista. Campanha para ele continua sendo pulada.
- A Lia deixa de responder sozinha quem saiu ou está bloqueado. A confirmação de "sair" e de "voltar" continua.

## Arquivos
1. `1-migracao.sql`: tabelas, trava e remendos em 5 funções. Para sozinho se alguma função tiver mudado.
2. `2-conferir-antes.sql`: só leitura, mostra as contagens.
3. `3-gravar-provas.sql`: preenche as provas que já existem.
4. `4-aceites-confirmados.sql`: libera marketing para as 181 pessoas que responderam a um modelo até 23/12, aceite confirmado pelo Mauricio em 23/12. A prova guarda o botão tocado (124) ou diz que não há registro no CRM (57).
5. `5-teste-7-dias.sql`: o teste de 7 dias como vínculo. O topo do arquivo diz como voltar só esta parte.
6. `9-desfazer.sql`: volta tudo.
- `servidor/remendo.py`: gera a versão nova da função `whatsapp`. Qualquer versão futura (como o rascunho do "Conectar WhatsApp") precisa passar por ele antes de subir, senão a trava some do servidor. `whatsapp-teste` precisa do mesmo remendo ou ser desligada.
- `teste-local/`: 64 conferências (`teste.sql`) e mais 20 do teste de 7 dias (`teste-7-dias.sql`), em banco local, com o texto real das funções do ar.

## Como foi ligado (23/12/2026)
1. Banco: migrações `optin_provas_e_envio_por_finalidade`, `optin_numero_da_equipe_passa_na_trava` e `optin_funcoes_internas_sem_acesso_publico` (o `1-migracao.sql` já traz as três juntas).
2. Provas: `3-gravar-provas.sql` e `4-aceites-confirmados.sql`. Resultado: 184 pessoas podem receber marketing.
3. Servidor: função `whatsapp`, publicação 18 no Supabase (a 17 com o remendo), conferida igual ao arquivo testado.
4. Painel: `main`, commit `2d549cf`.
5. Teste de 7 dias: migrações `optin_teste_7_dias_como_vinculo` e `optin_teste_7_dias_mais_dois_avisos`.

## Como desfazer
Nesta ordem: 1. publicar de novo a função `whatsapp` sem o remendo; 2. voltar os 3 arquivos do painel; 3. rodar `9-desfazer.sql`.
O servidor com o remendo não funciona sem o banco: sem a função da trava, ele não envia nada.

## Conferido no histórico de 30 dias (só leitura, 23/12)
- Cobrança: 60 de 60 envios tinham vínculo. Continuam saindo.
- Aula: 18 pessoas receberam lembrete sem etiqueta de inscrição (10 eram clientes do grupo). Na próxima turma, precisam da etiqueta.
- Reunião: 59 envios usaram o modelo de reunião para avisar da Aula 3. Passam a ser barrados. Lembretes de reunião combinada fora da agenda do CRM também: registrar a reunião na agenda.
- Contrato: 10 avisos foram para quem não tem mais contrato ativo nem cobrança aberta.

## Raio-X Express
Hoje a página exige a caixinha e o banco grava data e origem, mas não guarda a prova formal. Aqui o gatilho `wa_optin_prova_raiox` passa a gravar data, origem, convite e o texto exato da caixinha.
Falta decidir: o texto fala em "fale comigo pelo WhatsApp" e não cita novidades nem ofertas.
