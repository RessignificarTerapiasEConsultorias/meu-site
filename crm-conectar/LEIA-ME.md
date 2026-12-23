# Conectar WhatsApp pelo Meta (rascunho)

**Situação em 29/12/2026:** app aprovado pelo Meta. Banco (migração `crm_conectar_whatsapp_pelo_meta`) e função `whatsapp` versão 21 estão no ar, com o botão desligado. Passos 1 e 2 feitos.
Faltam a tela (este ramo), o passo 3 (painel do Meta), o teste e o passo 5.
Para voltar o servidor: publicar o `index.ts` da versão 20 (a atual sem o patch); o banco pode ficar como está.

No passo 3, criar a configuração com token SEM vencimento, se o painel oferecer: o modelo pronto do Meta fala em 60 dias e o CRM não renova token.
Número em uso no aplicativo WhatsApp Business ("coexistência"): o Meta permite, mas a tela ainda não pede (`featureType: whatsapp_business_app_onboarding`) nem o servidor sincroniza o histórico.
Limite do Meta: 10 contas novas a cada 7 dias; 200 com verificação da empresa, análise do app e verificação de acesso.

A tela nova mostra "Em breve" até a conexão automática ser liberada.
Antes de juntar ao `main`, decidir se a pasta `servidor/` fica no repositório: tudo o que está no `main` é publicado no site.

## O que tem aqui

| Arquivo | O que é |
| --- | --- |
| `migracao.sql` | Mudança no banco (não aplicada). Explica o que faz e como desfazer. |
| `servidor/conectar.ts` | Arquivo novo da função `whatsapp`: troca do código, gravação por conta, webhook, registro, avisos do Meta. |
| `servidor/whatsapp-index-v18.patch` | Mudanças no `index.ts` da função `whatsapp`, em relação à versão 17 que está no ar. |
| `servidor/teste.mjs` | Teste local com Meta de mentira. `node --experimental-strip-types crm-conectar/servidor/teste.mjs` |

A tela fica em `areademembros/js/whatsapp-conectar.js` e no cartão `cmCartao` de `areademembros/whatsapp.html`.

## Ordem para ligar (só depois de o Meta aprovar)

1. Aplicar `migracao.sql`.
2. Publicar a função `whatsapp` com o `index.ts` da versão 17 mais o patch, e o `conectar.ts` ao lado. Conferir antes se a versão no ar ainda é a 17: o patch só entra limpo nela.
3. No app do Meta: assinar o campo `account_update` no webhook; em Login do Facebook para Empresas, ligar o login pelo SDK de JavaScript e pôr `ressignificarterapiaseconsultorias.com` nos domínios permitidos; criar a configuração do cadastro incorporado e copiar o ID dela.
4. Testar com uma conta de cliente de teste, entrando como administrador do app.
5. Ligar o botão: `insert into config_publica (chave, valor) values ('meta_embedded_config_id', '<ID>')`. Para desligar, apagar essa linha.

## Chave secreta do app: um lugar só

Hoje a chave fica em `wa_segredos`, na conta principal (`app_secret`). Com um app para todas as contas, a chave é a mesma para todas.

- A função nova lê primeiro o segredo `META_APP_SECRET` da função (Supabase, Edge Functions, Secrets). Se ele não existir, usa a chave da conta principal, que é a do mesmo app. Assim nada muda no dia da publicação.
- Passo seguinte, feito por quem tem acesso ao painel: criar `META_APP_SECRET` com a mesma chave. Depois disso a linha em `wa_segredos` vira só reserva.
- Conta ligada pelo Meta nunca guarda chave própria. Conta ligada pelo modo manual continua usando a chave que ela mesma salvou.
- Se a chave for trocada no Meta, trocar nos dois lugares enquanto os dois existirem.

## O que muda para a conta principal

- Nada na conexão: a função recusa `conectar_meta` para a conta principal, e a tela esconde o cartão.
- No webhook: avisos de contas de clientes passam a chegar no endereço geral do app, que é o da conta principal. O Meta sempre manda para lá os avisos de template e de conta, mesmo com endereço próprio por conta. A versão 17 aplicaria um aviso de template de cliente a um template da conta principal com o mesmo nome. A versão nova encaminha pelo ID da conta do WhatsApp e nunca aplica aviso de cliente na principal.
- "Testar conexão" de conta ligada pelo Meta passa a mandar o endereço próprio: assinar sem ele apagaria o endereço.

## Ainda não conferido com o Meta de verdade

Ver a lista no relatório da entrega. O principal: validade do token da empresa cliente (o modelo pronto de configuração do Meta fala em 60 dias) e o valor de `platform_type` antes e depois do registro.
