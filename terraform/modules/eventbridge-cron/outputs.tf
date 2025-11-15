output "rule_arns" {
  description = "ARNs of the EventBridge rules"
  value = {
    for k, v in aws_cloudwatch_event_rule.cron_jobs : k => v.arn
  }
}

output "rule_names" {
  description = "Names of the EventBridge rules"
  value = {
    for k, v in aws_cloudwatch_event_rule.cron_jobs : k => v.name
  }
}

output "rule_schedules" {
  description = "Schedule expressions of the EventBridge rules"
  value = {
    for k, v in aws_cloudwatch_event_rule.cron_jobs : k => v.schedule_expression
  }
}

