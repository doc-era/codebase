# Data source para obter AWS account ID dinamicamente
data "aws_caller_identity" "current" {}

# ============================================================================
# MÓDULOS DE INFRAESTRUTURA
# ============================================================================

# ECR Repositories
module "ecr" {
  source = "../../modules/ecr"

  project_name = var.project_name
  environment  = var.environment
  tags         = var.tags
}

# GitHub OIDC Provider and Role
module "github_oidc" {
  source = "../../modules/github-oidc"

  project_name        = var.project_name
  environment         = var.environment
  aws_account_id      = data.aws_caller_identity.current.account_id
  github_organization = var.github_organization
  github_repository   = var.github_repository
  ecr_repository_arns = [
    module.ecr.api_repository_arn,
    module.ecr.web_repository_arn,
    module.ecr.api_migrations_repository_arn,
  ]
  create_oidc_provider = var.create_oidc_provider
  tags                 = var.tags
  depends_on           = [module.ecr]
}

# VPC
module "vpc" {
  source = "../../modules/vpc"

  project_name        = var.project_name
  environment         = var.environment
  vpc_cidr            = var.vpc_cidr
  public_subnet_cidrs = var.public_subnet_cidrs
  tags                = var.tags
}

# Security Groups
module "security_groups" {
  source = "../../modules/security-groups"

  project_name = var.project_name
  environment  = var.environment
  vpc_id       = module.vpc.vpc_id
  tags         = var.tags
}

# S3 Storage
module "s3" {
  source = "../../modules/s3"

  project_name         = var.project_name
  environment          = var.environment
  bucket_name          = var.s3_bucket_name
  cors_allowed_origins = var.cors_allowed_origins
  tags                 = var.tags
}

# RDS PostgreSQL
module "rds" {
  source = "../../modules/rds"

  project_name                 = var.project_name
  environment                  = var.environment
  subnet_ids                   = module.vpc.public_subnet_ids
  security_group_id            = module.security_groups.rds_sg_id
  database_name                = var.database_name
  master_username              = var.database_username
  master_password              = var.database_password
  instance_class               = var.rds_instance_class
  allocated_storage            = var.rds_allocated_storage
  max_allocated_storage        = var.rds_max_allocated_storage
  backup_retention_period      = var.rds_backup_retention_period
  performance_insights_enabled = var.rds_performance_insights_enabled
  monitoring_role_arn          = null # Will be created if needed
  tags                         = var.tags

  depends_on = [module.vpc, module.security_groups]
}

# Secrets Manager
module "secrets" {
  source = "../../modules/secrets"

  project_name          = var.project_name
  environment           = var.environment
  database_host         = module.rds.db_instance_endpoint
  database_port         = "5432"
  database_username     = var.database_username
  database_password     = var.database_password
  database_name         = var.database_name
  jwt_private_key       = var.jwt_private_key
  encryption_key        = var.encryption_key
  aws_region            = var.aws_region
  s3_bucket_name        = module.s3.bucket_id
  stripe_secret_key     = var.stripe_secret_key
  stripe_webhook_secret = var.stripe_webhook_secret
  tags                  = var.tags

  depends_on = [module.rds, module.s3]
}

# IAM Roles for ECS
module "iam_ecs" {
  source = "../../modules/iam-ecs"

  project_name  = var.project_name
  environment   = var.environment
  s3_bucket_arn = module.s3.bucket_arn
  secrets_arns  = [module.secrets.api_secret_arn]
  tags          = var.tags

  depends_on = [module.s3, module.secrets]
}

# ECS Cluster
module "ecs_cluster" {
  source = "../../modules/ecs-cluster"

  project_name       = var.project_name
  environment        = var.environment
  log_retention_days = var.cloudwatch_log_retention_days
  tags               = var.tags
}

# Application Load Balancer
module "alb" {
  source = "../../modules/alb"

  project_name      = var.project_name
  environment       = var.environment
  vpc_id            = module.vpc.vpc_id
  subnet_ids        = module.vpc.public_subnet_ids
  security_group_id = module.security_groups.alb_sg_id
  certificate_arn   = var.acm_certificate_arn
  tags              = var.tags

