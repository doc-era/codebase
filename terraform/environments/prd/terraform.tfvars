# ============================================================================
# GENERAL CONFIGURATION
# ============================================================================

# Same as hml: only used when Terraform registers a new task definition
# revision (images are released out of band). Keep it on the tag prd runs.
image_tag = "v1.13.2"

aws_region   = "us-east-1"
project_name = "docera"
environment  = "prd"

# ============================================================================
# GITHUB OIDC
# ============================================================================

github_organization = "doc-era"
github_repository   = "codebase"

# The OIDC provider is account-wide and already created by hml
create_oidc_provider = false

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
acm_certificate_arn = "arn:aws:acm:us-east-1:590184035915:certificate/e11dd86a-ff41-4ee1-8905-c8675ea31d58"

# ============================================================================
# S3 STORAGE
# ============================================================================

s3_bucket_name       = "docera-prd-storage"
cors_allowed_origins = ["https://www.docera.com.br"]

# Portal client uploads (PUT). Fill with the portal wildcard host to enable them.
# portal_cors_allowed_origins = ["https://*.portal.<brand>.com.br"]

# ============================================================================
# RDS DATABASE
# ============================================================================

database_name = "docera_prd"
# IMPORTANT: Store these securely - consider using environment variables or AWS Systems Manager Parameter Store
database_username = "docera"

rds_instance_class               = "db.t4g.micro"
rds_allocated_storage            = 20
rds_max_allocated_storage        = 100
rds_backup_retention_period      = 7
rds_performance_insights_enabled = false
# Only ECS tasks inside the VPC connect to the database
rds_publicly_accessible = false

# ============================================================================
# APPLICATION SECRETS
# ============================================================================

# Not set here: the API reads its secrets (JWT_PRIVATE_KEY, ENCRYPTION_KEY,
# STRIPE_*, ...) from the Secrets Manager secret docera-prd-api-secrets.
# See "Secrets" in terraform/README.md.

# ============================================================================
# ECS GENERAL
# ============================================================================

cloudwatch_log_retention_days = 1
enable_ecs_exec               = true # Set to false in production

# ============================================================================
# DOCKER IMAGES
# ============================================================================

# IMPORTANT: Replace with your actual ECR image URLs after pushing images
# Format: <account-id>.dkr.ecr.us-east-1.amazonaws.com/<repo-name>:<tag>
api_image        = "590184035915.dkr.ecr.us-east-1.amazonaws.com/docera-api"
migrations_image = "590184035915.dkr.ecr.us-east-1.amazonaws.com/docera-api-migrations"

# ============================================================================
# API CONFIGURATION
# ============================================================================

api_task_cpu        = "512"
api_task_memory     = "1024"
api_desired_count   = 1
api_autoscaling_min = 1
api_autoscaling_max = 1

# ============================================================================
# TAGS
# ============================================================================

tags = {
  Environment = "prd"
  Project     = "Docera"
  Team        = "DevOps"
  CostCenter  = "Engineering"
  ManagedBy   = "Terraform"
}
