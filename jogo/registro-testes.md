# Jogo do Empreendedor · registro de testes

## Número do botão verde (correção de 13/12/2026)

| | |
|---|---|
| Número errado (antes) | 55 81 99253-1561 (`5581992531561`): não está no WhatsApp; aparecia só no jogo |
| **Número oficial da Lia (agora)** | **+55 81 9286-4351**, no link só dígitos: `558192864351` |
| De onde vem | número cadastrado na conta do CRM (`wa_config.numero_exibicao` = "+55 81 9286-4351"), o mesmo do formulário do site (`index.html`, `CONFIG.whatsapp`) e das páginas de produtos e Mapas |
| Link gerado | `https://wa.me/558192864351?text=…` (conferido no navegador: mensagem com o mapa, "O que mais pede atenção" e "Código do jogo: J-…") |

**Outros atalhos de WhatsApp do jogo:**
- **Indicar amigo empresário:** `wa.me/?text=…`, sem número, porque a pessoa escolhe o amigo.
- **Compartilhar e cartão do resultado:** só levam o link do jogo, sem número.

No repositório, o número errado não aparece em mais nenhum lugar.

**No CRM:** a automação "Jogo do Empreendedor · etiqueta Jogo" está ativa. Ela dispara quando a mensagem contém "codigo do jogo j" e coloca a etiqueta "Jogo". A regra 117 da Lia lê "O que mais pede atenção" (e a linha antiga "Onde mais travo"), cita a área sem usar "trava" e oferece 2 horários (regra 118).

## Teste no celular com o botão verde

Feito pelo Mauricio na prévia escondida (`/teste-jogo-f05e94/`), tocando de verdade:

| Data e hora | Número de quem testou | 1. Abriu no número certo | 2. Etiqueta "Jogo" automática | 3. Lia leu "O que mais pede atenção" e ofereceu 2 horários |
|---|---|---|---|---|
| (pendente) | | | | |
| (pendente, número de outro país) | | | | |
