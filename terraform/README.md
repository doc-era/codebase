# Terraform Infrastructure - Doc Era

Infraestrutura completa para deploy do Doc Era na AWS usando ECS Fargate.

## 📁 Estrutura

```
terraform/
├── modules/                    # Módulos reutilizáveis
│   ├── alb/                   # Application Load Balancer + Target Groups
│   ├── ecr/                   # Container Registry
│   ├── ecs-autoscaling/       # Autoscaling Policies para ECS
│   ├── ecs-cluster/           # ECS Cluster com Fargate
│   ├── ecs-service/           # ECS Services
│   ├── ecs-task-definition/   # Task Definitions genéricas
│   ├── github-oidc/           # OIDC Provider para GitHub Actions
│   ├── iam-ecs/               # IAM Roles para ECS
│   ├── rds/                   # PostgreSQL Database
│   ├── s3/                    # S3 Storage
│   ├── secrets/               # Secrets Manager
│   ├── security-groups/       # Security Groups
│   └── vpc/                   # Virtual Private Cloud
│
└── environments/              # Ambientes específicos
    └── hml/                   # Homologação
        ├── main.tf            # Orquestração dos módulos
        ├── variables.tf       # Variáveis do ambiente
        ├── terraform.tfvars   # Valores concretos (não commitado)
        ├── outputs.tf         # Outputs do ambiente
        └── DEPLOY.md          # Guia de deploy

```

## 🏗️ Arquitetura

### Componentes Principais

1. **Networking (VPC)**
   - VPC com CIDR `10.0.0.0/16`
   - 2 Subnets públicas em AZs diferentes
   - Internet Gateway para acesso à internet
   - Route Tables configuradas

2. **Load Balancing (ALB)**
   - Application Load Balancer público
   - HTTPS obrigatório (redirect HTTP → HTTPS)
   - Path-based routing:
     - `/api/*` → API Target Group
     - `/*` → Web Target Group (default)

3. **Compute (ECS Fargate)**
   - ECS Cluster gerenciado
   - 2 Services:
     - **API**: Node.js/NestJS (porta 3000)
     - **Web**: Next.js (porta 3000)
   - 1 Task Definition (sem service):
     - **Migrations**: Para rodar migrations manualmente
   - Autoscaling baseado em CPU/Memory (70%)

4. **Database (RDS)**
   - PostgreSQL 16
   - db.t4g.micro (HML)
   - Storage gp3 com autoscaling
   - Backups automáticos (7 dias)
   - Multi-AZ desabilitado (HML)

5. **Storage (S3)**
   - Bucket para arquivos
   - Versionamento habilitado
   - Criptografia AES256
   - CORS configurado
   - Lifecycle policies

6. **Secrets Management**
   - AWS Secrets Manager para credenciais
   - Integração com ECS Task Definitions
   - Secrets injetados como environment variables

7. **Container Registry (ECR)**
   - 3 Repositórios:
     - `docera-hml-api`
     - `docera-hml-web`
     - `docera-hml-api-migrations`
   - Lifecycle policy (mantém últimas 10 imagens)
   - Image scanning habilitado

8. **CI/CD (GitHub Actions + OIDC)**
   - OIDC Provider para autenticação sem credenciais
   - IAM Role para GitHub Actions
   - Permissões para push no ECR

## 🚀 Quick Start

### 1. Pré-requisitos

```bash
# Instalar Terraform
brew install terraform  # macOS
# ou baixar de https://www.terraform.io/downloads

# Configurar AWS CLI
aws configure --profile docera-hml

# Verificar versões
terraform --version  # >= 1.0
aws --version        # >= 2.0
```

### 2. Criar Certificado SSL

**Importante**: Crie um certificado no ACM antes de aplicar o Terraform.

1. AWS Console → Certificate Manager
2. Request certificate → Public certificate
3. Digite seu domínio: `hml.docera.com` ou `*.docera.com`
4. Validação: DNS ou Email
5. Copie o ARN do certificado

### 3. Configurar Backend S3

```bash
# Criar bucket para Terraform state
aws s3 mb s3://docera.terraform.bucket --region us-east-1

# Habilitar versionamento
aws s3api put-bucket-versioning \
  --bucket docera.terraform.bucket \
  --versioning-configuration Status=Enabled
```

### 4. Configurar Variáveis

