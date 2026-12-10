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

  project_name         = var.project_name
  environment          = var.environment
  aws_account_id       = data.aws_caller_identity.current.account_id
  github_organization  = var.github_organization
  github_repository    = var.github_repository
  ecr_repository_arns  = values(module.ecr.repository_arns)
  create_oidc_provider = var.create_oidc_provider
  tags                 = var.tags
  depends_on           = [module.ecr]

  deploy = {
    cluster_name      = "${var.project_name}-${var.environment}-cluster"
    service_name      = "${var.project_name}-${var.environment}-api"
    migrations_family = "${var.project_name}-${var.environment}-migrations"
    pass_role_arns    = [module.iam_ecs.task_execution_role_arn, module.iam_ecs.api_task_role_arn]
  }
}

# VPC
module "vpc" {
  source = "../../modules/vpc"

  project_name         = var.project_name
  environment          = var.environment
  vpc_cidr             = var.vpc_cidr
  public_subnet_cidrs  = var.public_subnet_cidrs
  private_subnet_cidrs = var.private_subnet_cidrs
  enable_nat_gateway   = var.enable_nat_gateway
  single_nat_gateway   = var.single_nat_gateway
  enable_vpc_endpoints = var.enable_vpc_endpoints
  tags                 = var.tags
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

  portal_cors_allowed_origins = var.portal_cors_allowed_origins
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
  instance_class               = var.rds_instance_class
  allocated_storage            = var.rds_allocated_storage
  max_allocated_storage        = var.rds_max_allocated_storage
  backup_retention_period      = var.rds_backup_retention_period
  publicly_accessible          = var.rds_publicly_accessible
  performance_insights_enabled = var.rds_performance_insights_enabled
  log_retention_days           = var.cloudwatch_log_retention_days
  monitoring_role_arn          = null # Will be created if needed
  tags                         = var.tags

  depends_on = [module.vpc, module.security_groups]
}

# Secrets Manager
module "secrets" {
  source = "../../modules/secrets"

  project_name = var.project_name
  environment  = var.environment

  database_name = var.database_name

  aws_region     = var.aws_region
  s3_bucket_name = module.s3.bucket_id

  tags = var.tags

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
  enable_web        = false # web runs on Vercel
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
  container_image    = "${var.api_image}:${var.image_tag}"
  container_port     = 3000
  execution_role_arn = module.iam_ecs.task_execution_role_arn
  task_role_arn      = module.iam_ecs.api_task_role_arn
  aws_region         = var.aws_region
  log_group_name     = "/ecs/${var.project_name}-${var.environment}/api"
  log_stream_prefix  = "api"
  log_retention_days = var.cloudwatch_log_retention_days

