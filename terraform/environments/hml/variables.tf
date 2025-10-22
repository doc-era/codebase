# ============================================================================
# GENERAL
# ============================================================================

variable "image_tag" {
  description = "Image tag"
  type        = string
}

variable "aws_region" {
  description = "AWS region for deployment"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "docera"
}

variable "environment" {
  description = "Deployment environment"
  type        = string
  default     = "hml"
}

variable "tags" {
  description = "A map of tags to assign to all resources."
  type        = map(string)
  default     = {}
}

# ============================================================================
# GITHUB OIDC
# ============================================================================

variable "github_organization" {
  description = "GitHub organization name"
  type        = string
}

variable "github_repository" {
  description = "GitHub repository name"
  type        = string
}

variable "create_oidc_provider" {
  description = "Whether to create the OIDC provider. Set to false if it already exists in your AWS account."
  type        = bool
  default     = true
}

# ============================================================================
# NETWORKING
# ============================================================================

variable "vpc_cidr" {
  description = "CIDR block for VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "List of CIDR blocks for public subnets"
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "List of CIDR blocks for private subnets"
  type        = list(string)
  default     = ["10.0.10.0/24", "10.0.11.0/24"]
}

variable "enable_nat_gateway" {
  description = "Enable NAT Gateway for private subnets"
  type        = bool
  default     = true
}

variable "single_nat_gateway" {
  description = "Use a single NAT Gateway for all private subnets (cost-effective for non-prod)"
  type        = bool
  default     = true
}

variable "enable_vpc_endpoints" {
  description = "Enable VPC endpoints for AWS services (reduces NAT costs and improves security)"
  type        = bool
  default     = true
}

# ============================================================================
# LOAD BALANCER
# ============================================================================

variable "acm_certificate_arn" {
  description = "ARN of ACM certificate for HTTPS"
  type        = string
}

# ============================================================================
# S3 STORAGE
# ============================================================================

variable "s3_bucket_name" {
  description = "Name of the S3 bucket for storage"
  type        = string
}

variable "cors_allowed_origins" {
  description = "List of allowed origins for CORS"
  type        = list(string)
  default     = ["*"]
}

# ============================================================================
# RDS DATABASE
# ============================================================================

variable "database_name" {
  description = "Name of the database"
  type        = string
  default     = "docera"
}

variable "database_username" {
  description = "Master username for RDS"
  type        = string
  sensitive   = true
}

variable "rds_instance_class" {
  description = "RDS instance class"
  type        = string
  default     = "db.t4g.micro"
}

variable "rds_allocated_storage" {
  description = "Initial allocated storage in GB"
  type        = number
  default     = 20
}

variable "rds_max_allocated_storage" {
  description = "Maximum allocated storage for autoscaling in GB"
  type        = number
  default     = 100
}

variable "rds_backup_retention_period" {
  description = "Number of days to retain backups"
  type        = number
  default     = 7
}

variable "rds_performance_insights_enabled" {
  description = "Enable Performance Insights"
  type        = bool
  default     = false
}

# ============================================================================
# SECRETS
# ============================================================================

variable "jwt_private_key" {
  description = "JWT private key for authentication"
  type        = string
  sensitive   = true
}

variable "encryption_key" {
  description = "Encryption key for sensitive data"
  type        = string
  sensitive   = true
}

variable "stripe_secret_key" {
  description = "Stripe secret key"
  type        = string
  sensitive   = true
}

variable "stripe_webhook_secret" {
  description = "Stripe webhook secret"
  type        = string
  sensitive   = true
}

# ============================================================================
# ECS GENERAL
# ============================================================================

variable "cloudwatch_log_retention_days" {
  description = "CloudWatch logs retention period"
  type        = number
  default     = 7
}

variable "enable_ecs_exec" {
  description = "Enable ECS Exec for debugging"
  type        = bool
  default     = false
}

# ============================================================================
# API APPLICATION
# ============================================================================

variable "api_image" {
  description = "Docker image for API"
  type        = string
}

variable "api_task_cpu" {
  description = "CPU units for API task"
  type        = string
  default     = "512"
}

variable "api_task_memory" {
  description = "Memory in MB for API task"
  type        = string
  default     = "1024"
}

variable "api_desired_count" {
  description = "Desired number of API tasks"
  type        = number
  default     = 1
}

variable "api_autoscaling_min" {
  description = "Minimum number of API tasks"
  type        = number
  default     = 1
}

variable "api_autoscaling_max" {
  description = "Maximum number of API tasks"
  type        = number
  default     = 10
}

# ============================================================================
# WEB APPLICATION
# ============================================================================

variable "web_image" {
  description = "Docker image for Web"
  type        = string
}

variable "web_task_cpu" {
  description = "CPU units for Web task"
  type        = string
  default     = "256"
}

variable "web_task_memory" {
  description = "Memory in MB for Web task"
  type        = string
  default     = "512"
}

variable "web_desired_count" {
  description = "Desired number of Web tasks"
  type        = number
  default     = 1
}

variable "web_autoscaling_min" {
  description = "Minimum number of Web tasks"
  type        = number
  default     = 1
}

variable "web_autoscaling_max" {
  description = "Maximum number of Web tasks"
  type        = number
  default     = 10
}

# ============================================================================
# MIGRATIONS
# ============================================================================

variable "migrations_image" {
  description = "Docker image for Migrations"
  type        = string
}

# ============================================================================
# EC2 REDIRECT (Optional)
# ============================================================================

variable "redirect_source_domain" {
  description = "Source domain that will point to redirect EC2 (e.g., docera.com.br). Leave empty to disable redirect."
  type        = string
  default     = ""
}

variable "certbot_email" {
  description = "Email address for Let's Encrypt certificate notifications"
  type        = string
  default     = ""
}
