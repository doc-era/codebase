# 🔧 Troubleshooting - Problemas Comuns

Soluções para problemas comuns encontrados durante deploy e operação da aplicação.

---

## 🗄️ Problemas de Banco de Dados

### ❌ "self-signed certificate in certificate chain" (RDS)

**Erro completo:**
```
ConnectionError [SequelizeConnectionError]: self-signed certificate in certificate chain
code: 'SELF_SIGNED_CERT_IN_CHAIN'
```

**Causa:**
O RDS PostgreSQL usa SSL/TLS por padrão, mas o Sequelize está rejeitando o certificado auto-assinado da AWS.

**Solução:**
Configurar o Sequelize para aceitar certificados do RDS. Já está corrigido em `apps/api/config/config.ts`:

```typescript
database: {
  dialect: 'postgres',
  // ... outras configs
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false, // Accept RDS self-signed certificates
    },
  },
}
```

**Nota de Segurança:**
- ✅ `rejectUnauthorized: false` é seguro aqui porque estamos dentro da VPC da AWS
- ✅ O RDS usa certificados da AWS, não são realmente "auto-assinados"
- ✅ A conexão ainda é criptografada via SSL/TLS
- ✅ Para máxima segurança, você pode baixar o [RDS CA certificate](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html) e configurar explicitamente

**Verificar se está funcionando:**
```bash
# Ver logs da API no ECS
aws logs tail /ecs/docera-hml/api --follow

# Deve conectar sem erros SSL
```

---

### ❌ "Connection timeout" ou "ECONNREFUSED"

**Causa:**
Security Groups não permitem conexão do ECS para o RDS.

**Solução:**
Verificar security groups:

```bash
# 1. Verificar SG do RDS
aws ec2 describe-security-groups \
  --filters "Name=tag:Name,Values=*rds*" \
  --query 'SecurityGroups[*].[GroupId,GroupName,IpPermissions]'

# 2. Verificar se permite porta 5432 do SG do ECS
# Deve ter ingress rule:
# Port: 5432
# Source: sg-xxx (ECS API tasks security group)
```

**Corrigir via Terraform:**
O módulo `terraform/modules/security-groups` já configura isso corretamente:

```hcl
# security-groups/main.tf
resource "aws_security_group" "rds" {
  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.ecs_api_tasks.id]
  }
}
```

---

### ❌ "password authentication failed"

**Causa:**
Senha incorreta ou usuário não existe.

**Solução:**
Verificar credenciais no Secrets Manager:

```bash
# 1. Obter senha do RDS (gerada automaticamente pelo Terraform)
aws secretsmanager get-secret-value \
  --secret-id docera-hml-db-password \
  --query SecretString --output text | jq -r '.password'

# 2. Verificar secret da API
aws secretsmanager get-secret-value \
  --secret-id docera-hml-api-secrets \
  --query SecretString --output text | jq

# 3. A DATABASE_PASSWORD deve ser a mesma do passo 1
```

**Atualizar senha no secret da API:**
```bash
aws secretsmanager update-secret \
  --secret-id docera-hml-api-secrets \
  --secret-string '{
    "DATABASE_HOST": "seu-endpoint-rds",
    "DATABASE_PORT": "5432",
    "DATABASE_USERNAME": "docera_admin",
    "DATABASE_PASSWORD": "<senha-do-passo-1>",
    ...
  }'
```

**Forçar reload do serviço:**
```bash
./scripts/update-services.sh hml --services api
```

---

### ❌ "database does not exist"

**Causa:**
O banco de dados não foi criado ou nome está incorreto.

**Solução:**
Verificar e criar banco se necessário:

```bash
# 1. Conectar ao RDS (substitua com suas credenciais)
psql -h seu-endpoint-rds.us-east-1.rds.amazonaws.com \
     -U docera_admin \
     -d postgres

# 2. Listar bancos existentes
\l

# 3. Criar banco se não existir
CREATE DATABASE docera_hml;

# 4. Sair
\q
```

**Verificar nome no secret:**
```bash
aws secretsmanager get-secret-value \
  --secret-id docera-hml-api-secrets \
  --query SecretString --output text | jq -r '.DATABASE_NAME'

# Deve ser: docera_hml (para HML) ou docera_prd (para PRD)
```

---

## 🐳 Problemas com Docker

### ❌ "Error: Cannot find module 'multer'"

**Causa:**
Dependências de produção não incluem módulos necessários.

**Solução:**
Verificar se `multer` está em `dependencies` (não `devDependencies`):