  environment_variables = {
    NODE_ENV     = "production"
    PORT         = "3000"
    ROUTE_PREFIX = "/api"

    CORS_ALLOWED_ORIGINS = "https://hml.docera.kairala.com.br,https://codebase-*-kairala.vercel.app"

    # Session/CSRF cookies are shared by the web (hml.) and API (api.hml.) hosts.
    # Vercel preview URLs (*.vercel.app) are outside it and cannot sign in.
    COOKIE_DOMAIN = "hml.docera.kairala.com.br"

    # Sentry (docera-r0/docera-api). The DSN only allows sending events, so it
    # is not a secret. SENTRY_RELEASE is baked into the image at build time.
    SENTRY_DSN         = "https://c47631cf526ad0a094659b2cc5e83e31@o4512577638563840.ingest.us.sentry.io/4512577655668736"
    SENTRY_ENVIRONMENT = "hml"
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
      name       = "PORTAL_BASE_DOMAIN"
      value_from = "${module.secrets.api_secret_arn}:PORTAL_BASE_DOMAIN::"
    },
    {
      name       = "PORTAL_PROXY_SECRET"
      value_from = "${module.secrets.api_secret_arn}:PORTAL_PROXY_SECRET::"
    },
    {
      name       = "ENCRYPTION_KEY"
      value_from = "${module.secrets.api_secret_arn}:ENCRYPTION_KEY::"
    },
    {
      name       = "RABBITMQ_URI"
      value_from = "${module.secrets.api_secret_arn}:RABBITMQ_URI::"
    },
    {
      name       = "PDF_SIGNATURE_CERTIFICATE_BASE64"
      value_from = "${module.secrets.api_secret_arn}:PDF_SIGNATURE_CERTIFICATE_BASE64::"
    },
    {
      name       = "PDF_SIGNATURE_CERTIFICATE_PASSWORD"
      value_from = "${module.secrets.api_secret_arn}:PDF_SIGNATURE_CERTIFICATE_PASSWORD::"
    },
    {
      name       = "PLATFORM_NAME"
      value_from = "${module.secrets.api_secret_arn}:PLATFORM_NAME::"
    },
    {
      name       = "PLATFORM_CONTACT_EMAIL"
      value_from = "${module.secrets.api_secret_arn}:PLATFORM_CONTACT_EMAIL::"
    },
    {
      name       = "ENABLE_REVOCATION_CHECK",
      value_from = "${module.secrets.api_secret_arn}:ENABLE_REVOCATION_CHECK::"
    },
    {
      name       = "ENABLE_OCSP_CHECK",
      value_from = "${module.secrets.api_secret_arn}:ENABLE_OCSP_CHECK::"
    },
    {
      name       = "ENABLE_CRL_CHECK",
      value_from = "${module.secrets.api_secret_arn}:ENABLE_CRL_CHECK::"
    },
    {
      name       = "OCSP_TIMEOUT_MS",
      value_from = "${module.secrets.api_secret_arn}:OCSP_TIMEOUT_MS::"
    },
    {
      name       = "CRL_TIMEOUT_MS",
      value_from = "${module.secrets.api_secret_arn}:CRL_TIMEOUT_MS::"
    },
    {
      name       = "REVOCATION_CHECK_MAX_RETRIES",
      value_from = "${module.secrets.api_secret_arn}:REVOCATION_CHECK_MAX_RETRIES::"
    },
    {
      name       = "CRL_CACHE_ENABLED",
      value_from = "${module.secrets.api_secret_arn}:CRL_CACHE_ENABLED::"
    },
    {
      name       = "BLOCK_ON_REVOCATION_CHECK_FAILURE",
      value_from = "${module.secrets.api_secret_arn}:BLOCK_ON_REVOCATION_CHECK_FAILURE::"
    },
    {
      name       = "ENABLE_PADES_LTV",
      value_from = "${module.secrets.api_secret_arn}:ENABLE_PADES_LTV::"
    },
    {
      name       = "DOWNLOAD_ROOT_CERTIFICATES",
      value_from = "${module.secrets.api_secret_arn}:DOWNLOAD_ROOT_CERTIFICATES::"
    },
    {
      name       = "ICP_BRASIL_ROOT_CERT_URL",
      value_from = "${module.secrets.api_secret_arn}:ICP_BRASIL_ROOT_CERT_URL::"
    },
    {
      name       = "ROOT_CERT_DOWNLOAD_TIMEOUT_MS",
      value_from = "${module.secrets.api_secret_arn}:ROOT_CERT_DOWNLOAD_TIMEOUT_MS::"
    },
    {
      name       = "CRON_SECRET_KEY",
      value_from = "${module.secrets.api_secret_arn}:CRON_SECRET_KEY::"
    },
  ]

  tags = var.tags

  depends_on = [module.ecs_cluster, module.iam_ecs, module.secrets]
}

# ============================================================================
# EC2 REDIRECT (Optional)
# ============================================================================
# Uncomment to enable domain redirect via EC2 with automatic SSL certificate
# This is useful when you need to point a root domain (@) to your infrastructure
# but your DNS provider (e.g., GoDaddy) doesn't allow CNAME for @ records.
#
# Usage:
# 1. Set redirect_source_domain and certbot_email in terraform.tfvars
# 2. Uncomment the module below
# 3. Run terraform apply
# 4. Point your domain's @ record (A record) to the output elastic IP
# 5. Wait for DNS propagation and automatic certificate acquisition (~5-10 min)

# module "ec2_redirect" {
#   source = "../../modules/ec2-redirect"
#
#   project_name           = var.project_name
#   environment            = var.environment
#   vpc_id                 = module.vpc.vpc_id
#   subnet_id              = module.vpc.public_subnet_ids[0]
#   redirect_target_domain = module.alb.alb_dns_name
#   source_domain          = var.redirect_source_domain
#   certbot_email          = var.certbot_email
#   tags                   = var.tags
#
#   depends_on = [module.alb]
# }

# API Service
module "api_service" {
  source = "../../modules/ecs-service"

