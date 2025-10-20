# CI/CD Setup Checklist

Use este checklist para garantir que tudo está configurado corretamente.

## ✅ Infraestrutura AWS

- [ ] Bucket S3 `docera.terraform.bucket` criado
- [ ] Bucket S3 com versionamento habilitado
- [ ] Bucket S3 com encryption habilitada
- [ ] Bucket S3 com acesso público bloqueado

## ✅ Terraform - Homologação

- [ ] Arquivo `terraform/environments/hml/terraform.tfvars` criado
- [ ] Variável `github_organization` configurada
- [ ] Variável `github_repository` configurada
- [ ] `terraform init` executado com sucesso
- [ ] `terraform plan` sem erros
- [ ] `terraform apply` executado com sucesso
- [ ] Output `github_actions_role_arn` copiado

## ✅ Recursos AWS Criados

- [ ] ECR Repository `docera-api` existe
- [ ] ECR Repository `docera-web` existe
- [ ] ECR Repository `docera-api-migrations` existe
- [ ] IAM Role `docera-hml-github-actions` existe
- [ ] OIDC Provider para GitHub Actions existe
- [ ] IAM Policy com permissões ECR anexada à role

## ✅ GitHub Secrets

- [ ] Secret `AWS_OIDC_ROLE_ARN` configurado (obrigatório)
- [ ] Secret `HML_NEXT_PUBLIC_API_URL` configurado
- [ ] Secret `HML_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` configurado
- [ ] Secret `PRD_NEXT_PUBLIC_API_URL` configurado
- [ ] Secret `PRD_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` configurado

## ✅ Pipeline GitHub Actions

- [ ] Arquivo `.github/workflows/docker-build.yml` existe
- [ ] Push em branch de teste executou workflow
- [ ] Build de validação passou (branch)
- [ ] Tag `hml-v0.1.0` criada e pushed
- [ ] Pipeline executou para tag hml
- [ ] Imagens foram criadas no ECR
- [ ] Imagens têm a tag correta

## ✅ Verificações ECR

Execute e verifique:

```bash
# API
aws ecr describe-repositories --repository-names docera-api --region us-east-1
# ✓ Deve retornar informações do repositório

# Web
aws ecr describe-repositories --repository-names docera-web --region us-east-1
# ✓ Deve retornar informações do repositório

# Migrations
aws ecr describe-repositories --repository-names docera-api-migrations --region us-east-1
# ✓ Deve retornar informações do repositório

# Listar imagens
aws ecr list-images --repository-name docera-api --region us-east-1
# ✓ Deve mostrar pelo menos uma imagem com tag hml-v0.1.0
```

## ✅ Testes de Deploy

### Teste 1: Branch (Validação)

```bash
git checkout -b test/pipeline
git push origin test/pipeline
```

- [ ] Workflow executou
- [ ] Job `build-validation` executou
- [ ] Build da API passou
- [ ] Build do Web passou
- [ ] Build das Migrations passou
- [ ] **NÃO** fez push para ECR

### Teste 2: Tag Homologação

```bash
git tag hml-v0.1.0
git push origin hml-v0.1.0
```

- [ ] Workflow executou
- [ ] Job `build-and-push` executou
- [ ] Autenticação AWS OIDC funcionou
- [ ] Login no ECR funcionou
- [ ] Build e push da API passou
- [ ] Build e push do Web passou (com build args HML)
- [ ] Build e push das Migrations passou
- [ ] Imagens visíveis no ECR com tag `hml-v0.1.0`

### Teste 3: Main (Latest)

```bash
git checkout main
git push origin main
```

- [ ] Workflow executou
- [ ] Build e push com tag `latest` funcionou
- [ ] Usou secrets PRD*NEXT_PUBLIC*\*

## ✅ Documentação

- [ ] Leu `.github/workflows/README.md`
- [ ] Leu `.github/workflows/SETUP.md`
- [ ] Leu `terraform/README.md`
- [ ] Entende o fluxo de deploy
- [ ] Sabe como fazer rollback

## 🎯 Comandos de Verificação Rápida

### Ver status geral

```bash
# Terraform outputs
cd terraform/environments/hml && terraform output

# GitHub Secrets (requer gh CLI)
gh secret list

# ECR Repositories
aws ecr describe-repositories --region us-east-1 \
  --query 'repositories[?starts_with(repositoryName, `docera`)].repositoryName'

# Workflows recentes
gh run list --limit 5
```

### Verificar última tag

```bash
git describe --tags --abbrev=0
```

### Verificar imagens no ECR

```bash
for repo in docera-api docera-web docera-api-migrations; do
  echo "=== $repo ==="
  aws ecr list-images --repository-name $repo --region us-east-1 \
    --query 'imageIds[*].imageTag' --output table
done
```

## 🚨 Troubleshooting

Se algum item não estiver marcado, consulte:

1. **Terraform issues**: `terraform/README.md`
2. **Pipeline issues**: `.github/workflows/README.md`
3. **Setup issues**: `.github/workflows/SETUP.md`
4. **Commands**: `.github/workflows/COMMANDS.md`

## 📞 Logs Úteis

### CloudTrail (autenticação AWS)

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=Username,AttributeValue=GitHub \
  --max-results 10 \
  --region us-east-1
```

### GitHub Actions Logs

```bash
gh run list --limit 1
gh run view <run-id> --log
```

### ECR Events

```bash
aws ecr describe-image-scan-findings \
  --repository-name docera-api \
  --image-id imageTag=hml-v0.1.0 \
  --region us-east-1
```

## ✨ Quando Tudo Estiver ✅

Parabéns! Seu pipeline CI/CD está funcionando perfeitamente! 🎉

Próximos passos:

1. Configure ambiente de produção (opcional)
2. Integre com seu orquestrador (Kubernetes/ECS)
3. Configure monitoramento e alertas
4. Implemente testes automatizados no pipeline

---

**Data de última verificação:** ******\_******

**Verificado por:** ******\_******

**Notas:**

---

---

---
