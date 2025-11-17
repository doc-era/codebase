# Resumo das Otimizações de Custo Implementadas

## ✅ Implementações Realizadas

### 1. Lambda PRD Timeout Otimizado

- **Arquivo:** `terraform/environments/prd/main.tf`
- **Mudança:** Timeout reduzido de 30s para 15s
- **Economia:** ~$0.50/mês

### 2. CloudWatch Logs Retention para RDS

- **Arquivos modificados:**
  - `terraform/modules/rds/main.tf` - Adicionados recursos para log groups
  - `terraform/modules/rds/variables.tf` - Adicionada variável `log_retention_days`
  - `terraform/environments/hml/main.tf` - Passando `log_retention_days`
  - `terraform/environments/prd/main.tf` - Passando `log_retention_days`
- **Mudança:** Log groups do RDS agora têm retention policy configurada
- **Economia:** ~$5-15/mês (dependendo do volume de logs)

### 3. Script de Import para Log Groups Existentes

- **Arquivo:** `terraform/scripts/import-rds-log-groups.sh`
- **Função:** Importa log groups do RDS existentes para o Terraform
- **Uso:** `./terraform/scripts/import-rds-log-groups.sh [hml|prd]`

### 4. Relatório de Análise de Custos

- **Arquivo:** `terraform/COST_OPTIMIZATION_REPORT.md`
- **Conteúdo:** Análise completa via AWS CLI com oportunidades identificadas

## 📋 Próximos Passos Recomendados

### ⚠️ IMPORTANTE: Importar Log Groups Existentes

Antes de aplicar as mudanças do Terraform, você precisa importar os log groups que já existem:

```bash
# Para ambiente HML
cd terraform/environments/hml
../../scripts/import-rds-log-groups.sh hml

# Para ambiente PRD
cd terraform/environments/prd
../../scripts/import-rds-log-groups.sh prd
```

**OU manualmente:**

```bash
# HML
cd terraform/environments/hml
terraform import module.rds.aws_cloudwatch_log_group.postgresql "/aws/rds/instance/docera-hml-20251020025030465300000002/postgresql"
terraform import module.rds.aws_cloudwatch_log_group.upgrade "/aws/rds/instance/docera-hml-20251020025030465300000002/upgrade"

# PRD
cd terraform/environments/prd
terraform import module.rds.aws_cloudwatch_log_group.postgresql "/aws/rds/instance/docera-prd-20251022165713707100000011/postgresql"
terraform import module.rds.aws_cloudwatch_log_group.upgrade "/aws/rds/instance/docera-prd-20251022165713707100000011/upgrade"
```

### Aplicar Mudanças do Terraform

Após importar os log groups:

```bash
cd terraform/environments/hml
terraform init -upgrade
terraform plan  # Verificar mudanças
terraform apply

cd ../prd
terraform init -upgrade
terraform plan  # Verificar mudanças
terraform apply
```

### Ações Manuais Adicionais

1. **Deletar Snapshots RDS Antigos**

   ```bash
   # Listar snapshots antigos (> 7 dias)
   aws rds describe-db-snapshots \
     --region us-east-1 \
     --db-instance-identifier docera-hml-20251020025030465300000002 \
     --query 'DBSnapshots[?SnapshotCreateTime<`2024-12-10`].[DBSnapshotIdentifier,SnapshotCreateTime]' \
     --output table

   # Deletar snapshots específicos
   aws rds delete-db-snapshot --db-snapshot-identifier <snapshot-id>
   ```

2. **Verificar Log Groups do RDS Após Aplicar**

   ```bash
   aws logs describe-log-groups \
     --region us-east-1 \
     --log-group-name-prefix "/aws/rds/instance" \
     --query 'logGroups[*].[logGroupName,retentionInDays]' \
     --output table
   ```

3. **Revisar Bucket S3 "docera-dev-local"**
   - Verificar se ainda é necessário
   - Se não, fazer backup e deletar

## 💰 Economia Total Estimada

| Otimização               | Economia Mensal | Status                          |
| ------------------------ | --------------- | ------------------------------- |
| Lambda PRD timeout       | $0.50           | ✅ Implementado                 |
| RDS Log Groups retention | $5-15           | ✅ Implementado (requer import) |
| RDS Snapshots (manual)   | $2-5            | ⏳ Pendente                     |
| **TOTAL**                | **~$8-21/mês**  |                                 |

## ⚠️ Notas Importantes

1. **Log Groups do RDS**: Os log groups são criados automaticamente pelo RDS quando `enabled_cloudwatch_logs_exports` está configurado. O Terraform agora gerencia esses recursos para aplicar retention policy, mas **você precisa importá-los primeiro** se já existirem.

2. **Snapshots**: A deleção de snapshots antigos deve ser feita manualmente após verificar que não são necessários.

3. **Backup Retention**: Já otimizado para 1 dia em HML (excelente decisão do usuário).

4. **Monitoramento**: Após aplicar as mudanças, monitorar:
   - Performance do Lambda (verificar se 15s é suficiente)
   - Volume de logs do RDS
   - Custos via AWS Cost Explorer

## 🔍 Comandos Úteis para Monitoramento Contínuo

```bash
# Verificar custos por serviço (últimos 30 dias)
aws ce get-cost-and-usage \
  --time-period Start=$(date -u -v-30d +%Y-%m-%d),End=$(date -u +%Y-%m-%d) \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=SERVICE

# Verificar tamanho dos log groups
aws logs describe-log-groups \
  --region us-east-1 \
  --query 'logGroups[*].[logGroupName,retentionInDays,storedBytes]' \
  --output table | sort -k3 -n

# Verificar recursos em execução
aws ecs list-services --cluster docera-hml-cluster --region us-east-1
aws rds describe-db-instances --region us-east-1 --query 'DBInstances[*].[DBInstanceIdentifier,DBInstanceClass]' --output table
```
