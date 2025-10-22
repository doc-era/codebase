# Terraform Modules

Este diretório contém módulos reutilizáveis do Terraform para a infraestrutura da Docera.

## 📦 Módulos Disponíveis

### Networking

- **`vpc/`**: Virtual Private Cloud com subnets públicas, Internet Gateway e Route Tables
- **`security-groups/`**: Security Groups para ALB, ECS tasks e RDS

### Compute

- **`ecs-cluster/`**: ECS Cluster com Fargate e Container Insights
- **`ecs-task-definition/`**: Task Definitions genéricas e reutilizáveis
- **`ecs-service/`**: ECS Services com integração de Load Balancer
- **`ecs-autoscaling/`**: Políticas de autoscaling baseadas em CPU/Memory

### Load Balancing

- **`alb/`**: Application Load Balancer com path-based routing (HTTPS)

### Storage & Database

- **`s3/`**: S3 Buckets com versionamento, criptografia, CORS e lifecycle
- **`rds/`**: RDS PostgreSQL com alta disponibilidade e backups automáticos

### Security & IAM

- **`iam-ecs/`**: IAM Roles para ECS (execution e task roles)
- **`secrets/`**: Secrets Manager para variáveis sensíveis
- **`github-oidc/`**: OIDC Provider e Role para GitHub Actions

### Container Registry

- **`ecr/`**: ECR Repositories com políticas de lifecycle

### Domain & DNS

- **`ec2-redirect/`**: EC2 instance with Elastic IP for HTTPS redirects (solves GoDaddy @ record limitation)

## 🏗️ Arquitetura

```
┌─────────────────────────────────────────────────────────────┐
│                         Internet                             │
└────────────────────────┬────────────────────────────────────┘
                         │
                    ┌────▼────┐
                    │   ALB   │  (HTTPS)
                    │ (Public)│
                    └────┬────┘
                         │
          ┌──────────────┼──────────────┐
          │              │              │
     Path /api/*    Path /*        (default)
          │              │
     ┌────▼────┐    ┌────▼────┐
     │ API TG  │    │ Web TG  │
     └────┬────┘    └────┬────┘
          │              │
     ┌────▼────┐    ┌────▼────┐
     │ API     │    │ Web     │
     │ Tasks   │    │ Tasks   │
     │(Fargate)│    │(Fargate)│
     └────┬────┘    └─────────┘
          │
     ┌────▼────┐
     │   RDS   │
     │(Private)│
     └─────────┘
```

## 📋 Uso dos Módulos

### Exemplo: VPC

```hcl
module "vpc" {
  source = "../../modules/vpc"

  project_name        = "docera"
  environment         = "hml"
  vpc_cidr            = "10.0.0.0/16"
  public_subnet_cidrs = ["10.0.1.0/24", "10.0.2.0/24"]

  tags = {
    Environment = "hml"
    ManagedBy   = "Terraform"
  }
}
```

### Exemplo: ECS Task Definition

```hcl
module "api_task" {
  source = "../../modules/ecs-task-definition"

  project_name       = "docera"
  environment        = "hml"
  family             = "docera-hml-api"
  task_cpu           = "512"
  task_memory        = "1024"
  container_name     = "api"
  container_image    = "123456789012.dkr.ecr.us-east-1.amazonaws.com/docera-hml-api:latest"
  execution_role_arn = module.iam_ecs.task_execution_role_arn
  task_role_arn      = module.iam_ecs.api_task_role_arn

  environment_variables = {
    NODE_ENV = "production"
    PORT     = "3000"
  }

  secrets = [
    {
      name       = "DATABASE_HOST"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_HOST::"
    }
  ]

  tags = var.tags
}
```

### Exemplo: EC2 Redirect

```hcl
module "ec2_redirect" {
  source = "../../modules/ec2-redirect"

  project_name           = "docera"
  environment            = "prd"
  vpc_id                 = module.vpc.vpc_id
  subnet_id              = module.vpc.public_subnet_ids[0]
  redirect_target_domain = module.alb.alb_dns_name
  source_domain          = "docera.com.br"
  certbot_email          = "admin@docera.com.br"

  tags = {
    Environment = "prd"
    ManagedBy   = "Terraform"
  }
}
```