```json
// apps/api/package.json
{
  "dependencies": {
    "@nestjs/platform-express": "^10.0.0",  // Já inclui multer
    ...
  }
}
```

Se ainda ocorrer, rebuildar as imagens:
```bash
# 1. Fazer push de novo código
git commit -am "fix: dependencies"
git push origin main

# 2. GitHub Actions rebuilda automaticamente
# 3. Atualizar serviços
./scripts/update-services.sh hml
```

---

### ❌ "TMPDIR not writable" ou "No space left on device"

**Causa:**
Fargate tem limite de espaço em disco efêmero.

**Solução:**
O Dockerfile já configura `TMPDIR` corretamente:

```dockerfile
# production.Dockerfile
ENV TMPDIR=/tmp
RUN mkdir -p /tmp && chmod 1777 /tmp
```

Se ainda ocorrer, aumentar storage ephemeral no Fargate:

```hcl
# terraform/modules/ecs-task-definition/main.tf
resource "aws_ecs_task_definition" "main" {
  ephemeral_storage {
    size_in_gib = 30  # Aumentar de 20 para 30 GB
  }
}
```

---

## ☁️ Problemas com ECS/Fargate

### ❌ Tasks ficam em "PENDING" infinitamente

**Causas possíveis:**
1. Sem subnets públicas ou NAT Gateway
2. Sem acesso ao ECR
3. Sem IP público atribuído

**Solução:**

**1. Verificar configuração de rede:**
```bash
# Verificar subnets públicas
aws ec2 describe-subnets \
  --filters "Name=tag:Name,Values=*public*" \
  --query 'Subnets[*].[SubnetId,CidrBlock,MapPublicIpOnLaunch]'

# MapPublicIpOnLaunch deve ser true
```

**2. Verificar se service tem assignPublicIp:**
```bash
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api \
  --query 'services[0].networkConfiguration.awsvpcConfiguration.assignPublicIp'

# Deve retornar: ENABLED
```

**3. Verificar IAM role para task execution:**
```bash
aws iam get-role \
  --role-name docera-hml-task-execution-role \
  --query 'Role.AssumeRolePolicyDocument'

# Deve permitir ecs-tasks.amazonaws.com
```

---

### ❌ Tasks iniciam mas falham no health check

**Causa:**
Health check endpoint não responde ou responde incorretamente.

**Solução:**

**1. Verificar se health endpoint existe:**
```bash
# API deve ter /health
curl https://seu-alb.us-east-1.elb.amazonaws.com/api/health

# Web deve responder em /
curl https://seu-alb.us-east-1.elb.amazonaws.com/
```

**2. Verificar configuração do health check:**
```bash
aws elbv2 describe-target-groups \
  --names docera-hml-api-tg \
  --query 'TargetGroups[0].HealthCheckPath'

# API: deve ser /api/health
# Web: deve ser /
```

**3. Verificar security groups:**
```bash
# SG do ECS deve permitir tráfego do ALB na porta 3000
aws ec2 describe-security-groups \
  --filters "Name=tag:Name,Values=*ecs-api*" \
  --query 'SecurityGroups[0].IpPermissions'
```

**4. Aumentar grace period se necessário:**
```hcl
# terraform/environments/hml/variables.tf
variable "api_health_check_grace_period" {
  default = 300  # Aumentar para 5 minutos se API demora para iniciar
}
```

---

### ❌ "ResourceInitializationError: unable to pull secrets"

**Causa:**
Task execution role não tem permissão para acessar Secrets Manager.

**Solução:**
Verificar e adicionar permissões:

```bash
# 1. Verificar policy da role
aws iam list-attached-role-policies \
  --role-name docera-hml-task-execution-role

# 2. Deve ter política para Secrets Manager
```

Terraform já configura isso automaticamente em `terraform/modules/iam-ecs/main.tf`:

```hcl
resource "aws_iam_role_policy" "task_execution_secrets" {
  policy = jsonencode({
    Statement = [{
      Effect = "Allow"
      Action = [
        "secretsmanager:GetSecretValue"
      ]
      Resource = var.secrets_arns
    }]
  })
}
```

---

## 🔄 Problemas com Scripts de Deploy

### ❌ "AWS CLI não encontrado"

**Solução:**
```bash
# macOS
brew install awscli

# Linux
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

# Verificar
aws --version
```

---

### ❌ "Credenciais AWS não configuradas"

**Solução:**
```bash
# Configurar credenciais
aws configure
# Inserir: Access Key ID, Secret Access Key, Region (us-east-1), Output (json)

# Ou usar AWS SSO
aws sso login --profile docera-hml

# Verificar
aws sts get-caller-identity
```

