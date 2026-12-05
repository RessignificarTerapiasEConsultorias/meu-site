# Roteiros e copy · para o Mauricio gravar

Público: **quem lidera um negócio** (donos de empresa, gestores e também terapeutas que querem viver do consultório).
Posicionamento da bio: *"Terapeuta e Gestor de Empresas. Quando quem lidera se esgota, a empresa sente. Eu cuido dos dois."*
O que funciona: **gancho forte nos 2 primeiros segundos, tom leve e irônico** (a enquete com humor engajou), dor concreta, sistema (Lia, Bob, CRM, DRE), CTA "escreve GESTÃO".

## Como gravar (vale para todos)
- Celular **em pé**, na altura dos olhos, a um braço de distância. Janela **de frente** para você (luz no rosto), lugar silencioso.
- Pode gravar **em partes**. Errou? Para, respira e **repete a frase inteira**: eu corto o erro na edição.
- Espera 2 segundos antes de começar e depois de terminar.
- Me mande o arquivo **original**: pelo Google Drive ou pelo WhatsApp **como documento** (como vídeo, ele perde qualidade).
- Se tiver: grave ~10 s de tela de cada (conversa com a Lia, funil do CRM, DRE) para eu cobrir partes da fala.

---

## Roteiro 1 · "Quando quem lidera se esgota" (Reels, ~60 s) · PRINCIPAL

**[GANCHO · olhando firme para a câmera]**
Quando quem lidera se esgota… a empresa sente.

**[IDENTIFICAÇÃO · ritmo rápido]**
Você abre o WhatsApp: cliente esperando.
Orçamento que ficou pra depois.
E no fim do mês você trabalhou muito… mas não sabe dizer quanto sobrou.

**[QUEM EU SOU]**
Eu sou o Mauricio Pinho. Fui gestor nacional, formei mais de cem líderes, e sou terapeuta. Por isso eu cuido dos dois: de quem lidera e da empresa.

**[O SISTEMA]**
E não é só conversa. Eu montei um sistema pra tirar o peso das suas costas.
A Lia, uma assistente virtual, responde o seu cliente no WhatsApp na hora, faz o follow-up e marca o horário.
O Bob, um estrategista virtual, te avisa quando tem venda parada.
No CRM, cada cliente fica numa etapa. Ninguém é esquecido.
E na DRE você vê quanto entrou, quanto saiu e quanto sobrou. Porque faturar não é lucrar.

**[VIRADA]**
Não adianta ter o melhor sistema se quem lidera está no limite. Empresa organizada… líder inteiro.

**[CTA]**
A sessão estratégica é gratuita. Me chama no WhatsApp do link da bio e escreve GESTÃO. Quem vai te responder primeiro é a Lia… e ela é bem mais rápida que eu. 😄

**Ganchos alternativos** (grave os 3, eu escolho o que prende mais):
1. "Quantos clientes te chamaram no WhatsApp essa semana… e ficaram sem resposta?"
2. "Você faturou bem esse mês. Agora me diz: quanto sobrou?"
3. "Se a sua empresa para quando você para… ela ainda depende demais de você."

**Comando de edição**
```bash
python3 .claude/skills/editar-video/editar.py BRUTO.mp4 --saida SCRATCH/gestao-reels.mp4 --velocidade 1.1 \
  --gancho "Quando quem lidera se esgota, a empresa sente." \
  --cartao "a empresa sente|Quando quem lidera se esgota…/a empresa sente.|escuro|2" \
  --cartao "quanto sobrou|Quanto sobrou?|claro|1.6" \
  --cartao "faturar não é lucrar|Faturar/não é lucrar.|escuro|2" \
  --cartao "líder inteiro|Empresa organizada./Líder inteiro.|claro|2.2" \
  --som "cliente esperando|notificacao" \
  --musica TRILHA.mp3 --cta "Escreve GESTÃO no WhatsApp da bio"
```

**Legenda do post**
> Você resolve tudo. Responde cliente, faz orçamento, apaga incêndio… e no fim do mês não sabe quanto sobrou.
> Não é falta de esforço. É excesso de peso num lugar só: em você.
> Eu cuido dos dois: de quem lidera e da empresa. Com estratégia e com um sistema que trabalha enquanto você trabalha.
> 👉 Sessão estratégica gratuita: escreve **GESTÃO** no WhatsApp do link da bio.
> #gestãodeempresas #liderança #empreendedorismo #saúdemental #vendas

---

## Roteiro 2 · "A enquete" (humor/ironia, ~30 s)

**[GANCHO · sério, quase dramático]**
Fiz uma pesquisa muito científica com donos de empresa.

**[pausa, meio sorriso]**
Pergunta: "Quem responde o WhatsApp da sua empresa às 23h?"
Resposta da maioria: "Eu. Deitado. Com o celular caindo na cara."

