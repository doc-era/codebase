#!/bin/bash

################################################################################
# Script para executar Migrations no ECS
################################################################################

set -euo pipefail

# Set before the EXIT trap and optional steps read them
TASK_ARN=""
TASK_ID=""
LOGS_PID=""

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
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

# Função para mostrar uso
usage() {
    cat << EOF
${BLUE}
╔════════════════════════════════════════════════════════════════╗
║              🚀 ECS Migrations Runner                          ║
╚════════════════════════════════════════════════════════════════╝
${NC}

Uso: $0 [ENVIRONMENT] [OPTIONS]

${YELLOW}ENVIRONMENTS:${NC}
  hml         Executar migrations em Homologação
  prd         Executar migrations em Produção

${YELLOW}OPTIONS:${NC}
  --cluster CLUSTER_NAME       Nome do cluster ECS (default: docera-{env}-cluster)
  --task-def TASK_DEF          Task definition (default: docera-{env}-migrations)
  --subnets SUBNET_IDS         Subnet IDs separadas por vírgula
  --security-group SG_ID       Security Group ID
  --follow-logs                Seguir logs em tempo real (default: true)
  --timeout SECONDS            Timeout em segundos (default: 600)
  --yes, -y                    Pular confirmação (auto-aprovar; em prd ainda é
                               preciso digitar o nome do ambiente)
  --help                       Mostrar esta ajuda

${YELLOW}EXAMPLES:${NC}
  # Executar em HML (detecção automática de rede)
  $0 hml

  # Executar em PRD com configuração manual
  $0 prd --subnets subnet-xxx,subnet-yyy --security-group sg-zzz

  # Executar com task definition específica
  $0 hml --task-def my-custom-migrations:5

  # Executar sem seguir logs
  $0 hml --follow-logs false

  # Executar sem confirmação (auto-aprovar)
  $0 hml --yes

${YELLOW}REQUIREMENTS:${NC}
  - AWS CLI v2 instalado
  - Credenciais AWS configuradas
  - Permissões para ECS, EC2 e CloudWatch Logs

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
    
    # Verificar jq (opcional mas recomendado)
    if ! command -v jq &> /dev/null; then
        print_warning "jq não encontrado. Instale para melhor formatação: brew install jq"
        HAS_JQ=false
    else
        HAS_JQ=true
    fi
    
    print_success "Requisitos verificados"
}

# Parse de argumentos
parse_args() {
    ENVIRONMENT=""
    CLUSTER_NAME=""
    TASK_DEFINITION=""
    SUBNETS=""
    SECURITY_GROUP=""
    FOLLOW_LOGS=true
    TIMEOUT=600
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
            --task-def)
                TASK_DEFINITION="${2:-}"
                shift 2
                ;;
            --subnets)
                SUBNETS="${2:-}"
                shift 2
                ;;
            --security-group)
                SECURITY_GROUP="${2:-}"
                shift 2
                ;;
            --follow-logs)
                FOLLOW_LOGS="${2:-}"
                shift 2
                ;;
            --timeout)
                TIMEOUT="${2:-}"
                shift 2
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
    TASK_DEFINITION="${TASK_DEFINITION:-docera-${ENVIRONMENT}-migrations}"
}

# Auto-detectar configuração de rede
auto_detect_network() {
    print_info "Auto-detectando configuração de rede..."
    
    # Buscar VPC do cluster
    VPC_ID=$(aws ec2 describe-vpcs \
        --filters "Name=tag:Name,Values=docera-${ENVIRONMENT}-vpc" \
        --query 'Vpcs[0].VpcId' --output text 2>/dev/null || echo "")
    
    if [ -z "$VPC_ID" ] || [ "$VPC_ID" == "None" ]; then
        print_warning "VPC não encontrada automaticamente"
        return 1
    fi
    
    print_info "VPC encontrada: $VPC_ID"
    
    # Buscar subnets públicas
    if [ -z "$SUBNETS" ]; then
        SUBNET_LIST=$(aws ec2 describe-subnets \
            --filters "Name=vpc-id,Values=$VPC_ID" \
                      "Name=tag:Name,Values=*public*" \
            --query 'Subnets[*].SubnetId' --output text 2>/dev/null || echo "")
        
        if [ -n "$SUBNET_LIST" ]; then
            SUBNETS=$(echo $SUBNET_LIST | tr ' ' ',')
            print_info "Subnets encontradas: $SUBNETS"
        fi
    fi
    
    # Buscar security group da API
    if [ -z "$SECURITY_GROUP" ]; then
        SECURITY_GROUP=$(aws ec2 describe-security-groups \
            --filters "Name=vpc-id,Values=$VPC_ID" \
                      "Name=tag:Name,Values=*api*sg" \
            --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null || echo "")
        
        if [ -n "$SECURITY_GROUP" ] && [ "$SECURITY_GROUP" != "None" ]; then
            print_info "Security Group encontrado: $SECURITY_GROUP"
        fi
    fi
    
    # Verificar se conseguimos tudo
    if [ -z "$SUBNETS" ] || [ -z "$SECURITY_GROUP" ]; then
        print_warning "Não foi possível auto-detectar toda a configuração de rede"
        return 1
    fi
    
    return 0
}

