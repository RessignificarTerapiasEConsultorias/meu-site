/* Lista de jogos do menu. Para acrescentar um jogo, copie um bloco e troque os dados.
   endereco: pasta do jogo (ou link completo). capa: imagem em img/.
   recorde: id usado em Motor.criar({ id }) para o menu mostrar o melhor resultado. */
window.JOGOS = [
  {
    nome: "Kart Online",
    frase: "Corra sozinho ou com até 4 amigos",
    endereco: "https://projetoderua-48941.web.app/",
    capa: "img/capa-kart.webp",
    cor: "#37B6FF",
    botao: "Correr"
  },
  {
    nome: "Futebol",
    frase: "Escolha seu time e jogue com os amigos",
    endereco: "futebol/index.html",
    capa: "img/capa-futebol.webp",
    cor: "#23C26B",
    botao: "Jogar bola",
    recorde: "futebol",
    aviso: "Primeira versão"
  },
  {
    nome: "Tiro",
    frase: "Contra robôs ou time contra time",
    endereco: "tiro/index.html",
    capa: "img/capa-tiro.webp",
    cor: "#6B4DFF",
    botao: "Atirar",
    recorde: "tiro",
    aviso: "Primeira versão"
  }
];
