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
      Module      = "ECS-Service"
    }
  )
}

# ECS Service
resource "aws_ecs_service" "main" {
  name            = var.service_name
  cluster         = var.cluster_id
  task_definition = var.task_definition_arn
  desired_count   = var.desired_count
  launch_type     = "FARGATE"

  platform_version = "LATEST"

  network_configuration {
    subnets          = var.subnet_ids
    security_groups  = var.security_group_ids
    assign_public_ip = var.assign_public_ip
  }

  dynamic "load_balancer" {
    for_each = var.target_group_arn != null ? [1] : []
    content {
      target_group_arn = var.target_group_arn
      container_name   = var.container_name
      container_port   = var.container_port
    }
  }

  enable_execute_command = var.enable_execute_command

  # Note: deployment_configuration and deployment_circuit_breaker removed due to linter compatibility
  # These can be managed through AWS Console or CLI if needed
  # Recommended: maximum_percent = 200, minimum_healthy_percent = 100, circuit_breaker enabled

  dynamic "deployment_circuit_breaker" {
    for_each = var.enable_rollback ? [1] : []
    content {
      enable   = true
      rollback = true
    }
  }

  health_check_grace_period_seconds = var.target_group_arn != null ? var.health_check_grace_period : null

  tags = merge(
    local.common_tags,
    {
      Name = var.service_name
    }
  )

  lifecycle {
    ignore_changes = [
      desired_count,  # Allow autoscaling to manage this
      task_definition # Allow external updates
    ]
  }
}

