output "autoscaling_target_resource_id" {
  description = "Resource ID of the autoscaling target"
  value       = aws_appautoscaling_target.ecs.resource_id
}

output "cpu_policy_arn" {
  description = "ARN of the CPU autoscaling policy"
  value       = aws_appautoscaling_policy.cpu.arn
}

output "memory_policy_arn" {
  description = "ARN of the memory autoscaling policy"
  value       = aws_appautoscaling_policy.memory.arn
}

output "high_cpu_alarm_arn" {
  description = "ARN of the high CPU alarm"
  value       = aws_cloudwatch_metric_alarm.high_cpu.arn
}

output "high_memory_alarm_arn" {
  description = "ARN of the high memory alarm"
  value       = aws_cloudwatch_metric_alarm.high_memory.arn
}

