# Terraform Infrastructure

Este diretório contém a infraestrutura como código (IaC) para o projeto Docera.

## 📁 Estrutura

```
terraform/
├── modules/
│   ├── ecr/              # Repositórios ECR para Docker images
│   └── github-oidc/      # OIDC provider e IAM role para GitHub Actions
└── environments/
    └── hml/              # Environment de homologação
        └── prd/          # Environment de produção (futuro)
```

## 🚀 Quick Start - Homologação

### 1. Pré-requisitos

- Terraform >= 1.0
- AWS CLI configurado com credenciais de admin
- Bucket S3 `docera.terraform.bucket` criado (ou comentar backend no `main.tf`)

### 2. Configurar Variáveis

Edite `environments/hml/terraform.tfvars`:

```hcl
github_organization = "seu-org-ou-username"
github_repository   = "nome-do-repo"
create_oidc_provider = true  # false se já existe
```

### 3. Inicializar Terraform

```bash
cd terraform/environments/hml

# Primeira vez (comentar backend no main.tf se bucket não existe)
terraform init

# Se bucket existe
terraform init -backend-config="bucket=docera.terraform.bucket"
```

### 4. Planejar e Aplicar

```bash
# Ver o que será criado
terraform plan

# Criar os recursos
terraform apply

# Confirme digitando 'yes'
```

### 5. Configurar GitHub Secrets

Após `terraform apply`, copie o output:

```bash
terraform output github_actions_role_arn
```

Configure este valor no GitHub:

1. Vá para **Settings → Secrets and variables → Actions**
2. Crie secret `AWS_OIDC_ROLE_ARN`
3. Cole o ARN da role

## 📦 Recursos Criados

### Environment HML

#### ECR Repositories (3)

- `docera-api` - Imagem da API NestJS
- `docera-web` - Imagem do frontend Next.js
- `docera-api-migrations` - Imagem para migrations Sequelize

**Features:**

- Image scanning habilitado
- Lifecycle policies configuradas
- Encryption AES256

#### GitHub OIDC

- OIDC Provider (se não existir)
- IAM Role `docera-hml-github-actions`
- IAM Policy com permissões ECR

## 🔐 Autenticação

O pipeline usa **OIDC** (OpenID Connect) para autenticação na AWS, que é mais seguro que Access Keys porque:

- ✅ Sem credenciais hardcoded
- ✅ Tokens temporários
- ✅ Permissões granulares por repositório
- ✅ Auditoria via CloudTrail

## 📊 Outputs Importantes

Após `terraform apply`, você verá:

```hcl
aws_account_id          = "123456789012"
api_repository_url      = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-api"
web_repository_url      = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-web"
migrations_repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-api-migrations"
github_actions_role_arn = "arn:aws:iam::123456789012:role/docera-hml-github-actions"
```

## 🔄 Atualizar Infraestrutura

```bash
cd terraform/environments/hml

# Ver mudanças
terraform plan

# Aplicar mudanças
terraform apply
```

## 🗑️ Destruir Recursos

**⚠️ CUIDADO:** Isso remove TODOS os recursos, incluindo imagens Docker!

```bash
cd terraform/environments/hml
terraform destroy
```

## 🏗️ Criar Environment Produção

```bash
# Copiar estrutura
cp -r environments/hml environments/prd

# Editar configurações
cd environments/prd
vim terraform.tfvars

# Alterar:
# - environment = "prd"
# - backend key = "prd/terraform.tfstate"
# - create_oidc_provider = false (já existe)

# Aplicar
terraform init
terraform apply
```

## 📝 Módulos

### Módulo ECR

**Localização:** `modules/ecr/`

**Inputs:**

- `project_name` - Nome do projeto (default: "docera")
- `environment` - Ambiente (hml, prd)
- `tags` - Tags adicionais

**Outputs:**

- `repository_urls` - Map de URLs dos repositórios
- `repository_arns` - Map de ARNs dos repositórios
- `api_repository_url` - URL específica da API
- `web_repository_url` - URL específica do Web
- `migrations_repository_url` - URL específica das Migrations

### Módulo GitHub OIDC

**Localização:** `modules/github-oidc/`

**Inputs:**

- `project_name` - Nome do projeto
- `environment` - Ambiente
- `github_organization` - Org ou username do GitHub
- `github_repository` - Nome do repositório
- `ecr_repository_arns` - Lista de ARNs ECR para acesso
- `create_oidc_provider` - Criar provider (true na primeira vez)

**Outputs:**

- `role_arn` - ARN da IAM role (usar no GitHub secret)
- `role_name` - Nome da role
- `oidc_provider_arn` - ARN do OIDC provider

## 🔍 Troubleshooting

### Backend initialization failed

**Problema:** Bucket S3 não existe

**Solução:**

```bash
# Criar bucket
aws s3 mb s3://docera.terraform.bucket --region us-east-1

# Habilitar versionamento
aws s3api put-bucket-versioning \
  --bucket docera.terraform.bucket \
  --versioning-configuration Status=Enabled

# Ou comentar backend no main.tf temporariamente
```

### OIDC provider already exists

**Problema:** Provider já foi criado em outro environment

**Solução:**

```hcl
# Em terraform.tfvars
create_oidc_provider = false
```

### GitHub Actions não consegue assumir role

**Problema:** Trust policy incorreta

**Solução:**

1. Verifique `github_organization` e `github_repository` em `terraform.tfvars`
2. Re-aplique o módulo `github-oidc`
3. Verifique se o ARN está correto no GitHub secret

### Permission denied no ECR

**Problema:** IAM policy incompleta

**Solução:**
A policy do módulo `github-oidc` já inclui todas as permissões necessárias. Se ainda assim falhar:

1. Verifique CloudTrail para ver a ação negada
2. Adicione a permissão na policy se necessário

## 📚 Referências

- [Terraform AWS Provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs)
- [GitHub OIDC com AWS](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services)
- [ECR Lifecycle Policies](https://docs.aws.amazon.com/AmazonECR/latest/userguide/LifecyclePolicies.html)
