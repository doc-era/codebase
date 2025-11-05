# 🛠️ Scripts Utilitários

Scripts auxiliares para operações de infraestrutura e deployment.

## 📋 Scripts Disponíveis

### 🔄 `update-services.sh`

Script para atualizar serviços ECS com as versões mais recentes das Task Definitions após push de novas imagens.

**Uso rápido:**

```bash
# Atualizar todos os serviços (API + Web)
./scripts/update-services.sh hml

# Atualizar apenas API
./scripts/update-services.sh hml --services api
```

**Ver documentação completa:** [UPDATE_SERVICES.md](./UPDATE_SERVICES.md)

---

### 🚀 `run-migrations.sh`

Script para executar migrations no ECS Fargate de forma segura e com logs em tempo real.

#### Features

- ✅ **Auto-detecção de rede** - Busca automaticamente VPC, Subnets e Security Groups
- ✅ **Logs em tempo real** - Acompanha execução das migrations
- ✅ **Timeout configurável** - Previne travamentos
- ✅ **Verificação de resultado** - Exit code e stop reason
- ✅ **Interface colorida** - Output claro e organizado
- ✅ **Suporte HML e PRD** - Ambientes isolados

---

### 🔐 `convert-pfx-to-p12.sh`

Script para converter certificados digitais de formato PFX para P12 usando OpenSSL.

#### Features

- ✅ **Validação automática** - Verifica certificados de entrada e saída
- ✅ **Senhas flexíveis** - Mantém ou altera senha durante conversão
- ✅ **Informações detalhadas** - Exibe dados do certificado
- ✅ **Modo verbose** - Debug detalhado do OpenSSL
- ✅ **Interface colorida** - Output claro e organizado
- ✅ **Proteção contra sobrescrita** - Confirmação antes de sobrescrever arquivos

**Uso básico:**

```bash
# Conversão simples (mantém a mesma senha)
./scripts/convert-pfx-to-p12.sh -i certificate.pfx -o certificate.p12 -p "mypassword"

# Conversão alterando a senha
./scripts/convert-pfx-to-p12.sh -i cert.pfx -o cert.p12 -p "oldpass" --output-password "newpass"

# Modo verbose para debug
./scripts/convert-pfx-to-p12.sh -i certificate.pfx -o certificate.p12 -p "mypassword" -v
```

**Parâmetros:**

- `-i, --input` - Caminho do arquivo PFX de entrada (obrigatório)
- `-o, --output` - Caminho do arquivo P12 de saída (obrigatório)
- `-p, --password` - Senha do certificado de entrada (obrigatório)
- `--output-password` - Senha do certificado de saída (opcional, padrão: mesma da entrada)
- `-v, --verbose` - Modo verbose com saída detalhada do OpenSSL
- `-h, --help` - Exibe ajuda

**Ver documentação completa:** [CERTIFICATE_CONVERSION_GUIDE.md](./CERTIFICATE_CONVERSION_GUIDE.md)

---

### 📤 `upload-certificate-to-secrets.sh`

Script para fazer upload de certificados P12/PFX para o AWS Secrets Manager.

**Uso básico:**

```bash
# Upload para homologação
./scripts/upload-certificate-to-secrets.sh -f certificate.p12 -p "mypassword" -e hml

# Upload para produção com informações customizadas
./scripts/upload-certificate-to-secrets.sh -f cert.p12 -p "pass123" -e prd \
  --platform-name "Minha Empresa" \
  --platform-email "docs@empresa.com"
```

---

## 🎯 Uso

### Forma Mais Simples (Recomendada)

```bash
# Executar em HML (auto-detecta toda configuração)
./scripts/run-migrations.sh hml

# Executar em PRD
./scripts/run-migrations.sh prd
```

### Com Configuração Manual

```bash
# Especificar rede manualmente
./scripts/run-migrations.sh hml \
  --subnets subnet-abc123,subnet-def456 \
  --security-group sg-xyz789
```

