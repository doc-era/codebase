#!/bin/bash

################################################################################
# Script para atualizar serviços ECS com novas Task Definitions
################################################################################

set -euo pipefail

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

# Função para print colorido
print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_step() {
    echo -e "${PURPLE}▶️  $1${NC}"
}

# Função para mostrar uso
usage() {
    cat << EOF
${BLUE}
╔════════════════════════════════════════════════════════════════╗
║              🔄 ECS Services Updater                           ║
╚════════════════════════════════════════════════════════════════╝
${NC}

Uso: $0 [ENVIRONMENT] [OPTIONS]

${YELLOW}ENVIRONMENTS:${NC}
  hml         Atualizar serviços em Homologação
  prd         Atualizar serviços em Produção

${YELLOW}OPTIONS:${NC}
  --cluster CLUSTER_NAME       Nome do cluster ECS (default: docera-{env}-cluster)
  --services SERVICE_NAMES     Serviços específicos separados por vírgula (default: todos)
                               Ex: api,web ou apenas api
  --force-new-deployment       Forçar novo deployment (default: true)
  --wait                       Aguardar serviços estabilizarem (default: true)
  --timeout SECONDS            Timeout para aguardar (default: 600)
  --no-rollback                Não fazer rollback automático em caso de falha
  --skip-migrations            Pular execução de migrations
  --yes, -y                    Pular confirmação (auto-aprovar; em prd ainda é
                               preciso digitar o nome do ambiente)
  --help                       Mostrar esta ajuda

${YELLOW}EXAMPLES:${NC}
  # Atualizar todos os serviços em HML
  $0 hml

  # Atualizar apenas API em PRD
  $0 prd --services api

  # Atualizar API e Web sem aguardar
  $0 hml --services api,web --wait false

  # Atualizar com timeout de 10 minutos
  $0 hml --timeout 600

  # Atualizar sem rodar migrations (útil para rollback)
  $0 hml --skip-migrations

  # Atualizar sem confirmação (para CI/CD)
  $0 hml --yes

${YELLOW}WHAT IT DOES:${NC}
  1. Executa migrations no banco de dados (a menos que --skip-migrations)
  2. Lista todos os serviços do cluster
  3. Força novo deployment de cada serviço
  4. Aguarda serviços estabilizarem
  5. Verifica health checks dos targets
  6. Mostra status final de cada serviço
  7. Faz rollback automático em caso de falha (a menos que --no-rollback)

${YELLOW}REQUIREMENTS:${NC}
  - AWS CLI v2 instalado
  - Credenciais AWS configuradas
  - Permissões para ECS e ELB

EOF
    exit 0
}

# Verificar requisitos
check_requirements() {
    print_info "Verificando requisitos..."
    
    # Verificar AWS CLI
    if ! command -v aws &> /dev/null; then
        print_error "AWS CLI não encontrado. Instale com: brew install awscli"
        exit 1
    fi
    
    # Verificar credenciais AWS
    if ! aws sts get-caller-identity &> /dev/null; then
        print_error "Credenciais AWS não configuradas ou inválidas"
        print_info "Execute: aws configure"
        exit 1
    fi
    
    print_success "Requisitos verificados"
}

