# Plataforma de jogos

Abra `index.html` para ver o menu. São arquivos simples, sem instalação nem etapa de montagem.

| Onde | O que é |
|---|---|
| `jogos.js` | Lista do menu: nome, frase, capa e endereço de cada jogo |
| `comum/motor.js` | Parte comum: tela, teclado, toque, pausa, som, recorde, telas de início e fim |
| `comum/base.css` | Cores e letras (as mesmas do Kart Online) |
| `comum/som.js` e `comum/audio/` | Músicas e efeitos (os arquivos são os do Kart Online) e os sons de tiro e chute |
| `comum/rede.js` | Salas online com código, até 10 pessoas no futebol e 5 no tiro |
| `regras-firebase.json` | Regras do banco para as salas (caminho `jogos`) |
| `futebol/times.js` | Times: nome, desenho e cores da camisa |
| `futebol/jogo.js` | Telas, opções e textos do futebol |
| `futebol/regras.js` | Regras do futebol, sem tela: física da bola, robôs, faltas, bola parada, dois tempos. Ajustes em `CONFIG`, `NIVEIS` (fácil, médio, difícil) e `ESQUEMAS` |
| `futebol/craques.js` | Craques da loja: uma linha por jogador, com habilidades e aparência |
| `futebol/loja.js` | Moedas, compra e escalação dos craques (guardados só no aparelho) |
| `futebol/boneco.js` | Jogador em forma de gente: peças, cortes de cabelo e animações |
| `futebol/cena.js` | Desenho em 3D do futebol: estádio, câmera, juízes e bola |
| `comum/pecas.js` | Peças para montar os cenários em 3D dos dois jogos |
| `tiro/cena.js` | Desenho em 3D do tiro: arena, câmera atrás do jogador, robôs e armas |
| `tiro/bonecos.js` e `tiro/pilotos/` | Personagens do Kart Online, de pé e segurando a arma |
| `comum/three/` | Biblioteca 3D (three.js 0.180, licença MIT) |
| `tiro/jogo.js` | Regras e mira do tiro. A pessoa regula a mira e o som em "Ajustes". `CONFIG` e `ROBOS` (com as moedas de cada um) ficam no começo |
| `tiro/loja.js` | Lista `ARMAS` (força, rapidez, preço), carteira de moedas e tela da loja |
| `tiro/mapas.js` | Mapas, desenhados com letras. A legenda está no começo do arquivo; o estilo de cada um fica em `blocosDoMapa`, em `cena.js` |

## Acrescentar um jogo
1. Copie a pasta `futebol`, dê outro nome e troque o `id` e as regras em `jogo.js`.
2. Ponha uma capa em `img/` e acrescente um bloco em `jogos.js`.

## Salas online
Usam o mesmo Firebase do Kart, em um caminho separado (`jogos/CODIGO`), com entrada anônima (`comum/banco.js`, gerado no projeto do Kart). As regras que valem são as de `nova/regras.json`, no projeto do Kart; `regras-firebase.json` ficou só como registro.
O aparelho de quem cria a sala calcula a partida. Os dados vão direto entre os aparelhos; se a rede não deixar, passam pelo Firebase com mais atraso.
Se quem criou sair da tela para mandar o convite, a sala some do banco e volta com ele. Quem está entrando espera por ela (até uns 5 minutos) e quem já entrou continua na sala (até 2 minutos).
Teste local: `?emu=ENTRADA-BANCO-CODIGO` (portas dos simuladores; só vale em 127.0.0.1).

## Kart Online
O código do kart não fica neste repositório; o menu só abre o endereço dele.

## Ainda não existe
Contas. As moedas, as armas compradas e o recorde ficam guardados só no aparelho da pessoa: não passam de um celular para outro e somem se ela limpar os dados do navegador. As moedas não são dinheiro de verdade nem são as mesmas do Kart. O futebol não tem loja.
