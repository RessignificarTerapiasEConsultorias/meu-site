# Vídeos animados de produto (estilo do vídeo do mapa)

Página HTML que desenha cada quadro com `render(t)`. Ela é capturada quadro a quadro com Playwright e codificada com ffmpeg.

Usado em "Clínica Otimizada · como funciona" (dez/2026). Para refazer:
1. Junte as telas oficiais (clientes fictícios) em `telas/`, o logo em `telas/logo.png` e as fontes do site (Newsreader + Figtree) em `fontes/local.css`.
2. Rode `python3 -I limpar.py telas limpas`. Ele desfoca "teste"/"trava" nas telas; ajuste os retângulos para cada tela nova.
3. Prévia em quadros parados: `node capturar.js 1920 1080 previa/h 2,12.8,35`. Mostre ao Mauricio e espere o ok.
4. Vídeo: `node capturar.js 1920 1080 h.mp4` e `node capturar.js 1080 1920 v.mp4`.
5. Trilha: `trilha.py --clima acolhedor`. Junte o áudio com o vídeo e gere a versão de WhatsApp com ~1900 kbps (fica com menos de 15 MB para ~50 s).
Os caminhos são relativos à pasta onde estão `clinica-como-funciona.html` (renomeie para `video.html`), `telas/`, `limpas/` e `fontes/`.
