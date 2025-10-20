# Deploy Guide - Ambiente HML

Este guia descreve o processo completo de deploy do ambiente de homologação (HML) na AWS usando Terraform.

## 📋 Pré-requisitos

### 1. Ferramentas Instaladas

```bash
# Terraform >= 1.0
terraform --version

# AWS CLI v2
aws --version

# Docker (para build local se necessário)
docker --version
```

### 2. Credenciais AWS

Configure suas credenciais AWS:

```bash
aws configure --profile docera-hml
# AWS Access Key ID: <your-access-key>
# AWS Secret Access Key: <your-secret-key>
# Default region: us-east-1
# Default output format: json
```

Ou use variáveis de ambiente:

```bash
export AWS_PROFILE=docera-hml
export AWS_REGION=us-east-1
```

### 3. Certificado SSL (ACM)

**IMPORTANTE**: Antes de aplicar o Terraform, você precisa criar um certificado SSL no AWS Certificate Manager:

1. Acesse o console AWS → Certificate Manager (ACM)
2. Clique em "Request certificate"
3. Escolha "Request a public certificate"
4. Digite seu domínio (ex: `hml.docera.com` ou `*.docera.com`)
5. Escolha validação por DNS ou Email
6. Complete a validação
7. Copie o ARN do certificado

**Atualize** `terraform.tfvars`:
```hcl
acm_certificate_arn = "arn:aws:acm:us-east-1:123456789012:certificate/..."
```

## 🚀 Deploy Inicial

### Step 1: Configurar Backend S3

O backend S3 armazena o state do Terraform remotamente:

```bash
# Criar bucket para state (execute uma única vez)
aws s3 mb s3://docera.terraform.bucket --region us-east-1

# Habilitar versionamento
aws s3api put-bucket-versioning \
  --bucket docera.terraform.bucket \
  --versioning-configuration Status=Enabled

# Habilitar criptografia
aws s3api put-bucket-encryption \
  --bucket docera.terraform.bucket \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      }
    }]
  }'
```

### Step 2: Configurar terraform.tfvars

Copie o exemplo e preencha com seus valores:

```bash
cd terraform/environments/hml
cp terraform.tfvars.example terraform.tfvars
```

**Edite `terraform.tfvars`** e substitua os seguintes valores:

```hcl
# 1. ACM Certificate
acm_certificate_arn = "arn:aws:acm:us-east-1:YOUR_ACCOUNT_ID:certificate/YOUR_CERT_ID"

# 2. Database Credentials (use senhas fortes!)
database_username = "docera_admin"
database_password = "CHANGE_THIS_TO_A_STRONG_PASSWORD"

# 3. Application Secrets
jwt_private_key       = "YOUR_JWT_PRIVATE_KEY"
encryption_key        = "YOUR_32_CHAR_ENCRYPTION_KEY"
stripe_secret_key     = "sk_test_..."
stripe_webhook_secret = "whsec_..."

# 4. Docker Images (após step 3)
api_image        = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-api:latest"
web_image        = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-web:latest"
migrations_image = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-api-migrations:latest"
```

> ⚠️ **NUNCA** commite `terraform.tfvars` com secrets!

### Step 3: Terraform Init

Inicialize o Terraform:

```bash
cd terraform/environments/hml

terraform init \
  -backend-config="bucket=docera.terraform.bucket" \
  -backend-config="key=hml/terraform.tfstate" \
  -backend-config="region=us-east-1"
```

### Step 4: Terraform Plan

Revise o que será criado:

```bash
terraform plan -out=tfplan

# Salve o output para revisão
terraform plan -out=tfplan | tee plan.txt
```

**Revise cuidadosamente**:
- [ ] Recursos corretos serão criados
- [ ] Nenhum recurso será destruído (se já existir)
- [ ] Custos estimados estão OK
- [ ] Security Groups estão corretos

### Step 5: Terraform Apply

Aplique a infraestrutura:

```bash
terraform apply tfplan

# Ou sem plan prévio (solicitará confirmação)
terraform apply
```

⏱️ **Tempo estimado**: 15-20 minutos

**Aguarde até ver**:
```
Apply complete! Resources: XX added, 0 changed, 0 destroyed.

Outputs:
alb_dns_name = "docera-hml-alb-XXXXXXXXX.us-east-1.elb.amazonaws.com"
...
```

### Step 6: Obter Outputs

```bash
# Ver todos os outputs
terraform output

# Output específico
terraform output alb_dns_name
terraform output ecr_api_repository_url
terraform output run_migrations_command
```

