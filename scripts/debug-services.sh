#!/bin/bash

################################################################################
# Script para debugar e listar serviços ECS
################################################################################

set -euo pipefail

# Cores
BLUE='\033[0;34m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}╔════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║              🔍 ECS Services Debugger                          ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Parse environment
ENVIRONMENT=${1:-hml}

if [[ ! "$ENVIRONMENT" =~ ^(hml|prd)$ ]]; then
    echo "Uso: $0 [hml|prd]"
    exit 1
fi

CLUSTER_NAME="docera-${ENVIRONMENT}-cluster"

echo -e "${YELLOW}Environment:${NC} $ENVIRONMENT"
echo -e "${YELLOW}Cluster:${NC} $CLUSTER_NAME"
echo ""

# Verificar se cluster existe
echo "1️⃣  Verificando se cluster existe..."
CLUSTER_INFO=$(aws ecs describe-clusters \
    --clusters "$CLUSTER_NAME" \
    --query 'clusters[0]' \
    --output json 2>/dev/null)

CLUSTER_STATUS=$(echo "$CLUSTER_INFO" | jq -r '.status // "NOT_FOUND"')

if [ "$CLUSTER_STATUS" = "NOT_FOUND" ] || [ "$CLUSTER_STATUS" = "null" ]; then
    echo -e "   ❌ Cluster não encontrado: $CLUSTER_NAME"
    echo ""
    echo "Clusters disponíveis:"
    aws ecs list-clusters --query 'clusterArns[*]' --output text | awk -F/ '{print "   • " $NF}'
    exit 1
else
    echo -e "   ✅ Cluster encontrado: $CLUSTER_STATUS"
    echo "   Running tasks: $(echo "$CLUSTER_INFO" | jq -r '.runningTasksCount')"
    echo "   Pending tasks: $(echo "$CLUSTER_INFO" | jq -r '.pendingTasksCount')"
fi

echo ""

# Listar todos os serviços
echo "2️⃣  Listando TODOS os serviços (raw)..."
SERVICE_ARNS=$(aws ecs list-services \
    --cluster "$CLUSTER_NAME" \
    --query 'serviceArns[*]' \
    --output text 2>/dev/null)

if [ -z "$SERVICE_ARNS" ]; then
    echo -e "   ❌ Nenhum serviço encontrado"
    exit 1
fi

echo "$SERVICE_ARNS" | tr '\t' '\n' | while read -r arn; do
    service_name=$(echo "$arn" | awk -F/ '{print $NF}')
    echo "   📦 $service_name"
done

echo ""

# Extrair nomes dos serviços
echo "3️⃣  Serviços extraídos (como o script vê)..."
SERVICE_NAMES=$(echo "$SERVICE_ARNS" | tr '\t' '\n' | awk -F/ '{print $NF}')

for service in $SERVICE_NAMES; do
    echo "   • $service"
done

echo ""

# Filtrar migrations
echo "4️⃣  Após filtrar migrations..."
for service in $SERVICE_NAMES; do
    if [[ ! "$service" =~ migrations ]]; then
        echo -e "   ${GREEN}✅ $service${NC} (será incluído)"
    else
        echo -e "   ${YELLOW}⏭️  $service${NC} (migrations - será ignorado)"
    fi
done

echo ""

# Detalhes de cada serviço
echo "5️⃣  Detalhes dos serviços..."
echo ""

for service in $SERVICE_NAMES; do
    echo "────────────────────────────────────────────────────────────"
    echo "Serviço: $service"
    echo "────────────────────────────────────────────────────────────"
    
    SERVICE_INFO=$(aws ecs describe-services \
        --cluster "$CLUSTER_NAME" \
        --services "$service" \
        --output json 2>/dev/null)
    
    STATUS=$(echo "$SERVICE_INFO" | jq -r '.services[0].status')
    DESIRED=$(echo "$SERVICE_INFO" | jq -r '.services[0].desiredCount')
    RUNNING=$(echo "$SERVICE_INFO" | jq -r '.services[0].runningCount')
    PENDING=$(echo "$SERVICE_INFO" | jq -r '.services[0].pendingCount')
    TASK_DEF=$(echo "$SERVICE_INFO" | jq -r '.services[0].taskDefinition' | awk -F/ '{print $NF}')
    CREATED=$(echo "$SERVICE_INFO" | jq -r '.services[0].createdAt')
    
    echo "Status: $STATUS"
    echo "Desired: $DESIRED | Running: $RUNNING | Pending: $PENDING"
    echo "Task Definition: $TASK_DEF"
    echo "Created: $CREATED"
    
    # Load balancers
    HAS_LB=$(echo "$SERVICE_INFO" | jq -r '.services[0].loadBalancers | length')
    if [ "$HAS_LB" -gt 0 ]; then
        echo "Load Balancer: ✅ Sim"
        TG_ARN=$(echo "$SERVICE_INFO" | jq -r '.services[0].loadBalancers[0].targetGroupArn')
        echo "  Target Group: $(echo "$TG_ARN" | awk -F: '{print $NF}')"
    else
        echo "Load Balancer: ❌ Não"
    fi
    
    echo ""
done

echo "════════════════════════════════════════════════════════════"
echo "🎯 RESUMO"
echo "════════════════════════════════════════════════════════════"
echo ""

TOTAL_SERVICES=$(echo "$SERVICE_NAMES" | wc -l | xargs)
NON_MIGRATION_SERVICES=0

for service in $SERVICE_NAMES; do
    if [[ ! "$service" =~ migrations ]]; then
        NON_MIGRATION_SERVICES=$((NON_MIGRATION_SERVICES + 1))
    fi
done

echo "Total de serviços: $TOTAL_SERVICES"
echo "Serviços normais: $NON_MIGRATION_SERVICES"
echo "Serviços de migration: $((TOTAL_SERVICES - NON_MIGRATION_SERVICES))"
echo ""

# Verificar se API e Web existem
echo "Verificação de serviços esperados:"
for expected in "api" "web" "api-migrations"; do
    full_name="docera-${ENVIRONMENT}-${expected}"
    if echo "$SERVICE_NAMES" | grep -F "$full_name" >/dev/null; then
        echo -e "   ${GREEN}✅ $expected${NC}"
    else
        echo -e "   ${YELLOW}❌ $expected${NC} (não encontrado)"
    fi
done

echo ""

