# Sentry (monitoramento de erros)

Organização `docera-r0` em https://docera-r0.sentry.io, um projeto por app:

| App            | Projeto Sentry  | SDK              | Inicialização                                                                  |
| -------------- | --------------- | ---------------- | ------------------------------------------------------------------------------ |
| `apps/api`     | `docera-api`    | `@sentry/nestjs` | `src/instrument.ts` (importado primeiro em `main.ts`) + `SentryModule.forRoot()` |
| `apps/web`     | `docera-web`    | `@sentry/nextjs` | `src/instrumentation*.ts`, `src/sentry.{server,edge}.config.ts`                |
| `apps/portal`  | `docera-portal` | `@sentry/nextjs` | idem web                                                                       |

Sem DSN o SDK fica desligado (desenvolvimento local, testes).

## O que é coletado

- **Erros**: exceções não tratadas. Na API, o `AllExceptionsFilter` usa
  `@SentryExceptionCaptured()`; `HttpException` (4xx e afins) não vira issue.
  No front, `app/global-error.tsx` e `onRequestError` (Server Components, route handlers, middleware).
- **Tracing**: 100% em `development`, 10% nos demais ambientes
  (`SENTRY_TRACES_SAMPLE_RATE` sobrescreve na API).
- **Logs**: logs do pino (nestjs-pino) de nível `warn` ou acima.
- **Session Replay** (web e portal): 10% das sessões e 100% das sessões com erro.
  Todo texto é mascarado e toda mídia bloqueada (padrão do SDK) — não desligue isso:
  as telas mostram documentos e dados pessoais.
- **Não enviamos** corpos de requisição nem cookies (`dataCollection`), pois carregam
  documentos, CPFs e tokens de sessão.

## Variáveis de ambiente

API (task definition do ECS, `terraform/environments/{hml,prd}/main.tf`):

- `SENTRY_DSN`, `SENTRY_ENVIRONMENT` (`hml` / `production`).
- `SENTRY_RELEASE`: gravado na imagem no build (`--build-arg`, SHA do commit) pelo
  `.github/workflows/docker-build.yml`. O deploy copia a última task definition e só troca
  a imagem, então a release não pode vir do Terraform.

Web e portal (variáveis do projeto na Vercel, por ambiente):

- `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_ENVIRONMENT` — embutidas no build.
- `SENTRY_AUTH_TOKEN` — só no build, envia os source maps (que depois são apagados da
  saída e nunca servidos). Token de organização do Sentry; nunca commitar.

A release do front é detectada automaticamente (`VERCEL_GIT_COMMIT_SHA`), igual à da API.

O CSP do web (`apps/web/src/lib/csp.ts`) libera `*.ingest.sentry.io` e
`*.ingest.us.sentry.io` em `connect-src`.

## Testar localmente

Defina o DSN (`SENTRY_DSN` em `apps/api/.env`, `NEXT_PUBLIC_SENTRY_DSN` em
`apps/{web,portal}/.env.local`) e provoque um erro, por exemplo uma rota temporária que
lança `new Error("Sentry test error")`. O evento aparece em Issues em alguns segundos.
