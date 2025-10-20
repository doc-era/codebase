output "repository_urls" {
  description = "Map of repository names to their URLs"
  value = {
    for k, v in aws_ecr_repository.repositories : k => v.repository_url
  }
}

output "repository_arns" {
  description = "Map of repository names to their ARNs"
  value = {
    for k, v in aws_ecr_repository.repositories : k => v.arn
  }
}

output "api_repository_url" {
  description = "URL of the API repository"
  value       = aws_ecr_repository.repositories["${var.project_name}-api"].repository_url
}

output "web_repository_url" {
  description = "URL of the Web repository"
  value       = aws_ecr_repository.repositories["${var.project_name}-web"].repository_url
}

output "migrations_repository_url" {
  description = "URL of the Migrations repository"
  value       = aws_ecr_repository.repositories["${var.project_name}-api-migrations"].repository_url
}