# Parse de argumentos
parse_args() {
    ENVIRONMENT=""
    CLUSTER_NAME=""
    SERVICES=""
    FORCE_NEW_DEPLOYMENT=true
    WAIT_FOR_STABLE=true
    TIMEOUT=600
    AUTO_ROLLBACK=true
    SKIP_MIGRATIONS=false
    AUTO_APPROVE=false
    
    if [ $# -eq 0 ] || [ "$1" == "--help" ] || [ "$1" == "-h" ]; then
        usage
    fi
    
    ENVIRONMENT=$1
    shift
    
    if [[ ! "$ENVIRONMENT" =~ ^(hml|prd)$ ]]; then
        print_error "Environment inválido: $ENVIRONMENT"
        echo ""
        usage
    fi
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --cluster)
                CLUSTER_NAME="${2:-}"
                shift 2
                ;;
            --services)
                SERVICES="${2:-}"
                shift 2
                ;;
            --force-new-deployment)
                FORCE_NEW_DEPLOYMENT="${2:-}"
                shift 2
                ;;
            --wait)
                WAIT_FOR_STABLE="${2:-}"
                shift 2
                ;;
            --timeout)
                TIMEOUT="${2:-}"
                shift 2
                ;;
            --no-rollback)
                AUTO_ROLLBACK=false
                shift
                ;;
            --skip-migrations)
                SKIP_MIGRATIONS=true
                shift
                ;;
            --yes|-y)
                AUTO_APPROVE=true
                shift
                ;;
            *)
                print_error "Opção desconhecida: $1"
                usage
                ;;
        esac
    done
    
    # Defaults
    CLUSTER_NAME="${CLUSTER_NAME:-docera-${ENVIRONMENT}-cluster}"
}

