variable "project_name" {
  description = "Project name"
  type        = string
}

variable "environment" {
  description = "Environment name (hml, prd)"
  type        = string
}

variable "recovery_window_in_days" {
  description = "Number of days to retain secret before permanent deletion"
  type        = number
  default     = 7
}

variable "create_web_secret" {
  description = "Whether to create a secret for web application"
  type        = bool
  default     = false
}

# Database Configuration
variable "database_host" {
  description = "Database host endpoint"
  type        = string
  sensitive   = true
}

variable "database_port" {
  description = "Database port"
  type        = string
  default     = "5432"
}

variable "database_username" {
  description = "Database username"
  type        = string
  sensitive   = true
}

variable "database_password" {
  description = "Database password"
  type        = string
  sensitive   = true
}

variable "database_name" {
  description = "Database name"
  type        = string
}

# Application Secrets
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

# AWS Configuration
variable "aws_region" {
  description = "AWS region"
  type        = string
}

variable "s3_bucket_name" {
  description = "S3 bucket name for storage"
  type        = string
}

# Stripe Configuration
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

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}

