# Regras da automação de postagens — @mauriciopinhooficial

Definidas pelo Mauricio em 11/12/2026. Valem para toda publicação. Se uma regra não puder ser cumprida, avisar antes de publicar e não improvisar.

## 1. Horários (sempre America/Recife)

- Post principal (Reel ou carrossel): **12h15, de segunda a sábado**.
- Stories: **no mínimo 5 por dia**, de segunda a sábado, em sequência **a partir das 18h30** (definido pelo Mauricio em 11/12). Estrutura: pergunta que nomeia o problema → a dor em uma frase → uma dica prática → convite para responder por DM → chamada para a sessão estratégica (link na bio).
- Domingo: pausa e revisão. Se houver bastidores, **18h15**.
- **Nunca postar entre 00h e 09h.**

Base: média de seguidores online nos últimos 28 dias.
- Segunda a sexta: 18h–21h é a melhor faixa (picos: terça 233, quinta 232, segunda 231), seguida de 12h–15h, só ~2% abaixo.
- Sábado: 12h–15h (226) supera 18h–21h (222).
- Domingo: 18h–21h (224) ≈ 12h–15h (223).
- 03h–06h é a pior faixa (46–54 online).

## 2. Ritmo semanal

| Dia | Post principal |
|---|---|
| Segunda | Reel de voz |
| Terça | Carrossel |
| Quarta | Reel |
| Quinta | Carrossel |
| Sexta | Reel |
| Sábado | Bastidores |
| Domingo | Pausa / revisão |

## 3. Trava: revisão humana

- Nada vai ao ar sem o OK explícito do Mauricio **naquele post específico**. Antes, ele vê a prévia: mídia, legenda e horário.
- Se não houver OK até **30 min antes** do horário, o post não sai e o Mauricio é avisado. Não reagendar para outro dia sem perguntar.
- Sem mídia aprovada, não usar imagem genérica nem gerada por IA: segurar o post e avisar.

## 4. Conteúdo e marca

- **Público:** terapeutas e donos de negócio.
- **Tom:** direto, sem jargão, sem acusar.
- **Tema central:** quando quem lidera se esgota, a empresa sente. Eu cuido dos dois.
- **Gancho:** nos 3 primeiros segundos do Reel ou na primeira tela do carrossel. Uma ideia por tela.
- **Legenda:** termina com uma pergunta real. Nunca pedir para comentar palavra-chave.
- **Cores:** #0f172a, #1a2942, dourado #d4af37 e texto #f5f1e8.
- **Visual:**
  - Títulos em fonte sem serifa, condensada e negrito, com muito espaço vazio.
  - No máximo 1 elemento dourado por tela.
  - Rodapé com a marca e o número da tela (1/10…).
- **Números:** só os reais e confirmados pelo Mauricio. Casos de clientes sempre anônimos.
- **Áudio:**
  - Reel de voz: trilha instrumental calma em volume baixo.
  - Carrossel: música suave, opcional.
  - Bastidores: áudio original.
  - Nada de áudio em alta que não combine com terapia e gestão.

## 5. Limites técnicos

- A API não agenda: o agendamento é feito pelo Claude nesta conversa, que dispara o workflow na hora certa. O container de mídia é criado no momento da publicação (ele expira em 24h).
- **Imagens:** JPEG em URL pública, proporção entre 4:5 e 1.91:1. O script verifica.
- **Carrossel:** o script aceita de 2 a 10 itens, o limite documentado da API.
- **Reels:** MP4/MOV, 9:16, até 300 MB. A capa vai em `cover_url`.
- **Feito à mão no app pelo Mauricio:** música da biblioteca do Instagram e stickers de Stories (link, enquete, localização). Não embutir música sem licença no arquivo.
- **Legenda:** até 2.200 caracteres, 30 hashtags e 20 marcações. O script verifica. Usar bem menos.
- **Falha:** sem nova tentativa automática. Registrar o erro, avisar com o motivo e esperar a decisão.
- **Duplicado:** o script bloqueia legenda idêntica a um dos 25 posts recentes. Stories não têm legenda, então quem confere é o Claude.

## 6. Depois de publicar

- Enviar o link e o horário exato.
- Não responder comentários nem DMs sem a aprovação de cada resposta.
- Registrar em `instagram/REGISTRO.md`: data, horário, formato, tema e link. Comparar Views, interações e seguidores novos 7 dias depois.
