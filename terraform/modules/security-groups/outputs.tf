output "alb_sg_id" {
  description = "ID of the ALB security group"
  value       = aws_security_group.alb.id
}

output "ecs_api_sg_id" {
  description = "ID of the ECS API security group"
  value       = aws_security_group.ecs_api.id
}

output "ecs_web_sg_id" {
  description = "ID of the ECS Web security group"
  value       = aws_security_group.ecs_web.id
}

output "rds_sg_id" {
  description = "ID of the RDS security group"
  value       = aws_security_group.rds.id
}

output "lambda_sg_id" {
  description = "ID of the Lambda security group"
  value       = aws_security_group.lambda.id
}

