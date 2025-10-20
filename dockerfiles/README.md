# Production Dockerfile Guide

Este diretório contém o Dockerfile de produção multi-stage para a aplicação.

## Estrutura dos Stages

O Dockerfile possui stages separados para API e Web:

### API Stages (7 stages)

1. **base** - Imagem Node.js Alpine limpa (compartilhada)
2. **api-base** - Base + dependências do sistema para API (Tesseract, Sharp, etc.)
3. **api-deps** - Instalação de todas as dependências npm (dev + prod)
4. **api-builder** - Compilação do código TypeScript
5. **api-migrations** - Stage separado para executar migrations
6. **api-prod-deps** - Prune das devDependencies (mantém só produção)
7. **api-runner** - Imagem final de produção otimizada

### Web Stages (4 stages)

1. **base** - Imagem Node.js Alpine limpa (reutilizada)
2. **web-deps** - Instalação de todas as dependências npm (dev + prod)
3. **web-builder** - Build do Next.js
4. **web-prod-deps** - Prune das devDependencies
5. **web-runner** - Imagem final de produção com Next.js

## Como Usar

### Build das Imagens de Produção

**Build da API:**

```bash
docker build -f dockerfiles/production.Dockerfile -t shopee-api:latest --target api-runner .
```

**Build do Web:**

```bash
docker build -f dockerfiles/production.Dockerfile -t shopee-web:latest \
  --target web-runner \
  --build-arg NEXT_PUBLIC_API_URL="http://localhost:3030" \
  --build-arg NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..." \
  .
```

> **⚠️ Importante:** O Next.js precisa das variáveis `NEXT_PUBLIC_*` durante o **build time**, pois elas são embutidas no código JavaScript do cliente.

**Build do Stage de Migrations:**

```bash
docker build -f dockerfiles/production.Dockerfile --target api-migrations -t shopee-api-migrations:latest .
```

### Executar as Aplicações

**Executar API:**

```bash
docker run -p 3030:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e MINIO_ENDPOINT="..." \
  -e STRIPE_SECRET_KEY="..." \
  shopee-api:latest
```

**Executar Web:**

```bash
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_API_URL="http://api:3030" \
  shopee-web:latest
```

### Executar Migrations

Antes de iniciar a aplicação, execute as migrations:

```bash
docker run --rm \
  -e DATABASE_URL="postgresql://..." \
  shopee-api-migrations:latest
```

### Usando Docker Compose

**Executar stack completo (API + Web + DB + MinIO):**

```bash
docker-compose --profile full-stack up
```

**Executar apenas API:**

```bash
docker-compose --profile api up
```

**Executar apenas Web:**

```bash
docker-compose --profile web up
```

**Executar migrations:**

```bash
docker-compose up run-migrations.docera.local
```

### Usando o Script Helper

O script `build.sh` facilita o build das imagens:

**Build da API:**

```bash
./dockerfiles/build.sh build-api
```

**Build do Web (com variáveis de ambiente):**

```bash
NEXT_PUBLIC_API_URL="http://localhost:3030" \
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..." \
./dockerfiles/build.sh build-web
```

**Build de tudo:**

```bash
NEXT_PUBLIC_API_URL="http://localhost:3030" \
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..." \
./dockerfiles/build.sh build-all
```

**Ver todas as opções:**

```bash
./dockerfiles/build.sh help
```

## Dependências do Sistema

A imagem inclui as seguintes dependências do sistema:

- **Tesseract OCR** - Para processamento OCR de documentos
  - `tesseract-ocr`
  - `tesseract-ocr-data-por` (suporte ao português)
- **Sharp** - Para processamento de imagens
  - `vips-dev`
  - Ferramentas de build (gcc, g++, make, python3)
- **Ferramentas** - bash, curl

## Diretório /tmp

O código utiliza `os.tmpdir()` para armazenar arquivos temporários durante o processamento OCR. No Alpine Linux, `/tmp` já possui as permissões corretas (1777) configuradas no Dockerfile.

## Variáveis de Ambiente Necessárias

### API (Runtime)

- `DATABASE_URL` - String de conexão PostgreSQL
- `MINIO_ENDPOINT` - Endpoint do MinIO/S3
- `MINIO_ACCESS_KEY` - Chave de acesso MinIO
- `MINIO_SECRET_KEY` - Secret key MinIO
- `STRIPE_SECRET_KEY` - Chave secreta do Stripe
- `JWT_SECRET` - Secret para JWT
- `NODE_ENV=production`

### Web (Build Time - obrigatórias)

Essas variáveis devem ser passadas como **build args** durante o build:

- `NEXT_PUBLIC_API_URL` - URL da API (ex: `http://localhost:3030`)
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` - Chave pública do Stripe

### Web (Runtime - opcionais)

- `PORT` - Porta do servidor (padrão: 3000)
- `NODE_ENV` - Ambiente (padrão: production)

## Otimizações

- ✅ Multi-stage build reduz tamanho final da imagem
- ✅ Apenas dependências de produção na imagem final
- ✅ Usuário não-root (node) para segurança
- ✅ Layers de cache otimizadas (package.json antes do código)
- ✅ .dockerignore completo para build rápido

## Próximos Passos

No futuro, este Dockerfile será estendido para também suportar o build do app Web (`apps/web`), reutilizando o stage `base`.
