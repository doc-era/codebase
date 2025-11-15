terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

locals {
  common_tags = merge(
    var.tags,
    {
      Environment = var.environment
      ManagedBy   = "Terraform"
      Module      = "EventBridge-Cron"
    }
  )

  # Define cron jobs configuration
  cron_jobs = {
    report-storage = {
      schedule    = "cron(0 2 * * ? *)" # Daily at 2 AM UTC
      description = "Trigger report storage job"
      job_path    = "/scheduled-jobs/report-storage"
    }
    send-date-notifications = {
      schedule    = "cron(0 3 * * ? *)" # Daily at 3 AM UTC
      description = "Trigger send date notifications job"
      job_path    = "/scheduled-jobs/send-date-notifications"
    }
    cleanup-trash = {
      schedule    = "cron(0 2 * * ? *)" # Daily at 2 AM UTC
      description = "Trigger cleanup trash job"
      job_path    = "/scheduled-jobs/cleanup-trash"
    }
  }
}

# EventBridge Rules
resource "aws_cloudwatch_event_rule" "cron_jobs" {
  for_each = local.cron_jobs

  name                = "${var.project_name}-${var.environment}-${each.key}"
  description         = each.value.description
  schedule_expression = each.value.schedule
  state               = var.rules_enabled ? "ENABLED" : "DISABLED"

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-${each.key}"
      Job  = each.key
    }
  )
}

# EventBridge Targets - Lambda invocations
resource "aws_cloudwatch_event_target" "lambda" {
  for_each = local.cron_jobs

  rule      = aws_cloudwatch_event_rule.cron_jobs[each.key].name
  target_id = "TriggerLambda-${each.key}"
  arn       = var.lambda_function_arn

  input = jsonencode({
    jobPath = each.value.job_path
    jobName = each.key
  })

  retry_policy {
    maximum_event_age_in_seconds = 3600 # 1 hour
    maximum_retry_attempts       = 2
  }

  dead_letter_config {
    arn = var.dlq_arn != "" ? var.dlq_arn : null
  }
}