**[VIRADA]**
Pois é. Por isso eu coloquei a Lia pra trabalhar. Ela responde na hora, marca horário e não reclama de hora extra.
E você? Vai dormir.

**[CTA]**
Quer ver como funciona? Escreve GESTÃO no WhatsApp da bio. Quem responde é ela. 😄

**Edição:** `--cartao "pesquisa muito científica|Pesquisa muito/científica 🧪|claro|1.5" --cartao "vai dormir|Você?/Vai dormir.|escuro|1.6" --som "celular caindo|impacto" --velocidade 1.15`

**Legenda do post**
> Pesquisa séria, metodologia rigorosa, amostra: todo dono de empresa que eu conheço. 😅
> Se você também responde cliente deitado, a Lia quer falar com você.
> 👉 Escreve **GESTÃO** no WhatsApp da bio.

---

## Roteiro 3 · "Faturar não é lucrar" (Reels curto, ~25 s)

**[GANCHO]** Você faturou bem esse mês. Parabéns. Agora me diz: quanto sobrou?
**[pausa de 1 segundo, olhando pra câmera]**
**[DESENVOLVIMENTO]** Se você precisou abrir o banco pra responder, a sua empresa está te escondendo dinheiro. Faturar não é lucrar. Na DRE do sistema você vê em um minuto: quanto entrou, quanto saiu e quanto sobrou.
**[CTA]** Quer organizar o seu? Escreve GESTÃO no WhatsApp da bio.

**Edição:** `--cartao "quanto sobrou|Quanto sobrou?|escuro|1.6" --cartao "não é lucrar|Faturar/não é lucrar.|claro|2"` (a caixa registradora entra sozinha em "dinheiro"/"sobrou")

---

## Roteiro 4 · Terapeutas · Turma Fundadora (Stories/WhatsApp, ~45 s)
*Carrinho até quinta, 10/12, 22h. Sem preço no vídeo. As aulas já aconteceram.*

**[GANCHO]** Terapeuta, você não precisa aprender a vender. Você precisa parar de fazer tudo sozinha… ou sozinho.
**[DOR]** Atende o dia inteiro, responde WhatsApp de noite, e a pessoa faz uma sessão… e some.
**[SOLUÇÃO]** Nas aulas a gente viu: não é que você não sabe fechar. O mercado mudou. Por isso eu juntei tudo num lugar só: os Mapas, que são a porta de entrada; a Lia, que responde e agenda por você; o Consultório, com agenda e fichas; e a DRE, pra você ver quanto sobrou. E seis módulos gravados pra aplicar no seu ritmo.
**[VIRADA]** Não é mágica. É processo.
**[CTA]** A Turma Fundadora fecha quinta, às 22h. Me responde "QUERO VER" que a Lia te mostra tudo.

**Edição:** `--cartao "mercado mudou|O mercado/mudou.|escuro|2" --cartao "é processo|Não é mágica./É processo.|claro|2.2" --cta "Responda: QUERO VER"`

---

## Roteiro 5 · Vídeo pessoal para uma cliente (modelo Lidiane/Miralene, ~45 s)
*Você grava a parte pessoal; a Lia apresenta o sistema (eu junto com o vídeo dela). Só envio com o seu OK.*

> Oi, [NOME], tudo bem? Aqui é o Maurício. Gravei este vídeo especialmente pra você.
> Escola, filho, trabalho… é uma correria só, né? [detalhe real que ela te contou]
> E eu sei que você tem um sonho, um objetivo. Você me contou.
> Por isso eu quero te apresentar um sistema que eu criei pra te ajudar no dia a dia, sem precisar fazer aquelas abordagens de duzentas pessoas, como antes.
> Porque, no fim, a gente precisa ter dinheiro no caixa. Então deixa a Lia, a minha assistente virtual, te mostrar.

**Edição:** `--cartao "correria só|Escola · filho · trabalho/Uma correria só.|claro|2"` · caixa registradora entra sozinha em "dinheiro" · depois juntar com o trecho da Lia.

---

## Mensagens para enviar o vídeo

**WhatsApp (gestão):**
> Oi, {primeiro_nome}! Gravei um vídeo rápido, de 1 minuto, sobre uma coisa que eu vejo em quase toda empresa: quem lidera carregando tudo sozinho. Posso te mandar?

**WhatsApp (terapeuta):**
> Oi, {primeiro_nome}! Gravei 1 minuto mostrando, na prática, como deixar de fazer tudo sozinha(o) no consultório. Quer ver?

**Stories (texto em cima do vídeo):** "Responde aqui: você ou a sua empresa? Quem está mais cansado?" 😅 (enquete com tom leve)