# Executar task ECS
run_ecs_task() {
    print_info "Executando migrations no ECS..."
    print_info "Cluster: $CLUSTER_NAME"
    print_info "Task Definition: $TASK_DEFINITION"
    
    # Converter subnets para formato JSON array
    SUBNET_ARRAY=$(echo "\"$SUBNETS\"" | sed 's/,/","/g')
    
    # Executar task
    if ! TASK_ARN=$(aws ecs run-task \
        --cluster "$CLUSTER_NAME" \
        --task-definition "$TASK_DEFINITION" \
        --launch-type FARGATE \
        --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_ARRAY],securityGroups=[\"$SECURITY_GROUP\"],assignPublicIp=ENABLED}" \
        --query 'tasks[0].taskArn' \
        --output text 2>&1); then
        print_error "Falha ao executar task"
        echo "$TASK_ARN"
        exit 1
    fi
    
    if [ -z "$TASK_ARN" ] || [ "$TASK_ARN" == "None" ]; then
        print_error "Task ARN não retornado"
        exit 1
    fi
    
    print_success "Task iniciada: $TASK_ARN"
    
    # Extrair task ID
    TASK_ID=$(echo $TASK_ARN | awk -F/ '{print $NF}')
    echo ""
}

# Aguardar task completar
wait_for_task() {
    print_info "Aguardando task completar (timeout: ${TIMEOUT}s)..."
    
    START_TIME=$(date +%s)
    LAST_STATUS=""
    
    while true; do
        # Verificar timeout
        CURRENT_TIME=$(date +%s)
        ELAPSED=$((CURRENT_TIME - START_TIME))
        
        if [ $ELAPSED -gt $TIMEOUT ]; then
            print_error "Timeout atingido após ${TIMEOUT}s"
            print_info "Task ARN: $TASK_ARN"
            print_info "Verifique os logs manualmente"
            exit 1
        fi
        
        # Buscar status da task
        TASK_STATUS=$(aws ecs describe-tasks \
            --cluster "$CLUSTER_NAME" \
            --tasks "$TASK_ARN" \
            --query 'tasks[0].lastStatus' \
            --output text 2>/dev/null)
        
        if [ "$TASK_STATUS" != "$LAST_STATUS" ]; then
            print_info "Status: $TASK_STATUS (${ELAPSED}s)"
            LAST_STATUS="$TASK_STATUS"
        fi
        
        # Verificar se completou
        if [ "$TASK_STATUS" == "STOPPED" ]; then
            break
        fi
        
        sleep 5
    done
    
    echo ""
}

# Verificar resultado da task
check_task_result() {
    print_info "Verificando resultado da task..."
    
    TASK_DETAILS=$(aws ecs describe-tasks \
        --cluster "$CLUSTER_NAME" \
        --tasks "$TASK_ARN" \
        --output json)
    
    EXIT_CODE=$(echo "$TASK_DETAILS" | jq -r '.tasks[0].containers[0].exitCode // "null"')
    STOP_REASON=$(echo "$TASK_DETAILS" | jq -r '.tasks[0].stoppedReason // "unknown"')
    
    echo ""
    
    if [ "$EXIT_CODE" == "0" ]; then
        print_success "Migrations executadas com sucesso! 🎉"
        return 0
    else
        print_error "Migrations falharam!"
        print_info "Exit code: $EXIT_CODE"
        print_info "Stop reason: $STOP_REASON"
        return 1
    fi
}

# Exibir logs
show_logs() {
    print_info "Buscando logs da task..."
    
    # Buscar nome do log group e stream
    LOG_GROUP="/ecs/docera-${ENVIRONMENT}/migrations"
    LOG_STREAM="migrations/${TASK_ID}"
    
    # Aguardar logs estarem disponíveis
    sleep 5
    
    # Tentar buscar logs
    LOGS=$(aws logs get-log-events \
        --log-group-name "$LOG_GROUP" \
        --log-stream-name "$LOG_STREAM" \
        --output text \
        --query 'events[*].message' 2>/dev/null || echo "")
    
    if [ -n "$LOGS" ]; then
        echo ""
        echo "════════════════════════════════════════════════════════════"
        echo "                         📋 LOGS                             "
        echo "════════════════════════════════════════════════════════════"
        echo "$LOGS"
        echo "════════════════════════════════════════════════════════════"
        echo ""
    else
        print_warning "Logs não disponíveis ainda"
        print_info "Visualize em CloudWatch: $LOG_GROUP/$LOG_STREAM"
    fi
}