**Output:**

```
Elastic IP: 54.123.45.67
Point your GoDaddy @ record to this IP address.
```

## 🌐 EC2 Redirect Module - Detailed Guide

### Problem Statement

Many DNS providers (including GoDaddy) don't allow CNAME records for the root domain (@). This is a DNS standard limitation. Since AWS ALB provides only a DNS name (not a static IP), you cannot point @ records directly to your ALB.

### Solution

The `ec2-redirect` module creates a lightweight EC2 instance with an Elastic IP that:

- Accepts HTTP/HTTPS traffic on ports 80 and 443
- Automatically obtains SSL certificates via Let's Encrypt (Certbot)
- Redirects all traffic to your ALB domain with 301 permanent redirects
- Preserves the original request path

### Architecture

```
User → docera.com.br (@ record A 54.123.45.67)
     → EC2 Redirect Instance (Elastic IP)
          → nginx with SSL certificate
               → 301 Redirect to ALB DNS
                    → docera-prd-alb-123.us-east-1.elb.amazonaws.com
                         → Your ECS Services
```

### Features

1. **Automatic SSL Certificate Management**
   - Certbot runs every minute until DNS propagates
   - Automatically obtains Let's Encrypt certificate
   - Auto-renewal every 60 days via cron
   - Self-removes acquisition cron after success

2. **Cost-Effective**
   - t3.nano instance: ~$3.75/month
   - Elastic IP: ~$3.60/month (when attached)
   - Total: ~$7.35/month

3. **Minimal Management**
   - No SSH keys required (SSM Session Manager)
   - Automatic certificate renewal
   - CloudWatch monitoring
   - Auto-recovery enabled

4. **Security**
   - IMDSv2 enforced
   - Only ports 80/443 open
   - Encrypted root volume
   - No sensitive data stored

### Setup Process

1. **Enable the module** in your environment's `main.tf`:

   ```hcl
   # Uncomment in terraform/environments/prd/main.tf
   module "ec2_redirect" {
     source = "../../modules/ec2-redirect"
     # ... configuration ...
   }
   ```

2. **Set variables** in `terraform.tfvars`:

   ```hcl
   redirect_source_domain = "docera.com.br"
   certbot_email          = "admin@docera.com.br"
   ```

3. **Apply Terraform**:

   ```bash
   terraform apply
   ```

4. **Configure DNS** (GoDaddy):
   - Type: A Record
   - Host: @
   - Points to: [Elastic IP from output]
   - TTL: 600 (10 minutes)

5. **Wait for certificate** (~5-10 minutes after DNS propagation):
   - Monitor: `tail -f /var/log/certbot-acquire.log`
   - Verify: `curl -I https://docera.com.br`

### Monitoring

Access the instance via SSM:

```bash
aws ssm start-session --target i-1234567890abcdef0
```

Check logs:

```bash
# Certificate acquisition
tail -f /var/log/certbot-acquire.log

# Nginx access logs
tail -f /var/log/nginx/access.log

# Nginx error logs
tail -f /var/log/nginx/error.log

# Certificate renewal
tail -f /var/log/certbot-renew.log
```

### Troubleshooting

**Certificate not obtained:**

- Check DNS propagation: `dig docera.com.br`
- Check acquisition logs: `/var/log/certbot-acquire.log`
- Verify nginx is running: `systemctl status nginx`

**Redirect not working:**

- Check nginx config: `nginx -t`
- Verify certificate exists: `ls /etc/letsencrypt/live/`
- Check security group allows 80/443

**Need to force certificate renewal:**

```bash
certbot renew --force-renewal --post-hook "systemctl reload nginx"
```

## 🔐 Segurança

### Princípios Aplicados

1. **Least Privilege**: Cada task role tem apenas as permissões necessárias
2. **Encryption**: Todos os dados em repouso são criptografados (S3, RDS, Secrets)
3. **Network Isolation**: Security Groups restringem tráfego entre camadas
4. **Secrets Management**: Credenciais armazenadas no Secrets Manager, nunca no código
5. **HTTPS Only**: ALB redireciona HTTP → HTTPS automaticamente

