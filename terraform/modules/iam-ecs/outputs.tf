output "task_execution_role_arn" {
  description = "ARN of the ECS task execution role"
  value       = aws_iam_role.task_execution.arn
}

output "api_task_role_arn" {
  description = "ARN of the API task role"
  value       = aws_iam_role.api_task.arn
}

output "web_task_role_arn" {
  description = "ARN of the Web task role"
  value       = aws_iam_role.web_task.arn
}

