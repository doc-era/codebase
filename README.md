# Doc Era - Sistema de Gestão Documental

Sistema multi-tenant completo de gestão empresarial com foco em documentos, colaboração e controle de acesso granular.

## 📚 Documentação

- **[Visão Geral do Sistema](./documentation/SYSTEM_OVERVIEW.md)**: Descrição completa de todas as funcionalidades e casos de uso
- **[Roadmap](./documentation/ROADMAP.md)**: Planejamento e status de desenvolvimento das features
- **[Documentação Técnica](./documentation/)**: Guias técnicos e de referência
  - [Use Cases Guide](./documentation/api/useCases.md): Como implementar Use Cases no backend
  - [Frontend Guide](./documentation/frontend/components-and-structure.md): Como desenvolver componentes e estrutura frontend
  - [Stripe Setup](./documentation/STRIPE_SETUP.md): Como configurar Stripe (produtos, preços, meters, webhooks) local e em produção
- **[Claude Context](./CLAUDE.md)**: Regras e contexto para assistentes de IA

## 🚀 Início Rápido

### Pré-requisitos

- Node.js 22
- pnpm 9
- PostgreSQL 14+
- RabbitMQ
- Redis

### Instalação

```bash
# Instalar dependências
pnpm install

# Setup do banco de dados
cd apps/api
cp .env.example .env
# Configure as variáveis de ambiente
pnpm db:migrate

# Iniciar em desenvolvimento
pnpm dev
```

### HTTPS local

