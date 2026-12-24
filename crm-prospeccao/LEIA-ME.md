# Fase 3 · Prospecção B2B

NO AR desde 23/12/2026, com o OK do Mauricio: migração `crm_prospeccao_b2b_fase3` no banco e aba Prospecção no painel. Esta pasta fica só neste ramo, porque tudo que vai para o `main` é público.

## O que tem
- `migracao.sql`: tabelas, regras e funções, igual ao que está em produção.
- `desfazer.sql`: remove tudo (apaga as empresas cadastradas; não mexe em contatos nem conversas).
- `teste-local.sql`: 52 conferências com dados inventados, em banco local e vazio.
- Tela: `areademembros/js/whatsapp-prospeccao.js` e `areademembros/css/crm-prospeccao.css`, aba "Prospecção" no grupo Vender. Só a conta principal vê.

## Regras que ficam no banco (não dependem da tela)
- Teto de 15 por dia, horário de Recife. Contam: primeira abordagem, retorno e ligação que não atendeu. Conversa com quem já respondeu não conta.
- Cruzamento ao cadastrar e de novo ao abordar: saiu da lista, não enviar e cliente bloqueiam; já é contato da Lia avisa.
- Gancho obrigatório. Um retorno por empresa.
- "Pediu para não ser contatada" é definitivo e coloca o número na lista de não enviar da Lia.
- Número em prospecção não entra na base da Lia por cadastro manual, planilha nem lead criado no Funil (o aviso diz qual número e qual empresa). Entra se a empresa escrever ou preencher Raio-X, Jogo, site ou inscrição.
- Nenhuma função envia mensagem.

## Para desligar
1. Tirar a aba do painel no `main`. 2. Rodar `desfazer.sql` (apaga as empresas cadastradas e o histórico delas; contatos, conversas e lista de não enviar ficam). Só com OK do Mauricio.

## Fase 4 (busca do Google)
Grava a busca em `crm_prospeccao_buscas` e cada resultado por `prospeccao_salvar` com `fonte: google_places`, `google_place_id`, `nota_google`, `avaliacoes` e `busca_id`. A tela no ar não mostra a busca: falta criar o botão e a área dela.

## Fase 5 (levar para o CRM)
O convite do Raio-X é um por empresa (`convite_id`). Quando a empresa responde, a lista já mostra "Raio-X". O passo que muda a situação para `promovido` ainda não existe.