---

### ❌ "VPC não encontrada automaticamente"

**Solução:**
Fornecer configuração manual:

```bash
# 1. Buscar subnet IDs
aws ec2 describe-subnets \
  --filters "Name=tag:Name,Values=docera-hml-public*" \
  --query 'Subnets[*].SubnetId' --output text

# 2. Buscar security group
aws ec2 describe-security-groups \
  --filters "Name=tag:Name,Values=*api*" \
  --query 'SecurityGroups[0].GroupId' --output text

# 3. Executar com config manual
./scripts/run-migrations.sh hml \
  --subnets subnet-xxx,subnet-yyy \
  --security-group sg-zzz
```

---

## 📊 Problemas com GitHub Actions

### ❌ "Error: Credentials could not be loaded"

**Causa:**
OIDC não configurado corretamente ou role ARN incorreta.

**Solução:**

**1. Verificar secret no GitHub:**
```
Settings -> Secrets -> Actions
Verificar: AWS_OIDC_ROLE_ARN
```

**2. Verificar OIDC provider:**
```bash
aws iam list-open-id-connect-providers

# Deve ter: token.actions.githubusercontent.com
```

**3. Verificar trust policy da role:**
```bash
aws iam get-role \
  --role-name docera-hml-github-actions-role \
  --query 'Role.AssumeRolePolicyDocument'

# Deve ter condition para seu repositório GitHub
```

Ver documentação completa: `.github/workflows/SETUP.md`

---

### ❌ Build de imagem falha

**Causa:**
Dependências não encontradas ou erro no código.

**Solução:**

**1. Testar build localmente:**
```bash
docker build -f dockerfiles/production.Dockerfile --target api-runner -t test-api .
docker run --rm test-api npm --version
```

**2. Ver logs no GitHub Actions:**
```
Actions -> Workflow run -> Job -> Step details
```

**3. Verificar cache:**
```bash
# Limpar cache se necessário
gh cache list
gh cache delete <cache-key>
```

---

## 🔐 Problemas com Secrets

### ❌ "Secret not found"

**Solução:**
Criar ou verificar secret:

```bash
# 1. Listar secrets
aws secretsmanager list-secrets \
  --query 'SecretList[*].[Name,ARN]'

# 2. Criar se não existir
aws secretsmanager create-secret \
  --name docera-hml-api-secrets \
  --secret-string '{...}'

# 3. Atualizar task definition para usar ARN correto
```

---

### ❌ Valores de secret incorretos ou desatualizados

**Solução:**
Atualizar secret:

```bash
# 1. Atualizar
aws secretsmanager update-secret \
  --secret-id docera-hml-api-secrets \
  --secret-string '{
    "DATABASE_HOST": "novo-valor",
    ...
  }'

# 2. Forçar reload da aplicação
./scripts/update-services.sh hml --services api
```

---

## 📞 Onde Buscar Ajuda

### Logs

```bash
# API logs
aws logs tail /ecs/docera-hml/api --follow

# Web logs
aws logs tail /ecs/docera-hml/web --follow

# Migrations logs
aws logs tail /ecs/docera-hml/migrations --follow
```

### Status dos Serviços

```bash
# Ver status de todos os serviços
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api docera-hml-web \
  --query 'services[*].[serviceName,status,runningCount,desiredCount]'
```

### Descrição de Tasks

```bash
# Listar tasks
aws ecs list-tasks --cluster docera-hml-cluster

# Descrever task específica
aws ecs describe-tasks \
  --cluster docera-hml-cluster \
  --tasks <task-arn>
```

---

## 💡 Dicas de Prevenção

### 1. Sempre testar localmente primeiro
```bash
# Testar build do Docker
docker-compose up --build

# Testar conexão com banco
psql -h localhost -U postgres -d docera_dev
```

### 2. Verificar mudanças antes de deploy
```bash
# Ver diff do Terraform
cd terraform/environments/hml
terraform plan

# Ver mudanças no código
git diff main
```

### 3. Deploy gradual
```bash
# Primeiro deploy em HML
./scripts/update-services.sh hml

# Após validação, deploy em PRD
./scripts/update-services.sh prd
```

### 4. Monitorar após deploy
```bash
# Seguir logs por 5 minutos após deploy
aws logs tail /ecs/docera-hml/api --follow &
sleep 300
kill %1
```

---

**Última atualização**: 2024-10-20  
**Versão**: 1.0.0