# Listar serviços do cluster
list_services() {
    print_info "Listando serviços no cluster $CLUSTER_NAME..."
    
    AVAILABLE_SERVICES=$(aws ecs list-services \
        --cluster "$CLUSTER_NAME" \
        --query 'serviceArns[*]' \
        --output text 2>/dev/null | tr '\t' '\n' | awk -F/ '{print $NF}') || AVAILABLE_SERVICES=""
    
    if [ -z "$AVAILABLE_SERVICES" ]; then
        print_error "Nenhum serviço encontrado no cluster"
        print_info "Clusters disponíveis:"
        aws ecs list-clusters --query 'clusterArns[*]' --output text | awk -F/ '{print "  • " $NF}'
        exit 1
    fi
    
    # Debug: mostrar todos os serviços encontrados
    print_info "Serviços encontrados no cluster:"
    for svc in $AVAILABLE_SERVICES; do
        echo "  • $svc"
    done
    echo ""
    
    # Filtrar serviços se especificados
    if [ -n "$SERVICES" ]; then
        print_info "Filtrando serviços específicos: $SERVICES"
        IFS=',' read -ra SERVICE_ARRAY <<< "$SERVICES"
        SERVICES_TO_UPDATE=()
        
        for service in "${SERVICE_ARRAY[@]}"; do
            service=$(echo "$service" | xargs) # trim
            full_name="docera-${ENVIRONMENT}-${service}"
            
            print_info "Procurando: $full_name"
            if echo "$AVAILABLE_SERVICES" | grep -F "$full_name" >/dev/null; then
                SERVICES_TO_UPDATE+=("$full_name")
                print_success "✓ Encontrado: $full_name"
            else
                print_warning "✗ Não encontrado: $full_name"
                print_info "   Disponíveis contendo '$service':"
                echo "$AVAILABLE_SERVICES" | grep "$service" | sed 's/^/     • /' || echo "     (nenhum)"
            fi
        done
        
        if [ ${#SERVICES_TO_UPDATE[@]} -eq 0 ]; then
            print_error "Nenhum serviço válido para atualizar"
            exit 1
        fi
    else
        # Usar todos os serviços exceto migrations
        print_info "Filtrando migrations..."
        SERVICES_TO_UPDATE=()
        for service in $AVAILABLE_SERVICES; do
            if [[ ! "$service" =~ migrations ]]; then
                SERVICES_TO_UPDATE+=("$service")
                echo "  ✓ Incluído: $service"
            else
                echo "  ⏭️  Ignorado (migrations): $service"
            fi
        done

        if [ ${#SERVICES_TO_UPDATE[@]} -eq 0 ]; then
            print_error "Nenhum serviço para atualizar (apenas migrations encontradas)"
            exit 1
        fi
    fi
    
    echo ""
    print_success "Serviços a serem atualizados:"
    for service in "${SERVICES_TO_UPDATE[@]}"; do
        echo "  • $service"
    done
    echo ""
}

# Obter informações do serviço
get_service_info() {
    local service=$1
    
    SERVICE_INFO=$(aws ecs describe-services \
        --cluster "$CLUSTER_NAME" \
        --services "$service" \
        --output json 2>/dev/null)
    
    CURRENT_DESIRED=$(echo "$SERVICE_INFO" | jq -r '.services[0].desiredCount')
    CURRENT_RUNNING=$(echo "$SERVICE_INFO" | jq -r '.services[0].runningCount')
    CURRENT_TASK_DEF=$(echo "$SERVICE_INFO" | jq -r '.services[0].taskDefinition' | awk -F/ '{print $NF}')
    
    echo "  Desired: $CURRENT_DESIRED | Running: $CURRENT_RUNNING | Task: $CURRENT_TASK_DEF"
}

# Forçar novo deployment com task definition mais recente
force_new_deployment() {
    local service=$1
    
    print_step "Atualizando $service..."
    get_service_info "$service"
    
    # Buscar a task definition family do serviço
    TASK_DEF_FAMILY=$(echo "$service" | sed "s/docera-${ENVIRONMENT}-//")
    FULL_FAMILY="docera-${ENVIRONMENT}-${TASK_DEF_FAMILY}"
    
    print_info "Buscando versão mais recente de: $FULL_FAMILY"
    
    # Buscar a última versão ACTIVE da task definition
    LATEST_TASK_DEF=$(aws ecs list-task-definitions \
        --family-prefix "$FULL_FAMILY" \
        --status ACTIVE \
        --sort DESC \
        --max-items 1 \
        --query 'taskDefinitionArns[0]' \
        --output text 2>/dev/null)
    
    if [ -z "$LATEST_TASK_DEF" ] || [ "$LATEST_TASK_DEF" == "None" ]; then
        print_error "Não foi possível encontrar task definition para: $FULL_FAMILY"
        return 1
    fi
    
    LATEST_TASK_DEF_VERSION=$(echo "$LATEST_TASK_DEF" | awk -F/ '{print $NF}')
    print_info "Versão mais recente encontrada: $LATEST_TASK_DEF_VERSION"
    
    # Atualizar serviço com a versão mais recente
    if ! UPDATE_RESULT=$(aws ecs update-service \
        --cluster "$CLUSTER_NAME" \
        --service "$service" \
        --task-definition "$LATEST_TASK_DEF" \
        --force-new-deployment \
        --output json 2>&1); then
        print_error "Falha ao atualizar serviço: $service"
        echo "$UPDATE_RESULT"
        return 1
    fi
    
    NEW_TASK_DEF=$(echo "$UPDATE_RESULT" | jq -r '.service.taskDefinition' | awk -F/ '{print $NF}')
    print_success "✅ Deployment iniciado com task definition: $NEW_TASK_DEF"
    
    echo ""
}

# Aguardar serviço estabilizar
wait_for_service_stable() {
    local service=$1
    
    print_info "Aguardando $service estabilizar..."
    
    START_TIME=$(date +%s)
    DOTS=""
    LAST_DEPLOYMENT_COUNT=0
    
    while true; do
        CURRENT_TIME=$(date +%s)
        ELAPSED=$((CURRENT_TIME - START_TIME))
        
        if [ $ELAPSED -gt $TIMEOUT ]; then
            print_error "Timeout atingido para $service após ${TIMEOUT}s"
            return 1
        fi
        
        # Buscar status do serviço
        SERVICE_STATUS=$(aws ecs describe-services \
            --cluster "$CLUSTER_NAME" \
            --services "$service" \
            --output json 2>/dev/null)
        
        DESIRED=$(echo "$SERVICE_STATUS" | jq -r '.services[0].desiredCount')
        RUNNING=$(echo "$SERVICE_STATUS" | jq -r '.services[0].runningCount')
        PENDING=$(echo "$SERVICE_STATUS" | jq -r '.services[0].pendingCount')
        
        # Verificar deployments ativos (PRIMARY = deployment completado)
        DEPLOYMENT_COUNT=$(echo "$SERVICE_STATUS" | jq -r '.services[0].deployments | length')
        PRIMARY_RUNNING=$(echo "$SERVICE_STATUS" | jq -r '.services[0].deployments[] | select(.status == "PRIMARY") | .runningCount')
        PRIMARY_DESIRED=$(echo "$SERVICE_STATUS" | jq -r '.services[0].deployments[] | select(.status == "PRIMARY") | .desiredCount')
        
        # Verificar se estabilizou:
        # 1. Apenas 1 deployment (PRIMARY)
        # 2. Running == Desired
        # 3. Pending == 0
        if [ "$DEPLOYMENT_COUNT" -eq 1 ] && \
           [ "$RUNNING" -eq "$DESIRED" ] && \
           [ "$PENDING" -eq 0 ] && \
           [ "$PRIMARY_RUNNING" -eq "$PRIMARY_DESIRED" ]; then
            echo "" # Nova linha após dots
            print_success "$service estabilizado! (${ELAPSED}s)"
            return 0
        fi
        
        # Mostrar progress com info de deployments
        DOTS="${DOTS}."
        if [ ${#DOTS} -gt 3 ]; then
            DOTS="."
        fi
        
        if [ "$DEPLOYMENT_COUNT" -ne "$LAST_DEPLOYMENT_COUNT" ]; then
            echo "" # Nova linha quando deployments mudam
            print_info "Deployments ativos: $DEPLOYMENT_COUNT"
            LAST_DEPLOYMENT_COUNT=$DEPLOYMENT_COUNT
        fi
        
        echo -ne "\r  Status: Desired=$DESIRED Running=$RUNNING Pending=$PENDING | Deployments=$DEPLOYMENT_COUNT ${DOTS} (${ELAPSED}s)  "
        
        sleep 5
    done
}

# Verificar health dos targets no ALB
check_target_health() {
    local service=$1
    
    print_info "Verificando health dos targets de $service..."
    
    # Buscar target group associado ao serviço
    SERVICE_DETAILS=$(aws ecs describe-services \
        --cluster "$CLUSTER_NAME" \
        --services "$service" \
        --output json 2>/dev/null)
    
    TARGET_GROUP_ARN=$(echo "$SERVICE_DETAILS" | jq -r '.services[0].loadBalancers[0].targetGroupArn // empty')
    
    if [ -z "$TARGET_GROUP_ARN" ]; then
        print_warning "Serviço não usa ALB/Target Group"
        return 0
    fi
    
    # Verificar health dos targets
    HEALTH_STATUS=$(aws elbv2 describe-target-health \
        --target-group-arn "$TARGET_GROUP_ARN" \
        --output json 2>/dev/null)
    
    HEALTHY_COUNT=$(echo "$HEALTH_STATUS" | jq '[.TargetHealthDescriptions[] | select(.TargetHealth.State == "healthy")] | length')
    TOTAL_COUNT=$(echo "$HEALTH_STATUS" | jq '.TargetHealthDescriptions | length')
    
    if [ "$HEALTHY_COUNT" -eq "$TOTAL_COUNT" ] && [ "$TOTAL_COUNT" -gt 0 ]; then
        print_success "Todos os targets estão healthy ($HEALTHY_COUNT/$TOTAL_COUNT)"
        return 0
    else
        print_warning "Targets: $HEALTHY_COUNT healthy de $TOTAL_COUNT total"
        
        # Mostrar detalhes dos unhealthy
        UNHEALTHY=$(echo "$HEALTH_STATUS" | jq -r '.TargetHealthDescriptions[] | select(.TargetHealth.State != "healthy") | "  • \(.Target.Id): \(.TargetHealth.State) - \(.TargetHealth.Reason // "N/A")"')
        
        if [ -n "$UNHEALTHY" ]; then
            echo "$UNHEALTHY"
        fi
        
        return 1
    fi
}

# Rollback serviço em caso de falha
rollback_service() {
    local service=$1
    
    if [ "$AUTO_ROLLBACK" = false ]; then
        print_warning "Auto-rollback desabilitado. Serviço: $service"
        return 0
    fi
    
    print_warning "Iniciando rollback de $service..."
    
    # Buscar task definition anterior
    TASK_DEF_FAMILY=$(echo "$service" | sed "s/docera-${ENVIRONMENT}-//")
    
    PREVIOUS_TASK_DEFS=$(aws ecs list-task-definitions \
        --family-prefix "docera-${ENVIRONMENT}-${TASK_DEF_FAMILY}" \
        --sort DESC \
        --max-items 2 \
        --query 'taskDefinitionArns[1]' \
        --output text 2>/dev/null)
    
    if [ -n "$PREVIOUS_TASK_DEFS" ] && [ "$PREVIOUS_TASK_DEFS" != "None" ]; then
        print_info "Fazendo rollback para: $PREVIOUS_TASK_DEFS"
        
        aws ecs update-service \
            --cluster "$CLUSTER_NAME" \
            --service "$service" \
            --task-definition "$PREVIOUS_TASK_DEFS" \
            --force-new-deployment \
            --output json > /dev/null 2>&1
        
        if [ $? -eq 0 ]; then
            print_success "Rollback iniciado com sucesso"
        else
            print_error "Falha ao fazer rollback"
        fi
    else
        print_error "Não foi possível encontrar task definition anterior para rollback"
    fi
}

# Processar um serviço completo
process_service() {
    local service=$1
    local success=true
    
    echo ""
    echo "════════════════════════════════════════════════════════════"
    echo "  🔄 Processando: $service"
    echo "════════════════════════════════════════════════════════════"
    echo ""
    
    # Forçar novo deployment
    if ! force_new_deployment "$service"; then
        print_error "Falha ao iniciar deployment de $service"
        return 1
    fi
    
    # Aguardar estabilizar se habilitado
    if [ "$WAIT_FOR_STABLE" = true ]; then
        if ! wait_for_service_stable "$service"; then
            print_error "Serviço $service não estabilizou no tempo esperado"
            success=false
        fi
        
        # Verificar health dos targets
        echo ""
        if ! check_target_health "$service"; then
            print_warning "Health checks falharam para $service"
            success=false
        fi
    else
        print_info "Aguardar estabilização desabilitado (--wait false)"
    fi
    
    # Rollback se necessário
    if [ "$success" = false ]; then
        echo ""
        rollback_service "$service"
        return 1
    fi
    
    return 0
}

# Gerar relatório final
generate_report() {
    echo ""
    echo "════════════════════════════════════════════════════════════"
    echo "                    📊 RELATÓRIO FINAL"
    echo "════════════════════════════════════════════════════════════"
    echo ""
    
    for service in "${SERVICES_TO_UPDATE[@]}"; do
        SERVICE_INFO=$(aws ecs describe-services \
            --cluster "$CLUSTER_NAME" \
            --services "$service" \
            --output json 2>/dev/null)
        
        DESIRED=$(echo "$SERVICE_INFO" | jq -r '.services[0].desiredCount')
        RUNNING=$(echo "$SERVICE_INFO" | jq -r '.services[0].runningCount')
        TASK_DEF=$(echo "$SERVICE_INFO" | jq -r '.services[0].taskDefinition' | awk -F/ '{print $NF}')
        STATUS=$(echo "$SERVICE_INFO" | jq -r '.services[0].status')
        
        if [ "$RUNNING" -eq "$DESIRED" ] && [ "$STATUS" = "ACTIVE" ]; then
            print_success "$service"
        else
            print_warning "$service"
        fi
        
        echo "  Desired: $DESIRED | Running: $RUNNING"
        echo "  Task Definition: $TASK_DEF"
        echo "  Status: $STATUS"
        echo ""
    done
    
    echo "════════════════════════════════════════════════════════════"
}

# Cleanup
cleanup() {
    if [ $? -ne 0 ]; then
        print_error "Script interrompido"
    fi
}

trap cleanup EXIT

# ============================================================================
# MAIN
# ============================================================================

main() {
    echo ""
    echo "${BLUE}╔════════════════════════════════════════════════════════════════╗${NC}"
    echo "${BLUE}║              🔄 ECS Services Updater                           ║${NC}"
    echo "${BLUE}╚════════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    
    # Parse argumentos
    parse_args "$@"
    
    # Verificar requisitos
    check_requirements
    
    # Listar serviços
    list_services
    
    echo ""
    print_info "Configuração:"
    echo "  Environment: $ENVIRONMENT"
    echo "  Cluster: $CLUSTER_NAME"
    echo "  Serviços: ${#SERVICES_TO_UPDATE[@]}"
    echo "  Wait for stable: $WAIT_FOR_STABLE"
    echo "  Timeout: ${TIMEOUT}s"
    echo "  Auto-rollback: $AUTO_ROLLBACK"
    echo "  Skip migrations: $SKIP_MIGRATIONS"
    echo ""
    
    # Confirmar execução. Produção sempre exige digitar o nome do ambiente,
    # mesmo com --yes; hml pode ser auto-aprovado (CI)
    if [ "$ENVIRONMENT" = "prd" ]; then
        print_warning "ATENÇÃO: Executando em PRODUÇÃO!"
        CONFIRM_ENV=""
        read -r -p "Digite 'prd' para confirmar: " CONFIRM_ENV || true
        if [ "$CONFIRM_ENV" != "prd" ]; then
            print_info "Cancelado: confirmação não corresponde"
            exit 1
        fi
    elif [ "$AUTO_APPROVE" != "true" ]; then
        read -p "$(echo -e ${YELLOW}Continuar com atualização? \(y/n\):${NC}) " -n 1 -r
        echo ""
        
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            print_info "Cancelado pelo usuário"
            exit 0
        fi
    else
        print_success "Auto-aprovado (--yes)"
        echo ""
    fi
    
    # Executar migrations antes dos serviços (a menos que --skip-migrations seja usado)
    if [ "$SKIP_MIGRATIONS" = false ]; then
        echo ""
        print_step "Executando migrations antes de atualizar serviços..."
        
        # Caminho absoluto do script de migrations
        SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
        MIGRATIONS_SCRIPT="${SCRIPT_DIR}/run-migrations.sh"
        
        if [ -f "$MIGRATIONS_SCRIPT" ]; then
            if bash "$MIGRATIONS_SCRIPT" "$ENVIRONMENT" --yes; then
                print_success "Migrations executadas com sucesso!"
                echo ""
            else
                print_error "Migrations falharam!"
                print_warning "Não é seguro continuar com atualização dos serviços"
                echo ""
                
                if [ "$AUTO_APPROVE" != "true" ]; then
                    read -p "$(echo -e ${YELLOW}Continuar mesmo assim? \(y/n\):${NC}) " -n 1 -r
                    echo ""
                    
                    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
                        print_info "Atualização cancelada"
                        exit 1
                    fi
                else
                    print_error "Modo auto-approve ativado, mas migrations falharam. Abortando."
                    exit 1
                fi
                
                print_warning "Continuando apesar das migrations falharem..."
                echo ""
            fi
        else
            print_warning "Script de migrations não encontrado: $MIGRATIONS_SCRIPT"
            print_info "Continuando sem executar migrations..."
            echo ""
        fi
    else
        print_info "Migrations puladas (--skip-migrations)"
        echo ""
    fi
    
    # Processar cada serviço
    FAILED_SERVICES=()
    SUCCESS_SERVICES=()
    
    for service in "${SERVICES_TO_UPDATE[@]}"; do
        if process_service "$service"; then
            SUCCESS_SERVICES+=("$service")
        else
            FAILED_SERVICES+=("$service")
        fi
    done
    
    # Gerar relatório final
    generate_report
    
    # Status final
    echo ""
    if [ ${#FAILED_SERVICES[@]} -eq 0 ]; then
        print_success "Todos os serviços atualizados com sucesso! 🎉"
        exit 0
    else
        print_error "Alguns serviços falharam ao atualizar:"
        for service in "${FAILED_SERVICES[@]}"; do
            echo "  ❌ $service"
        done
        echo ""
        print_info "Verifique os logs em CloudWatch"
        exit 1
    fi
}

# Executar
main "$@"

