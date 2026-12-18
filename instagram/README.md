# Publicador de Instagram

Publica no Instagram profissional pela API oficial (login do Instagram), via GitHub Actions.

## Secrets necessários (Settings → Secrets and variables → Actions)
- `IG_ACCESS_TOKEN` – token gerado no painel do app da Meta (vale ~60 dias)
- `IG_USER_ID` – ID da conta profissional do Instagram

## Publicar
Actions → **Instagram - publicar** → *Run workflow*. Preencha tipo, URL(s) pública(s) https e legenda.
`dry_run=true` (padrão) só valida; use `false` para publicar de verdade.

Tipos: `image`, `reel` (mp4/mov), `carousel` (2–10 mídias), `story`.
As mídias precisam estar em URL pública (ex.: pasta `midia/` do site).

## Token
O workflow **Instagram - verificar e renovar token** roda toda segunda e falha (o GitHub avisa por e-mail)
se o token estiver inválido. Se acontecer, gere um novo token no painel do app e atualize `IG_ACCESS_TOKEN`.

## Documento de acompanhamento
Tudo (situação, plano, regras, registro e histórico) é espelhado e atualizado no Google Docs
"Instagram @mauriciopinhooficial — automação e planejamento":
https://docs.google.com/document/d/1Zg09KThPo0pz6WfXokMTF1jGqpKdsZrUXXOeJRDEVQ4/edit
Atualize esse documento a cada decisão, plano ou publicação.