## 🐳 Build e Push de Imagens

### Método 1: Via GitHub Actions (Recomendado)

1. **Configure GitHub Secrets** (já feito se seguiu o guia anterior):
   - `HML_NEXT_PUBLIC_API_URL`
   - `HML_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

2. **Faça Push com Tag**:
   ```bash
   git tag hml-v1.0.0
   git push origin hml-v1.0.0
   ```

3. **Aguarde o CI/CD** completar o build e push para ECR

### Método 2: Build Manual Local

```bash
# 1. Login no ECR
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin \
  123456789012.dkr.ecr.us-east-1.amazonaws.com

# 2. Build das imagens
cd ../../  # Voltar para raiz do projeto

# API
docker build \
  -f dockerfiles/production.Dockerfile \
  --target api-runner \
  -t 123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-api:latest \
  .

# Web
docker build \
  -f dockerfiles/production.Dockerfile \
  --target web-runner \
  --build-arg NEXT_PUBLIC_API_URL=https://hml-api.docera.com \
  --build-arg NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_... \
  -t 123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-web:latest \
  .

# Migrations
docker build \
  -f dockerfiles/production.Dockerfile \
  --target api-migrations \
  -t 123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-api-migrations:latest \
  .

# 3. Push para ECR
docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-api:latest
docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-web:latest
docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-api-migrations:latest
```

## 🗄️ Executar Migrations

Após o primeiro deploy, execute as migrations:

```bash
# 1. Obter comando do Terraform output
MIGRATE_CMD=$(terraform output -raw run_migrations_command)

# 2. Executar migrations
eval $MIGRATE_CMD

# Ou manualmente:
aws ecs run-task \
  --cluster docera-hml-cluster \
  --task-definition docera-hml-migrations \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={
    subnets=[subnet-xxxxx,subnet-yyyyy],
    securityGroups=[sg-zzzzz],
    assignPublicIp=ENABLED
  }"
```

**Acompanhe os logs**:
```bash
# Via Console AWS → ECS → Cluster → Tasks → Logs

# Ou via CLI (após obter task ARN)
aws logs tail /ecs/docera-hml/migrations --follow
```

## 🔍 Verificação

### 1. Verificar ALB Health Checks

```bash
ALB_DNS=$(terraform output -raw alb_dns_name)

# API Health
curl https://$ALB_DNS/api/health
# Esperado: {"status":"ok","timestamp":"..."}

# Web Health
curl https://$ALB_DNS/
# Esperado: HTML da página inicial
```

### 2. Verificar Tasks Rodando

```bash
aws ecs list-tasks --cluster docera-hml-cluster

aws ecs describe-tasks \
  --cluster docera-hml-cluster \
  --tasks <task-arn>
```

### 3. Ver Logs das Aplicações

```bash
# API Logs
aws logs tail /ecs/docera-hml/api --follow

# Web Logs
aws logs tail /ecs/docera-hml/web --follow
```

### 4. Testar Endpoints

```bash
# API
curl https://$ALB_DNS/api/health
curl https://$ALB_DNS/api/docs  # Swagger

# Web
curl https://$ALB_DNS/
```

## 🔄 Atualizações

### Atualizar Imagens Docker

1. **Build e Push nova imagem** (via CI/CD ou manual)
   ```bash
   git tag hml-v1.0.1
   git push origin hml-v1.0.1
   ```

2. **Force New Deployment** (sem alterar Terraform)
   ```bash
   aws ecs update-service \
     --cluster docera-hml-cluster \
     --service docera-hml-api \
     --force-new-deployment

   aws ecs update-service \
     --cluster docera-hml-cluster \
     --service docera-hml-web \
     --force-new-deployment
   ```

   Ou atualize `terraform.tfvars` com nova tag e rode `terraform apply`.

### Atualizar Infraestrutura

```bash
# 1. Edite arquivos Terraform
# 2. Plan
terraform plan -out=tfplan

# 3. Review
less plan.txt

# 4. Apply
terraform apply tfplan
```

## 🧹 Limpeza (Teardown)

> ⚠️ **CUIDADO**: Isso vai **DELETAR** toda a infraestrutura!

```bash
# Confirme que você está no ambiente correto
terraform workspace show  # Deve mostrar 'default' ou 'hml'

# Destroy
terraform destroy