### Opções Avançadas

```bash
# Task definition específica
./scripts/run-migrations.sh hml --task-def docera-hml-migrations:5

# Timeout customizado (10 minutos)
./scripts/run-migrations.sh hml --timeout 600

# Sem seguir logs
./scripts/run-migrations.sh hml --follow-logs false

# Cluster customizado
./scripts/run-migrations.sh hml --cluster my-custom-cluster
```

---

## 📖 Exemplos Completos

### Exemplo 1: Primeiro Deploy HML

```bash
# Após terraform apply e push de imagens
cd scripts
./run-migrations.sh hml
```

**Output esperado:**

```
╔════════════════════════════════════════════════════════════════╗
║              🚀 ECS Migrations Runner                          ║
╚════════════════════════════════════════════════════════════════╝

ℹ️  Verificando requisitos...
✅ Requisitos verificados
ℹ️  Auto-detectando configuração de rede...
ℹ️  VPC encontrada: vpc-xxx
ℹ️  Subnets encontradas: subnet-xxx,subnet-yyy
ℹ️  Security Group encontrado: sg-zzz

ℹ️  Configuração:
  Environment: hml
  Cluster: docera-hml-cluster
  Task Definition: docera-hml-migrations
  Subnets: subnet-xxx,subnet-yyy
  Security Group: sg-zzz

⚠️  Continuar? (y/n): y

ℹ️  Executando migrations no ECS...
✅ Task iniciada: arn:aws:ecs:...

ℹ️  Seguindo logs em tempo real...
════════════════════════════════════════════════════════════
                    📋 LOGS EM TEMPO REAL
════════════════════════════════════════════════════════════
[INFO] Starting migrations...
[INFO] Running migration: 001_create_users_table
[INFO] Running migration: 002_create_organizations_table
[SUCCESS] All migrations completed successfully!
════════════════════════════════════════════════════════════

✅ Migrations executadas com sucesso! 🎉
```

### Exemplo 2: Troubleshooting com Logs

```bash
# Executar e salvar logs em arquivo
./run-migrations.sh hml 2>&1 | tee migrations.log
```

### Exemplo 3: Ambiente PRD com Validação

```bash
# PRD requer confirmação extra
./run-migrations.sh prd

# Output adicional:
⚠️  ATENÇÃO: Executando em PRODUÇÃO!
⚠️  Continuar? (y/n):
```

---

## 🔍 Troubleshooting

### Erro: "AWS CLI não encontrado"

```bash
# macOS
brew install awscli

# Linux
sudo apt install awscli
```

### Erro: "Credenciais AWS não configuradas"

```bash
aws configure
# Ou use AWS SSO
aws sso login
```

### Erro: "VPC não encontrada automaticamente"

Use configuração manual:

```bash
# Busque os IDs necessários
aws ec2 describe-vpcs --filters "Name=tag:Name,Values=docera-hml-vpc"
aws ec2 describe-subnets --filters "Name=vpc-id,Values=vpc-xxx"
aws ec2 describe-security-groups --filters "Name=vpc-id,Values=vpc-xxx"

# Execute com config manual
./run-migrations.sh hml \
  --subnets subnet-xxx,subnet-yyy \
  --security-group sg-zzz
```

### Erro: "Task ARN não retornado"

Verifique se:

1. ✅ Task definition existe: `aws ecs list-task-definitions`
2. ✅ Cluster existe: `aws ecs list-clusters`
3. ✅ Imagem foi enviada ao ECR: `aws ecr list-images --repository-name docera-hml-api-migrations`

### Erro: "Timeout atingido"

```bash
# Aumente o timeout
./run-migrations.sh hml --timeout 900  # 15 minutos
```

### Task falhou mas não sei por quê

```bash
# Ver logs completos no CloudWatch
aws logs tail /ecs/docera-hml/migrations --follow

# Ou busque o Task ARN e investigue
aws ecs describe-tasks --cluster docera-hml-cluster --tasks <task-arn>
```

