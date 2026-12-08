#!/bin/bash

# Script para importar log groups do RDS existentes para o Terraform
# Uso: ./import-rds-log-groups.sh [hml|prd]

set -euo pipefail

ENVIRONMENT=${1:-hml}

if [ "$ENVIRONMENT" != "hml" ] && [ "$ENVIRONMENT" != "prd" ]; then
  echo "Erro: Ambiente deve ser 'hml' ou 'prd'"
  exit 1
fi

cd "$(dirname "$0")/../environments/$ENVIRONMENT"

echo "🔍 Verificando log groups do RDS para ambiente: $ENVIRONMENT"
echo ""

# Obter o identifier do RDS
RDS_IDENTIFIER=$(aws rds describe-db-instances \
  --region us-east-1 \
  --query "DBInstances[?contains(DBInstanceIdentifier, 'docera-$ENVIRONMENT')].DBInstanceIdentifier" \
  --output text | head -1)

if [ -z "$RDS_IDENTIFIER" ]; then
  echo "❌ Erro: Não foi possível encontrar RDS instance para ambiente $ENVIRONMENT"
  exit 1
fi

echo "✅ RDS Instance encontrado: $RDS_IDENTIFIER"
echo ""

# Nomes dos log groups
POSTGRESQL_LOG_GROUP="/aws/rds/instance/$RDS_IDENTIFIER/postgresql"
UPGRADE_LOG_GROUP="/aws/rds/instance/$RDS_IDENTIFIER/upgrade"

# Verificar se os log groups existem
echo "🔍 Verificando se os log groups existem..."
if aws logs describe-log-groups --region us-east-1 --log-group-name-prefix "$POSTGRESQL_LOG_GROUP" --query 'logGroups[0].logGroupName' --output text | grep -F "$POSTGRESQL_LOG_GROUP" >/dev/null; then
  echo "✅ Log group PostgreSQL encontrado: $POSTGRESQL_LOG_GROUP"
else
  echo "⚠️  Log group PostgreSQL não encontrado: $POSTGRESQL_LOG_GROUP"
  echo "   (Pode ser criado automaticamente quando o RDS exportar logs)"
fi

if aws logs describe-log-groups --region us-east-1 --log-group-name-prefix "$UPGRADE_LOG_GROUP" --query 'logGroups[0].logGroupName' --output text | grep -F "$UPGRADE_LOG_GROUP" >/dev/null; then
  echo "✅ Log group Upgrade encontrado: $UPGRADE_LOG_GROUP"
else
  echo "⚠️  Log group Upgrade não encontrado: $UPGRADE_LOG_GROUP"
  echo "   (Pode ser criado automaticamente quando o RDS exportar logs)"
fi

echo ""
echo "📥 Importando log groups para o Terraform..."
echo ""

# Importar log group PostgreSQL
if aws logs describe-log-groups --region us-east-1 --log-group-name-prefix "$POSTGRESQL_LOG_GROUP" --query 'logGroups[0].logGroupName' --output text | grep -F "$POSTGRESQL_LOG_GROUP" >/dev/null; then
  echo "Importando: module.rds.aws_cloudwatch_log_group.postgresql"
  terraform import "module.rds.aws_cloudwatch_log_group.postgresql" "$POSTGRESQL_LOG_GROUP" || {
    echo "⚠️  Erro ao importar PostgreSQL log group (pode já estar importado)"
  }
else
  echo "⏭️  Pulando import do PostgreSQL log group (não existe ainda)"
fi

# Importar log group Upgrade
if aws logs describe-log-groups --region us-east-1 --log-group-name-prefix "$UPGRADE_LOG_GROUP" --query 'logGroups[0].logGroupName' --output text | grep -F "$UPGRADE_LOG_GROUP" >/dev/null; then
  echo "Importando: module.rds.aws_cloudwatch_log_group.upgrade"
  terraform import "module.rds.aws_cloudwatch_log_group.upgrade" "$UPGRADE_LOG_GROUP" || {
    echo "⚠️  Erro ao importar Upgrade log group (pode já estar importado)"
  }
else
  echo "⏭️  Pulando import do Upgrade log group (não existe ainda)"
fi

echo ""
echo "✅ Importação concluída!"
echo ""
echo "📋 Próximos passos:"
echo "   1. Execute 'terraform plan' para verificar as mudanças"
echo "   2. Execute 'terraform apply' para aplicar a retention policy"

