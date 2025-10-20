# GitHub Actions CI/CD Pipeline

## 📋 Visão Geral

Este pipeline automatiza o build e deploy das imagens Docker para o Amazon ECR usando OIDC para autenticação segura (sem credenciais hardcoded).

## ⚡ Performance

**Builds Paralelos Otimizados**: ~5-7 minutos (vs 15-20min sequencial)

- 🔵 API, 🟢 Web e 🟡 Migrations buildam simultaneamente
- Cache isolado por serviço (mode=max)
- Falhas isoladas - retry granular
- **60-70% mais rápido** que builds sequenciais

📖 **Ver detalhes**: [PERFORMANCE.md](./PERFORMANCE.md)

## 🔄 Fluxo de Trabalho

### Branches (Feature/Development)

```bash
git push origin feature/nova-funcionalidade
```

**O que acontece:**

- ✅ Build de validação da API
- ✅ Build de validação do Web
- ✅ Build de validação das Migrations
- ❌ **Não faz push para ECR**

### Tags de Homologação

```bash
git tag hml-v1.2.3
git push origin hml-v1.2.3
```

**O que acontece:**

- ✅ Build das 3 imagens
- ✅ Push para ECR com tag `hml-v1.2.3`
- ✅ Usa variáveis de ambiente `HML_NEXT_PUBLIC_*`

**Imagens criadas:**

- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-api:hml-v1.2.3`
- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-web:hml-v1.2.3`
- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-api-migrations:hml-v1.2.3`

### Tags de Produção

```bash
git tag prd-v1.2.3
git push origin prd-v1.2.3
```

**O que acontece:**

- ✅ Build das 3 imagens
- ✅ Push para ECR com tag `prd-v1.2.3`
- ✅ Usa variáveis de ambiente `PRD_NEXT_PUBLIC_*`

**Imagens criadas:**

- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-api:prd-v1.2.3`
- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-web:prd-v1.2.3`
- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-api-migrations:prd-v1.2.3`

### Push na Main

```bash
git push origin main
```

**O que acontece:**

- ✅ Build das 3 imagens
- ✅ Push para ECR com tag `latest`
- ✅ Usa variáveis de ambiente `PRD_NEXT_PUBLIC_*`

**Imagens criadas:**

- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-api:latest`
- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-web:latest`
- `<account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-api-migrations:latest`

## 🔐 Secrets Necessários

Configure os seguintes secrets no GitHub (Settings → Secrets and variables → Actions):

### AWS OIDC (obrigatório)

```
AWS_OIDC_ROLE_ARN
```

Valor: ARN da role IAM criada pelo Terraform (output: `github_actions_role_arn`)

### Homologação (obrigatórios para tags hml-\*)

```
HML_NEXT_PUBLIC_API_URL
HML_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
```

### Produção (obrigatórios para tags prd-\* e main)

```
PRD_NEXT_PUBLIC_API_URL
PRD_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
```

## 📝 Convenção de Tags

- **Homologação**: `hml-v1.2.3`, `hml-hotfix-123`, `hml-feature-xyz`
- **Produção**: `prd-v1.2.3`, `v1.2.3`, qualquer outra tag
- **Latest**: automático no push para `main`

> **⚠️ Importante:** Tags que começam com `hml-` usam secrets de homologação. Todas as outras usam produção.

## 🚀 Como Fazer Deploy

### 1. Deploy para Homologação

```bash
# Certifique-se de estar na branch correta
git checkout main
git pull origin main

# Crie a tag
git tag hml-v1.0.0 -m "Release 1.0.0 para homologação"

# Envie a tag
git push origin hml-v1.0.0
```

### 2. Deploy para Produção

```bash
# Certifique-se de estar na branch main
git checkout main
git pull origin main

# Crie a tag
git tag prd-v1.0.0 -m "Release 1.0.0 para produção"

# Envie a tag
git push origin prd-v1.0.0
```

### 3. Atualizar Latest

```bash
# Apenas faça merge/push na main
git push origin main
```

## 🏗️ Estrutura do Pipeline

```yaml
setup (sempre executado)
├─ Detecta ambiente (hml/prd)
├─ Extrai metadata (tag, should_push)
└─ Prepara variáveis de ambiente

build-validation (apenas branches)
├─ Build API
├─ Build Web
└─ Build Migrations

build-and-push (tags e main)
├─ Autentica na AWS via OIDC
├─ Login no ECR
├─ Build e Push API
├─ Build e Push Web (com build args)
├─ Build e Push Migrations
└─ Gera summary
```

## 🔍 Troubleshooting

### Build falha com "role cannot be assumed"

**Problema:** OIDC role não configurada ou ARN incorreto

**Solução:**

1. Verifique se aplicou o Terraform corretamente
2. Copie o output `github_actions_role_arn` do Terraform
3. Configure no GitHub secret `AWS_OIDC_ROLE_ARN`

### Variáveis NEXT*PUBLIC*\* undefined no Web

**Problema:** Secrets não configurados ou prefixo da tag incorreto

**Solução:**

1. Para tags `hml-*`: configure `HML_NEXT_PUBLIC_*`
2. Para outras tags: configure `PRD_NEXT_PUBLIC_*`
3. Verifique se os secrets estão corretos no GitHub

### Push para ECR negado

**Problema:** Permissões IAM insuficientes

**Solução:**

1. Verifique se a role OIDC tem permissões ECR
2. Re-aplique o módulo `github-oidc` do Terraform

### Build muito lento

**Problema:** Cache não está funcionando

**Solução:**

- O pipeline usa GitHub Actions cache automaticamente
- Builds subsequentes devem ser mais rápidos
- Verifique logs para "cache hit"

## 📊 Monitoramento

Após cada build bem-sucedido, um summary é gerado mostrando:

- Ambiente detectado
- Tag da imagem
- URLs completas das 3 imagens no ECR

Você pode ver isso em: `Actions → workflow run → Summary`

## 🔄 Lifecycle das Imagens

O ECR está configurado com lifecycle policies (via Terraform):

- Mantém as últimas **10 imagens** com prefixo `hml-`, `prd-`, ou `v`
- Mantém **1 imagem** `latest`
- Remove imagens sem tag após **7 dias**

## 📚 Links Relacionados

- [Terraform Infrastructure](../../terraform/README.md)
- [Dockerfile Documentation](../../dockerfiles/production.Dockerfile)
- [Docker Compose](../../docker-compose.yml)
