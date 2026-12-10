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
    DATABASE_HOST                      = ""
    DATABASE_PORT                      = ""
    DATABASE_USERNAME                  = ""
    DATABASE_PASSWORD                  = ""
    DATABASE_NAME                      = ""
    JWT_PRIVATE_KEY                    = ""
    AWS_S3_BUCKET_NAME                 = var.s3_bucket_name
    AWS_REGION                         = var.aws_region
    STRIPE_SECRET_KEY                  = ""
    STRIPE_WEBHOOK_SECRET              = ""
    STRIPE_PUBLISHABLE_KEY             = ""
    ENCRYPTION_KEY                     = ""
    CRON_SECRET_KEY                    = ""
    NODE_ENV                           = "production"
    PORT                               = "3000"
    PDF_SIGNATURE_CERTIFICATE_BASE64   = ""
    PDF_SIGNATURE_CERTIFICATE_PASSWORD = ""
    PLATFORM_NAME                      = "Doc Era"
    PLATFORM_CONTACT_EMAIL             = "contato@docera.com.br"
    FROM_EMAIL                         = "contato@docera.com.br"
    FRONTEND_URL                       = ""
    # Parent domain of the client portal (<slug>.<this>), e.g. portal.<brand>.com.br; set per environment
    PORTAL_BASE_DOMAIN                 = ""
    # Same value as PORTAL_PROXY_SECRET on the portal's Vercel project (rate limits per client address)
    PORTAL_PROXY_SECRET                = ""

    RABBITMQ_URI                      = ""
    ENABLE_REVOCATION_CHECK           = "false"
    ENABLE_OCSP_CHECK                 = "false"
    ENABLE_CRL_CHECK                  = "false"
    OCSP_TIMEOUT_MS                   = "5000"
    CRL_TIMEOUT_MS                    = "15000"
    REVOCATION_CHECK_MAX_RETRIES      = "2"
    CRL_CACHE_ENABLED                 = "false"
    BLOCK_ON_REVOCATION_CHECK_FAILURE = "true"
    ENABLE_PADES_LTV                  = "true"
    DOWNLOAD_ROOT_CERTIFICATES        = "true"
    ICP_BRASIL_ROOT_CERT_URL          = "http://acraiz.icpbrasil.gov.br/credenciadas/RAIZ/ICP-Brasilv10.crt"
    ROOT_CERT_DOWNLOAD_TIMEOUT_MS     = "10000"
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

