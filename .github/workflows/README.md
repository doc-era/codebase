# CI e deploy

Workflow `docker-build.yml` ("CI and Deploy").

## O que roda

| Evento | O que acontece |
| --- | --- |
| Pull request para `dev` ou `main` | Testes da API (4 shards) e build de validação das imagens |
| Push em `dev` (ou execução manual em `dev`) | Testes, imagens, migrations, API e web em hml |
| Execução manual em outra branch | Somente testes |

Tags não disparam nada. Produção ainda não existe.

## Release de hml

1. Testes da API
2. Imagens `docera-api` e `docera-api-migrations` com a tag `hml-<commit>`
3. Migrations (`scripts/ci/deploy-ecs.sh`); se falharem, nada mais é publicado
4. API no ECS; uma versão que não sobe é revertida e o workflow falha
5. Web e portal do cliente no ambiente `hml` do Vercel (projetos `codebase` e `portal`, em paralelo)

A API antiga continua no ar durante as migrations e a web antiga até o fim, então mudanças de banco
e de API precisam funcionar com a versão anterior. Pushes em sequência esperam a release em andamento.

O deploy automático do Vercel está desligado para `dev` (`apps/web/vercel.json`, `apps/portal/vercel.json`); previews de pull
requests continuam automáticos.

## Secrets do GitHub

- `AWS_OIDC_ROLE_ARN`: output `github_actions_role_arn` do Terraform
- `VERCEL_TOKEN`: token do Vercel com acesso ao time `kairala`

## Testar o script de release

```bash
bash scripts/ci/deploy-ecs.test.sh
```