```bash
cd terraform/environments/hml
cp terraform.tfvars.example terraform.tfvars

# Editar terraform.tfvars com seus valores
nano terraform.tfvars
```

**Valores obrigatórios**:

- `acm_certificate_arn` - ARN do certificado SSL
- `database_username` - Username do RDS
- `database_password` - Senha forte do RDS
- `jwt_private_key` - Chave JWT
- `encryption_key` - Chave de criptografia
- `stripe_secret_key` - Stripe secret
- `stripe_webhook_secret` - Stripe webhook
- `api_image` - URL da imagem Docker da API
- `web_image` - URL da imagem Docker do Web
- `migrations_image` - URL da imagem das migrations

### 5. Aplicar Terraform

```bash
# Inicializar
terraform init \
  -backend-config="bucket=docera.terraform.bucket" \
  -backend-config="key=hml/terraform.tfstate" \
  -backend-config="region=us-east-1"

# Planejar
terraform plan -out=tfplan

# Aplicar
terraform apply tfplan
```

⏱️ **Tempo**: ~15-20 minutos

### 6. Ver Outputs

```bash
terraform output

# Outputs importantes:
# - alb_dns_name: URL do ALB
# - ecr_*_repository_url: URLs dos repositórios ECR
# - run_migrations_command: Comando para rodar migrations
```

## 📦 Módulos

Veja documentação detalhada em [`modules/README.md`](./modules/README.md).

### Lista de Módulos

| Módulo                | Descrição               | Recursos Criados                |
| --------------------- | ----------------------- | ------------------------------- |
| `vpc`                 | Rede privada virtual    | VPC, Subnets, IGW, Route Tables |
| `security-groups`     | Firewall rules          | 4 Security Groups               |
| `alb`                 | Load balancer           | ALB, 2 Target Groups, Listeners |
| `ecs-cluster`         | Container orchestration | Cluster, Log Groups             |
| `ecs-task-definition` | Container specs         | Task Definitions, Log Groups    |
| `ecs-service`         | Running containers      | Services com ALB integration    |
| `ecs-autoscaling`     | Auto scaling            | Policies, CloudWatch Alarms     |
| `iam-ecs`             | Permissões              | Roles, Policies                 |
| `rds`                 | PostgreSQL database     | RDS Instance, Subnet Group      |
| `s3`                  | Object storage          | Bucket com configs              |
| `secrets`             | Secrets management      | Secrets Manager                 |
| `ecr`                 | Container registry      | 3 Repositories                  |
| `github-oidc`         | CI/CD authentication    | OIDC Provider, IAM Role         |

## 🔐 Segurança

### Princípios Implementados

- ✅ **Least Privilege**: Cada role tem apenas permissões necessárias
- ✅ **Encryption at Rest**: S3, RDS, Secrets Manager criptografados
- ✅ **Encryption in Transit**: HTTPS obrigatório via ALB
- ✅ **Network Isolation**: Security Groups restringem tráfego
- ✅ **No Hardcoded Secrets**: Tudo via Secrets Manager
- ✅ **IAM Roles**: Sem access keys, usando roles
- ✅ **Private Database**: RDS sem acesso público
- ✅ **Container Scanning**: ECR scan habilitado

### Security Groups

```
Internet → ALB (80, 443)
ALB → ECS API (3000)
ALB → ECS Web (3000)
ECS API → RDS (5432)
ECS API → S3 (443)
```

## 💰 Estimativa de Custos

### Ambiente HML (baixo tráfego)

| Serviço         | Configuração        | Custo/mês    |
| --------------- | ------------------- | ------------ |
| ALB             | 1 ALB + 2 TG        | ~$25         |
| ECS Fargate     | 2 tasks (API + Web) | ~$30         |
| RDS             | db.t4g.micro        | ~$15         |
| S3              | <100GB              | ~$5          |
| Secrets Manager | 1 secret            | ~$0.40       |
| CloudWatch Logs | 7 dias retention    | ~$2          |
| ECR             | 3 repos, <10GB      | ~$1          |
| **Total**       |                     | **~$78/mês** |

_Valores aproximados para região us-east-1_

### Ambiente PRD (estimativa)

