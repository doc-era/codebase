# Relatório de Análise de Custos AWS - Docera

**Data:** 2024-12-17  
**Conta AWS:** 590184035915

## 📊 Resumo Executivo

Análise realizada via AWS CLI identificou várias oportunidades de economia sem comprometer funcionalidades críticas.

## 🔍 Recursos Identificados

### ECS Clusters

- ✅ `docera-hml-cluster` - 2 serviços (API + Web) rodando
- ✅ `docera-prd-cluster` - Configurado

### RDS Instances

- ✅ `docera-hml-20251020025030465300000002` - db.t4g.micro, 20GB, Backup: 1 dia
- ✅ `docera-prd-20251022165713707100000011` - db.t4g.micro, 20GB, Backup: 1 dia

### Load Balancers

- ✅ `docera-hml-alb` - Application Load Balancer (internet-facing)
- ✅ `docera-prd-alb` - Application Load Balancer (internet-facing)

### NAT Gateways

- ⚠️ **2 NAT Gateways ativos** (HML + PRD)
- 💰 **Custo:** ~$32/mês cada = **~$64/mês total**

### Lambda Functions

- ✅ `docera-hml-cron-invoker` - 128MB, 15s timeout (otimizado)
- ⚠️ `docera-prd-cron-invoker` - 128MB, **30s timeout** (pode otimizar)

## 💰 Oportunidades de Economia Identificadas

### 🔴 Prioridade ALTA (Economia Imediata)

#### 1. CloudWatch Logs sem Retention Policy

**Impacto:** Alto - Custos acumulativos  
**Economia estimada:** ~$5-15/mês

**Problema identificado:**

- `/aws/rds/instance/docera-hml-.../postgresql` - **158MB** sem retention (None)
- `/ecs/docera-hml/api` - **205MB** com apenas 1 dia
- `RDSOSMetrics` - **110MB** com 30 dias (pode reduzir para 7)

**Ação recomendada:**

```terraform
# Adicionar retention policy para log groups sem retention
# Em terraform/modules/rds/main.tf ou criar log group separado
```

#### 2. RDS Snapshots Antigos

**Impacto:** Médio  
**Economia estimada:** ~$2-5/mês

**Problema identificado:**

- **13 snapshots** do HML sendo mantidos
- Com backup retention de 1 dia, snapshots antigos podem ser deletados
- Snapshot mais antigo: 2024-11-12 (mais de 1 mês)

**Ação recomendada:**

```bash
# Deletar snapshots antigos manualmente ou via script
aws rds delete-db-snapshot --db-snapshot-identifier <snapshot-id>
```

#### 3. Lambda PRD Timeout

**Impacto:** Baixo  
**Economia estimada:** ~$0.50/mês

**Problema identificado:**

- `docera-prd-cron-invoker` ainda tem timeout de 30s
- HML já foi otimizado para 15s

**Ação recomendada:**

- Atualizar `terraform/environments/prd/main.tf` para timeout de 15s

### 🟡 Prioridade MÉDIA (Economia Moderada)

#### 4. S3 Bucket "docera-dev-local"

**Impacto:** Baixo  
**Economia estimada:** Variável (depende do tamanho)

**Problema identificado:**

- Bucket `docera-dev-local` existe mas pode não ser necessário em produção

**Ação recomendada:**

- Verificar se ainda é necessário
- Se não, deletar após backup

#### 5. CloudWatch Logs Retention Inconsistente

**Impacto:** Médio  
**Economia estimada:** ~$2-5/mês

**Problema identificado:**

- Log groups com retentions diferentes (1 dia, 7 dias, 30 dias, None)
- Alguns log groups muito grandes sem retention adequada

**Ação recomendada:**

- Padronizar retention policies
- Reduzir `RDSOSMetrics` de 30 para 7 dias

### 🟢 Prioridade BAIXA (Considerações Futuras)

#### 6. NAT Gateway em PRD

**Impacto:** Alto custo, mas necessário para HA  
**Economia potencial:** ~$32/mês (se usar single NAT)

**Observação:**

- PRD tem `single_nat_gateway = true` no terraform.tfvars
- Mas há 2 NAT Gateways ativos (possível inconsistência)
- Para produção, recomenda-se manter múltiplos NATs para alta disponibilidade

**Ação recomendada:**

- Verificar se ambos NATs são necessários
- Se não, consolidar para 1 NAT Gateway em PRD também

## 📋 Checklist de Ações Recomendadas

### Imediatas (Esta Semana)

- [ ] Adicionar retention policy para log groups sem retention
- [ ] Deletar snapshots RDS antigos (> 7 dias)
- [ ] Otimizar Lambda PRD timeout (30s → 15s)
- [ ] Verificar necessidade do bucket S3 "docera-dev-local"

### Curto Prazo (Este Mês)

- [ ] Padronizar CloudWatch Logs retention policies
- [ ] Reduzir RDSOSMetrics retention (30 → 7 dias)
- [ ] Revisar NAT Gateway configuration em PRD

### Médio Prazo (Próximos 3 Meses)

- [ ] Implementar lifecycle policies mais agressivas no S3
- [ ] Considerar Reserved Instances para RDS PRD (se uso contínuo)
- [ ] Monitorar e otimizar data transfer costs

## 💵 Estimativa Total de Economia

| Categoria       | Economia Mensal | Economia Anual |
| --------------- | --------------- | -------------- |
| CloudWatch Logs | $5-15           | $60-180        |
| RDS Snapshots   | $2-5            | $24-60         |
| Lambda PRD      | $0.50           | $6             |
| S3 Bucket       | Variável        | Variável       |
| **TOTAL**       | **~$8-21**      | **~$90-246**   |

## 📝 Notas Importantes

1. **Backup Retention**: Já otimizado para 1 dia em HML (excelente!)
2. **VPC Endpoints**: Já desabilitados (economizando ~$73/mês)
3. **NAT Gateways**: Configuração atual está adequada para alta disponibilidade
4. **ECS Fargate**: Recursos já estão bem dimensionados

## 🔧 Comandos Úteis para Monitoramento

```bash
# Verificar custos por serviço (requer permissões Cost Explorer)
aws ce get-cost-and-usage \
  --time-period Start=2024-12-01,End=2024-12-31 \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=SERVICE

# Listar snapshots RDS antigos (> 7 dias)
aws rds describe-db-snapshots \
  --region us-east-1 \
  --query 'DBSnapshots[?SnapshotCreateTime<`2024-12-10`].[DBSnapshotIdentifier,SnapshotCreateTime]' \
  --output table

# Verificar tamanho dos log groups
aws logs describe-log-groups \
  --region us-east-1 \
  --query 'logGroups[*].[logGroupName,retentionInDays,storedBytes]' \
  --output table | sort -k3 -n
```

## ✅ Conclusão

A infraestrutura já possui várias otimizações implementadas. As oportunidades identificadas podem gerar economia adicional de **~$90-246/ano** sem comprometer funcionalidades ou disponibilidade.

**Recomendação:** Implementar as ações de Prioridade ALTA primeiro, pois têm maior impacto e menor risco.