# Ou força sem confirmação (use com MUITO cuidado)
terraform destroy -auto-approve
```

**Recursos que NÃO serão deletados automaticamente**:
- Bucket S3 do Terraform state (precisa deletar manualmente)
- CloudWatch Log Groups (retention de 7 dias)
- ECR images antigas (lifecycle policy mantém últimas 10)

## 🐛 Troubleshooting

### Tasks Não Iniciam

**Sintomas**: Tasks ficam em `PENDING` ou `PROVISIONING`

**Possíveis Causas**:
1. **Imagens não existem no ECR**
   ```bash
   aws ecr describe-images --repository-name docera-hml-api
   ```
   **Solução**: Build e push das imagens

2. **Secrets Manager não populado**
   ```bash
   aws secretsmanager get-secret-value --secret-id docera-hml-api-secrets
   ```
   **Solução**: Verificar se secrets foram criados pelo Terraform

3. **Task Execution Role sem permissão**
   ```bash
   aws ecs describe-tasks --cluster docera-hml-cluster --tasks <task-arn>
   # Ver "stoppedReason"
   ```
   **Solução**: Verificar IAM policies

### Health Checks Falhando

**Sintomas**: Tasks iniciam mas ALB marca como "unhealthy"

**Verificações**:
```bash
# 1. Ver logs da task
aws logs tail /ecs/docera-hml/api --follow

# 2. Testar health endpoint diretamente na task
# (obter IP privado da task no console ECS)
curl http://10.0.1.123:3000/health

# 3. Verificar Security Groups
# SG do ECS deve permitir ingress do ALB na porta 3000
```

### RDS Connection Issues

**Sintomas**: API não consegue conectar ao banco

**Verificações**:
```bash
# 1. Verificar se RDS está disponível
aws rds describe-db-instances --db-instance-identifier docera-hml-*

# 2. Testar conectividade de dentro do VPC (via bastion ou ECS Exec)
aws ecs execute-command \
  --cluster docera-hml-cluster \
  --task <task-arn> \
  --container api \
  --interactive \
  --command "/bin/sh"

# Dentro do container:
nc -zv <rds-endpoint> 5432
```

**Soluções**:
- Verificar Security Group do RDS permite ingress do ECS API SG
- Verificar credenciais no Secrets Manager
- Verificar se RDS terminou de inicializar (pode levar ~10min)

### Terraform State Lock

**Sintomas**: `Error acquiring the state lock`

**Solução**:
```bash
# Ver locks
aws dynamodb scan --table-name docera-terraform-locks

# Forçar unlock (CUIDADO! Apenas se nenhum apply rodando)
terraform force-unlock <LOCK_ID>
```

## 📊 Monitoramento

### CloudWatch Dashboards

Crie um dashboard para HML:

1. Console AWS → CloudWatch → Dashboards
2. Create dashboard: `docera-hml`
3. Adicione widgets:
   - ECS CPU Utilization
   - ECS Memory Utilization
   - ALB Request Count
   - ALB Target Response Time
   - RDS CPU & Connections

### Alarms Importantes

Já criados pelo módulo `ecs-autoscaling`:
- ✅ High CPU Alarm
- ✅ High Memory Alarm

**Adicionar manualmente**:
- ALB 5XX errors
- RDS Storage space
- RDS Connection count

## 📞 Suporte

### Recursos Úteis

- [AWS ECS Documentation](https://docs.aws.amazon.com/ecs/)
- [Terraform AWS Provider Docs](https://registry.terraform.io/providers/hashicorp/aws/latest/docs)
- [../modules/README.md](../../modules/README.md) - Documentação dos módulos

### Comandos Úteis

```bash
# Ver recursos criados
terraform state list

# Ver detalhes de um recurso
terraform state show module.vpc.aws_vpc.main

# Atualizar outputs sem apply
terraform refresh

# Ver dependências
terraform graph | dot -Tpng > graph.png
```

## ✅ Checklist de Deploy

- [ ] Certificado SSL criado no ACM
- [ ] Bucket S3 para state criado
- [ ] `terraform.tfvars` configurado (sem commits!)
- [ ] `terraform init` executado
- [ ] `terraform plan` revisado
- [ ] `terraform apply` completo
- [ ] Imagens Docker buildadas e no ECR
- [ ] Migrations executadas
- [ ] Health checks OK no ALB
- [ ] Logs das tasks OK
- [ ] DNS configurado (Route53 ou externo)
- [ ] Testes de smoke executados

---

**Data**: 2024-10-20  
**Versão**: 1.0.0  
**Mantido por**: DevOps Team

