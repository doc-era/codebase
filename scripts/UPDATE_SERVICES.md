# 🔄 ECS Services Updater

Script para atualizar serviços ECS com as versões mais recentes das Task Definitions.

## 🎯 Para Que Serve

Após fazer push de novas imagens Docker no ECR (via GitHub Actions), use este script para:

1. ✅ **Forçar novo deployment** dos serviços ECS
2. ✅ **Puxar novas imagens** do ECR
3. ✅ **Atualizar task definitions** para a versão mais recente
4. ✅ **Verificar health checks** automaticamente
5. ✅ **Rollback automático** em caso de falha

---

## 🚀 Uso Rápido

### Atualizar Todos os Serviços

```bash
# Atualizar API e Web em HML
./scripts/update-services.sh hml

# Atualizar em PRD
./scripts/update-services.sh prd
```

### Atualizar Serviço Específico

```bash
# Apenas API
./scripts/update-services.sh hml --services api

# Apenas Web
./scripts/update-services.sh hml --services web

# API e Web (explícito)
./scripts/update-services.sh hml --services api,web
```

---

## 📖 Opções Disponíveis

```bash
./scripts/update-services.sh [ENVIRONMENT] [OPTIONS]

OPTIONS:
  --services SERVICE_NAMES     Serviços específicos (api, web, ou api,web)
  --wait true/false            Aguardar estabilização (default: true)
  --timeout SECONDS            Timeout em segundos (default: 600)
  --no-rollback                Desabilitar rollback automático
  --help                       Mostrar ajuda
```

---

## 📊 Exemplo de Execução

```bash
$ ./scripts/update-services.sh hml

╔════════════════════════════════════════════════════════════════╗
║              🔄 ECS Services Updater                           ║
╚════════════════════════════════════════════════════════════════╝

ℹ️  Verificando requisitos...
✅ Requisitos verificados
ℹ️  Listando serviços no cluster docera-hml-cluster...

✅ Serviços a serem atualizados:
  • docera-hml-api
  • docera-hml-web

ℹ️  Configuração:
  Environment: hml
  Cluster: docera-hml-cluster
  Serviços: 2
  Wait for stable: true
  Timeout: 600s
  Auto-rollback: true

⚠️  Continuar com atualização? (y/n): y

════════════════════════════════════════════════════════════
  🔄 Processando: docera-hml-api
════════════════════════════════════════════════════════════

▶️  Atualizando docera-hml-api...
  Desired: 1 | Running: 1 | Task: docera-hml-api:5
✅ Deployment iniciado com task definition: docera-hml-api:6

ℹ️  Aguardando docera-hml-api estabilizar...
  Status: Desired=1 Running=0 Pending=1 ... (15s)
  Status: Desired=1 Running=1 Pending=0 ... (45s)
✅ docera-hml-api estabilizado! (45s)

ℹ️  Verificando health dos targets de docera-hml-api...
✅ Todos os targets estão healthy (1/1)

════════════════════════════════════════════════════════════
  🔄 Processando: docera-hml-web
════════════════════════════════════════════════════════════

▶️  Atualizando docera-hml-web...
  Desired: 1 | Running: 1 | Task: docera-hml-web:3
✅ Deployment iniciado com task definition: docera-hml-web:4

ℹ️  Aguardando docera-hml-web estabilizar...
  Status: Desired=1 Running=1 Pending=0 ... (30s)
✅ docera-hml-web estabilizado! (30s)

ℹ️  Verificando health dos targets de docera-hml-web...
✅ Todos os targets estão healthy (1/1)

════════════════════════════════════════════════════════════
                    📊 RELATÓRIO FINAL
════════════════════════════════════════════════════════════

✅ docera-hml-api
  Desired: 1 | Running: 1
  Task Definition: docera-hml-api:6
  Status: ACTIVE

✅ docera-hml-web
  Desired: 1 | Running: 1
  Task Definition: docera-hml-web:4
  Status: ACTIVE

════════════════════════════════════════════════════════════

✅ Todos os serviços atualizados com sucesso! 🎉
```

---

## 🔄 Workflow Típico

### 1. Após Push de Imagens (GitHub Actions)

```bash
# GitHub Actions terminou de fazer push das imagens
# Tag: hml-v1.2.3

# Atualizar serviços para usar as novas imagens
./scripts/update-services.sh hml
```

### 2. Deploy Apenas da API

```bash
# API foi atualizada, Web não
./scripts/update-services.sh hml --services api
```

### 3. Deploy Rápido (sem aguardar)

```bash
# Iniciar deployment e não aguardar finalizar
./scripts/update-services.sh hml --wait false
```

---

## ⚙️ Funcionalidades

### 🔍 Auto-detecção de Serviços

O script lista automaticamente todos os serviços do cluster (exceto migrations):

```bash
# Detecta: docera-hml-api, docera-hml-web
# Ignora: docera-hml-migrations
```

### 📊 Monitoramento em Tempo Real

Acompanha o status do deployment:

```
Status: Desired=2 Running=1 Pending=1 ... (30s)
```

### 🏥 Health Check Verification

Após deployment, verifica se os targets no ALB estão healthy:

```
✅ Todos os targets estão healthy (2/2)
```

### 🔙 Rollback Automático

Se o deployment falhar, faz rollback para a versão anterior automaticamente:

