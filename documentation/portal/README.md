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
3. **DNS do portal (wildcard).** O certificado wildcard da Vercel só sai por DNS-01. A zona pode continuar no provedor atual: basta delegar o `_acme-challenge` à Vercel ("Use wildcard domains with an external DNS provider" na doc da Vercel). No provedor DNS da zona, para `<base>` = domínio pai do portal:
   - `NS` `_acme-challenge.<base>` -> `ns1.vercel-dns.com` e `ns2.vercel-dns.com` (mantenha para sempre: a renovação do certificado depende disso).
   - `CNAME` `*.<base>` -> valor que a Vercel mostra em Settings > Domains do projeto `portal` (específico do projeto).
   - Opcional: `CNAME` `<base>` -> o mesmo valor (o host sem slug só mostra "Portal não encontrado").
   - Na página **Domains** do time, no apex da zona, ative **Set up Vercel DNS** sem trocar os nameservers do registrador.
   - Não deixe registros `TXT` antigos em `_acme-challenge.<base>`: eles desviam a validação.
4. **Projeto Vercel `portal`** (time `kairala`, repositório `doc-era/codebase`). Já existe para hml; para prd, repita com os valores de prd:
   - Root Directory `apps/portal`, Framework Next.js, "Include source files outside of the Root Directory" ligado, Node 22.x. Install/build padrão (a Vercel detecta pnpm pelo workspace); `ENABLE_EXPERIMENTAL_COREPACK=1`, igual ao web.
   - Ambiente customizado `hml` (branch `dev`). `apps/portal/vercel.json` desliga o deploy automático de `dev`: o job `deploy-portal` do workflow (`.github/workflows/docker-build.yml`) publica depois da API, como o web.
   - Variáveis do ambiente `hml`: `PORTAL_BASE_DOMAIN=portal.hml.docera.kairala.com.br`, `API_INTERNAL_URL=https://api.hml.docera.kairala.com.br/api`, `PORTAL_PROXY_SECRET` (sensível; mesmo valor da chave do secret `docera-hml-api-secrets`).
   - Domínios no ambiente `hml`: `portal.hml.docera.kairala.com.br` e `*.portal.hml.docera.kairala.com.br`.
   - Previews de PR em `*.vercel.app` não têm slug no host, então só mostram "Portal não encontrado"; teste pelo ambiente `hml`.
5. **Web (Vercel).** Defina `NEXT_PUBLIC_PORTAL_BASE_DOMAIN` (e o template, se usar) e faça redeploy.
6. **CORS do bucket S3.** O visualizador busca a URL pré-assinada direto do navegador: o bucket precisa liberar a origem do portal para `GET`/`HEAD` com `Range`. O Terraform (`modules/s3`) já usa `allowed_headers = ["*"]` e GET/HEAD; falta incluir `https://*.portal.<marca>.com.br` em `cors_allowed_origins` do ambiente (o S3 aceita um único `*` por origem). Atenção (somente prd): `environments/prd/main.tf` também usa essa lista em `CORS_ALLOWED_ORIGINS` da API; se não quiser o portal na CORS da API, separe uma variável própria para o bucket. No hml, `CORS_ALLOWED_ORIGINS` da API é fixo em `environments/hml/main.tf` e não é afetado.
7. **Habilitar por organização** (admin da organização no app): produto **Clientes** ativo, **pastas de clientes** ligadas (`client_folders_enabled`, pré-requisito do portal), switch do **portal do cliente** com o slug definido; depois cadastrar o cliente com CPF/CNPJ e e-mail, enviar o convite e compartilhar documentos.
8. **Teste de fumaça**: abrir `https://<slug>.portal.<marca>.com.br` (slug inválido mostra "Portal não encontrado"), ativar pelo link do e-mail, entrar, abrir um documento no visualizador (confere o CORS do S3) e sair.

## Fase 2: pastas, solicitações e envio de documentos

