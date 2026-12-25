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
| `futebol/jogo.js` | Regras do futebol. Ajustes no bloco `CONFIG`, no começo |
| `tiro/cena.js` | Desenho em 3D do tiro: arena, câmera atrás do jogador, robôs e armas |
| `tiro/bonecos.js` e `tiro/pilotos/` | Personagens do Kart Online, de pé e segurando a arma |
| `comum/three/` | Biblioteca 3D (three.js 0.180, licença MIT) |
| `tiro/jogo.js` | Regras e mira do tiro. A pessoa regula a mira e o som em "Ajustes". Ajustes em `CONFIG`, `ARMAS` e `ROBOS`, no começo |

## Acrescentar um jogo
1. Copie a pasta `futebol`, dê outro nome e troque o `id` e as regras em `jogo.js`.
2. Ponha uma capa em `img/` e acrescente um bloco em `jogos.js`.

## Salas online
Usam o mesmo Firebase do Kart, em um caminho separado (`jogos/CODIGO`). **Só funcionam depois que as regras de `regras-firebase.json` forem somadas às do Kart** (acrescentar o bloco `jogos`, sem apagar os outros).
O aparelho de quem cria a sala calcula a partida. Os dados vão direto entre os aparelhos; se a rede não deixar, passam pelo Firebase com mais atraso.
Teste local: simulador do Realtime Database e `?emulador=PORTA` no endereço (só vale em 127.0.0.1).

## Kart Online
O código do kart não fica neste repositório; o menu só abre o endereço dele.

## Ainda não existe
Contas e loja no futebol e no tiro. O recorde fica guardado só no aparelho da pessoa.