```
⚠️  Iniciando rollback de docera-hml-api...
ℹ️  Fazendo rollback para: docera-hml-api:5
✅ Rollback iniciado com sucesso
```

### 📈 Relatório Final

Mostra status final de todos os serviços:

```
📊 RELATÓRIO FINAL

✅ docera-hml-api
  Desired: 2 | Running: 2
  Task Definition: docera-hml-api:6
  Status: ACTIVE
```

---

## 🔐 Permissões Necessárias

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ecs:UpdateService",
        "ecs:DescribeServices",
        "ecs:ListServices",
        "ecs:ListTaskDefinitions"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "elasticloadbalancing:DescribeTargetHealth",
        "elasticloadbalancing:DescribeTargetGroups"
      ],
      "Resource": "*"
    }
  ]
}
```

---

## 🔍 Troubleshooting

### ❌ "Timeout atingido"

```bash
# Aumentar timeout para 15 minutos
./scripts/update-services.sh hml --timeout 900
```

### ❌ "Health checks falharam"

Verifique os logs da aplicação:

```bash
# Ver logs da API
aws logs tail /ecs/docera-hml/api --follow

# Ver logs do Web
aws logs tail /ecs/docera-hml/web --follow
```

### ❌ "Rollback automático"

Se o rollback aconteceu, investigue:

1. **Logs da aplicação** - Erros de startup?
2. **Task Definition** - Configuração correta?
3. **Imagem Docker** - Build funcionou?
4. **Variáveis de ambiente** - Secrets corretos?

### ⚠️ "Targets não ficam healthy"

Verifique:

```bash
# Health check path está correto?
# API: /health
# Web: /

# Security Groups permitem tráfego do ALB?
aws ec2 describe-security-groups --group-ids sg-xxx
```

---

## 🎯 Casos de Uso

### Deploy Normal (após CI/CD)

```bash
# 1. GitHub Actions fez push das imagens
# 2. Atualizar todos os serviços
./scripts/update-services.sh hml
```

### Deploy Apenas Backend

```bash
# Mudanças apenas na API
./scripts/update-services.sh hml --services api
```

### Deploy Apenas Frontend

```bash
# Mudanças apenas no Web
./scripts/update-services.sh hml --services web
```

### Deploy com Verificação Manual

```bash
# Atualizar mas não aguardar
./scripts/update-services.sh hml --wait false

# Depois verificar manualmente
aws ecs describe-services --cluster docera-hml-cluster --services docera-hml-api
```

### Deploy sem Rollback Automático

```bash
# Desabilitar rollback (para debugging)
./scripts/update-services.sh hml --no-rollback
```

---

## 💰 Custos

- **ECS Service Update**: Gratuito
- **Health Check Calls**: Gratuito
- **Deployment**: Custo normal das tasks rodando

**Total adicional**: $0 ✅

---

## 🔗 Integração com CI/CD

### GitHub Actions

```yaml
# .github/workflows/deploy.yml
- name: Update ECS Services
  run: |
    ./scripts/update-services.sh hml --wait true
```

### Script Wrapper

```bash
#!/bin/bash
# deploy.sh

# 1. Push imagens
git tag hml-v1.2.3
git push origin hml-v1.2.3

# 2. Aguardar CI/CD
echo "Aguardando CI/CD..."
sleep 300  # 5 minutos

# 3. Atualizar serviços
./scripts/update-services.sh hml
```

---

## 📊 Comparação com Outros Métodos

| Método          | Tempo   | Automação  | Rollback      | Health Check |
| --------------- | ------- | ---------- | ------------- | ------------ |
| **Este Script** | ~1-2min | ✅ Total   | ✅ Automático | ✅ Sim       |
| AWS Console     | ~5min   | ❌ Manual  | ❌ Manual     | ⚠️ Manual    |
| AWS CLI manual  | ~3min   | ⚠️ Parcial | ❌ Manual     | ❌ Não       |
| Terraform       | ~2min   | ✅ IaC     | ⚠️ Difícil    | ❌ Não       |

---

## 💡 Dicas

### Alias Útil

```bash
# Adicionar ao .zshrc ou .bashrc
alias deploy-hml='cd ~/projeto && ./scripts/update-services.sh hml'
alias deploy-prd='cd ~/projeto && ./scripts/update-services.sh prd'
alias deploy-api-hml='cd ~/projeto && ./scripts/update-services.sh hml --services api'
alias deploy-web-hml='cd ~/projeto && ./scripts/update-services.sh hml --services web'
```

### Monitoramento Pós-Deploy

```bash
# Após deploy, monitore por 5 minutos
watch -n 10 'aws ecs describe-services --cluster docera-hml-cluster --services docera-hml-api --query "services[0].[runningCount,desiredCount]" --output text'
```

### Notificações

```bash
# Adicionar webhook ao final do script
curl -X POST $SLACK_WEBHOOK \
  -d '{"text":"✅ Deploy HML completo!"}'
```

---

## 📚 Ver Também

- [run-migrations.sh](./README.md) - Executar migrations no ECS
- [Terraform Outputs](../terraform/environments/hml/outputs.tf) - Informações da infra
- [GitHub Actions](.github/workflows/docker-build.yml) - CI/CD pipeline

---

**Criado**: 2024-10-20  
**Versão**: 1.0.0  
**Mantido por**: DevOps Team
