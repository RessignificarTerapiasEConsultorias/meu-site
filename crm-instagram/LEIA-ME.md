# Aba Instagram (NO AR) e Lia no Instagram (parte que responde: prévia)

## O que está no ar desde 24/12/2026 (OK do Mauricio, etapa 1)
- Banco: `1-aba.sql`, aplicada como `crm_instagram_aba_e_limite_por_empresa`. Limite de 15 por EMPRESA no dia e a tabela `crm_instagram` só com as regras. O banco recusa ligar a Lia.
- Painel: commit `16e48ac` no main. Aba Instagram, "Copiar e abrir no Instagram", regras vazias, sem botão de conectar nem de ligar, e ficha da Prospecção sem "WhatsApp em outro aparelho".
- Nada mudou no servidor: não existe função `instagram`; `crm-ia` v22 e `whatsapp` v18 seguem iguais.

### Desfazer a etapa 1 (testado antes de publicar: painel e funções voltam idênticos)
1. Painel primeiro: `git revert 16e48ac` no main. Volta a mensagem pronta na ficha (`3196405`), sem a aba.
2. Banco depois: copiar as regras escritas (`select regras from crm_instagram`) e rodar `1-aba-desfazer.sql`. As abordagens registradas não se perdem.

## Etapa 2 (prévia, NADA no ar): receber e responder
Só entra com outro OK. Banco `2-respostas.sql` (desfazer: `2-respostas-desfazer.sql`), função `servidor/`, e o painel deste ramo, que acrescenta "Conectar", "Ligar" e "Esperando você".


Pedidos do Mauricio em 23/12/2026, por chamada: limite por empresa e não por tentativa; botão que abre o Instagram com a mensagem pronta (quem envia é ele); aba Instagram no CRM; Lia no Instagram pausada até ele definir o roteiro; não mandar mensagem do número pessoal.

## O que muda
- **Limite:** 15 empresas por dia. A mesma empresa conta uma vez no dia, com quantas tentativas for. Se ela for procurada em outro dia, conta de novo naquele dia.
- **Aba Instagram:** fila das empresas com Instagram, mensagem editável, "Copiar e abrir no Instagram", depois "Enviei" ou "Não enviei". Só "Enviei" conta.
- **Ficha da Prospecção:** mensagem pronta; sai o botão de WhatsApp em outro aparelho.
- **Lia no Instagram:** nasce pausada, com o campo das regras vazio e separado do WhatsApp (pedido dele: deixar tudo pronto, faltando só as regras; não escrever regra por ele). Só liga com regras salvas, conta conectada e o dono tocando em Ligar; o banco também confere.

## O que o Instagram permite (páginas oficiais da Meta, lidas em 23/12/2026)
- Não há parâmetro documentado para texto preenchido; o link `ig.me/m/USUARIO` aceita só `ref` e "currently not supported on Instagram Web". Por isso: celular abre a conversa, computador abre o perfil, e o texto vai copiado.
- Responder por sistema só a quem escreveu primeiro. Para a própria conta profissional basta o acesso padrão ("Standard Access is all your app needs"), com `instagram_business_basic` e `instagram_business_manage_messages`.

## Como a Lia se comporta quando ligada (`servidor/nucleo.ts`)
- Pausada: o servidor só confirma o recebimento para a Meta. Não guarda, não chama a IA, não responde.
- Ligada: responde só quem escreveu, dentro de 24 h, e se apresenta como assistente virtual no começo da conversa (a Meta recomenda, e há lugar em que a lei exige).
- Fica quieta por 12 h quando alguém responde pelo próprio Instagram. Empresa da Prospecção, foto ou áudio, pessoa sem @, mais de 20 respostas no dia ou assunto fora das regras: não responde e põe em "Esperando você".
- Gasto entra no mesmo crédito da IA (`crm_ia_uso`, tipo `instagram`). O token (60 dias) é renovado sozinho a cada 7 dias, quando chega aviso.

## Para colocar a etapa 2 no ar (só com o OK dele)
1. `2-respostas.sql` no Supabase, com ensaio antes. Conferir se a lista de tipos de `crm_ia_uso` não mudou desde 23/12/2026.
2. Função `instagram` (`servidor/index.ts` e `nucleo.ts`), `verify_jwt = false`: a Meta assina os avisos e o painel manda o login.
3. Painel no main: `whatsapp.html`, `js/whatsapp-casca.js`, `js/whatsapp-instagram.js`, `css/crm-instagram.css`.
4. Esta pasta fica fora do main (o main é público).

Voltar atrás: pausar na aba, reverter o commit do painel e rodar `2-respostas-desfazer.sql`. As regras ficam; as conversas guardadas somem: copiar antes.

## Conectar a conta (passo do Mauricio, depois da análise do WhatsApp na Meta)
1. Instagram em conta profissional.
2. Na Meta, produto Instagram com login do Instagram, permissões `instagram_business_basic` e `instagram_business_manage_messages`.
3. Na aba, "Conectar": copiar o endereço e a senha de verificação para a Meta e colar o token e a chave secreta no formulário. Nunca pelo chat.

A conferir na primeira conexão de verdade, porque as páginas da Meta não dizem: qual chave secreta assina os avisos (a do Instagram ou a do aplicativo) e se o aplicativo precisa estar publicado para receber mensagens de todo mundo.

## Testes (nada disso foi testado com o Instagram de verdade)
- Banco: `psql -v instagram=1 -f crm-prospeccao/teste-local.sql` em Postgres 16 vazio (95 conferências, com as duas etapas e os dois desfazer; sem a variável, 57).
- Servidor: `node --experimental-strip-types crm-instagram/servidor/teste.mjs` (34).
