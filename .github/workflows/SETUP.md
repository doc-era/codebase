# Setup Guide - CI/CD Pipeline

Guia passo a passo para configurar o pipeline CI/CD do zero.

## 📋 Pré-requisitos

- [x] Conta AWS com permissões de admin
- [x] AWS CLI instalado e configurado
- [x] Terraform >= 1.0 instalado
- [x] Acesso admin ao repositório GitHub

## 🔧 Passo 1: Criar Bucket S3 para Terraform State

```bash
# Criar bucket
aws s3 mb s3://docera.terraform.bucket --region us-east-1

# Habilitar versionamento
aws s3api put-bucket-versioning \
  --bucket docera.terraform.bucket \
  --versioning-configuration Status=Enabled

# Habilitar encryption
aws s3api put-bucket-encryption \
  --bucket docera.terraform.bucket \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      }
    }]
  }'

# Bloquear acesso público
aws s3api put-public-access-block \
  --bucket docera.terraform.bucket \
  --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
```

## 🏗️ Passo 2: Configurar Terraform (Homologação)

```bash
cd terraform/environments/hml

# Copiar exemplo de configuração
cp terraform.tfvars.example terraform.tfvars

# Editar com seus valores
vim terraform.tfvars
```

**Edite os seguintes valores em `terraform.tfvars`:**

```hcl
github_organization = "seu-usuario-ou-org"  # CHANGE THIS
github_repository   = "nome-do-repo"        # CHANGE THIS
```

## 🚀 Passo 3: Aplicar Terraform

```bash
cd terraform/environments/hml

# Inicializar
terraform init

# Ver o plano
terraform plan

# Aplicar (confirme com 'yes')
terraform apply

# ⚠️ IMPORTANTE: Copie o output github_actions_role_arn
```

Você verá algo como:

```
Outputs:

github_actions_role_arn = "arn:aws:iam::123456789012:role/docera-hml-github-actions"
api_repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-api"
web_repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-web"
migrations_repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-api-migrations"
```

## 🔐 Passo 4: Configurar GitHub Secrets

Acesse: **GitHub Repository → Settings → Secrets and variables → Actions → New repository secret**

### Secret 1: AWS_OIDC_ROLE_ARN

- Name: `AWS_OIDC_ROLE_ARN`
- Value: (copie do output do Terraform: `github_actions_role_arn`)

### Secret 2-3: Homologação Next.js

- Name: `HML_NEXT_PUBLIC_API_URL`
- Value: URL da API de homologação (ex: `https://api-hml.docera.com`)

- Name: `HML_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- Value: Chave pública do Stripe para homologação (ex: `pk_test_...`)

### Secret 4-5: Produção Next.js

- Name: `PRD_NEXT_PUBLIC_API_URL`
- Value: URL da API de produção (ex: `https://api.docera.com`)

- Name: `PRD_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- Value: Chave pública do Stripe para produção (ex: `pk_live_...`)

**Total de secrets configurados: 5**

## ✅ Passo 5: Testar Pipeline

### Teste 1: Build de Validação (Branch)

```bash
# Criar branch de teste
git checkout -b test/pipeline
git push origin test/pipeline
```

**Esperado:**

- ✅ Pipeline executa
- ✅ Builds são criados
- ❌ Não faz push para ECR

### Teste 2: Deploy para Homologação

```bash
# Voltar para main
git checkout main
git pull origin main

# Criar tag de homologação
git tag hml-v0.1.0 -m "Teste inicial do pipeline"
git push origin hml-v0.1.0
```

**Esperado:**

- ✅ Pipeline executa
- ✅ Builds são criados
- ✅ **Push para ECR com tag hml-v0.1.0**
- ✅ Usa secrets HML*NEXT_PUBLIC*\*

### Teste 3: Verificar Imagens no ECR

```bash
# Listar imagens da API
aws ecr list-images \
  --repository-name docera-api \
  --region us-east-1

# Listar imagens do Web
aws ecr list-images \
  --repository-name docera-web \
  --region us-east-1

# Listar imagens das Migrations
aws ecr list-images \
  --repository-name docera-api-migrations \
  --region us-east-1
```

**Esperado:** Você deve ver as imagens com tag `hml-v0.1.0`

## 🎉 Sucesso!

Se todos os testes passaram, seu pipeline está funcionando! 🚀

## 📝 Próximos Passos

1. **Criar Environment Produção** (opcional agora)

   ```bash
   cd terraform/environments
   cp -r hml prd
   cd prd
   # Editar main.tf (backend key: "prd/terraform.tfstate")
   # Editar terraform.tfvars (environment: "prd", create_oidc_provider: false)
   terraform init
   terraform apply
   ```

2. **Configurar Deploy Automático**
   - Integrar com Kubernetes/ECS
   - Configurar Helm charts
   - Setup de monitoring

3. **Melhorar Pipeline**
   - Adicionar testes automatizados
   - Scan de vulnerabilidades
   - Notificações Slack

## 🔍 Troubleshooting

### Erro: "role cannot be assumed"

**Causa:** ARN da role incorreto ou não configurado

**Solução:**

1. Execute `cd terraform/environments/hml && terraform output github_actions_role_arn`
2. Copie o valor exato
3. Atualize o secret `AWS_OIDC_ROLE_ARN` no GitHub

### Erro: "repository does not exist"

**Causa:** Terraform não foi aplicado ou repositórios não foram criados

**Solução:**

1. Execute `cd terraform/environments/hml && terraform apply`
2. Verifique no console AWS se os repositórios foram criados

### Erro: "NEXT*PUBLIC*\* is undefined"

**Causa:** Secrets não configurados ou nome incorreto

**Solução:**

1. Para tags `hml-*`: configure `HML_NEXT_PUBLIC_API_URL` e `HML_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
2. Para tags `prd-*` ou `main`: configure `PRD_NEXT_PUBLIC_API_URL` e `PRD_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

### Erro: "Backend initialization failed"

**Causa:** Bucket S3 não existe

**Solução:**

1. Crie o bucket conforme Passo 1
2. Execute `terraform init` novamente

## 📚 Documentação Adicional

- [Pipeline Documentation](./README.md)
- [Terraform Infrastructure](../../terraform/README.md)
- [Dockerfile Documentation](../../dockerfiles/production.Dockerfile)

## 💬 Suporte

Se encontrar problemas:

1. Verifique logs do GitHub Actions
2. Verifique CloudTrail da AWS para erros de permissão
3. Consulte a documentação em `.github/workflows/README.md`
