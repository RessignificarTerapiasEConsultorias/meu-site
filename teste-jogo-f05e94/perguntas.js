/* ============================================================================
   JOGO DO EMPREENDEDOR — banco de perguntas (30)
   ----------------------------------------------------------------------------
   Para revisar ou trocar uma pergunta, edite só este arquivo.
   Campos:
     t  = trilha: "mente" | "empresa" | "captacao" | "investir"
     q  = pergunta
     o  = 4 alternativas (a ordem é embaralhada no jogo)
     c  = posição da correta dentro de "o" (0 a 3)
     e  = explicação curta que aparece depois da resposta
     f  = de onde veio o conteúdo (para conferência; não aparece no jogo)
   Regras de conteúdo: nenhuma promessa que não dê para provar, nenhum número
   sem fonte, nada colocado na boca de cliente. Tom amigável, sem acusar.
   Cada rodada sorteia 2 perguntas de cada trilha (8 no total).
   ============================================================================ */
window.JOGO_PERGUNTAS = [

  /* ---------------- MENTE DE QUEM LIDERA (7) ---------------- */
  {t:"mente", f:"site, seção O problema",
   q:"No fim do dia, a dona da loja sempre deixa para amanhã a conferência do caixa. O que costuma explicar isso?",
   o:["Fadiga de decisão: depois de muitas escolhas, a cabeça foge do que exige esforço",
      "Falta de disciplina, que se resolve com mais força de vontade",
      "Planilha difícil demais, que se resolve trocando de sistema",
      "Falta de tempo, que se resolve contratando mais alguém"], c:0,
   e:"Depois de um dia cheio de escolhas, o cérebro busca alívio rápido. Olhar números exige esforço, e é isso que fica para depois. Não é preguiça: é cansaço de quem decide."},

  {t:"mente", f:"site, seção O problema",
   q:"Você tirou uns dias de folga e montou uma planilha nova. Um mês depois, tudo voltou ao que era. Por quê?",
   o:["A folga foi curta e precisava ser maior",
      "Mudou só um lado: rotina, cabeça e gestão precisam mudar juntas",
      "A planilha nova tinha informação demais",
      "Faltou cobrar mais a equipe no retorno"], c:1,
   e:"Descanso e planilha nova ajudam, mas sozinhos não seguram a mudança. Quando rotina, cabeça e gestão não mudam juntas, o padrão antigo volta."},

  {t:"mente", f:"site, seção O problema",
   q:"Muita gente tem dificuldade de cobrar o valor justo ou de se expor para vender. De onde isso costuma vir?",
   o:["Do mercado, que não aceita preços mais altos",
      "Da falta de um curso de vendas",
      "De crenças antigas sobre dinheiro e valor, que um dia protegeram e hoje atrapalham",
      "Do perfil da pessoa, que não muda com o tempo"], c:2,
   e:"Essas crenças nasceram para proteger. Hoje só travam. Ressignificar é dar um novo significado a elas, para que deixem de decidir por você."},

  {t:"mente", f:"site, seção O problema",
   q:"Tudo na empresa precisa passar por você, e a equipe não anda sozinha. O que costuma estar por trás?",
   o:["Uma equipe que ainda não tem o perfil certo",
      "Falta de processos claros, somada ao medo de errar",
      "Um negócio que ainda é pequeno demais para delegar",
      "Excesso de reuniões na semana"], c:1,
   e:"Sem rotina definida, controlar tudo vira a única forma de se sentir seguro. Processo escrito e combinado tira esse peso das suas costas."},

  {t:"mente", f:"site, seção Como funciona",
   q:"Segundo o método, qual é o primeiro passo de qualquer mudança?",
   o:["Fazer um diagnóstico completo dos números",
      "Contratar quem faça por você",
      "Começar por uma meta grande e desafiadora",
      "Decidir: ninguém muda sem antes decidir mudar"], c:3,
   e:"Por isso tudo começa com uma conversa sem compromisso, para você decidir com clareza se é o momento."},

  {t:"mente", f:"site, acompanhamento de 3 meses",
   q:"No acompanhamento de 3 meses, o que se faz no primeiro mês?",
   o:["Entender: onde você está, o que se repete e o que esse padrão protege",
      "Aplicar todas as técnicas de uma vez para ganhar tempo",
      "Organizar só a parte financeira da empresa",
      "Montar a nova rotina do dia a dia"], c:0,
   e:"Mês 1 é entender. Mês 2 é mudar o padrão. Mês 3 é deixar a nova rotina de pé, sem depender de ninguém."},

  {t:"mente", f:"site, seção Como funciona e Perguntas",
   q:"Na empresa e em casa, o que costuma melhorar boa parte dos problemas?",
   o:["Evitar assuntos difíceis para não criar conflito",
      "Comunicação: as pessoas passarem a se entender",
      "Separar totalmente a vida pessoal da empresa",
      "Definir quem manda em cada assunto"], c:1,
   e:"Por isso dá para trazer o sócio ou o cônjuge para a sessão. Decisões da empresa e da família costumam envolver os dois."},

  /* ---------------- EMPRESA ORGANIZADA (7) ---------------- */
  {t:"empresa", f:"site, POP",
   q:"Só você sabe como as coisas funcionam, e cada funcionário novo leva meses para aprender. O que ajuda?",
   o:["Um relatório mensal de vendas",
      "Um manual curto de como fazer uma tarefa do começo ao fim",
      "Um plano de metas para o ano",
      "Uma pesquisa de satisfação com clientes"], c:1,
   e:"POP é o Procedimento Operacional Padrão: quem faz, como faz e como conferir. Funcionário novo aprende mais rápido e você deixa de ser o único que sabe como as coisas funcionam."},

  {t:"empresa", f:"site, Gestão e estruturação",
   q:"Você fatura, mas no fim do mês não sabe para onde o dinheiro foi. Para que serve a DRE nesse caso?",
   o:["Principalmente para calcular os impostos",
      "Para conseguir crédito no banco",
      "Para enxergar o resultado real e decidir onde investir o próximo real",
      "Para controlar o ponto da equipe"], c:2,
   e:"A DRE mostra se a empresa dá lucro de verdade, onde o dinheiro escapa e o que mais dá retorno. É dela que saem os insights para decidir onde investir: anúncio, equipe, estoque ou estrutura."},

  {t:"empresa", f:"site, Desvinculação financeira",
   q:"As contas de casa saem do caixa da empresa, sem regra. Qual é o primeiro ajuste?",
   o:["Abrir uma segunda conta e dividir meio a meio",
      "Parar de tirar dinheiro até a empresa crescer",
      "Deixar como está e conferir só no fim do ano",
      "Separar o dinheiro da empresa do pessoal e definir quanto você retira"], c:3,
   e:"Separar CPF e CNPJ é o que permite ver o resultado real do negócio, sem depender do quanto você atende ou trabalha."},

  {t:"empresa", f:"site, Na empresa",
   q:"Em muitos negócios, o próprio dono gera a maior parte do faturamento. Qual é o risco disso?",
   o:["Uma doença ou um período de cansaço do dono derruba o caixa junto",
      "A equipe se sentir desvalorizada",
      "Pagar mais impostos do que deveria",
      "Nenhum, enquanto as vendas estiverem boas"], c:0,
   e:"Funciona enquanto você aguenta. A estruturação existe para a empresa continuar de pé mesmo quando você precisa se afastar."},

  {t:"empresa", f:"site, Profissionalização da gestão",
   q:"Você não consegue tirar uns dias sem o celular tocar, porque tudo depende de você lembrar. O que deixa a gestão independente da sua memória?",
   o:["Anotar tudo no celular ao longo do dia",
      "Metas, indicadores e reuniões curtas acompanhadas na frequência que o caso pede",
      "Uma reunião longa por mês com todo mundo",
      "Ter um sócio que lembre do que você esquece"], c:1,
   e:"Rotina de gestão é o que segura a empresa: meta clara, número acompanhado e conversa curta. O normal é toda semana; quando o caso pede, como uma meta arriscada de vendas de fim de ano com investimento alto, o acompanhamento é diário."},

  {t:"empresa", f:"site, caso da loja de moda",
   q:"Uma loja de moda aumentou o faturamento em poucos meses. Pelo caso mostrado no site, o que fez a diferença?",
   o:["Abrir uma segunda unidade",
      "Baixar os preços para vender mais",
      "Caixa separado, estoque refeito, compras controladas e equipe alinhada",
      "Aumentar o horário de funcionamento"], c:2,
   e:"O resultado veio da gestão: dinheiro organizado, estoque sob controle e uma nova cultura na equipe."},

  {t:"empresa", f:"aula 1 do Terapeuta 10x, erro 3",
   q:"Para ganhar mais, qual destes caminhos costuma levar ao esgotamento?",
   o:["Organizar os processos da empresa",
      "Trabalhar cada vez mais horas e acumular cursos",
      "Acompanhar a DRE todo mês",
      "Delegar tarefas com um passo a passo"], c:1,
   e:"Mais horas e mais formações têm limite: o seu corpo. O crescimento sustentável vem de gestão, processos e estrutura."},

  /* ---------------- CAPTAÇÃO E VENDAS (8) ---------------- */
  {t:"captacao", f:"aula 1 do Terapeuta 10x, erro 1",
   q:"Você conheceu um possível cliente. Qual é o erro mais comum nesse primeiro contato?",
   o:["Fazer perguntas demais sobre a situação dele",
      "Oferecer o pacote logo de cara, antes de criar conexão",
      "Demorar um dia para responder",
      "Não mandar o seu portfólio completo"], c:1,
   e:"Venda pede conexão antes. Quando a oferta vem cedo demais, a pessoa sente pressão e some."},

  {t:"captacao", f:"aula 1 do Terapeuta 10x, tarefa da mensagem",
   q:"Como deve ser a primeira mensagem para um possível cliente?",
   o:["Completa, com toda a sua formação e experiência",
      "Um áudio explicando com calma como você trabalha",
      "Curta, de até 3 linhas, terminando com uma pergunta de duas opções",
      "Direta, já com o preço e as formas de pagamento"], c:2,
   e:"Mensagem curta é lida. E uma pergunta de duas opções, como \"prefere terça ou quinta?\", facilita a resposta e abre a conversa para a conexão."},

  {t:"captacao", f:"aula 3 do Terapeuta 10x; conexão, pedido do Mauricio",
   q:"Captação, fechamento e retenção são etapas diferentes. O que sustenta as três?",
   o:["Um bom desconto em cada etapa",
      "Um anúncio forte, que resolve as outras duas",
      "A conexão: a pessoa se sentir ouvida e entendida em cada etapa",
      "Um roteiro decorado, igual para todo cliente"], c:2,
   e:"Captação atrai o contato, fechamento acontece na conversa de venda e retenção mantém o cliente. A conexão sustenta as três: sem ela, o contato não responde, a conversa não fecha e o cliente não volta."},

  {t:"captacao", f:"aula 3 do Terapeuta 10x, reunião de venda",
   q:"Na conversa de venda, qual é o primeiro passo?",
   o:["Apresentar logo o investimento para não perder tempo",
      "Contar a sua história e os seus resultados",
      "Mostrar depoimentos de outros clientes",
      "Ouvir a dor da pessoa sem interromper"], c:3,
   e:"Primeiro ouvir: é aí que nasce a conexão. Depois achar o que realmente move a pessoa. Só então mostrar o valor. Valor é diferente de preço."},

  {t:"captacao", f:"aula 3 do Terapeuta 10x",
   q:"Na hora de falar o investimento, o que costuma funcionar melhor?",
   o:["Falar o valor parcelado primeiro e esperar a pessoa responder",
      "Explicar logo por que o valor é aquele",
      "Oferecer um desconto antes de a pessoa pedir",
      "Mandar o valor por mensagem depois da conversa"], c:0,
   e:"O parcelado aproxima o número da realidade da pessoa. E o silêncio dá espaço para ela pensar, sem você precisar se justificar."},

  {t:"captacao", f:"aula 3 do Terapeuta 10x, objeções; pedido do Mauricio (serve para serviço e produto)",
   q:"O cliente achou caro, seja um serviço ou um produto. O que fazer primeiro?",
   o:["Dar um desconto ali na hora para não perder a venda",
      "Voltar ao valor: conferir se ele enxergou o que aquilo resolve para ele",
      "Insistir nas qualidades até ele aceitar",
      "Encerrar a conversa e partir para o próximo"], c:1,
   e:"\"Caro\" quase sempre quer dizer \"ainda não vi valor suficiente\". Retome o que a pessoa contou e mostre o que muda para ela. Se mesmo assim não couber, ofereça outra opção, como uma peça ou um plano mais simples, sem baixar o seu valor."},

  {t:"captacao", f:"aula 1 do Terapeuta 10x, erro 4",
   q:"Por que alguns clientes desistem no meio do acompanhamento?",
   o:["Porque o acompanhamento é longo demais",
      "Porque o preço pesou com o tempo",
      "Porque não enxergam a própria evolução",
      "Porque preferem resolver sozinhos"], c:2,
   e:"Sem mostrar a evolução, o progresso vira opinião. Quando o cliente vê o antes e o depois junto com você, a conexão se renova e ele entende por que continuar."},

  {t:"captacao", f:"vídeo Mapas Ressignificar; aula 3",
   q:"Qual isca costuma trazer contatos mais qualificados, para serviço ou produto?",
   o:["Um sorteio de brinde para quem seguir o perfil",
      "Um post pedindo indicação aos seguidores",
      "Um desconto para quem fechar na mesma semana",
      "Um diagnóstico ou avaliação gratuita que mostra onde a pessoa está"], c:3,
   e:"Vale para qualquer negócio: um diagnóstico da empresa, uma avaliação, uma consultoria de estilo numa loja de roupa. Quando a pessoa enxerga onde está, ela chega na conversa já sabendo por que precisa de você."},

  /* ---------------- INVESTIR MAIS (8) ---------------- */
  {t:"investir", f:"site, Vendas e marketing sob supervisão",
   q:"Você paga agência e anúncio, mas não sabe o que vira venda. O que falta?",
   o:["Aumentar o valor investido por mês",
      "Trocar de agência até achar a certa",
      "Metas e indicadores combinados: custo por contato, conversão e venda",
      "Pausar tudo até o mercado melhorar"], c:2,
   e:"Sem indicadores, não dá para saber se o problema está no anúncio, no atendimento ou no preço."},

  {t:"investir", f:"aula 3 do Terapeuta 10x, estratégias de baixo custo",
   q:"O caixa está apertado e você precisa vender mais, mas tem pouco para anunciar. Qual é o caminho mais seguro?",
   o:["Esperar juntar um valor maior para começar",
      "Começar pequeno, medir o resultado e só então aumentar",
      "Colocar tudo numa campanha só",
      "Copiar a campanha de um concorrente"], c:1,
   e:"Investimento pequeno e medido ensina rápido o que funciona. Aumentar antes de medir é aumentar o desperdício junto."},

  {t:"investir", f:"site, Vendas e marketing",
   q:"Antes de dobrar o investimento em anúncio, o que precisa estar claro?",
   o:["Quanto custa cada contato e quantos viram cliente",
      "Quantas curtidas os posts estão recebendo",
      "Quanto o concorrente investe",
      "Qual rede social está mais na moda"], c:0,
   e:"Se você não sabe quanto custa um cliente, não sabe se dobrar o anúncio vai dobrar o lucro ou só o gasto."},

  {t:"investir", f:"aula 3 do Terapeuta 10x, CRM e automação",
   q:"Muitos contatos chegam, mas param de responder. Onde investir primeiro?",
   o:["Em mais anúncios, para compensar quem some",
      "Em um site novo",
      "Em brindes para quem responder",
      "Em acompanhamento organizado: retomar a conversa com quem parou"], c:3,
   e:"Contato que some quase sempre pede retomada com conexão, não mais anúncio: lembrar do que a pessoa contou, sem cobrança. Um CRM e uma rotina de acompanhamento evitam perder quem já levantou a mão."},

  {t:"investir", f:"reunião de planejamento de 02/12",
   q:"Uma mentoria, um curso, um acompanhamento ou outro compromisso caro, parcelado a perder de vista, compromete o caixa. Qual é o risco?",
   o:["Nenhum, porque investir em si sempre volta",
      "A dívida virar mais uma trava emocional e atrapalhar as decisões",
      "Só o risco de não ter tempo de aproveitar",
      "Pagar juros um pouco maiores"], c:1,
   e:"Investimento bom cabe no caixa. Quando vira dívida pesada, a pressão emocional costuma piorar justamente as decisões que se queria melhorar."},

  {t:"investir", f:"site, DRE e desvinculação financeira",
   q:"Sobrou dinheiro no mês. Antes de reinvestir, o que vale conferir?",
   o:["Se o lucro é real, olhando a DRE e separando o que é seu",
      "Se dá para comprar um equipamento melhor",
      "Quanto os concorrentes estão gastando",
      "Se o extrato do banco está positivo"], c:0,
   e:"Saldo no banco não é lucro. A DRE mostra se sobrou de verdade, e só então dá para decidir quanto reinvestir."},

  {t:"investir", f:"site, Desenvolvimento da equipe e POP",
   q:"Qual investimento em equipe costuma tirar mais peso das costas do dono?",
   o:["Contratar mais gente para dividir o trabalho",
      "Dar um aumento para todo mundo",
      "Treinar a equipe com processos escritos, para resolver sem você",
      "Comprar um sistema mais completo"], c:2,
   e:"Gente treinada e processo escrito fazem o trabalho sair igual mesmo quando você não está. E equipe que entende o porquê mantém a conexão com o cliente no seu lugar."},

  {t:"investir", f:"site, Gestão Mente & Empresa",
   q:"Por que cuidar da cabeça de quem decide também é investimento na empresa?",
   o:["Porque reduz o salário que o dono precisa tirar",
      "Porque decisões tomadas no limite costumam sair caras",
      "Porque substitui a necessidade de organizar os números",
      "Porque deixa o dono mais tempo longe da empresa"], c:1,
   e:"Quem decide cansado adia, compra por impulso e evita conversas difíceis. A empresa sente o esgotamento de quem lidera."}
];
