variable "project_name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., hml, prd)"
  type        = string
}

variable "lambda_function_arn" {
  description = "ARN of the Lambda function to invoke"
  type        = string
}

variable "cron_jobs" {
  description = "Map of cron jobs to create. Each job should have schedule, description, and job_path."
  type = map(object({
    schedule    = string
    description = string
    job_path    = string
  }))
}

variable "rules_enabled" {
  description = "Whether to enable the EventBridge rules"
  type        = bool
  default     = true
}

variable "dlq_arn" {
  description = "ARN of the Dead Letter Queue (SQS) for failed events"
  type        = string
  default     = ""
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default     = {}
}

