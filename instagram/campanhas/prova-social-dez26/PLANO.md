# Campanha de Stories · Prova Social (21–26/12/2026, America/Recife)

Sequência diária: Story 1 card de contexto → +2 min Story 2 vídeo do depoimento → +3 min Story 3 card de chamada (Me responde na DM / link da bio). Convive com os stories normais das 18h30.

| Dia | Hora | Depoimento | Vídeo final (agente de edição) |
|---|---|---|---|
| Seg 21/12 | 12h15 / 12h17 / 12h20 | Bárbara Vieira | story único (59,458 s, sem o trecho 47–56 s) |
| Ter 22/12 | 12h15 / 12h17 / 12h20 | Cida Miquilino | resultados-09-cida-final.mp4 (35,28 s) |
| Qua 23/12 | 12h15 / 12h17 / 12h20 | Márcia Rosa | resultados-10-marcia-final-v2.mp4 (20,61 s) |
| Qui 24/12 | 10h30 / 10h32 / 10h35 | Ceissa Viana | resultados-05-ceissa.mp4 (58,96 s) normalizado a −14 LUFS, TP ≤ −1 dBTP, AAC estéreo (dual-mono) |
| Sáb 26/12 | 12h15 / 12h17 / 12h20 | Kelly Oliveira | resultados-12-kelly-final-v5.mp4 (37,73 s) |

Regras: nada da Bia Barros; sem palavra-chave nos CTAs; Kelly com etiqueta "Planejamento 2027 · Sessão estratégica"; números da Bárbara (283 → +12 mil) só se confirmados pelo áudio do corte final. Agendamento só depois do "OK agendar" do Mauricio.

Decisões do Mauricio (20/12): Bárbara em 2 partes; card 1 da Bárbara fala "primeiro mais de 12 mil — e hoje já passa de 41 mil" se o áudio confirmar 283 e 12 mil; Ceissa normalizada; vídeos .mp4 NUNCA no repositório público (.gitignore nesta pasta).

Decisões do Mauricio (20/12, 2ª rodada):
- Card 1 da Bárbara APROVADO com "saltou primeiro para mais de 12 mil seguidores — e hoje já passa de 41 mil" (283 e 12 mil confirmados no áudio aos 14 s e 62 s).
- Bárbara 48–56 s: se for hesitação dispensável, corte limpo e vídeo único ≤ 59,5 s (1 story); senão, P1+P2 com quebra antes de 48 s e legenda corrigida, ou recorte de 45–60 s para ele ouvir.
- Drive: PRÉ-APROVADO abrir "qualquer pessoa com o link" em cada vídeo só perto do disparo do dia; todos numa pasta única da campanha; ele volta a pasta para Restrito após 26/12. Antes de publicar: `curl -I -L` na URL de download direto tem que devolver Content-Type video/mp4 (sem página HTML do Drive).
- Agendamento só após "OK agendar".

Arquivos finais aprovados (Mauricio sobe na pasta privada "Prova Social dez26" do Drive; conferir tamanho exato):
1. "1 - Barbara Vieira.mp4": 59,458 s, 24.195.964 bytes
2. "2 - Cida Miquilino.mp4": 35,284 s, 14.884.138 bytes
3. "3 - Marcia Rosa.mp4": 20,614 s, 7.702.681 bytes
4. "4 - Ceissa Viana.mp4": 58,958 s, 18.067.745 bytes (áudio −14 LUFS estéreo)
5. "5 - Kelly Oliveira.mp4": 37,726 s, 13.940.867 bytes
Todos 1080x1920, 24 fps, H.264, AAC estéreo 48 kHz.
- Bia Barros: o depoimento (resultados-11-bia-final-v2.mp4, 15,94 s) só entra na campanha QUANDO a Bia autorizar e o Mauricio confirmar nesta conversa. Até lá, fica fora. O vídeo do bolo de 1 ano é outro projeto e nunca entra.

OK agendar do Mauricio (20/12 ~18h). Gatilhos: 21/12 12h05, 22/12 12h05, 23/12 12h05, 24/12 10h20, 26/12 12h05 → abrem o link do vídeo do dia e rodam publicar-dia.sh.
URL de vídeo validada (Bárbara aberta em 20/12 para teste): https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t → 200 video/mp4 direto, sem redirect. (drive.google.com/uc?export=download dá 303 para o mesmo endereço.)
Sem stories extras às 18h30 de 21 a 26/12 (decisão do Mauricio). 25/12: card institucional de Natal às 10h00 (cards/natal-25dez.jpg), aguardando OK da prévia.
- 25/12 10h00: card de Natal APROVADO pelo Mauricio (20/12, "texto aprovado exatamente como está"), agendado. Link da Bárbara fica aberto; Mauricio fecha os 5 vídeos e a pasta após 26/12.
- 26/12: campanha concluída, 5 de 5 dias publicados sem falha. Pasta e vídeos do Drive: Mauricio volta para Restrito.