---

## 📊 Fluxo de Execução

```
1. Parse de argumentos
   ↓
2. Verificar requisitos (AWS CLI, credenciais)
   ↓
3. Auto-detectar rede (ou usar manual)
   ↓
4. Confirmar execução
   ↓
5. Executar task ECS
   ↓
6. Seguir logs em tempo real
   ↓
7. Aguardar conclusão (com timeout)
   ↓
8. Verificar exit code
   ↓
9. Mostrar resultado final
```

---

## ⚙️ Configuração Avançada

### Variáveis de Ambiente

```bash
# Região AWS (default: us-east-1)
export AWS_REGION=us-east-1

# Profile AWS
export AWS_PROFILE=docera-hml

# Debug mode
export AWS_CLI_DEBUG=1
```

### Integração com CI/CD

```yaml
# .github/workflows/deploy.yml
- name: Run Migrations
  run: |
    ./scripts/run-migrations.sh hml \
      --follow-logs false \
      --timeout 300
```

### Monitoramento

```bash
# Criar alerta para falhas
aws cloudwatch put-metric-alarm \
  --alarm-name migrations-failed \
  --alarm-description "Alert when migrations fail" \
  --metric-name TasksFailed \
  --namespace AWS/ECS \
  --statistic Sum \
  --period 300 \
  --threshold 1 \
  --comparison-operator GreaterThanThreshold
```

---

## 🔐 Permissões Necessárias

O usuário/role AWS precisa das seguintes permissões:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["ecs:RunTask", "ecs:DescribeTasks", "ecs:ListTasks"],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "logs:GetLogEvents",
        "logs:DescribeLogStreams",
        "logs:FilterLogEvents",
        "logs:Tail"
      ],
      "Resource": "arn:aws:logs:*:*:log-group:/ecs/docera-*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "ec2:DescribeVpcs",
        "ec2:DescribeSubnets",
        "ec2:DescribeSecurityGroups"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": ["iam:PassRole"],
      "Resource": "arn:aws:iam::*:role/docera-*"
    }
  ]
}
```

---

## 📈 Métricas

### Tempo de Execução Típico

| Migrations | Tempo   |
| ---------- | ------- |
| 0-5        | ~30s    |
| 5-10       | ~1min   |
| 10-20      | ~2min   |
| 20+        | ~3-5min |

### Custos

- **ECS Fargate Task**: ~$0.01 por execução (256 CPU, 512 MB)
- **CloudWatch Logs**: ~$0.001 por execução
- **Total**: **< $0.02 por execução** ✅

---

## 🎓 Tips & Tricks

### Execução em Dry-Run Mode

Adicione `--dry-run` para simular:

```bash
# Adicione ao final do script antes de run_ecs_task():
if [ "$DRY_RUN" == "true" ]; then
    print_info "DRY RUN: Simulando execução..."
    print_info "Comando: aws ecs run-task ..."
    exit 0
fi
```

### Notificações Slack

```bash
# Adicione webhook no final do script
if [ $? -eq 0 ]; then
    curl -X POST $SLACK_WEBHOOK \
      -H 'Content-Type: application/json' \
      -d '{"text":"✅ Migrations HML executadas com sucesso!"}'
fi
```

### Log Aggregation

```bash
# Salvar todos os logs
./run-migrations.sh hml 2>&1 | \
  tee migrations-$(date +%Y%m%d-%H%M%S).log
```

---

## 📚 Referências

- [AWS ECS Run Task](https://docs.aws.amazon.com/cli/latest/reference/ecs/run-task.html)
- [CloudWatch Logs Tail](https://docs.aws.amazon.com/cli/latest/reference/logs/tail.html)
- [ECS Task Networking](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-networking.html)

---

**Criado**: 2024-10-20  
**Versão**: 1.0.0  
**Mantido por**: DevOps Team
