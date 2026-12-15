---
name: editar-video
description: Agente de edição de vídeos da Ressignificar. Use quando o Mauricio mandar uma gravação (link do Google Drive, arquivo enviado ou caminho) e pedir para editar, cortar, legendar, deixar pronto para Reels/Stories/WhatsApp, ou mandar para o Canva. Também quando pedir roteiro/copy de vídeo.
---

# Agente de edição de vídeos · Ressignificar

O Mauricio grava; este agente edita, legenda, escreve a copy e entrega no Canva.

## PADRÃO OFICIAL DE REELS: v3 (aprovado em 15/12/2026)
Todo Reel novo do Mauricio segue este padrão. A referência aprovada é o "Líder exausto" (IMG_3894, v3).
O motor é `padrao-v3/reelv3.py`, que recebe um `config.json` por reel (exemplo comentado em `padrao-v3/exemplo-config.json`).
Ele faz tudo abaixo. Teste com `--dados` (legenda e tempos) e `--teste t1 t2` (quadros) antes do render completo.

- **Formato e voz:** 1080x1920, fala em 1.1x sem mudar o tom (rubberband). Voz limpa de eco com `voz.py` (DeepFilterNet), mais brilho natural: presença em 4,5 kHz, agudos e de-esser leve. Áudio final em −16 LUFS.
- **Imagem limpa:** pontinhos da parede apagados com `pontinhos` (delogo, coordenadas do bruto). Se a bermuda aparecer, use `zoom_base` (zoom ancorado no topo) e confira a base em vários momentos do bruto.
- **Ritmo:**
  - tomadas ruins saem por `remover`, sempre ficando a última tomada limpa;
  - silêncios maiores que 0,22 s, medidos na voz limpa, viram 0,14 s (0,21 s em fim de frase);
  - +0,4 s de respiro no fim, com fade de 0,35 s.
- **Câmera e apoio:** a câmera alterna 2 enquadramentos a cada no máximo 2,4 s. As imagens de apoio (Coverr, sem máscara e sem repetir dentro do vídeo) entram no assunto exato da fala.
- **Transições:** toda troca câmera↔apoio e a entrada/saída do card ganham transição com desfoque de movimento: whip pan lateral, zoom-in, zoom-out e slide vertical, alternados. As transições ficam abaixo da camada de texto, então etiqueta e legenda continuam nítidas. Cada uma tem um whoosh com pico na troca de imagem, que some antes da sílaba seguinte.
- **SFX discretos** (18–30 dB abaixo da voz): `caixa` (ka-ching) em dinheiro/lucro/caixa/pagou, `impacto` em alerta ou decisão cara, `pop` na entrada de itens numerados (1, 2, 3), `notificacao` em mensagem/WhatsApp.
- **Trilha:** trilha da série (`padrao-v3/trilha-serie.flac`) cerca de 23 dB abaixo da voz, com ducking e EQ cavada na faixa da fala. Sempre **2 pausas secas** (music drop) nos momentos-chave: a 1ª no gesto/frase de virada, a 2ª durante o Card Clímax. A música volta cravada na palavra seguinte.
- **Texto cinético** (Oswald, creme `#f5f1e8`, uma única cor dourada `#d4af37` por tela, caixa azul-marinho `#0f172a`):
  - gancho com a frase inteira desde o 1º quadro e as linhas entrando de lados diferentes (esquerda, direita, de baixo);
  - legenda palavra por palavra; quando tem 2 linhas, a 1ª entra pela esquerda e a 2ª pela direita;
  - etiqueta no topo, sem barra, caindo de cima.
- **Card Clímax:** tela cheia com 4 blocos que chegam no ritmo da fala, um de cada direção (cima, baixo, esquerda, direita). Segura até a última palavra da frase. Volta para a câmera com zoom + whoosh, e a legenda de baixo não repete o texto do card.
- **Pente-fino obrigatório antes de enviar cada prévia** (pedido em 15/12):
  1. Transcreva o áudio final (`voz11.wav`) e compare com o roteiro. Não pode sobrar sílaba repetida ("O... o lucro", "e em 2027"), palavra comida no corte de tomada ("agen-da", "Mui-to") nem gaguejo. Ache o ponto exato pela energia da voz limpa, em janelas de 10–20 ms.
  2. Zero imagem de apoio repetida no mesmo vídeo. Duas cenas parecidas, como duas araras de roupa ou duas sacolas de Natal, também contam como repetição.
  3. Confira os acentos e a ortografia do card e da legenda num quadro parado ampliado. A cedilha do "Ç" pode descer e parecer acento na linha de baixo, por isso os blocos do card usam `line-height` 1,34.
  4. A legenda bate palavra a palavra com a fala: pontuação certa e nada de artigo que ele não disse.
  5. Confira se a bermuda e os pontinhos da parede somem em quadros de vários momentos do vídeo.