Spec: `docs/superpowers/specs/2026-12-09-client-portal-design.md` (seção Fase 2). Plano: `docs/superpowers/plans/2026-12-10-client-portal-phase-2.md`.

- **Modelos de pastas** (só criação): o escritório define listas de nomes de subpastas em `customer_settings` (pasta do cliente, permissão `settings.edit`) e em cada fluxo de serviço (pasta do serviço, `service-flows.update`/`create`). Os modelos são aplicados ao criar a pasta e sob demanda (`POST customer-settings/apply-folder-templates`); só **criam** o que falta: nunca renomeiam, movem nem apagam pastas existentes.
- **Navegação por pastas no portal**: `GET /portal/documents?folderId=` lista as pastas dentro da subárvore da pasta do cliente que contêm documentos compartilhados (pastas sem nada compartilhado e pastas internas não aparecem); documentos fora dessa subárvore aparecem na raiz; a busca achata a listagem; o detalhe traz o `breadcrumb`. O que o cliente não pode ver é 404, nunca 403.
- **Solicitações**: o escritório cria a solicitação (`organizations/:orgId/customers/:customerId/document-requests`, permissão `customers.portal_share`; título, descrição, prazo, pasta de destino, etapa de serviço opcional) e o cliente recebe e-mail. Estados: `pending` -> `submitted` (cliente enviou) -> `accepted`, ou `rejected` volta a `pending` com motivo (os arquivos enviados deixam de ficar visíveis no portal e o cliente recebe e-mail); `pending` pode ser `cancelled`. Estado errado = 409. Toda ação é auditada.
- **Envio pelo cliente**: `GET /portal/requests`, `POST .../upload-url` (URL pré-assinada, 15 min) e `POST .../submit`. O navegador faz `PUT` direto no S3 e o submit valida cada objeto (tamanho, tipo declarado assinado na URL, primeiros bytes) antes de criar os documentos, atribuídos a "<cliente> (portal)", e conta no armazenamento da organização. O nome escolhido pelo cliente é normalizado (`portalUploadFilename`): só o último segmento do caminho, sem caracteres de controle, até 200 caracteres, e a **última** extensão digitada é trocada pela do tipo verificado (`x.js` numa chave `.txt` vira `x.txt`; `Nota fiscal.pdf.js` vira `Nota fiscal.pdf.txt`). Se o limite de armazenamento (trial) for atingido, o cliente recebe uma mensagem neutra ("O escritório não pode receber arquivos no momento...", sem falar de plano) e os membros com `customers.portal_share` recebem uma notificação (tipo genérico `system_announcement`, uma por solicitação, membro e dia); os objetos ficam `pending` e expiram pela regra de lifecycle.
- **Limites e tipos**: até 50 MB por arquivo e 20 arquivos por envio. Tipos: PDF, JPG, PNG, DOC, DOCX, XLS, XLSX, CSV, TXT, XML (`upload-content-check.ts`). No Windows o navegador costuma informar CSV como `application/vnd.ms-excel`; por isso o portal deriva o mime da **extensão** do arquivo (`apps/portal/src/lib/format.ts`) e não do `file.type`. O submit aceita texto em Latin-1 para CSV/TXT/XML.
- **Chaves e tags no S3**: toda chave fica em `portal-uploads/<orgId>/<requestId>/...` e o `PUT` assina `Content-Type` e `x-amz-tagging: portal-upload=pending`. Quando o submit aceita os arquivos, ele troca a tag para `portal-upload=committed`. Os documentos **mantêm** essa chave, então o prefixo sozinho não distingue lixo de documento do cliente.
- **Lifecycle**: a regra `expire-pending-portal-uploads` (`terraform/modules/s3/main.tf`) expira **apenas** objetos com prefixo `portal-uploads/` **e** tag `portal-upload=pending` após 1 dia (uploads nunca enviados). **Nunca** troque por regra só de prefixo: apagaria documentos já aceitos. Se o bucket não for gerenciado pelo Terraform, crie a regra com o mesmo filtro (prefixo + tag) à mão.

### Checklist de deploy da fase 2

