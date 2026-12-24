# Aba Instagram no CRM (prévia, NADA no ar)

Pedidos do Mauricio em 23/12/2026, por chamada: limite por empresa e não por tentativa; botão que abre o Instagram com a mensagem pronta (quem envia é ele); aba Instagram no CRM; Lia no Instagram pausada até ele definir o roteiro; não mandar mensagem do número pessoal.

## O que muda
- **Limite:** 15 empresas por dia. A mesma empresa conta uma vez no dia, com quantas tentativas for. Se ela for procurada em outro dia, conta de novo naquele dia.
- **Aba Instagram:** fila das empresas com Instagram, mensagem editável, "Copiar e abrir no Instagram", depois "Enviei" ou "Não enviei". Só "Enviei" conta.
- **Ficha da Prospecção:** mensagem pronta; sai o botão de WhatsApp em outro aparelho.
- **Lia no Instagram:** só guarda o roteiro. A tabela não aceita `lia_ativa = true` e não existe servidor recebendo mensagens do Instagram.

## O que o Instagram permite (páginas oficiais da Meta, lidas em 23/12/2026)
- Não há parâmetro documentado para texto preenchido; o link `ig.me/m/USUARIO` aceita só `ref` e "currently not supported on Instagram Web". Por isso: celular abre a conversa, computador abre o perfil, e o texto vai copiado.
- Responder por sistema só a quem escreveu primeiro. Para a própria conta profissional basta o acesso padrão ("Standard Access is all your app needs"), com `instagram_business_basic` e `instagram_business_manage_messages`.

## Para colocar no ar (depois do OK)
1. `migracao.sql` no Supabase. Antes, ensaio com volta atrás.
2. Publicar no main só os arquivos do painel: `whatsapp.html`, `js/whatsapp.js`, `js/whatsapp-casca.js`, `js/whatsapp-prospeccao.js`, `js/whatsapp-instagram.js`, `css/crm-instagram.css`.
3. Esta pasta fica fora do main (o main é público).

Voltar atrás: `desfazer.sql` e reverter o commit do painel. O roteiro escrito some: copiar antes.

## Falta para a Lia responder no Instagram
1. Roteiro do Mauricio.
2. Conta profissional do Instagram conectada na Meta (passo dele). Não mexer no app enquanto a análise do WhatsApp estiver aberta.
3. Construir o servidor que recebe e responde, testar, e nova migração liberando o ligar.

## Testes
- Banco: `psql -v instagram=1 -f crm-prospeccao/teste-local.sql` em Postgres 16 vazio (78 conferências; sem a variável, 57).
