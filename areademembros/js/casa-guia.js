/* Casa da terapeuta: orientação guiada. A pessoa escolhe o assunto; o guia passa pelas telas destacando uma parte de cada vez. */
(function (C) {
  const $ = function (s) { return document.querySelector(s); };
  const esc = C.esc;
  const CHAVE = "casa_guia_visto";
  const cel = function () { return window.matchMedia("(max-width:860px)").matches; };
  const cartao = function (titulo) { return Array.prototype.find.call(document.querySelectorAll("#corpo section.t-cartao"), function (s) { const h = s.querySelector("h3"); return h && h.textContent.trim() === titulo; }) || null; };
  const perto = function (sel, de) { const e = $(sel); return e ? (de ? e.closest(de) : e) : null; };

  /* o cliente usado de exemplo: o ativo com mais sessões realizadas */
  function clienteExemplo() {
    const n = {}; (C.d.sessoes || []).forEach(function (s) { if (s.situacao === "realizada") n[s.perfil_id] = (n[s.perfil_id] || 0) + 1; });
    const l = (C.d.clientes || []).slice().sort(function (a, b) { return (n[b.id] || 0) - (n[a.id] || 0); });
    const ativo = l.find(function (c) { const f = C.d.fichas && C.d.fichas[c.id]; return !f || f.situacao === "ativo"; });
    return (ativo || l[0] || {}).id || null;
  }

  /* versão nova (mapa-terapia-2) */
  function passos2(id, nome) {
    return [
      { rota: "#/inicio", alvo: function () { return cel() ? $("#barra") : $("#menu"); }, fixo: true, titulo: "Bem-vindo à sua Minha Clínica",
        texto: cel() ? "Use a barra de baixo para ir de uma parte a outra. O botão dourado do meio é o “+ Sessão”: agenda ou registra em qualquer tela. Em “Mais” ficam Mapas, Financeiro, DRE e Ajustes." : "O menu tem três partes: Início (o seu dia), Atender (agenda, clientes e mapas) e Dinheiro (financeiro e DRE). Os números mostram o que pede a sua atenção." },
      { rota: "#/inicio", alvo: function () { return $("#corpo .t-kpis"); }, titulo: "O seu dia em números",
        texto: "As sessões de hoje, quantos horários da semana já estão ocupados, quanto falta receber e quanto já entrou no mês. Tudo sai das sessões que você registra." },
      { rota: "#/inicio", alvo: function () { return cartao("Hoje"); }, titulo: "A linha do seu dia",
        texto: "A linha vermelha é agora. Sessão que já começou ganha o botão “Registrar”; os horários livres aparecem tracejados: um toque e você agenda." },
      { rota: "#/inicio", alvo: function () { return cartao("Pede a sua atenção"); }, titulo: "O que pede a sua atenção",
        texto: "Vermelho: sessão sem registro ou ação atrasada. Amarelo: anamnese nova ou cobrança parada. Azul: mapa terminado. Cada linha leva direto ao lugar certo." },
      { rota: "#/inicio", alvo: function () { return cel() ? $("#barra .k-barra-mais") : $("#corpo .k-cab [data-mais-sessao]"); }, fixo: cel(), titulo: "+ Sessão: um botão para tudo",
        texto: "Se uma sessão de hoje já começou, ele abre para registrar. Senão, abre para agendar. No alto da janela você troca entre Agendar e Registrar." },
      { rota: "#/agenda", alvo: function () { return perto("#corpo .k-sem-caixa", ".t-cartao") || perto("#corpo .k-tira") ; }, titulo: "A agenda",
        texto: cel() ? "O dia, com a semana em cima. Troque para Semana ou Mês no alto." : "A semana inteira com os horários livres tracejados. Toque num horário livre para agendar, ou numa sessão para registrar ou remarcar. Dia e Mês ficam no alto." },
      { rota: "#/clientes", alvo: function () { return $("#corpo .k-cards") || $("#corpo .k-filtros"); }, titulo: "Os seus clientes",
        texto: "O anel em volta das iniciais é o quanto das ações combinadas já foi feito; a linha é o humor ao sair das últimas sessões. Os selos mostram o que está pendente." },
      { cliente: true, rota: "#/clientes/{id}/visao", alvo: function () { return $("#corpo .k-heroi"); }, titulo: "A ficha de " + nome,
        texto: "Daqui você vê como " + nome + " enxerga a área dela, chama no WhatsApp e usa o “+ Sessão” só para ela. No ⋯: mapa, convite e situação." },
      { cliente: true, rota: "#/clientes/{id}/visao", alvo: function () { return $("#corpo .k-abas"); }, titulo: "Quatro abas",
        texto: "Visão geral (os números e os gráficos), Linha do tempo (tudo o que aconteceu), Plano (áreas da vida e ações) e Sobre (cadastro, anamnese e financeiro)." },
      { cliente: true, rota: "#/clientes/{id}/plano", alvo: function () { return perto("#fCorpo .k-kan", ".t-cartao"); }, titulo: "O plano em quadro",
        texto: "As ações em três colunas: a fazer, fazendo e feito. Arraste o cartão ou use ‹ ›. A tarefa de cada sessão pode entrar aqui sozinha." },
      { cliente: true, rota: "#/clientes/{id}/cliente-ve", alvo: function () { return perto("#fCorpo .k-ver", ".t-cartao"); }, titulo: "Você decide o que o cliente vê",
        texto: "Ligue, parte por parte, o que aparece na área do cliente e o que ele pode editar. Notas privadas e financeiro nunca aparecem para ele." },
      { rota: "#/testes/trazer", alvo: function () { return $("#tCorpo .k-lista") || $("#tCorpo .t-vazio"); }, titulo: "Do mapa para a clínica",
        texto: "Quem respondeu o seu mapa e ainda não é seu cliente aparece aqui. Um toque e a pessoa vira cliente." },
      { rota: "#/financeiro/a-receber", alvo: function () { return $("#corpo .t-kpis"); }, titulo: "O financeiro",
        texto: "A receber, recebido e a DRE saem das sessões que você registra. Marque “Recebi” e lembre o cliente pelo WhatsApp com a mensagem pronta." },
      { rota: null, alvo: null, titulo: "Pronto!",
        texto: "Esse é o caminho. Quando quiser rever, é só tocar em “Orientação guiada”" + (cel() ? ", em Mais." : ", no menu.") }
    ];
  }

  /* ================= ROTEIROS: um passo a passo por assunto =================
     jan: abre a janela de verdade, só para mostrar. Ela fica travada durante a orientação: nada é gravado.
     ex: um exemplo desenhado no cartão, para o que só existe com a sessão acontecendo. */
  const naJan = function (sel, de) { return function () { const l = document.querySelectorAll("#janelas .k-guia-jan"), v = l[l.length - 1], e = v && v.querySelector(sel); return e ? (de ? e.closest(de) : e) : null; }; };
  const chip = function (t, o) { return '<span class="k-ex-b' + (o ? " o" : "") + '">' + esc(t) + "</span>"; };
  const exemplo = function (h) { return '<div class="k-ex"><small>Exemplo</small>' + h + "</div>"; };
  const campoEx = function (r, v) { return '<div class="k-ex-c"><b>' + esc(r) + "</b><span>" + esc(v) + "</span></div>"; };
  const final = function (texto) { return { rota: null, alvo: null, titulo: "Pronto!", texto: texto + " Para rever, toque em “Orientação guiada”" + (cel() ? ", em Mais." : ", no menu.") }; };

  function passosCliente(id, nome) {
    const M = C.ehMaster, abre = function () { C.novoCliente(); };
    const botao = { rota: "#/clientes", alvo: function () { return $("#corpo [data-novo-cliente]"); }, titulo: "Comece em “+ Novo cliente”",
      texto: M ? "Fica no alto da tela Clientes. São duas partes: criar o acesso da pessoa e, depois, trazer essa pessoa para a clínica." : "Fica no alto da tela Clientes. Leva menos de um minuto." };
    const L = M ? [botao,
      { rota: "#/clientes", jan: "novo", abre: abre, alvo: naJan('a[href="painel-master.html"]', "p"), titulo: "1. Crie o acesso da pessoa",
        texto: "Se ela ainda não tem cadastro, toque em “painel master”. Em “Pessoas e acessos”, preencha o nome, o e-mail e o WhatsApp, toque em “Gerar senha”, deixe o tipo de acesso em Cliente e toque em “Criar acesso”. No fim aparece uma mensagem pronta para mandar à pessoa." },
      { rota: "#/clientes", jan: "novo", abre: abre, alvo: naJan("#nmPessoa", ".t-campo"), titulo: "2. Escolha a pessoa",
        texto: "Volte para “+ Novo cliente” e escolha o nome na lista. Só aparece quem já tem acesso e ainda não está na clínica." },
      { rota: "#/clientes", jan: "novo", abre: abre, alvo: naJan(".t-jpe"), titulo: "3. Adicione",
        texto: "Toque em “Adicionar como cliente”. A ficha abre na hora, e a pessoa já pode ver o processo na área dela." }
    ] : !(C.pagina && C.pagina.slug) ? [botao,
      { rota: "#/clientes", alvo: null, titulo: "Antes, a sua página do mapa", texto: "É por ela que o cliente entra na área dele. Monte a sua página primeiro. Depois, “+ Novo cliente” abre o cadastro." }
    ] : [botao,
      { rota: "#/clientes", jan: "novo", abre: abre, alvo: naJan("#nNome", ".t-campo"), titulo: "1. O nome", texto: "Escreva o nome completo: ele aparece na ficha, na agenda e nas mensagens prontas." },
      { rota: "#/clientes", jan: "novo", abre: abre, alvo: naJan("#nEmail", ".t-campo"), titulo: "2. O e-mail", texto: "É com ele que o cliente entra na área dele. Confira letra por letra. Nada é enviado agora." },
      { rota: "#/clientes", jan: "novo", abre: abre, alvo: naJan(".t-linha2"), titulo: "3. WhatsApp e valor", texto: "O WhatsApp liga os botões de mensagem pronta. O valor em branco usa o seu valor padrão." },
      { rota: "#/clientes", jan: "novo", abre: abre, alvo: naJan(".t-jpe"), titulo: "4. Cadastre e convide", texto: "Toque em “Cadastrar cliente”. Em seguida o site pergunta se você quer mandar o convite, para a pessoa criar a senha e entrar." },
      { rota: "#/testes/trazer", alvo: function () { return $("#tCorpo .k-lista") || $("#tCorpo .t-vazio"); }, titulo: "Quem já fez o seu mapa", texto: "Quem respondeu pelo seu link aparece aqui. “Trazer para a Clínica” já preenche o cadastro com os dados que a pessoa deixou." }
    ];
    return L.concat([
      { cliente: true, rota: "#/clientes/{id}/sobre", alvo: function () { return $("#fSub .t-cartao"); }, titulo: "Complete o cadastro", texto: "Na ficha, em “Sobre”, ficam o valor da sessão, o fuso e os dados pessoais. Ali do lado está a anamnese. Aqui o exemplo é a ficha de " + nome + "." },
      { cliente: true, rota: "#/clientes/{id}/cliente-ve", alvo: function () { return perto("#fCorpo .k-ver", ".t-cartao"); }, titulo: "Escolha o que o cliente vê", texto: "Ligue ou desligue cada parte. As suas notas privadas e o financeiro nunca aparecem para o cliente." },
      final("O próximo passo é escolher os mapas do cliente.")]);
  }

  function passosMapas(id, nome) {
    const M = C.ehMaster, abre = function () { C.agendarTeste(id || ""); }, rota = id ? "#/clientes/{id}/linha/testes" : "#/testes/agendar";
    const J = function (alvo, titulo, texto) { return { rota: rota, jan: "mapa", abre: abre, alvo: alvo, titulo: titulo, texto: texto }; };
    return [
      { cliente: true, rota: rota, alvo: function () { return $("#corpo .k-abas"); }, titulo: "Abra a ficha do cliente", texto: "Em Clientes, toque no nome. Depois abra “Linha do tempo” e toque em “Mapas”. Aqui o exemplo é a ficha de " + nome + "." },
      { rota: rota, alvo: function () { return $("#corpo [data-agendar-teste]"); }, titulo: "Toque em “+ Agendar mapa”", texto: "É por aqui que o cliente recebe um mapa." + (id ? " O mesmo botão fica no ⋯ da ficha e na tela da sessão." : "") },
      J(naJan("#tTeste", ".t-campo"), "1. Escolha o mapa", "A lista mostra os mapas ativos na sua conta. É um por vez: para dar mais de um, repita."),
      J(naJan("#tData", ".t-campo"), "2. Escolha a data", "O cliente só consegue abrir o mapa a partir desse dia. Para liberar agora, deixe a data de hoje."),
      J(naJan(".k-check"), "3. O cliente vê o resultado?", "Desligado, o resultado fica só com você até a hora de conversar na sessão. Você libera depois, quando quiser."),
      J(naJan(".t-jpe"), "4. Confirme", "Toque em “Agendar mapa”. O código é criado sozinho, e o mapa entra na área do cliente."),
      { rota: "#/testes/agendar", alvo: function () { return $("#tCorpo .t-teste") || $("#tCorpo .t-vazio"); }, titulo: "Avise e acompanhe", texto: "Em Mapas, “Agendar mapa”, ficam todos os que você passou. Enquanto não foi feito, há o botão “Avisar no WhatsApp”, com a mensagem pronta. Quando o cliente termina, aparece “Feito”. A chave “Cliente vê o resultado” fica ao lado." },
      { rota: null, alvo: null, titulo: "O que o cliente faz", texto: "Ele entra na área dele e o mapa já aparece na primeira tela, com o botão “Fazer o mapa”. Se pedir um código, é o que aparece ao lado do mapa, na ficha." },
      { cliente: true, rota: rota, alvo: function () { return $("#corpo [data-puxar-mapa]"); }, titulo: "Já fez um mapa antes?", texto: "“Puxar mapa já feito” encontra as respostas pelo e-mail ou pelo nome e coloca na ficha, sem a pessoa responder de novo." },
      final("Com o mapa feito, você conversa sobre ele na sessão.")];
  }

  function passosAtender(id, nome, auto) {
    const M = C.podeVideo, abre = function () { C.agendarSessao(id || ""); }, hoje = function () { return cartao("Hoje"); };
    const L = [];
    if (auto) L.push({ rota: "#/ajustes/sessao", alvo: function () { return $("#jSessao .t-cartao"); }, ligar: true, titulo: "Uma vez só: ligue a gravação e a transcrição", texto: "Ligue aqui mesmo: já fica salvo e vale para todas as sessões. Para mudar depois, vá em Ajustes, “Gravação e transcrição”. " + (C.driveCasa ? "As gravações ficam no Drive da Ressignificar: não precisa conectar nada." : "A gravação precisa do seu Google Drive conectado.") },
      { rota: "#/ajustes/sessao", alvo: function () { return $("#jBaixar"); }, titulo: "Uma vez só: prepare o computador", texto: "Toque em “Preparar agora” no computador em que você atende. Ele baixa a IA que transforma a conversa em texto (de 250 a 760 MB). Faça isso antes da primeira sessão." });
    L.push({ rota: "#/agenda", jan: "sessao", abre: abre, alvo: naJan("#aData", ".t-linha2"), titulo: "1. Agende a sessão", texto: "Toque em “+ Sessão”, escolha o cliente, o dia e a hora, e confirme em “Agendar”. Dá para repetir toda semana de uma vez." },
      { rota: "#/inicio", alvo: hoje, titulo: "2. Toque em “Iniciar sessão”", texto: "Perto da hora, o botão aparece em “O meu dia” e na ficha do cliente. Ele abre a tela da sessão: roteiro, evolução, ações, mapas e notas." });
    if (M) L.push({ rota: null, alvo: null, titulo: "3. Abra a sala e chame o cliente", texto: "Na tela da sessão, toque em “Abrir a sala de vídeo”. O cliente entra pela área dele, em “Entrar na sessão”, ou pelo link que você manda no WhatsApp.", ex: chip("Abrir a sala de vídeo", 1) + chip("Copiar link") + chip("WhatsApp") });
    else L.push({ rota: null, alvo: null, titulo: "3. Abra a chamada", texto: "Na tela da sessão, guarde o endereço da chamada (Meet, Zoom). O cliente entra pela área dele, em “Entrar na sessão”. Se for presencial, use só o painel.", ex: chip("Pôr o endereço da chamada", 1) });
    if (auto) L.push({ rota: null, alvo: null, titulo: "4. O cliente autoriza", texto: "Ao entrar, ele vê o pedido para gravar e transcrever. Nada começa antes do sim. Se disser não, a sessão continua normalmente.", ex: chip("Autorizo os dois", 1) + chip("Só a gravação") + chip("Só a transcrição") + chip("Não autorizo") },
      { rota: null, alvo: null, titulo: "5. Converse", texto: "Na aba “Ao vivo”, a conversa vira texto e a IA preenche os campos enquanto vocês falam. Em “Histórico” estão as outras sessões e a anamnese, só para você. Em “Projetar” você escolhe o que o cliente vê. Ali você também desliga a gravação ou a transcrição só nesta sessão. Se os dois aparelhos estiverem perto, use fone, para não dar eco. Deixe a página aberta até o fim. Se atender pelo celular, ele grava só o áudio, e o texto sai depois: no computador, toque em “Passar para texto”, em O meu dia.", ex: chip("Gravar", 1) + chip("Transcrever", 1) + "<em>Ouvindo a conversa.</em>" });
    const n = auto ? 6 : 4;
    L.push(auto ? { rota: null, alvo: null, titulo: n + ". Toque em “Encerrar sessão”", texto: "A IA lê a conversa e preenche os campos sozinha. O que você já escreveu no tema, no resumo e na tarefa não é trocado.", ex: campoEx("Tema", "O peso de sempre dizer sim") + campoEx("Resumo para o cliente", "Hoje você contou como tem sido difícil recusar pedidos.") + campoEx("Tarefa", "Dizer não a um pedido pequeno") + campoEx("🔒 Anotações, só você vê", "Dor central: medo de decepcionar") + campoEx("Anamnese · sono", "Contou que acorda às 3h") } :
      { rota: null, alvo: null, titulo: n + ". Toque em “Encerrar sessão”", texto: "Escreva o tema, o resumo e a tarefa, e marque de 0 a 10 como o cliente saiu.", ex: campoEx("Tema", "O peso de sempre dizer sim") + campoEx("Tarefa", "Dizer não a um pedido pequeno") });
    L.push({ rota: null, alvo: null, titulo: (n + 1) + ". " + (auto ? "Leia, corrija e salve" : "Salve"), texto: (auto ? "A transcrição pode errar palavras, e o cliente pode ver o resumo, a tarefa e a anamnese, se estiverem liberados. Corrija ou apague o que quiser. " : "") + "“Salvar e encerrar” guarda tudo na ficha, e a tarefa entra no plano como ação." });
    L.push({ cliente: true, rota: "#/clientes/{id}/linha/sessoes", alvo: function () { return $("#fSub .t-ses") || $("#fSub .t-vazio") || $("#fSub"); }, titulo: "Fica tudo na ficha", texto: "Cada sessão guarda o registro dela" + (auto ? ", a gravação e a transcrição, quando existirem." : ".") + " Aqui o exemplo é a ficha de " + nome + "." });
    return L.concat([final("Antes de atender um cliente de verdade, faça uma sessão de teste com o seu celular no papel do cliente.")]);
  }

  function passosSala() {
    const abre = function () { C.videoNaHora(); }, J = function (alvo, titulo, texto, ex) { return { rota: "#/inicio", jan: "sala", abre: abre, alvo: alvo, titulo: titulo, texto: texto, ex: ex }; };
    return [
      { rota: "#/inicio", alvo: function () { return $("#corpo [data-video-na-hora]"); }, titulo: "1. Toque em “Videochamada na hora”", texto: "O botão fica no alto de “O meu dia”. Serve para uma conversa sem sessão marcada: a pessoa não precisa ser cliente cadastrada." },
      J(naJan('[data-b="0"]'), "2. Toque em “Criar sala agora”", "Em poucos segundos aparece o link da sala, que vale por 24 horas."),
      J(naJan(".t-jcorpo"), "3. Mande o link e entre", "Copie o link ou mande pelo WhatsApp. Depois toque em “Entrar na sala”. A pessoa entra sem login: escreve o nome e permite a câmera e o microfone.", chip("Copiar link", 1) + chip("Mandar pelo WhatsApp") + chip("Entrar na sala →")),
      { rota: null, alvo: null, titulo: "4. Dentro da sala", texto: "Antes de entrar, escolha a câmera, o microfone e o som. No computador, você pode compartilhar a tela, reduzir o ruído do ambiente e ajustar o volume de cada pessoa. Embaixo do vídeo ficam Gravar e Transcrever: começam quando a pessoa autoriza. Pelo celular, grava só o áudio: deixe a tela aberta até o fim e, depois, no computador, toque em “Passar para texto”, em O meu dia." },
      { rota: null, alvo: null, titulo: "5. A pessoa já é sua cliente?", texto: "Então comece pela ficha dela, em “Iniciar sessão”: a conversa vai para a ficha. Na sala na hora, o texto e o resumo ficam em “Reuniões guardadas”, nesta mesma janela." },
      { rota: null, alvo: null, titulo: "6. Encerre a reunião", texto: "Ao terminar, toque em Encerrar. O link para de funcionar e a IA escreve o resumo e os próximos passos.", ex: chip("Encerrar", 1) },
      final("Faça um teste com o seu celular no papel da outra pessoa.")];
  }

  /* a ordem certa para deixar tudo ligado: agenda, Drive, automático, computador e um teste */
  function passosConectar(auto) {
    const g = C.agendaG || {}, L = [], aj = function (sel, titulo, texto, ex) { return { rota: "#/ajustes/sessao", alvo: function () { return sel(); }, titulo: titulo, texto: texto, ex: ex }; };
    let n = 0; const num = function (t) { n++; return n + ". " + t; };
    L.push({ rota: "#/ajustes/valores", alvo: function () { return $("#corpo .t-cartao"); }, titulo: num("Seus valores e horários"), texto: "Em Ajustes, preencha o valor da sessão, a duração, os dias, o expediente e o fuso. A agenda e o financeiro usam isso. Depois toque em Salvar." });
    if (g.configurada) L.push({ rota: "#/ajustes/agenda", alvo: function () { return $("#jAgenda .t-cartao h3") && $("#jAgenda .t-cartao"); }, titulo: num("Agenda Google (se quiser)"), texto: g.conectada ? "Já está conectada: as sessões entram e mudam sozinhas no seu Google." : "Toque em “Conectar minha Agenda Google”, escolha a sua conta e deixe marcada a permissão da agenda. É só uma vez. Sem isso, a agenda da Clínica funciona do mesmo jeito." });
    if (auto) L.push(aj(function () { return $("#jSessao [data-drive] .t-cartao"); }, num(C.driveCasa ? "Onde ficam as gravações" : "Google Drive, só para gravar"), C.driveCasa ? "As suas gravações vão para o Drive da Ressignificar, em uma pasta com o seu nome. Não precisa conectar nenhuma conta. A Ressignificar também tem acesso a elas, e cada pessoa é avisada disso antes de autorizar." : "Toque em “Conectar meu Google Drive”, escolha a sua conta e deixe marcada a permissão do Drive. Quando aparecer “Conectado”, a gravação já fica ligada: é uma vez só. Se você não vai gravar, pule: a chamada, a transcrição e a IA não precisam do Google."),
      Object.assign(aj(function () { return $("#jSessao .t-cartao"); }, num("Confira a gravação e a transcrição"), "Ligue ou desligue aqui mesmo: já fica salvo e vale para todas as sessões. Para mudar depois, é nesta tela. Cada cliente autoriza na primeira vez que entra."), { ligar: true }),
      aj(function () { return $("#jBaixar"); }, num("Prepare o computador"), "Toque em “Preparar agora” no computador em que você atende e espere aparecer “Pronto”. São de 250 a 760 MB, uma vez em cada computador."));
    if (C.podeVideo) L.push({ rota: "#/inicio", alvo: function () { return $("#corpo [data-video-na-hora]"); }, titulo: num("Teste a câmera e o microfone"), texto: "Em “O meu dia”, toque em “Videochamada na hora”, crie a sala e entre com o seu celular no papel do cliente. Quando o navegador pedir a câmera e o microfone, toque em Permitir." });
    L.push(auto ? aj(function () { return $("#jSessao [data-drive] .t-cartao") || $("#jSessao .t-cartao"); }, "Agora é com você", "Ao concluir, você fica nesta tela, que é onde se confere a gravação e se prepara o computador. Para rever, toque em Orientação guiada no menu.")
      : { rota: "#/ajustes/valores", alvo: function () { return $("#corpo .t-cartao"); }, titulo: "Agora é com você", texto: "Ao concluir, você fica nesta tela para preencher. Para rever, toque em Orientação guiada no menu." });
    return L;
  }

  const ROTEIROS = [["conectar", "🔌", "Conectar a clínica", "Agenda, Drive, gravação e transcrição"], ["conhecer", "🧭", "Conhecer a clínica", "Um passeio por todas as telas"], ["cliente", "👤", "Adicionar um cliente", "Do cadastro ao que ele vê"], ["mapas", "🗺️", "Escolher os mapas do cliente", "Agendar, avisar e liberar o resultado"], ["atender", "🎥", "Fazer uma sessão", ""], ["sala", "📹", "Criar uma sala de vídeo na hora", "O link, o convite e a entrada"]];
  C.guiaEscolher = function () {
    if (!C.d || !C.d.clientes) return;
    const mv = $("#maisVeu"); if (mv) mv.hidden = true;
    if (C.verDriveCasa) C.verDriveCasa();
    const j = C.janela({ titulo: "Orientação guiada", semFoco: true, corpo: '<p style="margin:0 0 14px">O que você quer aprender agora? Eu mostro na tela, um passo de cada vez. Só muda o que você ligar.</p><div class="k-lista">' +
      ROTEIROS.filter(function (r) { return r[0] !== "sala" || C.podeVideo; }).map(function (r) { return '<button class="k-linha" type="button" data-roteiro="' + r[0] + '"><span class="t-foto"><b>' + r[1] + '</b></span><span class="k-meio"><b>' + r[2] + "</b><small>" + (r[3] || (C.podeVideo ? "Vídeo, transcrição e a IA preenchendo os campos" : "De agendar a encerrar")) + "</small></span></button>"; }).join("") + "</div>" });
    j.el.addEventListener("click", function (e) { const b = e.target.closest("[data-roteiro]"); if (b) { j.fechar(); C.guia(b.dataset.roteiro); } });
  };

  function passos(qual, auto) {
    const id = clienteExemplo(), nome = id ? C.primeiro((C.d.porId[id] || {}).nome) : "";
    const L = qual === "cliente" ? passosCliente(id, nome) : qual === "mapas" ? passosMapas(id, nome) : qual === "atender" ? passosAtender(id, nome, auto) : qual === "sala" ? passosSala() : qual === "conectar" ? passosConectar(auto) : C.v2 ? passos2(id, nome) : [
      { rota: "#/inicio", alvo: function () { return cel() ? $("#barra") : $("#menu"); }, fixo: true, titulo: "Bem-vindo à sua Minha Clínica",
        texto: cel() ? "Aqui fica o seu consultório inteiro. Use a barra de baixo para ir de uma parte a outra. Em “Mais” ficam o financeiro e os ajustes." : "Aqui fica o seu consultório inteiro: clientes, agenda, mapas, financeiro e ajustes. Use este menu para ir de uma parte a outra." },
      { rota: "#/inicio", alvo: function () { return $("#corpo .t-kpis"); }, titulo: "O seu dia em números",
        texto: "Sessões de hoje, clientes ativos, quanto falta receber e quanto já entrou no mês. Tudo é calculado sozinho a partir das sessões." },
      { rota: "#/inicio", alvo: function () { return cartao("Pede a sua atenção"); }, titulo: "O que pede a sua atenção",
        texto: "Sessão que já passou e não foi registrada, anamnese que o cliente acabou de responder e ação com prazo vencido. Você resolve direto daqui." },
      { rota: "#/inicio", alvo: function () { return $("#corpo .k-cab .k-dir"); }, titulo: "Agendar e cadastrar",
        texto: "Agende uma sessão (uma vez ou repetindo toda semana) e cadastre um cliente novo só com nome, e-mail e WhatsApp." },
      { rota: "#/clientes", alvo: function () { return $("#corpo .k-filtros"); }, titulo: "Os seus clientes",
        texto: "Busque pelo nome, e-mail ou WhatsApp e filtre por ativos, quem pede atenção, pausados ou encerrados. Só você vê os seus clientes." },
      { cliente: true, rota: "#/clientes/{id}", alvo: function () { return $("#corpo .t-cab"); }, titulo: "A ficha de " + nome,
        texto: "Cada cliente tem uma ficha. Daqui você registra a sessão, chama no WhatsApp e, no ⋯, agenda sessão ou mapa, manda o convite e muda a situação." },
      { cliente: true, rota: "#/clientes/{id}", alvo: function () { return $("#corpo .t-abas"); }, titulo: "Tudo do processo, em abas",
        texto: "Anamnese, áreas e ações, sessões, mapas, evolução, o que o cliente vê, cadastro e financeiro. Nada se perde entre uma sessão e outra." },
      { cliente: true, rota: "#/clientes/{id}", alvo: function () { return $("#fCorpo .t-kpis"); }, titulo: "O resumo do processo",
        texto: "Quantas sessões, quantas ações foram cumpridas, a média das áreas de vida (e quanto subiu desde o início) e o humor na última sessão." },
      { cliente: true, rota: "#/clientes/{id}", alvo: function () { return perto("#fCorpo .k-roda", ".t-cartao") || perto("#fCorpo .t-grade2 .t-cartao"); }, titulo: "A roda da vida",
        texto: "A linha tracejada é como " + nome + " chegou; a dourada é como está agora. É o jeito mais simples de mostrar ao cliente o quanto ele andou." },
      { cliente: true, rota: "#/clientes/{id}/areas", alvo: function () { return perto("#fCorpo [data-nota-area]", "section.t-cartao") || perto("#fCorpo .k-filtros"); }, titulo: "Áreas e ações",
        texto: "Para cada área: uma nota de 0 a 10, a meta e as ações combinadas, com prazo. Ação feita ganha ✓; ação atrasada fica em vermelho e aparece no Início." },
      { cliente: true, rota: "#/clientes/{id}/sessoes", alvo: function () { return perto("#fCorpo .t-tempo .t-ses") || perto("#fCorpo .t-vazio"); }, titulo: "O registro de cada sessão",
        texto: "Tema, resumo para o cliente, tarefa, humor antes e depois e uma nota privada. 🔒 A nota privada é só sua: o cliente nunca vê." },
      { cliente: true, rota: "#/clientes/{id}/cliente-ve", alvo: function () { return perto("#fCorpo .k-ver", ".t-cartao"); }, titulo: "Você decide o que o cliente vê",
        texto: "Ligue, parte por parte, o que aparece na área do cliente e o que ele pode editar. Notas privadas e financeiro nunca aparecem para ele." },
      { rota: "#/agenda", alvo: function () { return perto("#corpo .k-mes", ".t-cartao"); }, titulo: "A agenda",
        texto: "O mês inteiro de relance. Toque num dia para ver as sessões dele, registrar ou agendar." },
      { rota: "#/testes/trazer", alvo: function () { return $("#tCorpo .k-lista") || $("#tCorpo .t-vazio"); }, titulo: "Do mapa para a clínica",
        texto: "Quem respondeu o seu mapa e ainda não é seu cliente aparece aqui, com a trava mais forte e o que escreveu. Um toque e a pessoa vira cliente." },
      { rota: "#/financeiro/a-receber", alvo: function () { return $("#corpo .t-kpis"); }, titulo: "O financeiro",
        texto: "A receber, recebido e a DRE saem das sessões que você registra. Marque “Recebi” e lembre o cliente pelo WhatsApp com a mensagem pronta." },
      { rota: "#/ajustes/anamnese", alvo: function () { return perto("#corpo .k-modelo", ".t-cartao") || perto("#corpo section.t-cartao"); }, titulo: "Do seu jeito",
        texto: "Em Ajustes você define o valor da sessão, os horários, o texto do convite e as perguntas da anamnese que o cliente responde na área dele." },
      { rota: null, alvo: null, titulo: "Pronto!",
        texto: "Esse é o caminho. Quando quiser rever, é só tocar em “🧭 Orientação guiada”" + (cel() ? ", em Mais." : ", no menu.") }
    ];
    return L.filter(function (p) { return !p.cliente || id; }).map(function (p) { return Object.assign({}, p, { rota: p.rota && p.rota.replace("{id}", id) }); });
  }

  /* peças na tela */
  let bloq, foco, dica, btn, L = [], i = 0, alvo = null, ativo = false, quadro = 0;
  function montar() {
    if (foco) return;
    bloq = document.createElement("div"); bloq.className = "k-guia-bloq"; bloq.hidden = true;
    foco = document.createElement("div"); foco.className = "k-guia-foco"; foco.hidden = true;
    dica = document.createElement("div"); dica.className = "t-dica k-guia-dica"; dica.setAttribute("role", "dialog"); dica.setAttribute("aria-live", "polite"); dica.setAttribute("aria-label", "Orientação guiada");
    document.body.appendChild(bloq); document.body.appendChild(foco); document.body.appendChild(dica);
    dica.addEventListener("click", function (e) {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.ligar) return void ligar(b);
      if (b.dataset.a === "p") proximo(); else if (b.dataset.a === "v") voltar(); else fechar();
    });
    window.addEventListener("scroll", agendarPos, { passive: true });
    window.addEventListener("resize", agendarPos);
  }
  /* as duas chaves de verdade dentro do passo: salvam na hora e a tela atrás acompanha */
  const LIGAR = [["transcrever_auto", "jTransc", "Transcrever todas as sessões"], ["gravar_auto", "jGravar", "Gravar todas as sessões"]];
  const pintaLigar = function (b, on) { b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); };
  function chaves() {
    const a = C.d.ajustes || {};
    return '<div class="k-guia-ligar">' + LIGAR.map(function (x) { return '<div><span>' + x[2] + '</span><button type="button" class="t-chave' + (a[x[0]] ? " on" : "") + '" role="switch" aria-checked="' + !!a[x[0]] + '" aria-label="' + x[2] + '" data-ligar="' + x[0] + '"></button></div>'; }).join("") + "</div>";
  }
  async function ligar(b) {
    if (b.disabled) return;
    const k = b.dataset.ligar, on = !b.classList.contains("on"), todas = dica.querySelectorAll("[data-ligar]"), mud = {}; mud[k] = on;
    pintaLigar(b, on); todas.forEach(function (x) { x.disabled = true; });
    let ok = false; try { ok = await C.salvarAjustes(mud); } catch (e) { C.toast("Não consegui salvar. Tente de novo.", true); }
    todas.forEach(function (x) { x.disabled = false; }); if (!ok) return pintaLigar(b, !on);
    const id = LIGAR.find(function (x) { return x[0] === k; })[1], f = document.querySelector('#jSessao [data-chave="' + id + '"]'); if (f) pintaLigar(f, on);
  }
  function agendarPos() { if (!ativo) return; cancelAnimationFrame(quadro); quadro = requestAnimationFrame(posicionar); }
  function posicionar() {
    const vh = window.innerHeight, vw = window.innerWidth, p = L[i];
    if (alvo && !document.body.contains(alvo) && p && p.alvo) { alvo = p.alvo(); if (alvo) rolarAte(alvo, p.fixo); }   /* a tela foi redesenhada: acha o trecho de novo */
    if (!alvo || !document.body.contains(alvo)) {
      foco.classList.add("sem"); foco.style.cssText = "top:50%;left:50%;width:0;height:0";
      dica.classList.remove("topo"); dica.classList.add("meio"); return;
    }
    const r = alvo.getBoundingClientRect(), pad = 6, m = 12, h = dica.offsetHeight;
    let t = Math.max(r.top - pad, 4), b = Math.min(r.bottom + pad, vh - 4);
    const l = Math.max(r.left - pad, 4), d = Math.min(r.right + pad, vw - 4);
    foco.classList.remove("sem"); dica.classList.remove("meio");
    /* o cartão vai para cima ou para baixo, onde deixar mais do trecho à vista; o destaque para antes do cartão */
    const dr = dica.getBoundingClientRect(), cruza = !(dr.right <= l || dr.left >= d);
    if (cruza) {
      const visBaixo = Math.min(b, vh - m - h - 8) - t, visTopo = b - Math.max(t, m + h + 8), topo = visBaixo < Math.min(140, b - t) && visTopo > visBaixo;   /* de preferência embaixo, para o começo do trecho ficar à vista */
      dica.classList.toggle("topo", topo);
      if (topo) t = Math.max(t, m + h + 8); else b = Math.min(b, vh - m - h - 8);
      if (b < t + 24) b = t + 24;
    } else dica.classList.remove("topo");
    foco.style.cssText = "top:" + t + "px;left:" + l + "px;width:" + Math.max(0, d - l) + "px;height:" + Math.max(0, b - t) + "px";
  }
  function rolarAte(el, fixo) {
    if (fixo) return;
    const cx = el.closest(".t-jcorpo"); if (cx) { cx.scrollTop += el.getBoundingClientRect().top - cx.getBoundingClientRect().top - 12; return; }
    if (el.closest(".t-janela")) return;
    const r = el.getBoundingClientRect(), topo = cel() ? 70 : 24;
    window.scrollTo(0, Math.max(0, window.scrollY + r.top - topo));
  }
  function esperar(achar, ms) {
    return new Promise(function (ok) {
      const fim = Date.now() + ms;
      (function olhar() { const el = achar ? achar() : null; if (el || !achar || Date.now() > fim) return ok(el); setTimeout(olhar, 120); })();
    });
  }
  /* troca a tela e só segue depois que a nova foi desenhada (senão o passo acharia um trecho da tela anterior) */
  function trocarTela(rota) {
    return new Promise(function (ok) {
      let feito = false;
      const fim = function () { if (feito) return; feito = true; window.removeEventListener("hashchange", aoTrocar); setTimeout(ok, 40); };
      const aoTrocar = function () { fim(); };
      window.addEventListener("hashchange", aoTrocar);
      setTimeout(fim, 1500);
      location.hash = rota;
    });
  }
  /* a janela do passo: abre a de verdade e trava, para ninguém gravar sem querer durante a orientação */
  let janela = "";
  function fecharJanela() { document.querySelectorAll("#janelas .k-guia-jan").forEach(function (v) { v.remove(); }); janela = ""; document.documentElement.classList.remove("k-guia-com-jan"); }
  function abrirJanela(p) {
    if (janela === (p.jan || "") && (!janela || $("#janelas .k-guia-jan"))) return;
    fecharJanela(); if (!p.jan) return;
    p.abre(); const v = document.querySelector("#janelas .t-veu:last-child"); if (!v) return;
    v.classList.add("k-guia-jan"); v.inert = true; janela = p.jan; document.documentElement.classList.add("k-guia-com-jan");
  }
  async function mostrar(n, dir) {
    i = n; const p = L[i];
    if (janela && janela !== p.jan) fecharJanela();
    dica.innerHTML = '<h3>' + esc(p.titulo) + '</h3><p class="k-mini" style="margin:0">Um instante…</p>';
    if (p.rota && location.hash !== p.rota) await trocarTela(p.rota);
    if (!ativo || i !== n) return;
    abrirJanela(p);
    const el = await esperar(p.alvo, 6000);
    if (!ativo || i !== n) return;
    if (p.alvo && !el) { if (dir < 0 ? i > 0 : i < L.length - 1) return mostrar(i + (dir < 0 ? -1 : 1), dir); }
    alvo = el; if (el) rolarAte(el, p.fixo);
    dica.innerHTML = "<h3>" + esc(p.titulo) + "</h3><p>" + esc(p.texto) + "</p>" + (p.ligar ? chaves() : "") + (p.ex ? exemplo(p.ex) : "") + '<div class="l"><span class="pg">' + (i + 1) + " de " + L.length + "</span><span>" +
      (i > 0 ? '<button type="button" class="v" data-a="v">Voltar</button> ' : "") + '<button type="button" data-a="p">' + (i < L.length - 1 ? "Próximo" : "Concluir") + '</button> <button type="button" class="x" data-a="x" aria-label="Fechar a orientação">✕</button></span></div>';
    posicionar(); setTimeout(posicionar, 250);
    const b = dica.querySelector('[data-a="p"]'); if (b) b.focus({ preventScroll: true });
  }
  function proximo() { if (i < L.length - 1) mostrar(i + 1, 1); else fechar(); }
  function voltar() { if (i > 0) mostrar(i - 1, -1); }
  function fechar() {
    ativo = false; alvo = null; fecharJanela();
    bloq.hidden = true; foco.hidden = true; dica.classList.remove("ver", "topo", "meio");
    document.documentElement.classList.remove("k-guiando");
    try { localStorage.setItem(CHAVE, "1"); } catch (e) {}
    if (btn) btn.hidden = true;
  }
  C.guia = async function (qual) {
    if (!C.d || !C.d.clientes || ativo) return;
    let auto = C.podeVideo;   /* gravação e transcrição: só na conta liberada, e nunca para psicólogos */
    if ((qual === "atender" || qual === "conectar") && auto) { try { const r = await supa().rpc("atuacao_ler"); if (r.data && r.data.ok && r.data.psicologo) auto = false; } catch (e) {} }
    if (ativo) return;
    montar(); L = passos(qual, auto); ativo = true;
    const mv = $("#maisVeu"); if (mv) mv.hidden = true;
    document.querySelectorAll("#janelas .t-veu").forEach(function (v) { v.remove(); });
    bloq.hidden = false; foco.hidden = false; dica.classList.add("ver");
    document.documentElement.classList.add("k-guiando");
    if (btn) btn.hidden = true;
    mostrar(0, 1);
  };
  document.addEventListener("click", function (e) { if (e.target.closest("[data-guia]")) { e.preventDefault(); C.guiaEscolher(); } });
  document.addEventListener("keydown", function (e) {
    if (!ativo) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); proximo(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); voltar(); }
  }, true);

  /* quem vem do painel master pelo botão "Orientação guiada" cai em #/inicio/guia: abre O meu dia com a lista de assuntos */
  const render0 = C.render;
  C.render = function () {
    if (!/^#\/inicio\/guia\b/.test(location.hash)) return render0.apply(this, arguments);
    history.replaceState(null, "", "#/inicio"); render0.apply(this, arguments); C.guiaEscolher();
  };

  /* botão flutuante: pulsa até a primeira vez; depois a orientação fica no menu */
  C.botaoGuia = function () {
    let visto = false; try { visto = localStorage.getItem(CHAVE) === "1"; } catch (e) {}
    if (visto || btn) return;
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "t-guia pulsa k-guia-btn"; btn.setAttribute("data-guia", "");
    btn.innerHTML = '<span aria-hidden="true">🧭</span><span class="longo">Orientação guiada</span>';
    btn.setAttribute("aria-label", "Orientação guiada");
    document.body.appendChild(btn);
  };
})(window.Casa);