1. **Migrations** da fase 2 (modelos de pastas, solicitações, autoria por cliente nos documentos) antes da API.
2. **CORS do bucket**: `PUT` a partir de `https://*.portal.<marca>.com.br` com os headers `Content-Type` e `x-amz-tagging`. No Terraform, preencha `portal_cors_allowed_origins` em `environments/{hml,prd}/terraform.tfvars` (regra própria, `PUT` apenas; vazio = sem regra). Sem isso o envio falha no navegador com erro de CORS. Essa regra **não** substitui a da fase 1: a origem do portal continua precisando de `GET`/`HEAD` via `cors_allowed_origins` (passo 6 do checklist de produção acima), senão o visualizador quebra.
3. **IAM da task da API** (`modules/iam-ecs`, `api_s3_access`): a política precisa de `s3:PutObject`, `s3:PutObjectTagging`, `s3:GetObject` e `s3:DeleteObject` em `<bucket>/*` (cobre `portal-uploads/*`). `s3:PutObjectTagging` foi adicionado nesta fase; sem ele a URL pré-assinada (que assina a tag) é recusada com 403 e o submit não consegue marcar `committed`. A credencial que assina a URL é a da task da API.
4. **Lifecycle**: aplique o Terraform do bucket (regra `expire-pending-portal-uploads` acima) e confira no console S3 que o filtro mostra prefixo **e** tag.
5. **Rolling deploy**: enquanto tasks antigas e novas da API convivem, uma task antiga pode consumir o evento `document.created` de um envio do portal (documento com `createdByUserId` nulo), falhar e reprocessar até cair na dead-letter. Faça o deploy num horário em que não se esperam envios de clientes, ou aceite essas tentativas (o documento em si já foi gravado; só o processamento assíncrono daquele evento é afetado).
6. **Teste de fumaça**: criar uma solicitação, enviar um PDF pelo portal (confere CORS + IAM + tag), aceitar no escritório, e verificar no S3 que o objeto ficou com `portal-upload=committed`.

## Fase 3: assinatura no portal

Spec: `docs/superpowers/specs/2026-12-09-client-portal-design.md` (seção Fase 3). Plano: `docs/superpowers/plans/2026-12-10-client-portal-phase-3.md`.

### Lado do escritório

- **Signatário "Cliente"**: ao adicionar signatários, o escritório pode escolher um cliente ativo da organização (`SignerDto.customerId`). Quando o cliente tem conta ativa e o portal está ligado, o signatário aparece com o selo "Assina pelo portal". Com conta ativa, o e-mail do signatário é o da conta do portal (preenchido e somente leitura, "E-mail da conta do portal do cliente"); sem conta ativa, o e-mail é editável.
- **E-mails** (convite, lembrete, próximo na sequência, documento assinado pronto): `resolveSignerLink` (`document-signer/services/signer-link.ts`) aponta para `/assinaturas` ou `/documentos` do portal quando a conta do cliente está ativa **no momento do envio** e o e-mail do signatário é o e-mail da conta (comparação sem diferenciar maiúsculas e ignorando espaços nas pontas); caso contrário usa os links com token (um e-mail diferente só alcança o titular da conta pelo portal, então recebe o link público). Se `PORTAL_BASE_DOMAIN` não estiver definida, cai nos links com token e registra um aviso no log.

### Núcleo de assinatura compartilhado

`SignatureCoreService` (`document-signer/services/signature-core.service.ts`) concentra ordem de assinatura, expiração (reverificada depois do lock da solicitação) e a publicação de `document.signed` para **todas** as entradas (interna, externa e portal). Mudança de comportamento para signatários externos: assinar fora da vez ou com a solicitação expirada agora é recusado, e o próximo signatário é convidado depois de uma assinatura externa.

### Fluxo no portal

