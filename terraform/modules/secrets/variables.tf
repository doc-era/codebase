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

variable "database_name" {
  description = "Database name"
  type        = string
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

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}

