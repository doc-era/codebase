output "aws_account_id" {
  description = "AWS Account ID"
  value       = data.aws_caller_identity.current.account_id
}

output "aws_region" {
  description = "AWS Region"
  value       = var.aws_region
}

# ECR Outputs
output "ecr_repository_urls" {
  description = "Map of ECR repository URLs"
  value       = module.ecr.repository_urls
}

output "api_repository_url" {
  description = "URL of the API ECR repository"
  value       = module.ecr.api_repository_url
}

output "web_repository_url" {
  description = "URL of the Web ECR repository"
  value       = module.ecr.web_repository_url
}

output "migrations_repository_url" {
  description = "URL of the Migrations ECR repository"
  value       = module.ecr.migrations_repository_url
}

# GitHub OIDC Outputs
output "github_actions_role_arn" {
  description = "ARN of the IAM role for GitHub Actions (use this in GitHub secrets)"
  value       = module.github_oidc.role_arn
  sensitive   = false
}

output "github_actions_role_name" {
  description = "Name of the IAM role for GitHub Actions"
  value       = module.github_oidc.role_name
}

output "oidc_provider_arn" {
  description = "ARN of the GitHub OIDC provider"
  value       = module.github_oidc.oidc_provider_arn
}

