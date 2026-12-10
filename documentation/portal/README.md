# Portal do cliente

Fase 1 do portal do cliente: o escritório compartilha documentos de uma pasta de cliente e o cliente final acessa por um endereço próprio da organização, com login por CPF/CNPJ e senha.

Spec: `docs/superpowers/specs/2026-12-09-client-portal-design.md`.

## Arquitetura

- **`apps/portal`**: app Next.js separado (porta 3002 local). Cada organização tem um host próprio: `https://<slug>.<PORTAL_BASE_DOMAIN>`. O slug vem do **host** (`middleware.ts` + `slugFromHost`), nunca de path ou body.
- **Proxy mesmo-origin**: o navegador só fala com o próprio portal. As chamadas vão para `/api/*`, e o servidor do portal as repassa para `API_INTERNAL_URL` + `/portal/*`, definindo o header `X-Portal-Slug` no servidor (o valor enviado pelo navegador é descartado). Não há CORS entre portal e API.
- **API**: `apps/api/src/modules/portal/` (rotas `/portal/*`). O middleware `portal-org-resolver` resolve a organização pelo `X-Portal-Slug`. Slug desconhecido, portal desativado e produto Clientes vencido retornam o mesmo 404 `Portal não encontrado`.
- **Sessão**: JWT com audience `portal` (claims `sub`=accountId, `org`=organizationId, `cust`=customerId), separado do JWT de usuário/admin. Cookies `de_portal_at` (httpOnly) e `de_portal_csrf` (legível), ambos Secure, SameSite=Lax e **sem atributo `Domain`** (host-only: a sessão de um escritório não vale em outro slug).
- **CSRF**: todo controller do portal tem `@PortalRoute()`; o `CsrfGuard` escolhe o par `de_portal_csrf` / header `X-CSRF-Token` pela rota.
- **Isolamento**: toda query do portal é filtrada pelo `organizationId` **e** `customerId` da sessão. Compartilhamentos fixam a versão (`customer_documents.portal_version_id`): o cliente vê aquela versão, nunca a "mais recente".
- **Visualizador**: o portal busca a URL pré-assinada do S3 direto do navegador (cross-origin), por isso o CORS do bucket precisa liberar os hosts do portal.
- **Rate limit**: em produção a API vê o IP do servidor do portal (Vercel), não o do navegador. O proxy envia o IP do navegador em `X-Portal-Client-IP` junto com `X-Portal-Proxy-Secret`; a API só usa esse header quando o segredo confere com `PORTAL_PROXY_SECRET` (comparação em tempo constante). Sem a variável, ou com segredo errado, o header é ignorado e o limite usa o IP da conexão. Além do limite por IP, login (falhas) e esqueci a senha têm limite por organização + CPF/CNPJ: 5 a cada 15 minutos, de qualquer IP (429; contador em memória por instância da API).
- **Login**: falhas sempre retornam 401 `CPF/CNPJ ou senha inválidos`; 5 falhas bloqueiam por 15 minutos. Convite vale 7 dias, reset de senha 1 hora; tokens são guardados como SHA-256 e são de uso único.
- **UI do escritório** (`apps/web`): produto Clientes + pastas de clientes + switch do portal na organização, convite do cliente e compartilhamento de documentos.

## Variáveis de ambiente

| App | Variável | Obrigatória | Descrição |
| --- | --- | --- | --- |
| API | `PORTAL_BASE_DOMAIN` | sim (em produção) | Domínio pai dos portais, ex.: `portal.<marca>.com.br`. `buildPortalUrl` **lança erro** sem ela (links de convite/reset dependem disso). |
| API | `PORTAL_URL_TEMPLATE` | não | Padrão do endereço, placeholders `{slug}` e `{domain}`. Default `https://{slug}.{domain}`. |
| API | `PORTAL_PROXY_SECRET` | sim (em produção) | Segredo compartilhado com o portal (mesmo valor nos dois). Só com ele a API confia em `X-Portal-Client-IP`. Vazio: o rate limit do portal vira um balde único (o IP do servidor do portal). Gere com `openssl rand -hex 32`. |
| portal | `PORTAL_BASE_DOMAIN` | sim | Mesmo domínio pai; usado para extrair o slug do host. |
| portal | `PORTAL_PROXY_SECRET` | sim (em produção) | Mesmo valor do `PORTAL_PROXY_SECRET` da API; só no servidor (nunca `NEXT_PUBLIC_`). |
| portal | `API_INTERNAL_URL` | sim | URL base da API (o proxy chama `<API_INTERNAL_URL>/portal/...`). Em produção, a URL pública da API incluindo o prefixo de rota (`/api`), conforme `ROUTE_PREFIX` da API. |
| web | `NEXT_PUBLIC_PORTAL_BASE_DOMAIN` | sim, para exibir o link | Domínio pai, para montar o endereço mostrado ao escritório. |
| web | `NEXT_PUBLIC_PORTAL_URL_TEMPLATE` | não | Mesmo padrão do template da API. |

Exemplos: `apps/api/.env.example`, `apps/portal/.env.example`, `terraform/NEXT_ENV_VARIABLES.md`. No Terraform, `PORTAL_BASE_DOMAIN` e `PORTAL_PROXY_SECRET` da API são chaves do secret `api` (`terraform/modules/secrets/main.tf`, valor vazio como placeholder) repassada à task ECS em `environments/{hml,prd}/main.tf`.

