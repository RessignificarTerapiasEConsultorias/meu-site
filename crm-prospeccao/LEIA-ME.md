# Fase 3 · Prospecção B2B (prévia)

NADA DAQUI ESTÁ NO AR. O banco de produção não foi alterado e o ramo não foi para o `main`.

## O que tem
- `migracao.sql`: tabelas, regras e funções. Testado só em banco local.
- `desfazer.sql`: remove tudo (apaga as empresas cadastradas; não mexe em contatos nem conversas).
- `teste-local.sql`: 46 conferências com dados inventados, em banco local e vazio.
- Tela: `areademembros/js/whatsapp-prospeccao.js` e `areademembros/css/crm-prospeccao.css`, aba "Prospecção" no grupo Vender. Só a conta principal vê.

## Regras que ficam no banco (não dependem da tela)
- Teto de 15 por dia, horário de Recife. Contam: primeira abordagem, retorno e ligação que não atendeu. Conversa com quem já respondeu não conta.
- Cruzamento ao cadastrar e de novo ao abordar: saiu da lista, não enviar e cliente bloqueiam; já é contato da Lia avisa.
- Gancho obrigatório. Um retorno por empresa.
- "Pediu para não ser contatada" é definitivo e coloca o número na lista de não enviar da Lia.
- Número em prospecção não entra na base da Lia por cadastro manual nem planilha. Entra se a empresa escrever ou preencher Raio-X, Jogo, site ou inscrição.
- Nenhuma função envia mensagem.

## Para ligar (só com OK do Mauricio)
1. Aplicar `migracao.sql`. 2. Conferir com `prospeccao_placar()` e um cadastro de teste. 3. Levar o ramo para o `main`.

## Fase 4 (busca do Google)
Grava a busca em `crm_prospeccao_buscas` e cada resultado por `prospeccao_salvar` com `fonte: google_places`, `google_place_id`, `nota_google`, `avaliacoes` e `busca_id`. A tela já tem o lugar da busca, desligado.

## Fase 5 (levar para o CRM)
O convite do Raio-X é um por empresa (`convite_id`). Quando a empresa responde, a lista já mostra "Raio-X". O passo que muda a situação para `promovido` ainda não existe.