- **Entrega:** prévia só para o Mauricio (`SendUserFile`). Nada publica nem sobe para `midia/` sem o OK dele.

## Fluxo de trabalho

1. **Pegar a gravação**
   - Drive com arquivo > 10 MB: o conector não baixa. Peça para ele deixar "Qualquer pessoa com o link", baixe com `curl -L -o bruto.mov "https://drive.usercontent.google.com/download?id=ID&export=download&confirm=t"` e avise para voltar a Restrito.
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
   - `--cartao "frase falada|TEXTO/2ª linha|escuro|0.6"`: tela cheia **junto com a voz** (entra quando a frase começa; o último número = segundos a mais depois que ela termina). A legenda some enquanto o cartão está na tela. Cada cartão usa uma transição e um som diferentes, nesta ordem: deslizar (whoosh), zoom (impacto), flash (pop), subir (whoosh), girar (pop), cortina (impacto) — pedido dele: "cada transição de tela precisa ter um efeito diferente". `escuro` = fundo marinho e letra branca; `claro` = fundo branco e letra azul (o "Não é mágica. / É processo.").
   - Sons: a caixa registradora entra sozinha em "dinheiro", "sobrou" e "lucrar", e a notificação em "WhatsApp" (desliga com `--sem-sons-automaticos`). Para pôr um som manualmente: `--som "frase|caixa|notificacao|whoosh|pop|impacto"`.
   - `--musica TRILHA.mp3 --volume-musica 0.18`: a música abaixa sozinha quando ele fala. Use uma trilha com direito de uso (da biblioteca do Instagram/Canva ou enviada por ele).
   Cortes manuais: `--cortar 0-16.9` (segundos do original: começo antes de "valer", frase repetida — fique com a última tentativa) · `--corrigir "errado=>certo"` (legenda) · `--palavras X.palavras.json` (reaproveita a transcrição) · `--max-mb 15` (WhatsApp). Silêncios longos são medidos no áudio e cortados mesmo quando a transcrição "estica" a palavra.
   - `--retoque`: IA (Robust Video Matting, `retoque.py`) recorta a pessoa, troca a parede por ela mesma limpa (sem furos/manchas), apaga fios soltos do cabelo no contorno e alisa a camisa branca (dobras e estampa). Só para câmera parada. ~15 min por minuto de vídeo. Requer `pip install torch --index-url https://download.pytorch.org/whl/cpu opencv-python-headless`. Barba e corte de cabelo não dá para refazer de forma realista: oriente a ajeitar antes de gravar.
   - `--voz`: "Aprimorar voz" (equivalente ao do Canva, que não existe no conector): DeepFilterNet 3 (`voz.py`) tira eco e ruído + equalização de estúdio (corpo 140 Hz, menos embolado 380 Hz, presença 3,2 kHz, brilho, de-esser, compressor). Instalar: `pip install deepfilternet` + `pip install "numpy>=2.1"`; o modelo vem de `git clone https://github.com/Rikorose/deepfilternet` (models/DeepFilterNet3.zip) — o voz.py faz isso sozinho. Se faltar `torchaudio.backend.common`, crie o módulo de compatibilidade com `AudioMetaData`.
   - Trilha: `trilha.py --clima energico` (118 bpm, batida completa, baixo pulsante, Bm–G–D–A) — ele preferiu energética à calma (08/12).
   Opções: `--formato 9:16|4:5|1:1|16:9` · `--pausa 0.45` (menor = mais dinâmico) · `--sem-cortes` · `--sem-legenda` · `--modelo medium` (transcrição mais precisa, mais lenta).
   O script faz: transcrição em português palavra por palavra → corta silêncios e "éé/ãh/hum" → enquadra 1080x1920 (vídeo deitado ganha fundo desfocado) → limpa ruído e nivela a −14 LUFS → legenda animada (palavra falada em dourado #C9A24A) → gancho em faixa dourada → cartão final azul-marinho #0B1F3A com logo e CTA.
   Gera também `.srt` (legenda para subir no Instagram/YouTube), `.txt` (transcrição) e `.cortes.json` (o que saiu).

4. **Conferir antes de entregar**: tire 3 quadros (gancho, meio, final) com ffmpeg e olhe; confira a duração e que nenhuma frase ficou cortada no meio. Revise a legenda: nomes próprios (Mauricio, Lia, Ressignificar, DRE) e as regras de linguagem abaixo.

5. **Entregar**
   - Mande o MP4 com `SendUserFile` (o Mauricio vê pelo celular).
   - **Canva**: o upload pelo conector (`create-upload-url`) **recusa MP4** ("Unsupported file format MP4", testado em 07/12). Serve para imagens/capas; o vídeo ele sobe no Canva pelo app, a partir do arquivo enviado. Kit de marca no Canva: `kAGKvqji-So`. Só gere vídeo/imagem com IA no Canva quando ele pedir; nunca refaça sozinho uma geração que falhou.
   - Só publique em `midia/` (site / fluxo da Lia no WhatsApp) com o OK dele.

## Gemini (conta do Mauricio)
A chave da API do Gemini está salva como segredo de rede do ambiente (host `generativelanguage.googleapis.com`, cabeçalho `x-goog-api-key`). Chame a API com `curl -H "x-goog-api-key: placeholder" ...`: o proxy troca pelo valor real. Nunca leia nem mostre a chave.
- Texto/análise: `gemini-flash-latest` / `gemini-pro-latest` (ex.: revisar transcrição, sugerir ganchos).
- Música de fundo: modelos `lyria-3-*` — **bloqueados no plano gratuito** (quota 0, testado em 08/12). Enquanto não houver faturamento, gere a trilha com `python3 .claude/skills/editar-video/trilha.py SCRATCH/trilha.wav --duracao <segundos do vídeo>` (piano + cordas + pulso que cresce, original, sem direitos de terceiros) e use `--musica SCRATCH/trilha.wav --volume-musica 0.22`. A música continua por baixo do cartão final.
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

### Tela final de decisão (só música)
`--final-extra 5` acrescenta, depois do cartão final, uma tela azul-marinho com "Responda agora:", a palavra **QUERO** piscando em dourado e uma seta descendo e subindo (aponta para o campo de resposta do WhatsApp). Troque com `--final-palavra` e `--final-chamada`.
`--musica-final-ganho 1.8 --musica-final-seg 7` sobe a música nos últimos 7 s. A trilha precisa durar mais que o vídeo: gere com `trilha.py --duracao <duração do vídeo + 1>`.

### Palavra cortada que a transcrição não pegou
Interjeições regionais ("visse", "oxe", "massa") às vezes não aparecem na transcrição e o corte automático come a palavra.
Para achar onde está, mande o áudio ao Gemini (gemini-3.5-flash-lite aceita áudio) pedindo o tempo da palavra. Depois confira a energia do áudio e use `--manter INÍCIO-FIM` (tempos do original) para devolver o trecho.
Exemplo: `--manter 60.3-60.95` devolveu o "competência, visse?".

### Vídeo de cliente (ex.: Nadi de Almeida)
Só com o OK do Mauricio. Não use o logo nem a assinatura da Ressignificar: `--logo "" --assinatura "DRA. NOME · ESPECIALIDADE"`.
Sem retoque e sem trocar fundo, a não ser que ele peça. Música calma: `trilha.py --clima acolhedor` (piano).
Para repetições que ele marcar (ex.: "01:33 a 01:41"), confira com energia do áudio + Gemini qual tomada fica. Normalmente fica a última, que é a boa. Teste os cortes só no áudio (aselect) antes de renderizar.
Gravações do Teleprompter.pw vêm 1920x1080 com rotação -90: o editor já trata como 1080x1920. Elas trazem a marca "Powered by Teleprompter.pw" no canto inferior direito.
