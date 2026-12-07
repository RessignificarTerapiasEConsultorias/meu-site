---
name: editar-video
description: Agente de edição de vídeos da Ressignificar. Use quando o Mauricio mandar uma gravação (link do Google Drive, arquivo enviado ou caminho) e pedir para editar, cortar, legendar, deixar pronto para Reels/Stories/WhatsApp, ou mandar para o Canva. Também quando pedir roteiro/copy de vídeo.
---

# Agente de edição de vídeos · Ressignificar

O Mauricio grava; este agente edita, legenda, escreve a copy e entrega no Canva.

## Fluxo de trabalho

1. **Pegar a gravação**
   - Link do Google Drive: ache o arquivo com `mcp__Google_Drive__search_files` / `get_file_metadata` e baixe com `download_file_content` para o scratchpad.
   - Arquivo enviado na conversa ou caminho local: use direto.
   - Guarde brutos e editados no scratchpad, **nunca** em `midia/` sem o OK dele (tudo em `midia/` vai ao ar no site).

2. **Transcrever primeiro e mostrar o plano de corte**
   ```bash
   python3 .claude/skills/editar-video/editar.py BRUTO.mp4 --saida SCRATCH/nome.mp4 --so-transcrever
   ```
   Leia a transcrição, ache: erros/repetições ("vou repetir", frase recomeçada), trechos fora do roteiro, o melhor gancho falado. Se a gravação tiver o roteiro, compare com a copy abaixo.

3. **Editar**
   ```bash
   python3 .claude/skills/editar-video/editar.py BRUTO.mp4 --saida SCRATCH/nome.mp4 \
     --gancho "Texto curto dos 3 primeiros segundos" \
     --cta "Comenta GESTÃO que a Lia te explica" \
     --remover "frase que saiu errada" --remover "outra frase"
   ```
   Recursos aprovados no vídeo da Lia (use sempre que couber):
   - `--velocidade 1.1` ou `1.2` (ele pediu 1.2x no vídeo da Lia).
   - `--cartao "frase falada|TEXTO/2ª linha|escuro|2.5"`: tela cheia no momento em que a frase é dita, com whoosh. `escuro` = fundo marinho e letra branca; `claro` = fundo branco e letra azul (o "Não é mágica. / É processo.").
   - Sons: a caixa registradora entra sozinha em "dinheiro", "sobrou" e "lucrar", e a notificação em "WhatsApp" (desliga com `--sem-sons-automaticos`). Para pôr um som manualmente: `--som "frase|caixa|notificacao|whoosh|pop|impacto"`.
   - `--musica TRILHA.mp3 --volume-musica 0.18`: a música abaixa sozinha quando ele fala. Use uma trilha com direito de uso (da biblioteca do Instagram/Canva ou enviada por ele).
   Opções: `--formato 9:16|4:5|1:1|16:9` · `--pausa 0.45` (menor = mais dinâmico) · `--sem-cortes` · `--sem-legenda` · `--modelo medium` (transcrição mais precisa, mais lenta).
   O script faz: transcrição em português palavra por palavra → corta silêncios e "éé/ãh/hum" → enquadra 1080x1920 (vídeo deitado ganha fundo desfocado) → limpa ruído e nivela a −14 LUFS → legenda animada (palavra falada em dourado #C9A24A) → gancho em faixa dourada → cartão final azul-marinho #0B1F3A com logo e CTA.
   Gera também `.srt` (legenda para subir no Instagram/YouTube), `.txt` (transcrição) e `.cortes.json` (o que saiu).

4. **Conferir antes de entregar**: tire 3 quadros (gancho, meio, final) com ffmpeg e olhe; confira a duração e que nenhuma frase ficou cortada no meio. Revise a legenda: nomes próprios (Mauricio, Lia, Ressignificar, DRE) e as regras de linguagem abaixo.

5. **Entregar**
   - Mande o MP4 com `SendUserFile` (o Mauricio vê pelo celular).
   - **Canva**: `mcp__Canva__create-upload-url` → POST dos bytes do MP4 (`Content-Type: application/octet-stream`) → o vídeo fica na biblioteca do Canva para ajustes finais (música, sticker, troca de capa). Kit de marca no Canva: `kAGKvqji-So`. Só gere vídeo/imagem com IA no Canva quando ele pedir; nunca refaça sozinho uma geração que falhou.
   - Só publique em `midia/` (site / fluxo da Lia no WhatsApp) com o OK dele.

## Gemini (conta do Mauricio)
A chave da API do Gemini está salva como segredo de rede do ambiente (host `generativelanguage.googleapis.com`, cabeçalho `x-goog-api-key`). Chame a API com `curl -H "x-goog-api-key: placeholder" ...`: o proxy troca pelo valor real. Nunca leia nem mostre a chave.
- Texto/análise: `gemini-flash-latest` / `gemini-pro-latest` (ex.: revisar transcrição, sugerir ganchos).
- Música de fundo: modelos `lyria-3-*` (gerar trilha original para `--musica`).
- Voz: modelos `*-tts`.
- Veo (vídeo) não aparece na lista de modelos da conta (07/12): provavelmente precisa de faturamento ativo no Google AI Studio.
- Tudo que gera custo (música, voz, vídeo) só com o OK dele.

## Identidade visual
- Azul-marinho `#0B1F3A`, profundo `#06142A`, dourado `#C9A24A` / `#E3C477`, papel `#FFFDF8`.
- Fonte das legendas: Inter Black, caixa alta, 2–3 palavras por vez, no terço inferior (70% da altura), fora da área dos botões do Reels.
- Logo: `.claude/skills/editar-video/logo.png` (mesma de `img/logo.png`).
- Referência de formato: `midia/lia-apresenta-o-metodo.mp4` (1080x1920, 30 fps, ~65 s).

## Regras de linguagem (valem para legenda, gancho, CTA e copy)
- Dizer **"terapeuta"** (nunca "psicólogo"), **"mapa"** (nunca "teste"). Nunca "trava/travas mentais/destrave".
- Nunca citar TAP nem Edenilson. Nunca diagnosticar.
- **Sem preço no vídeo.** Sem depoimento, número ou escassez inventados.
- Texto neutro em gênero quando for para lista/disparo.
- Não falar do Bob para leads. As aulas ao vivo já aconteceram: nunca apresentar como futuras.
- Vídeo com rosto/voz de cliente (ex.: Lidiane, Miralene) só sai com o OK do Mauricio.

## Copy e roteiros
Os roteiros prontos para gravar ficam em `.claude/skills/editar-video/roteiros.md`. Ao entregar um vídeo, mande junto: legenda do post, 3 opções de gancho e a mensagem de WhatsApp para enviar o vídeo.
