# Quick Commands Reference

Comandos rápidos para operações comuns do pipeline.

## 🚀 Deploy

### Homologação

```bash
git tag hml-v1.0.0
git push origin hml-v1.0.0
```

### Produção

```bash
git tag prd-v1.0.0
git push origin prd-v1.0.0
```

### Latest (via main)

```bash
git push origin main
```

## 🔍 Verificar Imagens ECR

### Listar todas as imagens

```bash
# API
aws ecr describe-images --repository-name docera-api --region us-east-1

# Web
aws ecr describe-images --repository-name docera-web --region us-east-1

# Migrations
aws ecr describe-images --repository-name docera-api-migrations --region us-east-1
```

### Listar apenas tags

```bash
aws ecr list-images --repository-name docera-api --region us-east-1 \
  --query 'imageIds[*].imageTag' --output table
```

### Ver imagem específica

```bash
aws ecr describe-images \
  --repository-name docera-api \
  --image-ids imageTag=hml-v1.0.0 \
  --region us-east-1
```

## 🗑️ Limpar Imagens Antigas

### Deletar imagem específica

```bash
aws ecr batch-delete-image \
  --repository-name docera-api \
  --image-ids imageTag=old-tag \
  --region us-east-1
```

### Deletar múltiplas imagens

```bash
aws ecr batch-delete-image \
  --repository-name docera-api \
  --image-ids imageTag=hml-v0.1.0 imageTag=hml-v0.2.0 \
  --region us-east-1
```

## 🔐 Terraform

### Aplicar mudanças

```bash
cd terraform/environments/hml
terraform plan
terraform apply
```

### Ver outputs

```bash
cd terraform/environments/hml
terraform output

# Específico
terraform output github_actions_role_arn
```

### Atualizar state

```bash
cd terraform/environments/hml
terraform refresh
```

## 🐛 Debug

### Ver logs do workflow

```bash
# Via GitHub CLI
gh run list
gh run view <run-id> --log
```

### Testar build localmente

```bash
# API
docker build -f dockerfiles/production.Dockerfile \
  --target api-runner \
  -t test-api .

# Web (com build args)
docker build -f dockerfiles/production.Dockerfile \
  --target web-runner \
  --build-arg NEXT_PUBLIC_API_URL=http://localhost:3030 \
  --build-arg NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxx \
  -t test-web .
```

### Pull imagem do ECR

```bash
# Login
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin \
  <account-id>.dkr.ecr.us-east-1.amazonaws.com

# Pull
docker pull <account-id>.dkr.ecr.us-east-1.amazonaws.com/docera-api:hml-v1.0.0
```

## 📊 Monitoring

### Ver tamanho das imagens

```bash
aws ecr describe-images \
  --repository-name docera-api \
  --region us-east-1 \
  --query 'sort_by(imageDetails,& imagePushedAt)[-5:].{Tag:imageTags[0],Size:imageSizeInBytes,Pushed:imagePushedAt}' \
  --output table
```

### Ver scan de vulnerabilidades

```bash
aws ecr describe-image-scan-findings \
  --repository-name docera-api \
  --image-id imageTag=hml-v1.0.0 \
  --region us-east-1
```

## 🔄 Rollback

### Reverter para versão anterior (exemplo)

```bash
# Re-deploy de uma tag antiga
git checkout prd-v1.0.0
git tag prd-v1.0.1 -f
git push origin prd-v1.0.1 -f

# Ou simplesmente re-push da tag existente
git push origin prd-v1.0.0 -f
```

## 🔧 Manutenção

### Re-sync Terraform state

```bash
cd terraform/environments/hml
terraform state pull > backup.tfstate
terraform state push backup.tfstate
```

### Forçar re-criação de recurso

```bash
cd terraform/environments/hml
terraform taint module.ecr.aws_ecr_repository.repositories[\"docera-api\"]
terraform apply
```

### Importar recurso existente

```bash
cd terraform/environments/hml
terraform import module.ecr.aws_ecr_repository.repositories[\"docera-api\"] docera-api
```

## 📝 Tags

### Listar todas as tags

```bash
git tag -l
```

### Deletar tag local e remota

```bash
git tag -d hml-v1.0.0
git push origin :refs/tags/hml-v1.0.0
```

### Renomear tag

```bash
git tag new-name old-name
git tag -d old-name
git push origin new-name
git push origin :old-name
```

## 🎯 Secrets do GitHub

### Ver secrets configurados (via CLI)

```bash
gh secret list
```

### Atualizar secret

```bash
gh secret set AWS_OIDC_ROLE_ARN < role-arn.txt
```

### Deletar secret

```bash
gh secret delete OLD_SECRET
```

## 📦 ECR Repository URLs

Para reference rápida após terraform apply:

```bash
# Get all repository URLs
aws ecr describe-repositories --region us-east-1 \
  --query 'repositories[?starts_with(repositoryName, `docera`)].{Name:repositoryName,URL:repositoryUri}' \
  --output table
```

## 🔗 Links Úteis

- **GitHub Actions:** https://github.com/<your-org>/<your-repo>/actions
- **AWS ECR Console:** https://console.aws.amazon.com/ecr/repositories?region=us-east-1
- **AWS IAM Roles:** https://console.aws.amazon.com/iam/home?region=us-east-1#/roles
