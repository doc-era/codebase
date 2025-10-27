# Doc Era - Sistema de Gestão Documental

Sistema multi-tenant completo de gestão empresarial com foco em documentos, colaboração e controle de acesso granular.

## 📚 Documentação

- **[Visão Geral do Sistema](./SYSTEM_OVERVIEW.md)**: Descrição completa de todas as funcionalidades e casos de uso
- **[Roadmap](./ROADMAP.md)**: Planejamento e status de desenvolvimento das features
- **[Documentação Técnica](./documentation/)**: Guias técnicos e de referência
  - [Use Cases Guide](./documentation/api/useCases.md): Como implementar Use Cases no backend
  - [Frontend Guide](./documentation/frontend/components-and-structure.md): Como desenvolver componentes e estrutura frontend
- **[Claude Context](./CLAUDE.md)**: Regras e contexto para assistentes de IA

## 🚀 Início Rápido

### Pré-requisitos

- Node.js 18+
- pnpm 8+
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

## 🏗️ Estrutura do Projeto

Este é um monorepo Turborepo que contém:

### Apps

- **`api`**: Backend NestJS com PostgreSQL, Sequelize, RabbitMQ
- **`web`**: Frontend Next.js com React, Shadcn UI, React Query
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

Veja mais detalhes no [SYSTEM_OVERVIEW.md](./SYSTEM_OVERVIEW.md)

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

1. Leia o [SYSTEM_OVERVIEW.md](./SYSTEM_OVERVIEW.md) para entender o sistema
2. Consulte o [ROADMAP.md](./ROADMAP.md) para ver features planejadas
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
