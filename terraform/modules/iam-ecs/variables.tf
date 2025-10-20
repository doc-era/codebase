variable "project_name" {
  description = "Project name"
  type        = string
}

variable "environment" {
  description = "Environment name (hml, prd)"
  type        = string
}

variable "s3_bucket_arn" {
  description = "ARN of the S3 bucket for storage"
  type        = string
}

variable "secrets_arns" {
  description = "List of Secrets Manager secret ARNs"
  type        = list(string)
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}

