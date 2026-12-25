# Plataforma de jogos

Abra `index.html` para ver o menu. São arquivos simples, sem instalação nem etapa de montagem.

| Onde | O que é |
|---|---|
| `jogos.js` | Lista do menu: nome, frase, capa e endereço de cada jogo |
| `comum/motor.js` | Parte comum: tela, teclado, toque, pausa, som, recorde, telas de início e fim |
| `comum/base.css` | Cores e letras (as mesmas do Kart Online) |
| `futebol/jogo.js` | Regras do futebol. Ajustes no bloco `CONFIG`, no começo |
| `tiro/jogo.js` | Regras do tiro. Ajustes em `CONFIG`, `ARMAS` e `ROBOS`, no começo |

## Acrescentar um jogo
1. Copie a pasta `futebol`, dê outro nome e troque o `id` e as regras em `jogo.js`.
2. Ponha uma capa em `img/` e acrescente um bloco em `jogos.js`.

## Kart Online
O kart continua no endereço dele; o menu só abre o link. O código dele não fica neste repositório.
Para juntar tudo no mesmo endereço, copie esta pasta para a hospedagem do kart como `/jogos/` e troque o `endereco` do kart em `jogos.js` para `/`.

## Ainda não existe
Partida online entre amigos, contas e loja no futebol e no tiro. O recorde fica guardado só no aparelho da pessoa.