O frontend e a API rodam em HTTPS localmente, usando certificados confiáveis gerados com [mkcert](https://github.com/FiloSottile/mkcert). Rode uma vez por máquina:

```bash
pnpm setup:https
# ou: ./scripts/setup-local-https.sh  (use --force para regenerar)
```

O script instala o mkcert (via Homebrew, no macOS) se necessário, adiciona a CA local ao trust store do sistema e gera `apps/api/certificates/private-key.pem` e `public-certificate.pem`. Esses arquivos são locais e **não** vão para o git (`*.pem` no `.gitignore`).

**Com Docker** (`docker compose up -d --build`):

- Frontend: https://localhost:3000 (servido pelo proxy Caddy `https-proxy.docera.local`, configurado em `dockerfiles/Caddyfile.local`)
- API: https://localhost:3030 (HTTPS nativo do NestJS com `ENABLE_HTTPS=true`). Roda em modo watch (`nest start --watch`) sobre o código montado, então edições em `apps/api/src` recarregam a API sem rebuild. Mudanças nos catálogos de `packages/i18n` valem no próximo reload (ou `docker compose restart api.docera.local`). Depois de mudar dependências, recrie com `docker compose up -d --build -V api.docera.local`.

**Sem Docker** (`pnpm dev`):

- API: em `apps/api/.env`, defina `ENABLE_HTTPS=true` e `FRONTEND_URL=https://localhost:3000`. Inicie a API a partir de `apps/api`, pois o caminho dos certificados é relativo (`./certificates`).
- Frontend: use `pnpm dev:https` em `apps/web` e defina `NEXT_PUBLIC_API_URL=https://localhost:3030`.

**Acesso pelo celular** (ex.: validação de identidade, que usa a câmera):

O script também inclui no certificado o IP da máquina na rede (ex.: `192.168.0.10`) e grava `DEV_HOST` no `.env` (veja `.env.example`). Com isso, a URL da API, os QR codes e os links de email usam esse endereço. Depois de rodar o script, aplique com `docker compose up -d` e:

1. Conecte o celular no mesmo Wi-Fi.
2. Instale e confie na CA do mkcert no celular, uma vez por aparelho. O script mostra o caminho do `rootCA.pem` e os passos para iPhone e Android.
3. Abra `https://<DEV_HOST>:3000` no celular, ou escaneie o QR code da validação.

Se o roteador trocar o IP da máquina, rode o script de novo e depois `docker compose up -d`. Reservar um IP fixo para a máquina no roteador evita isso. Nomes `.local` (`--host meu-mac.local`) só funcionam em redes que permitem mDNS. Muitas redes mesh bloqueiam.

Para usar só nesta máquina, rode `./scripts/setup-local-https.sh --localhost`. Para testar a comparação facial (AWS Rekognition) localmente, coloque chaves AWS reais em `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` no `.env`.

### Portal do cliente (local)

O portal do cliente (`apps/portal`) é um app Next.js separado. Cada organização tem o seu endereço: `https://<slug>.portal.localhost:3002` (os nomes `*.localhost` resolvem para `127.0.0.1` nos navegadores, sem editar `/etc/hosts`).

1. Gere o certificado com os nomes do portal (uma vez, e de novo se você já tinha rodado o script antes): `./scripts/setup-local-https.sh --force`. O certificado passa a cobrir `portal.localhost` e `*.portal.localhost`, e o script copia a CA do mkcert para `apps/api/certificates/rootCA.pem` (arquivo local, ignorado pelo git), que o container do portal usa para confiar na API.
2. Suba tudo: `docker compose up -d --build`. O portal sobe em `portal.docera.local` (Next em modo dev, com hot reload) e o Caddy (`https-proxy.docera.local`) o expõe na porta 3002. A API já recebe `PORTAL_BASE_DOMAIN=portal.localhost` e `PORTAL_URL_TEMPLATE=https://{slug}.{domain}:3002`, então os links dos emails apontam para o portal local.
3. No app (https://localhost:3000), em uma organização, ative o produto **Clientes**, as **pastas de clientes** e o **portal do cliente** (defina o slug, ex.: `acme`).
4. Cadastre um cliente com CPF/CNPJ e e-mail e envie o convite de acesso ao portal.
5. Abra o MailHog (http://localhost:8025), copie o link `https://acme.portal.localhost:3002/ativar?token=...`, crie a senha e depois entre com o CPF/CNPJ (com ou sem formatação).

Um slug inexistente ou com o portal desativado mostra a tela "Portal não encontrado". O navegador só fala com o próprio portal: as chamadas passam por `/api/*`, que o servidor do portal repassa para `API_INTERNAL_URL` + `/portal/*`, e os cookies de sessão (`de_portal_at`, `de_portal_csrf`) ficam presos ao host do slug (sem atributo `Domain`).

Sem Docker: `pnpm --filter portal dev` (porta 3002) com `PORTAL_BASE_DOMAIN=localhost` e `API_INTERNAL_URL` apontando para a API (veja `apps/portal/.env.example`).

## 🏗️ Estrutura do Projeto

Este é um monorepo Turborepo que contém:

### Apps

- **`api`**: Backend NestJS com PostgreSQL, Sequelize, RabbitMQ
- **`web`**: Frontend Next.js com React, Shadcn UI, React Query
- **`portal`**: Portal do cliente (Next.js), acessado por subdomínio de cada organização
- **`admin`**: Dashboard administrativo

### Packages

- **`@repo/eslint-config`**: Configurações ESLint compartilhadas
- **`@repo/typescript-config`**: Configurações TypeScript compartilhadas

Todo o projeto é 100% [TypeScript](https://www.typescriptlang.org/).

## 🛠️ Stack Tecnológica

### Backend

- **Framework**: NestJS
- **Database**: PostgreSQL com Sequelize ORM
- **Messaging**: RabbitMQ
- **Cache**: Redis
- **Storage**: AWS S3
- **Payment**: Stripe
- **OCR**: Tesseract.js

### Frontend

- **Framework**: Next.js 14+ (App Router)
- **UI**: Shadcn UI, Tailwind CSS
- **State**: React Query
- **Forms**: React Hook Form + Zod

### DevOps

- [TypeScript](https://www.typescriptlang.org/) para type safety
- [ESLint](https://eslint.org/) para code linting
- [Prettier](https://prettier.io) para code formatting
- Turborepo para monorepo management

## 📦 Scripts Principais

### Build

```bash
# Build all apps
pnpm build

# Build específico
pnpm build --filter=api
pnpm build --filter=web
```

### Development

```bash
# Iniciar todos os apps
pnpm dev

# Iniciar app específico
pnpm dev --filter=api
pnpm dev --filter=web
```

### Testing

```bash
# Rodar todos os testes
pnpm test

# Rodar testes do backend
pnpm test --filter=api

# Rodar testes em watch mode
pnpm test:watch --filter=api
```

### Database

```bash
# Rodar migrations
cd apps/api
pnpm db:migrate

# Criar nova migration
pnpm db:migration:create migration-name

# Reverter última migration
pnpm db:migrate:undo
```

## 🌟 Funcionalidades Principais

- ✅ **Gestão de Documentos**: Upload, versionamento, organização em pastas
- ✅ **Sistema de Comentários**: Threads, menções (@), Markdown, resolução
- ✅ **Busca Inteligente**: OCR, full-text search, extração de datas
- ✅ **Gestão de Organizações**: Multi-tenant, convites, membros
- ✅ **Sistema de Permissões**: Granular, por permission sets
- ✅ **Gestão de Departamentos**: Organização hierárquica
- ✅ **Produtos e Assinaturas**: Modelo flexível de pricing
- ✅ **Pagamentos**: Integração com Stripe
- ✅ **Armazenamento**: AWS S3 com tracking de uso

Veja mais detalhes no [SYSTEM_OVERVIEW.md](./documentation/SYSTEM_OVERVIEW.md)

## 🔧 Desenvolvimento

### Padrões de Código

- **Backend**: Use Cases para lógica de negócio, Controllers para endpoints
- **Frontend**: React Query para API, Shadcn UI para componentes
- **Testing**: Jest + Sequelize com factories (sem mocking)
- **Git**: Commits semânticos, PRs com descrição clara

Consulte a [documentação técnica](./documentation/) para guias detalhados.

### Estrutura de Use Cases

Cada Use Case segue o padrão:

1. Implementa `IUseCase<Params, Response>`
2. Gerencia transações adequadamente
3. Valida permissões e dados
4. Publica eventos via RabbitMQ
5. Retorna resposta formatada

Veja o [Use Cases Guide](./documentation/api/useCases.md) para detalhes completos.

## 🤝 Contribuindo

1. Leia o [SYSTEM_OVERVIEW.md](./documentation/SYSTEM_OVERVIEW.md) para entender o sistema
2. Consulte o [ROADMAP.md](./documentation/ROADMAP.md) para ver features planejadas
3. Siga os padrões da [documentação técnica](./documentation/)
4. Crie testes para suas mudanças
5. Faça PR com descrição clara

## 📄 Licença

Proprietary - Todos os direitos reservados

## 📞 Suporte

Para suporte e dúvidas:

- Documentação: [./documentation/](./documentation/)
- Issues: Use o sistema de issues do repositório

---

**Desenvolvido com ❤️ para empresas que valorizam organização, segurança e flexibilidade.**
