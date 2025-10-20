terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

locals {
  common_tags = merge(
    var.tags,
    {
      Environment = var.environment
      ManagedBy   = "Terraform"
      Module      = "Secrets"
    }
  )
}

# Secret for API Environment Variables
resource "aws_secretsmanager_secret" "api" {
  name        = "${var.project_name}-${var.environment}-api-secrets"
  description = "API environment variables for ${var.environment}"

  recovery_window_in_days = var.recovery_window_in_days

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-api-secrets"
    }
  )
}

# Secret Version (placeholder - must be updated manually or via automation)
resource "aws_secretsmanager_secret_version" "api" {
  secret_id = aws_secretsmanager_secret.api.id
  secret_string = jsonencode({
    DATABASE_HOST                      = var.database_host
    DATABASE_PORT                      = var.database_port
    DATABASE_USERNAME                  = var.database_username
    DATABASE_PASSWORD                  = var.database_password
    DATABASE_NAME                      = var.database_name
    JWT_PRIVATE_KEY                    = var.jwt_private_key
    AWS_S3_BUCKET_NAME                 = var.s3_bucket_name
    AWS_REGION                         = var.aws_region
    STRIPE_SECRET_KEY                  = var.stripe_secret_key
    STRIPE_WEBHOOK_SECRET              = var.stripe_webhook_secret
    ENCRYPTION_KEY                     = var.encryption_key
    NODE_ENV                           = "production"
    PORT                               = "3000"
  })

  lifecycle {
    ignore_changes = [
      secret_string
    ]
  }
}

# Optional: Secret for Web (if needed for runtime secrets)
resource "aws_secretsmanager_secret" "web" {
  count       = var.create_web_secret ? 1 : 0
  name        = "${var.project_name}-${var.environment}-web-secrets"
  description = "Web environment variables for ${var.environment}"

  recovery_window_in_days = var.recovery_window_in_days

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-web-secrets"
    }
  )
}

