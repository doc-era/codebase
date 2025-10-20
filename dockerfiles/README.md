# Production Dockerfile Guide

Este diretório contém o Dockerfile de produção multi-stage para a aplicação.

## Estrutura dos Stages

O Dockerfile possui 7 stages:

1. **base** - Imagem Node.js Alpine limpa (reutilizável para web)
2. **api-base** - Base + dependências do sistema para API (Tesseract, Sharp, etc.)
3. **deps** - Instalação de todas as dependências npm (dev + prod)
4. **builder** - Compilação do código TypeScript
5. **migrations** - Stage separado para executar migrations
6. **prod-deps** - Prune das devDependencies (mantém só produção)
7. **runner** - Imagem final de produção otimizada

## Como Usar

### Build da Imagem de Produção

```bash
docker build -f dockerfiles/production.Dockerfile -t shopee-api:latest .
```

### Build do Stage de Migrations

```bash
docker build -f dockerfiles/production.Dockerfile --target migrations -t shopee-api-migrations:latest .
```

### Executar a Aplicação

```bash
docker run -p 3000:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e MINIO_ENDPOINT="..." \
  -e STRIPE_SECRET_KEY="..." \
  shopee-api:latest
```

### Executar Migrations

Antes de iniciar a aplicação, execute as migrations:

```bash
docker run --rm \
  -e DATABASE_URL="postgresql://..." \
  shopee-api-migrations:latest
```

Ou usando o stage runner:

```bash
docker run --rm \
  -e DATABASE_URL="postgresql://..." \
  shopee-api:latest \
  sh -c "cd apps/api && pnpm db:migrate"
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

- `DATABASE_URL` - String de conexão PostgreSQL
- `MINIO_ENDPOINT` - Endpoint do MinIO/S3
- `MINIO_ACCESS_KEY` - Chave de acesso MinIO
- `MINIO_SECRET_KEY` - Secret key MinIO
- `STRIPE_SECRET_KEY` - Chave secreta do Stripe
- `JWT_SECRET` - Secret para JWT
- `NODE_ENV=production`

## Otimizações

- ✅ Multi-stage build reduz tamanho final da imagem
- ✅ Apenas dependências de produção na imagem final
- ✅ Usuário não-root (node) para segurança
- ✅ Layers de cache otimizadas (package.json antes do código)
- ✅ .dockerignore completo para build rápido

## Próximos Passos

No futuro, este Dockerfile será estendido para também suportar o build do app Web (`apps/web`), reutilizando o stage `base`.