  project_name           = var.project_name
  environment            = var.environment
  service_name           = "${var.project_name}-${var.environment}-api"
  cluster_id             = module.ecs_cluster.cluster_id
  task_definition_arn    = module.api_task_definition.task_definition_arn
  desired_count          = var.api_desired_count
  subnet_ids             = module.vpc.private_subnet_ids
  security_group_ids     = [module.security_groups.ecs_api_sg_id]
  assign_public_ip       = false
  target_group_arn       = module.alb.api_target_group_arn
  container_name         = "api"
  container_port         = 3000
  enable_execute_command = var.enable_ecs_exec
  enable_rollback        = true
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
  container_image    = "${var.migrations_image}:${var.image_tag}"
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

# ============================================================================
# EC2 REDIRECT (Optional)
# ============================================================================
# Uncomment to enable domain redirect via EC2 with automatic SSL certificate
# This is useful when you need to point a root domain (@) to your infrastructure
# but your DNS provider (e.g., GoDaddy) doesn't allow CNAME for @ records.
#
# Usage:
# 1. Set redirect_source_domain and certbot_email in terraform.tfvars
# 2. Uncomment the module below
# 3. Run terraform apply
# 4. Point your domain's @ record (A record) to the output elastic IP
# 5. Wait for DNS propagation and automatic certificate acquisition (~5-10 min)

# module "ec2_redirect" {
#   source = "../../modules/ec2-redirect"
#
#   project_name           = var.project_name
#   environment            = var.environment
#   vpc_id                 = module.vpc.vpc_id
#   subnet_id              = module.vpc.public_subnet_ids[0]
#   redirect_target_domain = module.alb.alb_dns_name
#   source_domain          = var.redirect_source_domain
#   certbot_email          = var.certbot_email
#   tags                   = var.tags
#
#   depends_on = [module.alb]
# }

# ============================================================================
# CRON JOBS - EVENTBRIDGE + LAMBDA
# ============================================================================

# Lambda function to invoke cron job endpoints
module "lambda_cron_invoker" {
  source = "../../modules/lambda-cron-invoker"

  project_name    = var.project_name
  environment     = var.environment
  aws_region      = var.aws_region
  aws_account_id  = data.aws_caller_identity.current.account_id
  api_base_url    = "https://api.hml.docera.kairala.com.br/api"
  cron_secret_arn = module.secrets.api_secret_arn
  # Cost optimization: Reduced from 30 to 15 seconds for HML environment (~$0.50/month savings)
  timeout            = 15
  memory_size        = 128
  log_retention_days = var.cloudwatch_log_retention_days
  subnet_ids         = module.vpc.private_subnet_ids
  security_group_ids = [module.security_groups.lambda_sg_id]
  tags               = var.tags

  depends_on = [module.secrets, module.alb, module.vpc, module.security_groups]
}

# EventBridge rules for scheduled cron jobs
module "eventbridge_cron" {
  source = "../../modules/eventbridge-cron"

  project_name        = var.project_name
  environment         = var.environment
  lambda_function_arn = module.lambda_cron_invoker.lambda_function_arn
  rules_enabled       = true
  tags                = var.tags

  # Define cron jobs for this environment
  cron_jobs = {
    report-storage = {
      schedule    = "cron(0 2 * * ? *)" # Daily at 2 AM UTC
      description = "Trigger report storage job"
      job_path    = "/scheduled-jobs/report-storage"
    }
    send-date-notifications = {
      schedule    = "cron(0 3 * * ? *)" # Daily at 3 AM UTC
      description = "Trigger send date notifications job"
      job_path    = "/scheduled-jobs/send-date-notifications"
    }
    cleanup-trash = {
      schedule    = "cron(0 2 * * ? *)" # Daily at 2 AM UTC
      description = "Trigger cleanup trash job"
      job_path    = "/scheduled-jobs/cleanup-trash"
    }
    send-signature-reminders = {
      schedule    = "cron(0 4 * * ? *)" # Daily at 4 AM UTC
      description = "Trigger send signature reminders job"
      job_path    = "/scheduled-jobs/send-signature-reminders"
    }
    send-customer-task-reminders = {
      schedule    = "cron(0 11 * * ? *)" # Daily at 11 AM UTC (08:00 São Paulo)
      description = "Trigger send customer task reminders job"
      job_path    = "/scheduled-jobs/send-customer-task-reminders"
    }
  }

  depends_on = [module.lambda_cron_invoker]
}