  depends_on = [module.vpc, module.security_groups]
}

# ============================================================================
# API APPLICATION
# ============================================================================

# API Task Definition
module "api_task_definition" {
  source = "../../modules/ecs-task-definition"

  project_name       = var.project_name
  environment        = var.environment
  family             = "${var.project_name}-${var.environment}-api"
  task_cpu           = var.api_task_cpu
  task_memory        = var.api_task_memory
  container_name     = "api"
  container_image    = var.api_image
  container_port     = 3000
  execution_role_arn = module.iam_ecs.task_execution_role_arn
  task_role_arn      = module.iam_ecs.api_task_role_arn
  aws_region         = var.aws_region
  log_group_name     = "/ecs/${var.project_name}-${var.environment}/api"
  log_stream_prefix  = "api"
  log_retention_days = var.cloudwatch_log_retention_days

  environment_variables = {
    NODE_ENV = "production"
    PORT     = "3000"
  }

  secrets = [
    {
      name       = "DATABASE_HOST"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_HOST::"
    },
    {
      name       = "DATABASE_PORT"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_PORT::"
    },
    {
      name       = "DATABASE_USERNAME"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_USERNAME::"
    },
    {
      name       = "DATABASE_PASSWORD"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_PASSWORD::"
    },
    {
      name       = "DATABASE_NAME"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_NAME::"
    },
    {
      name       = "JWT_PRIVATE_KEY"
      value_from = "${module.secrets.api_secret_arn}:JWT_PRIVATE_KEY::"
    },
    {
      name       = "AWS_S3_BUCKET_NAME"
      value_from = "${module.secrets.api_secret_arn}:AWS_S3_BUCKET_NAME::"
    },
    {
      name       = "AWS_REGION"
      value_from = "${module.secrets.api_secret_arn}:AWS_REGION::"
    },
    {
      name       = "STRIPE_SECRET_KEY"
      value_from = "${module.secrets.api_secret_arn}:STRIPE_SECRET_KEY::"
    },
    {
      name       = "STRIPE_WEBHOOK_SECRET"
      value_from = "${module.secrets.api_secret_arn}:STRIPE_WEBHOOK_SECRET::"
    },
    {
      name       = "STRIPE_PUBLISHABLE_KEY"
      value_from = "${module.secrets.api_secret_arn}:STRIPE_PUBLISHABLE_KEY::"
    },
    {
      name       = "FROM_EMAIL"
      value_from = "${module.secrets.api_secret_arn}:FROM_EMAIL::"
    },
    {
      name       = "FRONTEND_URL"
      value_from = "${module.secrets.api_secret_arn}:FRONTEND_URL::"
    },
    {
      name       = "ENCRYPTION_KEY"
      value_from = "${module.secrets.api_secret_arn}:ENCRYPTION_KEY::"
    }
  ]

  health_check = {
    command      = ["CMD-SHELL", "curl -f http://localhost:3000/health || exit 1"]
    interval     = 30
    timeout      = 5
    retries      = 3
    start_period = 60
  }

  tags = var.tags

  depends_on = [module.ecs_cluster, module.iam_ecs, module.secrets]
}

# API Service
module "api_service" {
  source = "../../modules/ecs-service"

  project_name           = var.project_name
  environment            = var.environment
  service_name           = "${var.project_name}-${var.environment}-api"
  cluster_id             = module.ecs_cluster.cluster_id
  task_definition_arn    = module.api_task_definition.task_definition_arn
  desired_count          = var.api_desired_count
  subnet_ids             = module.vpc.public_subnet_ids
  security_group_ids     = [module.security_groups.ecs_api_sg_id]
  assign_public_ip       = true
  target_group_arn       = module.alb.api_target_group_arn
  container_name         = "api"
  container_port         = 3000
  enable_execute_command = var.enable_ecs_exec
  tags                   = var.tags

  depends_on = [module.api_task_definition, module.alb]
}

# API Autoscaling
module "api_autoscaling" {
  source = "../../modules/ecs-autoscaling"

  project_name        = var.project_name
  environment         = var.environment
  cluster_name        = module.ecs_cluster.cluster_name
  service_name        = module.api_service.service_name
  min_capacity        = var.api_autoscaling_min
  max_capacity        = var.api_autoscaling_max
  cpu_target_value    = 70
  memory_target_value = 70
  tags                = var.tags

