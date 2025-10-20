# Quick Start - Dockerfile de Produção

## 🚀 Início Rápido

### Opção 1: Docker Compose (Recomendado)

**1. Executar stack completo (API + Web + DB + MinIO):**

```bash
docker-compose --profile full-stack up --build
```

**2. Executar apenas API:**

```bash
docker-compose --profile api up --build
```

**3. Executar apenas Web:**

```bash
docker-compose --profile web up --build
```

**4. Executar migrations (primeira vez):**

```bash
docker-compose up run-migrations.docera.local
```

### Opção 2: Script Helper

**Build da API:**

```bash
./dockerfiles/build.sh build-api
```

**Build do Web:**

```bash
# Configure as variáveis de ambiente antes
export NEXT_PUBLIC_API_URL="http://localhost:3030"
export NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."

./dockerfiles/build.sh build-web
```

**Build de tudo:**

```bash
export NEXT_PUBLIC_API_URL="http://localhost:3030"
export NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."

./dockerfiles/build.sh build-all
```

**Rodar API:**

```bash
export DATABASE_URL="postgresql://admin:admin@localhost:5432/shope_development"
./dockerfiles/build.sh run-api
```

**Rodar Web:**

```bash
./dockerfiles/build.sh run-web
```

### Opção 3: Docker Build Manual

**Build da API:**

```bash
docker build \
  -f dockerfiles/production.Dockerfile \
  -t shopee-api:latest \
  --target api-runner \
  .
```

**Build do Web:**

```bash
docker build \
  -f dockerfiles/production.Dockerfile \
  -t shopee-web:latest \
  --target web-runner \
  --build-arg NEXT_PUBLIC_API_URL="http://localhost:3030" \
  --build-arg NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..." \
  .
```

**Build das Migrations:**

```bash
docker build \
  -f dockerfiles/production.Dockerfile \
  -t shopee-api-migrations:latest \
  --target api-migrations \
  .
```

## 📋 Checklist Pré-Deployment

- [ ] Configurar variáveis de ambiente no `.env` ou secrets do Kubernetes
- [ ] Build das imagens com as variáveis corretas
- [ ] Executar migrations antes do deploy
- [ ] Verificar se PostgreSQL está acessível
- [ ] Verificar se MinIO/S3 está configurado
- [ ] Configurar health checks no load balancer
- [ ] Configurar volumes para `/tmp` se necessário (opcional)

## 🔑 Variáveis de Ambiente Críticas

### API

```bash
DATABASE_URL=postgresql://user:pass@host:5432/dbname
MINIO_ENDPOINT=minio.example.com
MINIO_ACCESS_KEY=your_access_key
MINIO_SECRET_KEY=your_secret_key
STRIPE_SECRET_KEY=sk_live_...
JWT_SECRET=your_jwt_secret
NODE_ENV=production
```

### Web (Build Args)

```bash
NEXT_PUBLIC_API_URL=https://api.example.com
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
```

## 🐛 Debug

**Ver logs do container:**

```bash
docker-compose logs -f api.docera.local
docker-compose logs -f web.docera.local
```

**Acessar shell do container:**

```bash
docker exec -it api.docera.local sh
docker exec -it web.docera.local sh
```

**Verificar build de um stage específico:**

```bash
docker build \
  -f dockerfiles/production.Dockerfile \
  --target api-deps \
  -t debug .

docker run -it --rm debug sh
```

## 📦 Tamanho das Imagens

Para verificar o tamanho das imagens:

```bash
docker images | grep shopee
```

Tamanhos esperados (aproximados):

- **shopee-api**: ~500-700MB (inclui Tesseract + Sharp)
- **shopee-web**: ~300-400MB (Next.js + dependências)
- **shopee-api-migrations**: ~400-500MB

## 🔄 CI/CD

### GitHub Actions (exemplo)

```yaml
- name: Build API
  run: |
    docker build \
      -f dockerfiles/production.Dockerfile \
      -t ghcr.io/org/shopee-api:${{ github.sha }} \
      --target api-runner \
      .

- name: Build Web
  run: |
    docker build \
      -f dockerfiles/production.Dockerfile \
      -t ghcr.io/org/shopee-web:${{ github.sha }} \
      --target web-runner \
      --build-arg NEXT_PUBLIC_API_URL=${{ secrets.NEXT_PUBLIC_API_URL }} \
      --build-arg NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=${{ secrets.STRIPE_PK }} \
      .
```

## 🎯 Deploy em Produção

### Kubernetes (exemplo)

```yaml
# Deployment API
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shopee-api
spec:
  template:
    spec:
      containers:
        - name: api
          image: shopee-api:latest
          ports:
            - containerPort: 3000
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: shopee-secrets
                  key: database-url

---
# Deployment Web
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shopee-web
spec:
  template:
    spec:
      containers:
        - name: web
          image: shopee-web:latest
          ports:
            - containerPort: 3000
          livenessProbe:
            httpGet:
              path: /
              port: 3000
```

### Docker Swarm (exemplo)

```yaml
version: "3.8"
services:
  api:
    image: shopee-api:latest
    deploy:
      replicas: 3
      restart_policy:
        condition: on-failure
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
    secrets:
      - database_url
      - stripe_key
    environment:
      - NODE_ENV=production

  web:
    image: shopee-web:latest
    deploy:
      replicas: 2
      restart_policy:
        condition: on-failure
    environment:
      - PORT=3000
```

## 📚 Mais Informações

- [README.md](./README.md) - Documentação completa
- [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) - Solução de problemas
- [build.sh](./build.sh) - Script helper