| Serviço         | Configuração            | Custo/mês         |
| --------------- | ----------------------- | ----------------- |
| ALB             | 1 ALB + 2 TG            | ~$30              |
| ECS Fargate     | 4-10 tasks              | ~$150-400         |
| RDS             | db.t4g.medium, Multi-AZ | ~$80              |
| S3              | <1TB                    | ~$25              |
| Secrets Manager | 2 secrets               | ~$0.80            |
| CloudWatch Logs | 30 dias retention       | ~$10              |
| ECR             | 3 repos, <50GB          | ~$5               |
| **Total**       |                         | **~$300-550/mês** |

## 📖 Documentação Adicional

- **[Módulos](./modules/README.md)** - Documentação detalhada de cada módulo
- **[Deploy HML](./environments/hml/DEPLOY.md)** - Guia completo de deploy
- **[GitHub Actions](../.github/workflows/README.md)** - CI/CD pipeline
- **[Docker](../dockerfiles/README.md)** - Build de containers

## 🔧 Comandos Úteis

### Terraform

```bash
# Validar sintaxe
terraform validate

# Formatar código
terraform fmt -recursive

# Ver estado
terraform show

# Listar recursos
terraform state list

# Destruir tudo (CUIDADO!)
terraform destroy
```

### AWS CLI

```bash
# Ver tasks rodando
aws ecs list-tasks --cluster docera-hml-cluster

# Descrever task
aws ecs describe-tasks --cluster docera-hml-cluster --tasks <task-arn>

# Ver logs
aws logs tail /ecs/docera-hml/api --follow

# Rodar migrations
aws ecs run-task --cluster docera-hml-cluster --task-definition docera-hml-migrations \
  --launch-type FARGATE --network-configuration '...'

# Force new deployment
aws ecs update-service --cluster docera-hml-cluster --service docera-hml-api --force-new-deployment
```

## 🐛 Troubleshooting

### Tasks não iniciam

1. **Verificar imagens ECR**:

   ```bash
   aws ecr describe-images --repository-name docera-hml-api
   ```

2. **Ver motivo da falha**:

   ```bash
   aws ecs describe-tasks --cluster docera-hml-cluster --tasks <task-arn>
   # Checar campo "stoppedReason"
   ```

3. **Ver logs**:
   ```bash
   aws logs tail /ecs/docera-hml/api --follow
   ```

### Health checks falhando

1. **Testar endpoint diretamente**:

   ```bash
   ALB_DNS=$(terraform output -raw alb_dns_name)
   curl https://$ALB_DNS/api/health
   ```

2. **Verificar Security Groups**:
   - ALB deve poder acessar porta 3000 das tasks
   - Tasks devem aceitar tráfego do ALB

### RDS connection failed

1. **Verificar credenciais no Secrets Manager**
2. **Verificar Security Group do RDS permite ECS**
3. **Aguardar RDS finalizar inicialização** (~10 minutos)

## 🔄 Workflow de Deploy

### Deploy Inicial

1. Terraform apply (cria infra)
2. GitHub Actions push images
3. Rodar migrations manualmente
4. Verificar health checks

### Deploys Subsequentes

1. GitHub Actions push nova imagem (automático em tags)
2. Force new deployment ou terraform apply
3. ECS faz rolling update automático

## 📊 Monitoramento

### CloudWatch

- **Logs**: `/ecs/docera-hml/*`
- **Métricas**: ECS CPU/Memory, ALB requests, RDS connections
- **Alarms**: High CPU, High Memory (já configurados)

### Recomendações

- Criar dashboard CloudWatch
- Configurar SNS para alertas
- Monitorar custos via Cost Explorer
- Revisar logs regularmente

## 🤝 Contribuindo

Ao modificar a infraestrutura:

1. Trabalhe em módulos genéricos
2. Documente mudanças
3. Teste em HML primeiro
4. Use `terraform plan` antes de apply
5. Mantenha tags consistentes
6. Siga nomenclatura: `${project}-${env}-${resource}`

## 📝 Changelog

### v1.0.0 (2024-10-20)

- ✅ Infraestrutura inicial completa
- ✅ 12 módulos Terraform reutilizáveis
- ✅ Ambiente HML configurado
- ✅ CI/CD com GitHub Actions
- ✅ Documentação completa
- ✅ Autoscaling configurado
- ✅ Secrets Manager integrado
- ✅ Monitoramento CloudWatch

## 📞 Suporte

- **Issues**: Abra issue no GitHub
- **Docs AWS**: https://docs.aws.amazon.com/
- **Docs Terraform**: https://www.terraform.io/docs

---

**Mantido por**: DevOps Team  
**Última atualização**: 2024-10-20