  depends_on = [module.api_service]
}

# ============================================================================
# WEB APPLICATION
# ============================================================================

# Web Task Definition
module "web_task_definition" {
  source = "../../modules/ecs-task-definition"

  project_name       = var.project_name
  environment        = var.environment
  family             = "${var.project_name}-${var.environment}-web"
  task_cpu           = var.web_task_cpu
  task_memory        = var.web_task_memory
  container_name     = "web"
  container_image    = var.web_image
  container_port     = 3000
  execution_role_arn = module.iam_ecs.task_execution_role_arn
  task_role_arn      = module.iam_ecs.web_task_role_arn
  aws_region         = var.aws_region
  log_group_name     = "/ecs/${var.project_name}-${var.environment}/web"
  log_stream_prefix  = "web"
  log_retention_days = var.cloudwatch_log_retention_days

  environment_variables = {
    NODE_ENV = "production"
    PORT     = "3000"
  }

  health_check = {
    command      = ["CMD-SHELL", "curl -f http://localhost:3000 || exit 1"]
    interval     = 30
    timeout      = 5
    retries      = 3
    start_period = 60
  }

  tags = var.tags

  depends_on = [module.ecs_cluster, module.iam_ecs]
}

# Web Service
module "web_service" {
  source = "../../modules/ecs-service"

  project_name           = var.project_name
  environment            = var.environment
  service_name           = "${var.project_name}-${var.environment}-web"
  cluster_id             = module.ecs_cluster.cluster_id
  task_definition_arn    = module.web_task_definition.task_definition_arn
  desired_count          = var.web_desired_count
  subnet_ids             = module.vpc.public_subnet_ids
  security_group_ids     = [module.security_groups.ecs_web_sg_id]
  assign_public_ip       = true
  target_group_arn       = module.alb.web_target_group_arn
  container_name         = "web"
  container_port         = 3000
  enable_execute_command = var.enable_ecs_exec
  tags                   = var.tags

  depends_on = [module.web_task_definition, module.alb]
}

# Web Autoscaling
module "web_autoscaling" {
  source = "../../modules/ecs-autoscaling"

  project_name        = var.project_name
  environment         = var.environment
  cluster_name        = module.ecs_cluster.cluster_name
  service_name        = module.web_service.service_name
  min_capacity        = var.web_autoscaling_min
  max_capacity        = var.web_autoscaling_max
  cpu_target_value    = 70
  memory_target_value = 70
  tags                = var.tags

  depends_on = [module.web_service]
}

# ============================================================================
# MIGRATIONS (Task Definition Only - No Service)
# ============================================================================

module "migrations_task_definition" {
  source = "../../modules/ecs-task-definition"

  project_name       = var.project_name
  environment        = var.environment
  family             = "${var.project_name}-${var.environment}-migrations"
  task_cpu           = "256"
  task_memory        = "512"
  container_name     = "migrations"
  container_image    = var.migrations_image
  container_port     = 3000 # Não usado, mas obrigatório
  execution_role_arn = module.iam_ecs.task_execution_role_arn
  task_role_arn      = module.iam_ecs.api_task_role_arn
  aws_region         = var.aws_region
  log_group_name     = "/ecs/${var.project_name}-${var.environment}/migrations"
  log_stream_prefix  = "migrations"
  log_retention_days = var.cloudwatch_log_retention_days

  environment_variables = {
    NODE_ENV = "production"
  }

  secrets = [
    {
      name       = "DATABASE_HOST"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_HOST::"
    },
    {
      name       = "DATABASE_PORT"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_PORT::"
    },
    {
      name       = "DATABASE_USERNAME"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_USERNAME::"
    },
    {
      name       = "DATABASE_PASSWORD"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_PASSWORD::"
    },
    {
      name       = "DATABASE_NAME"
      value_from = "${module.secrets.api_secret_arn}:DATABASE_NAME::"
    }
  ]

  tags = var.tags

  depends_on = [module.ecs_cluster, module.iam_ecs, module.secrets]
}
