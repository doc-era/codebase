variable "project_name" {
  description = "Project name"
  type        = string
  default     = "docera"
}

variable "environment" {
  description = "Environment name (hml, prd)"
  type        = string
}

variable "aws_account_id" {
  description = "AWS Account ID"
  type        = string
}

variable "github_organization" {
  description = "GitHub organization or username"
  type        = string
}

variable "github_repository" {
  description = "GitHub repository name"
  type        = string
}

variable "ecr_repository_arns" {
  description = "List of ECR repository ARNs to grant access to"
  type        = list(string)
}

variable "allowed_subjects" {
  description = "OIDC subject patterns allowed to assume the role (e.g. repo:org/repo:ref:refs/heads/main). Null allows any ref of the repository."
  type        = list(string)
  default     = null
}

variable "create_oidc_provider" {
  description = "Whether to create the OIDC provider (only needed once per account)"
  type        = bool
  default     = true
}

variable "tags" {
  description = "Additional tags to apply to resources"
  type        = map(string)
  default     = {}
}

variable "deploy" {
  description = "When set, GitHub Actions may also release to this ECS service and run its migrations"
  type = object({
    cluster_name      = string
    service_name      = string
    migrations_family = string
    pass_role_arns    = list(string)
  })
  default = null
}