- **Listar, ver e recusar**: `GET /portal/signatures`, `GET .../:signerId`, `GET .../:signerId/file`, `POST .../:signerId/decline`. Uma única regra de visibilidade: o signatário pertence ao cliente e à organização da sessão, não recusou, a solicitação não está cancelada nem com status EXPIRED e o documento não está na lixeira; senão, 404. Uma solicitação que já passou de `expiresAt` mas ainda não foi marcada como EXPIRED continua visível, porém não pode ser assinada (`canSignNow` falso; assinar retorna 400 "Esta solicitação de assinatura expirou").
- **Biometria**: o portal inicia uma verificação vinculada ao signatário (`POST .../:signerId/biometric`). O QR code é gerado pela API (`QRCodeGeneratorService`) e exibido no desktop; em celulares é um link na mesma aba. A captura acontece na página do app web `/biometric-verification/:token`. O portal consulta `GET .../:signerId/biometric` e anexa uma única vez a verificação COMPLETED com match.
- **Imagem da assinatura**: digitada ou desenhada (`POST .../:signerId/signature-image`).
- **Assinar** (`POST .../:signerId/sign`): o CPF informado deve ser igual ao CPF do cliente ou, para clientes CNPJ, ao CPF do representante cadastrado na conta. Evidência: "<representante> em nome de <empresa>" (sem nome do representante: "Em nome de <empresa>"). Método `SignatureAuthMethod.PORTAL_SESSION` ("Sessão do portal do cliente") com `accountId`, `customerId`, `accountEmail` e `accountName` (nome do representante ou do cliente) em `signatures.metadata`, IP e user agent. Cliente sem CPF no cadastro (cliente CPF sem `customers.document`, ou cliente CNPJ sem `representative_cpf` na conta) recebe 400 "Seu cadastro não tem CPF. Fale com o escritório para atualizar.". O e-mail do signatário diferente do da conta não impede a assinatura (o signatário é vinculado pelo cliente).
- **Manifesto**: assinaturas `PORTAL_SESSION` ganham a linha "Conta do portal: <e-mail da conta>" logo abaixo de "Email:" (que é o e-mail digitado pelo escritório). A validação pública (`/validate`) continua mostrando só nome, data e método de cada assinatura, sem e-mails.
- **Throttle**: 10 por minuto em início de biometria, imagem da assinatura e assinar.

### Cópia assinada

No evento `signed-document.generated`, cada signatário cliente com status SIGNED tem seu vínculo em `customer_documents` criado/atualizado como visível, fixado na versão da solicitação, com `portal_signed_version_id`. É idempotente; falhas são relançadas para retry/DLQ. "Atualizar no portal", recompartilhar e descompartilhar limpam o campo. O portal serve o arquivo assinado e mostra o selo "Assinado"; "Baixar assinado" só aparece com `signedCopyAvailable`. Em Assinaturas, depois que a solicitação é concluída, `GET /portal/signatures/:signerId/file` só serve o arquivo enquanto o documento estiver compartilhado com o cliente (`customer_documents.visible_in_portal`); descompartilhado (ou nunca compartilhado), o arquivo responde 404 "Assinatura não encontrada" e `signedCopyAvailable` é falso, mas o item continua listado. Enquanto pendente, o original é servido como antes. Cada compartilhamento automático da cópia assinada gera um registro de auditoria (SHARE no cliente, ator sistema, com `documentId`, `signatureRequestId` e `signedVersionId`).

### Checklist de deploy da fase 3

1. **Migration** `20261213100000-portal-signing` antes da API. O valor do enum `portal_session` é adicionado fora de transação e **não pode ser removido** no rollback.
2. **`FRONTEND_URL`** da API deve apontar para o app web (a página `/biometric-verification/:token` fica lá).
3. `PORTAL_BASE_DOMAIN` definida na API, senão os e-mails usam links com token.

### Lacunas conhecidas

- Pedir/verificar código de assinatura e iniciar a biometria não checam a vez nem a expiração; a recusa acontece no momento de assinar.
- As rotas públicas por token (ver informações, pedir/verificar código, biometria, recusar) aceitam o token de um signatário interno (membro da organização), se ele tiver um; só a execução da assinatura (`execute-external-signature`) exige `isExternal` e recusa.
- Se a solicitação completa mas o PDF assinado nunca é gerado, o portal mostra "Gerando documento assinado" até recarregar.

