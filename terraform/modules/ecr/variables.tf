variable "project_name" {
  description = "Project name used for ECR repository naming"
  type        = string
  default     = "docera"
}

variable "environment" {
  description = "Environment name (hml, prd)"
  type        = string
}

variable "tags" {
  description = "Additional tags to apply to resources"
  type        = map(string)
  default     = {}
}

