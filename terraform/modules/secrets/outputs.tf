output "api_secret_arn" {
  description = "ARN of the API secret"
  value       = aws_secretsmanager_secret.api.arn
}

output "api_secret_name" {
  description = "Name of the API secret"
  value       = aws_secretsmanager_secret.api.name
}

output "web_secret_arn" {
  description = "ARN of the Web secret (if created)"
  value       = var.create_web_secret ? aws_secretsmanager_secret.web[0].arn : null
}

output "web_secret_name" {
  description = "Name of the Web secret (if created)"
  value       = var.create_web_secret ? aws_secretsmanager_secret.web[0].name : null
}