## Fase 4: tarefas, lembretes e Início

Spec: `docs/superpowers/specs/2026-12-09-client-portal-design.md` (seção Fase 4). Plano: `docs/superpowers/plans/2026-12-10-client-portal-phase-4.md`.

### Tarefas (lado do escritório)

- Seção **"Tarefas do cliente"** na página do cliente (permissão `customers.portal_share`): criar, editar, cancelar e concluir. Rotas em `organizations/:orgId/customers/:customerId/tasks`.
- Exige conta do portal ativa. O prazo deve ser hoje ou depois (dia de São Paulo).
- Anexar documento: precisa ser um documento do próprio cliente; ele é compartilhado no portal (se já estava compartilhado, a versão fixada é mantida).
- Criar uma tarefa envia o e-mail "nova tarefa" ao cliente.
- Editar, concluir e cancelar uma tarefa também exigem o portal ligado para o cliente.
- Mudar o prazo de uma tarefa reinicia os lembretes: os de 3 dias, 1 dia e do dia voltam a ser enviados para a nova data.
- Lembretes e o e-mail de nova tarefa só chegam a clientes que conseguem abrir o portal: cliente ativo, portal ligado, pastas de clientes e produto Clientes ativos.

### Repetição

- Opções: não repete, mensal, trimestral, anual.
- A próxima tarefa é criada quando a atual é concluída (pelo escritório ou pelo cliente) ou pelo job diário, depois que o prazo passa.
- **Dia âncora**: o dia da primeira tarefa da série só é usado quando o dia do prazo atual é o último dia do seu mês. Assim 31/01 -> 28/02 -> 31/03, e datas editadas à mão são respeitadas.
- Uma única próxima tarefa é garantida: lock da linha, helper que se autoprotege (`createNextTaskIfRepeating`) e `next_task_id` único.
- Cancelar uma tarefa **encerra a série**: cancela as tarefas abertas seguintes; as concluídas não mudam.
- **Atrasada** é calculado (aberta e com prazo anterior a hoje); não há lembretes depois do dia do prazo.

### Lembretes

- Job diário `POST /scheduled-jobs/send-customer-task-reminders` (EventBridge `cron(0 11 * * ? *)` = 08:00 em São Paulo, em hml e prd no Terraform).
- Tipos: 3 dias antes, 1 dia antes e no dia do prazo. Só vão para clientes com conta ativa em organização com o portal ligado e ativa.
- Deduplicação por unique (tarefa, tipo). Envio que falha não é registrado e é tentado de novo na próxima execução.
- O job também avança tarefas repetidas atrasadas, **inclusive** de organizações inativas ou com o portal desligado (limitado, mantém a série íntegra; decisão consciente).

### No portal

- **Início** (`/inicio`; `/` redireciona para lá): pendências (todas as tarefas abertas, solicitações pendentes, assinaturas aguardando o cliente) e documentos recentes.
- Página **Tarefas**. Navegação do cabeçalho: Início, Documentos, Tarefas, Solicitações, Assinaturas. O selo de Tarefas conta as atrasadas ou com prazo em até 3 dias.
- Quando o cliente conclui, os membros com `customers.portal_share` recebem a notificação `TASK_COMPLETED`, com link para a página do cliente.

### Checklist de deploy da fase 4

1. **Migration** `20261214100000-customer-tasks` antes da API.
2. **Terraform** (hml e prd): aplicar para criar o novo agendamento do EventBridge. `CRON_SECRET_KEY` já é compartilhada.

### Desenvolvimento local

A imagem e o volume do portal construídos antes de `@sentry/nextjs` ser adicionado quebram ao iniciar até serem reconstruídos: rode `docker compose up -d --build` e depois `docker compose up -d -V --force-recreate` (recria também os volumes anônimos).
