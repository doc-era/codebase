# ============================================================================
# ECR REPOSITORIES
# ============================================================================

output "ecr_api_repository_url" {
  description = "URL do repositório ECR da API"
  value       = module.ecr.api_repository_url
}

output "ecr_web_repository_url" {
  description = "URL do repositório ECR do Web"
  value       = module.ecr.web_repository_url
}

output "ecr_api_migrations_repository_url" {
  description = "URL do repositório ECR das Migrations da API"
  value       = module.ecr.migrations_repository_url
}

# ============================================================================
# GITHUB OIDC
# ============================================================================

output "github_actions_role_arn" {
  description = "ARN da IAM Role para GitHub Actions"
  value       = module.github_oidc.role_arn
}

# ============================================================================
# NETWORKING
# ============================================================================

output "vpc_id" {
  description = "ID da VPC"
  value       = module.vpc.vpc_id
}

output "public_subnet_ids" {
  description = "IDs das subnets públicas"
  value       = module.vpc.public_subnet_ids
}

# ============================================================================
# LOAD BALANCER
# ============================================================================

output "alb_dns_name" {
  description = "DNS name do Application Load Balancer"
  value       = module.alb.alb_dns_name
}

output "alb_zone_id" {
  description = "Zone ID do ALB para configuração de Route53"
  value       = module.alb.alb_zone_id
}

# ============================================================================
# S3 STORAGE
# ============================================================================

output "s3_bucket_name" {
  description = "Nome do bucket S3"
  value       = module.s3.bucket_id
}

output "s3_bucket_arn" {
  description = "ARN do bucket S3"
  value       = module.s3.bucket_arn
}

# ============================================================================
# RDS DATABASE
# ============================================================================

output "rds_endpoint" {
  description = "Endpoint do RDS PostgreSQL"
  value       = module.rds.db_endpoint
  sensitive   = true
}

output "rds_database_name" {
  description = "Nome do database"
  value       = module.rds.db_name
}

# ============================================================================
# SECRETS MANAGER
# ============================================================================

output "api_secret_arn" {
  description = "ARN do secret da API"
  value       = module.secrets.api_secret_arn
}

output "api_secret_name" {
  description = "Nome do secret da API"
  value       = module.secrets.api_secret_name
}

# ============================================================================
# ECS CLUSTER
# ============================================================================

output "ecs_cluster_name" {
  description = "Nome do ECS Cluster"
  value       = module.ecs_cluster.cluster_name
}

output "ecs_cluster_arn" {
  description = "ARN do ECS Cluster"
  value       = module.ecs_cluster.cluster_arn
}

# ============================================================================
# API SERVICE
# ============================================================================

output "api_service_name" {
  description = "Nome do serviço da API"
  value       = module.api_service.service_name
}

output "api_task_definition_arn" {
  description = "ARN da task definition da API"
  value       = module.api_task_definition.task_definition_arn
}

output "api_log_group" {
  description = "CloudWatch Log Group da API"
  value       = module.api_task_definition.log_group_name
}

# ============================================================================
# WEB SERVICE
# ============================================================================

output "web_service_name" {
  description = "Nome do serviço Web"
  value       = module.web_service.service_name
}

output "web_task_definition_arn" {
  description = "ARN da task definition do Web"
  value       = module.web_task_definition.task_definition_arn
}

output "web_log_group" {
  description = "CloudWatch Log Group do Web"
  value       = module.web_task_definition.log_group_name
}

# ============================================================================
# MIGRATIONS
# ============================================================================

output "migrations_task_definition_arn" {
  description = "ARN da task definition de migrations"
  value       = module.migrations_task_definition.task_definition_arn
}

output "migrations_log_group" {
  description = "CloudWatch Log Group das migrations"
  value       = module.migrations_task_definition.log_group_name
}

# ============================================================================
# QUICK REFERENCE
# ============================================================================

output "application_url" {
  description = "URL da aplicação (ALB DNS)"
  value       = "https://${module.alb.alb_dns_name}"
}

output "run_migrations_command" {
  description = "Comando para rodar migrations manualmente"
  value       = <<-EOT
    # Forma recomendada (script automatizado):
    ./scripts/run-migrations.sh ${var.environment}
    
    # Ou manualmente via AWS CLI:
    aws ecs run-task --cluster ${module.ecs_cluster.cluster_name} --task-definition ${module.migrations_task_definition.task_definition_family} --launch-type FARGATE --network-configuration 'awsvpcConfiguration={subnets=[${join(",", module.vpc.public_subnet_ids)}],securityGroups=[${module.security_groups.ecs_api_sg_id}],assignPublicIp=ENABLED}'
  EOT
}

# ============================================================================
# EC2 REDIRECT (Optional - only available when module is enabled)
# ============================================================================

output "redirect_ec2_elastic_ip" {
  description = "Elastic IP for redirect EC2 (point GoDaddy @ record here)"
  value       = var.redirect_source_domain != "" ? "Module not enabled - uncomment ec2_redirect module in main.tf" : "Not configured"
  # Uncomment when module is enabled:
  # value       = try(module.ec2_redirect.elastic_ip, "Not configured")
}

output "redirect_setup_instructions" {
  description = "Instructions for setting up domain redirect"
  value       = var.redirect_source_domain != "" ? "Module not enabled - uncomment ec2_redirect module in main.tf to see setup instructions" : "Not configured"
  # Uncomment when module is enabled:
  # value       = try(module.ec2_redirect.setup_instructions, "Not configured")
}
