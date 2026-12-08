variable "project_name" {
  description = "Project name"
  type        = string
}

variable "environment" {
  description = "Environment name (hml, prd)"
  type        = string
}

variable "family" {
  description = "Task definition family name"
  type        = string
}

variable "task_cpu" {
  description = "Task-level CPU units"
  type        = string
  default     = "512"
}

variable "task_memory" {
  description = "Task-level memory in MB"
  type        = string
  default     = "1024"
}

variable "container_name" {
  description = "Name of the container"
  type        = string
}

variable "container_image" {
  description = "Docker image for the container"
  type        = string
}

variable "container_cpu" {
  description = "Container-level CPU units"
  type        = number
  default     = 0 # 0 means use all available from task
}

variable "container_memory" {
  description = "Container-level memory in MB (optional hard limit)"
  type        = number
  default     = null
}

variable "container_port" {
  description = "Port exposed by the container"
  type        = number
  default     = 3000
}

variable "execution_role_arn" {
  description = "ARN of the task execution role"
  type        = string
}

variable "task_role_arn" {
  description = "ARN of the task role"
  type        = string
}

variable "environment_variables" {
  description = "Environment variables for the container"
  type        = map(string)
  default     = {}
}

variable "secrets" {
  description = "Secrets from Secrets Manager"
  type = list(object({
    name       = string
    value_from = string
  }))
  default = []
}

variable "aws_region" {
  description = "AWS region"
  type        = string
}

variable "log_group_name" {
  description = "CloudWatch log group name"
  type        = string
}

variable "log_stream_prefix" {
  description = "CloudWatch log stream prefix"
  type        = string
}

variable "log_retention_days" {
  description = "CloudWatch logs retention period"
  type        = number
  default     = 7
}

variable "health_check" {
  description = "Container health check configuration"
  type = object({
    command      = list(string)
    interval     = number
    timeout      = number
    retries      = number
    start_period = number
  })
  default = null
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}

