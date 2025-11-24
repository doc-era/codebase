# ============================================================================
# GENERAL CONFIGURATION
# ============================================================================

image_tag = "v1.15.4"

aws_region   = "us-east-1"
project_name = "docera"
environment  = "hml"

# ============================================================================
# GITHUB OIDC
# ============================================================================

github_organization = "doc-era"
github_repository   = "codebase"

# Set to false if the OIDC provider already exists in your AWS account
create_oidc_provider = true

# ============================================================================
# NETWORKING
# ============================================================================

vpc_cidr             = "10.0.0.0/16"
public_subnet_cidrs  = ["10.0.1.0/24", "10.0.2.0/24"]
private_subnet_cidrs = ["10.0.10.0/24", "10.0.11.0/24"]

# NAT Gateway Configuration
# Set to true to enable internet access for private subnets (required for ECS tasks)
enable_nat_gateway = true

# Cost optimization: Use single NAT Gateway for non-production environments
# Production should use false (one NAT per AZ for high availability)
single_nat_gateway = true

# VPC Endpoints Configuration
# Disabled for HML to reduce costs (~$73/month savings)
# Trade-off: AWS service traffic goes through NAT Gateway (slightly higher data transfer costs)
enable_vpc_endpoints = false

# ============================================================================
# LOAD BALANCER
# ============================================================================

# IMPORTANT: Create an ACM certificate first and replace this ARN
# Example: arn:aws:acm:us-east-1:123456789012:certificate/12345678-1234-1234-1234-123456789012
acm_certificate_arn = "arn:aws:acm:us-east-1:590184035915:certificate/74feb039-5f33-4367-84ab-fcab3b412467"

# ============================================================================
# S3 STORAGE
# ============================================================================

s3_bucket_name       = "docera-hml-storage"
cors_allowed_origins = ["https://hml.docera.com.br"]

# ============================================================================
# RDS DATABASE
# ============================================================================

database_name = "docera_hml"
# IMPORTANT: Store these securely - consider using environment variables or AWS Systems Manager Parameter Store
database_username = "docera"

rds_instance_class        = "db.t4g.micro"
rds_allocated_storage     = 20
rds_max_allocated_storage = 100
# Cost optimization: Reduced from 7 to 3 days for HML environment (~$2-3/month savings)
rds_backup_retention_period      = 1
rds_performance_insights_enabled = false

# ============================================================================
# APPLICATION SECRETS
# ============================================================================

# IMPORTANT: Store these securely - consider using environment variables or AWS Systems Manager Parameter Store
jwt_private_key       = "REPLACE_WITH_YOUR_JWT_PRIVATE_KEY"
encryption_key        = "REPLACE_WITH_YOUR_ENCRYPTION_KEY"
stripe_secret_key     = "REPLACE_WITH_YOUR_STRIPE_SECRET_KEY"
stripe_webhook_secret = "REPLACE_WITH_YOUR_STRIPE_WEBHOOK_SECRET"

# ============================================================================
# ECS GENERAL
# ============================================================================

# Cost optimization: Reduced from 7 to 3 days for HML environment (~$2-4/month savings)
cloudwatch_log_retention_days = 1
enable_ecs_exec               = true # Set to false in production

# ============================================================================
# DOCKER IMAGES
# ============================================================================

# IMPORTANT: Replace with your actual ECR image URLs after pushing images
# Format: <account-id>.dkr.ecr.us-east-1.amazonaws.com/<repo-name>:<tag>
api_image        = "590184035915.dkr.ecr.us-east-1.amazonaws.com/docera-api"
web_image        = "590184035915.dkr.ecr.us-east-1.amazonaws.com/docera-web"
migrations_image = "590184035915.dkr.ecr.us-east-1.amazonaws.com/docera-api-migrations"

# ============================================================================
# API CONFIGURATION
# ============================================================================

api_task_cpu        = "512"
api_task_memory     = "1024"
api_desired_count   = 1
api_autoscaling_min = 1
# Cost optimization: Reduced from 4 to 3 for HML environment (reduces cost during traffic spikes)
api_autoscaling_max = 3

# ============================================================================
# WEB CONFIGURATION
# ============================================================================

web_task_cpu        = "256"
web_task_memory     = "512"
web_desired_count   = 1
web_autoscaling_min = 1
# Cost optimization: Reduced from 4 to 3 for HML environment (reduces cost during traffic spikes)
web_autoscaling_max = 3

# ============================================================================
# TAGS
# ============================================================================

tags = {
  Environment = "hml"
  Project     = "Docera"
  Team        = "DevOps"
  CostCenter  = "Engineering"
  ManagedBy   = "Terraform"
}
