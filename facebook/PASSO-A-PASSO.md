# Facebook: passo a passo para liberar a publicação automática

Tempo estimado: 15 minutos, no computador. O token nunca vai para o chat, só para o GitHub.

## Parte 1: Página ligada ao Instagram (2 min)

1. Abra **business.facebook.com** (Meta Business Suite).
2. No canto superior esquerdo, veja se aparecem juntos a **Página do Facebook** da Ressignificar e o **@mauriciopinhooficial**.
3. Se só aparecer o Instagram: **Configurações → Contas → Páginas → Adicionar** e escolha (ou crie) a Página.
4. Confirme que você é **administrador** da Página (Configurações → Pessoas).

## Parte 2: Dar ao app a permissão de publicar na Página (5 min)

1. Abra **developers.facebook.com/apps** e entre no **mesmo app** que você usou para o token do Instagram.
2. Menu **Casos de uso** → **Adicionar caso de uso** → escolha **"Gerenciar tudo na sua Página"** (pode aparecer como *Manage everything on your Page*).
3. Dentro dele, em **Permissões**, deixe adicionadas:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_posts`
4. Não precisa enviar para revisão da Meta: como você é o administrador do app e da Página, as permissões já funcionam para você.

## Parte 3: Gerar o token da Página que não expira (6 min)

1. Abra **developers.facebook.com/tools/explorer** (Explorador da Graph API).
2. À direita:
   - **App da Meta:** o seu app.
   - **Usuário ou Página:** "Obter token de acesso do usuário".
   - **Permissões:** marque as 3 da Parte 2.
3. Clique **Generate Access Token**, entre com o Facebook e, na tela de escolha, **marque a Página da Ressignificar**.
4. Clique no ícone **(i)** ao lado do token → **Abrir na Ferramenta de Token de Acesso** → botão **Estender token de acesso** (fica azul, embaixo). Copie o token novo que aparece.
5. Volte ao Explorador, cole esse token estendido no campo de token, e no campo da consulta escreva:
   `me/accounts?fields=id,name,access_token`
   e clique **Enviar**.
6. Na resposta, ache a Página da Ressignificar e copie dois valores:
   - `id` → é o **FB_PAGE_ID** (só números);
   - `access_token` → é o **FB_PAGE_TOKEN** (começa com EAA). Esse token de Página, vindo de um token estendido, **não expira**.
7. Opcional para conferir: cole o FB_PAGE_TOKEN na Ferramenta de Token de Acesso (developers.facebook.com/tools/debug/accesstoken) → deve mostrar **Expira: Nunca** e o tipo **Página**.

## Parte 4: Guardar no GitHub (2 min)

1. Abra **github.com/RessignificarTerapiasEConsultorias/meu-site** → **Settings → Secrets and variables → Actions → New repository secret**.
2. Crie dois:
   - Nome `FB_PAGE_ID`, valor: o id da Página.
   - Nome `FB_PAGE_TOKEN`, valor: o access_token da Página.
3. Pronto. Me avise no chat só com "tokens do Facebook salvos" (sem colar nenhum valor).

## O que eu faço depois

- Rodo uma simulação e um post de teste combinado com você.
- A partir daí, cada post do Instagram pode sair também na Página, no mesmo horário: foto, carrossel (vira post com várias fotos), reels e stories (foto ou vídeo).
- Reel de teste do Instagram não vai para o Facebook (lá não existe teste); ele só vai se você liberar para os seguidores.
- A regra continua: nada vai ao ar no Facebook sem o seu OK (o "OK semana" pode incluir o Facebook se você disser).

## Se travar

- **"Permissão não aparece"**: confira se o caso de uso "Gerenciar tudo na sua Página" foi adicionado ao app (Parte 2).
- **Página não aparece em me/accounts**: no passo 3 da Parte 3 a Página não foi marcada. Gere de novo e marque.
- **Erro (#200) ao publicar**: falta `pages_manage_posts` no token. Gere de novo com as 3 permissões.