# Seguir logs em tempo real
follow_logs() {
    if [ "$FOLLOW_LOGS" != "true" ]; then
        return
    fi
    
    print_info "Seguindo logs em tempo real..."
    
    LOG_GROUP="/ecs/docera-${ENVIRONMENT}/migrations"
    LOG_STREAM="migrations/${TASK_ID}"
    
    # Aguardar log stream estar disponível
    for i in {1..30}; do
        if aws logs describe-log-streams \
            --log-group-name "$LOG_GROUP" \
            --log-stream-name-prefix "$LOG_STREAM" \
            --query 'logStreams[0]' &> /dev/null; then
            break
        fi
        sleep 2
    done
    
    echo ""
    echo "════════════════════════════════════════════════════════════"
    echo "                    📋 LOGS EM TEMPO REAL                    "
    echo "════════════════════════════════════════════════════════════"
    
    # Seguir logs usando tail
    aws logs tail "$LOG_GROUP" \
        --follow \
        --format short \
        --filter-pattern "$LOG_STREAM" \
        --since 1m 2>/dev/null || true
    
    echo "════════════════════════════════════════════════════════════"
    echo ""
}

# Cleanup em caso de erro
cleanup() {
    if [ $? -ne 0 ]; then
        print_error "Script interrompido"
        if [ -n "$TASK_ARN" ]; then
            print_info "Task ARN: $TASK_ARN"
            print_info "Para ver logs: aws logs tail /ecs/docera-${ENVIRONMENT}/migrations --follow"
        fi
    fi
}

trap cleanup EXIT

# ============================================================================
# MAIN
# ============================================================================

main() {
    echo ""
    echo "${BLUE}╔════════════════════════════════════════════════════════════════╗${NC}"
    echo "${BLUE}║              🚀 ECS Migrations Runner                          ║${NC}"
    echo "${BLUE}╚════════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    
    # Parse argumentos
    parse_args "$@"
    
    # Verificar requisitos
    check_requirements
    
    # Auto-detectar rede se necessário
    if [ -z "$SUBNETS" ] || [ -z "$SECURITY_GROUP" ]; then
        if ! auto_detect_network; then
            print_error "Configuração de rede não fornecida e auto-detecção falhou"
            echo ""
            print_info "Forneça manualmente:"
            echo "  --subnets subnet-xxx,subnet-yyy"
            echo "  --security-group sg-zzz"
            exit 1
        fi
    fi
    
    echo ""
    print_info "Configuração:"
    echo "  Environment: $ENVIRONMENT"
    echo "  Cluster: $CLUSTER_NAME"
    echo "  Task Definition: $TASK_DEFINITION"
    echo "  Subnets: $SUBNETS"
    echo "  Security Group: $SECURITY_GROUP"
    echo ""
    
    # Confirmar execução. Produção sempre exige digitar o nome do ambiente,
    # mesmo com --yes; hml pode ser auto-aprovado (CI)
    if [ "$ENVIRONMENT" == "prd" ]; then
        print_warning "Você está prestes a executar migrations em PRODUÇÃO"
        CONFIRM_ENV=""
        read -r -p "Digite 'prd' para confirmar: " CONFIRM_ENV || true
        if [ "$CONFIRM_ENV" != "prd" ]; then
            print_info "Cancelado: confirmação não corresponde"
            exit 1
        fi
    elif [ "$AUTO_APPROVE" != "true" ]; then
        read -p "$(echo -e ${YELLOW}Continuar? \(y/n\):${NC}) " -n 1 -r
        echo ""
        
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            print_info "Cancelado pelo usuário"
            exit 0
        fi
    else
        print_success "Auto-aprovado (--yes)"
    fi
    
    echo ""
    
    # Executar task
    run_ecs_task
    
    # Seguir logs em background se habilitado
    if [ "$FOLLOW_LOGS" == "true" ]; then
        follow_logs &
        LOGS_PID=$!
    fi
    
    # Aguardar task completar
    wait_for_task
    
    # Matar processo de logs se ainda rodando
    if [ -n "$LOGS_PID" ]; then
        kill $LOGS_PID 2>/dev/null || true
    fi
    
    # Verificar resultado
    if check_task_result; then
        show_logs
        echo ""
        print_success "Processo concluído com sucesso! ✨"
        exit 0
    else
        show_logs
        echo ""
        print_error "Processo falhou!"
        exit 1
    fi
}

# Executar
main "$@"