## Desenvolvimento local

Veja a seção **Portal do cliente (local)** do `README.md` da raiz (certificado com `*.portal.localhost`, `docker compose up -d --build`, MailHog para o link de ativação). Checagens: `pnpm --filter portal exec tsc --noEmit`, `pnpm --filter portal lint`, `pnpm --filter portal check:slug`.

## Checklist de deploy em produção

1. **Migrations antes da API.** A fase 1 traz 3 migrations novas (`20261211100000-organization-slug`, `20261211100100-client-portal-foundations`, `20261211100200-customers-document-digits-index`). A imagem de migrations já roda antes da API; confira que ela terminou.
2. **Secret da API.** O `ignore_changes` do secret impede o Terraform de atualizar o JSON existente. Adicione a chave `PORTAL_BASE_DOMAIN` (ex.: `portal.<marca>.com.br`) manualmente no Secrets Manager (`docera-<env>-api-secrets`) **antes** do deploy. Dois modos de falha diferentes:
   - **Chave ausente do JSON:** a task ECS não sobe (a referência `valueFrom` à chave inexistente falha).
   - **Chave presente mas vazia ou não definida** (o placeholder `""` do Terraform em um ambiente novo): a API sobe normalmente, mas toda montagem de link do portal retorna 500 (`buildPortalUrl` lança erro): e-mails de convite, reenvio, esqueci/redefinir senha e notificação de compartilhamento, e a resposta de acesso ao portal da UI do escritório (`portal-access.response.ts`). **Bloqueador de release.**
   - **Verificação pós-deploy:** confirme que o valor não está vazio, por exemplo abrindo o cartão "Acesso ao portal" de um cliente (deve carregar sem erro e mostrar o endereço). Opcional: `PORTAL_URL_TEMPLATE`.
   - Adicione também a chave `PORTAL_PROXY_SECRET` (gere com `openssl rand -hex 32`) no mesmo secret **antes** do deploy: chave ausente impede a task de subir. O **mesmo valor** vai na variável `PORTAL_PROXY_SECRET` do projeto Vercel do portal (passo 4). Se ficar vazia (ou diferente nos dois lados), o portal funciona, mas os limites de login/esqueci a senha por IP passam a valer para todos os clientes juntos (IP da Vercel): um cliente pode bloquear o login de todos por alguns minutos.
3. **Zona DNS do portal.** O wildcard `*.<zona-do-portal>` na Vercel exige que os **nameservers da zona** estejam na Vercel (certificado wildcard via DNS-01). Recomendado: delegar um subdomínio, ex.: `portal.<marca>.com.br`, com registros `NS` no DNS atual apontando para `ns1.vercel-dns.com` e `ns2.vercel-dns.com`. Assim o domínio principal continua onde está. Em homologação, use uma zona própria (ex.: `portal-hml.<marca>.com.br`).
4. **Projeto Vercel novo para `apps/portal`** (mesmo time do web):
   - Root Directory: `apps/portal`; Framework: Next.js; marque "Include source files outside of the Root Directory" (monorepo pnpm/Turbo).
   - Install command: `pnpm install --frozen-lockfile` (a Vercel roda a partir da raiz do workspace); Build command: `pnpm --filter portal build` (ou `turbo run build --filter=portal`); Node 22.x.
   - `apps/web/vercel.json` só desliga o deploy automático da branch `dev` (`git.deploymentEnabled.dev: false`). Se o portal deve seguir o mesmo comportamento, crie um `apps/portal/vercel.json` igual (hoje não existe).
   - Variáveis (Production/Preview): `PORTAL_BASE_DOMAIN`, `API_INTERNAL_URL`, `PORTAL_PROXY_SECRET` (mesmo valor do secret da API do ambiente; marque como sensível).
   - Domínios: adicione `portal.<marca>.com.br` e `*.portal.<marca>.com.br` ao projeto.
5. **Web (Vercel).** Defina `NEXT_PUBLIC_PORTAL_BASE_DOMAIN` (e o template, se usar) e faça redeploy.
6. **CORS do bucket S3.** O visualizador busca a URL pré-assinada direto do navegador: o bucket precisa liberar a origem do portal para `GET`/`HEAD` com `Range`. O Terraform (`modules/s3`) já usa `allowed_headers = ["*"]` e GET/HEAD; falta incluir `https://*.portal.<marca>.com.br` em `cors_allowed_origins` do ambiente (o S3 aceita um único `*` por origem). Atenção (somente prd): `environments/prd/main.tf` também usa essa lista em `CORS_ALLOWED_ORIGINS` da API; se não quiser o portal na CORS da API, separe uma variável própria para o bucket. No hml, `CORS_ALLOWED_ORIGINS` da API é fixo em `environments/hml/main.tf` e não é afetado.
7. **Habilitar por organização** (admin da organização no app): produto **Clientes** ativo, **pastas de clientes** ligadas (`client_folders_enabled`, pré-requisito do portal), switch do **portal do cliente** com o slug definido; depois cadastrar o cliente com CPF/CNPJ e e-mail, enviar o convite e compartilhar documentos.
8. **Teste de fumaça**: abrir `https://<slug>.portal.<marca>.com.br` (slug inválido mostra "Portal não encontrado"), ativar pelo link do e-mail, entrar, abrir um documento no visualizador (confere o CORS do S3) e sair.