### Security Groups

- **ALB**: Aceita 80/443 da internet → encaminha para ECS
- **ECS API**: Aceita 3000 do ALB → acessa RDS:5432
- **ECS Web**: Aceita 3000 do ALB
- **RDS**: Aceita 5432 apenas do ECS API

## 🚀 Deployment Flow

1. **Initial Infrastructure Setup**

   ```bash
   cd terraform/environments/hml
   terraform init
   terraform plan
   terraform apply
   ```

2. **Push Images to ECR** (via GitHub Actions)

   ```bash
   # Automático ao fazer push para tags hml-*
   git tag hml-v1.0.0
   git push origin hml-v1.0.0
   ```

3. **Run Migrations**

   ```bash
   # Comando disponível no output do Terraform
   terraform output run_migrations_command
   ```

4. **Update Task Definitions** (para deploy de novas versões)
   - GitHub Actions push nova imagem
   - Atualizar variável `api_image` no tfvars
   - `terraform apply`
   - ECS force new deployment

## 🔄 Dependências Entre Módulos

```
ecr → github-oidc
vpc → security-groups → alb
vpc → security-groups → rds
vpc → s3 → iam-ecs → secrets
ecs-cluster → task-definition → service → autoscaling
```

## 📊 Recursos por Módulo

| Módulo              | Recursos AWS Criados                | Custo Estimado (HML/mês) |
| ------------------- | ----------------------------------- | ------------------------ |
| vpc                 | 1 VPC, 2 Subnets, 1 IGW, 1 RT       | $0                       |
| security-groups     | 4 Security Groups                   | $0                       |
| alb                 | 1 ALB, 2 Target Groups, 2 Listeners | ~$25                     |
| ecs-cluster         | 1 Cluster, 1 Log Group              | $0                       |
| ecs-task-definition | 3 Task Definitions, 3 Log Groups    | $0                       |
| ecs-service         | 2 Services (API + Web)              | ~$30                     |
| ecs-autoscaling     | 4 Policies, 4 Alarms                | $2                       |
| s3                  | 1 Bucket                            | ~$5                      |
| rds                 | 1 db.t4g.micro                      | ~$15                     |
| secrets             | 1 Secret                            | $0.40                    |
| iam-ecs             | 3 Roles, 5 Policies                 | $0                       |
| **TOTAL**           |                                     | **~$77/mês**             |

_Custos estimados para ambiente HML com baixo tráfego_

## 🧪 Testing

Antes de aplicar em produção:

1. **Validação**

   ```bash
   terraform validate
   ```

2. **Formatação**

   ```bash
   terraform fmt -recursive
   ```

3. **Plan Review**

   ```bash
   terraform plan -out=tfplan
   ```

4. **Security Scan** (opcional)
   ```bash
   tfsec .
   checkov -d .
   ```

## 📚 Documentação Adicional

- [AWS ECS Best Practices](https://docs.aws.amazon.com/AmazonECS/latest/bestpracticesguide/)
- [Terraform AWS Provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs)
- [../environments/hml/DEPLOY.md](../environments/hml/DEPLOY.md) - Guia de deploy completo

## 🤝 Contribuindo

Ao criar ou modificar módulos:

1. Mantenha os módulos genéricos e reutilizáveis
2. Documente todas as variáveis em `variables.tf`
3. Exponha outputs úteis em `outputs.tf`
4. Use tags consistentes
5. Siga o padrão de nomenclatura: `${var.project_name}-${var.environment}-<resource>`
6. Adicione validações quando apropriado

## 📝 Changelog

### v1.0.0 (2024-10-20)

- ✅ Módulos iniciais criados
- ✅ VPC com subnets públicas
- ✅ ECS Fargate com autoscaling
- ✅ ALB com path-based routing
- ✅ RDS PostgreSQL
- ✅ S3 Storage
- ✅ Secrets Manager
- ✅ GitHub OIDC integration
