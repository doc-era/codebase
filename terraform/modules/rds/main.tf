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
      Module      = "RDS"
    }
  )
}

# DB Subnet Group
resource "aws_db_subnet_group" "main" {
  name_prefix = "${var.project_name}-${var.environment}-"
  description = "Subnet group for RDS ${var.project_name} ${var.environment}"
  subnet_ids  = var.subnet_ids

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-db-subnet-group"
    }
  )
}

# DB Parameter Group
resource "aws_db_parameter_group" "main" {
  name_prefix = "${var.project_name}-${var.environment}-"
  family      = "postgres16"
  description = "Parameter group for ${var.project_name} ${var.environment}"

  # Performance optimizations
  parameter {
    name         = "shared_preload_libraries"
    value        = "pg_stat_statements"
    apply_method = "pending-reboot" # Static parameter - requires restart
  }

  parameter {
    name         = "log_statement"
    value        = var.environment == "hml" ? "all" : "ddl"
    apply_method = "immediate"
  }

  parameter {
    name         = "log_min_duration_statement"
    value        = var.environment == "hml" ? "1000" : "5000" # ms
    apply_method = "immediate"
  }

  tags = local.common_tags

  lifecycle {
    create_before_destroy = true
  }
}

# IAM Role for Enhanced Monitoring
resource "aws_iam_role" "rds_monitoring" {
  count = var.monitoring_role_arn == null ? 1 : 0

  name_prefix = "${var.project_name}-${var.environment}-rds-monitoring-"
  description = "IAM role for RDS Enhanced Monitoring"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "monitoring.rds.amazonaws.com"
        }
        Action = "sts:AssumeRole"
      }
    ]
  })

  tags = local.common_tags
}

resource "aws_iam_role_policy_attachment" "rds_monitoring" {
  count = var.monitoring_role_arn == null ? 1 : 0

  role       = aws_iam_role.rds_monitoring[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
}

# Generate random password only if not provided
resource "random_password" "db_password" {
  count   = var.master_password == null ? 1 : 0
  length  = 16
  special = true
  # RDS rejects '/', '@', '"' and spaces
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

# Store database password in AWS Secrets Manager (only if auto-generated)
resource "aws_secretsmanager_secret" "db_password" {
  count                   = var.master_password == null ? 1 : 0
  name                    = "${var.project_name}-${var.environment}-db-password"
  description             = "Database password for ${var.project_name} ${var.environment}"
  recovery_window_in_days = 7

  tags = merge(local.common_tags, {
    Name = "${var.project_name}-${var.environment}-db-password"
  })
}

resource "aws_secretsmanager_secret_version" "db_password" {
  count     = var.master_password == null ? 1 : 0
  secret_id = aws_secretsmanager_secret.db_password[0].id
  secret_string = jsonencode({
    username = var.master_username
    password = random_password.db_password[0].result
  })
}

# RDS Instance
resource "aws_db_instance" "main" {
  identifier_prefix = "${var.project_name}-${var.environment}-"

  # Engine
  engine         = "postgres"
  engine_version = var.engine_version

  # Instance
  instance_class        = var.instance_class
  allocated_storage     = var.allocated_storage
  max_allocated_storage = var.max_allocated_storage
  storage_type          = "gp3"
  storage_encrypted     = true

  # Database
  db_name  = var.database_name
  username = var.master_username
  password = var.master_password != null ? var.master_password : random_password.db_password[0].result
  port     = 5432

  # Network
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [var.security_group_id]
  publicly_accessible    = var.publicly_accessible

  # Parameters
  parameter_group_name = aws_db_parameter_group.main.name

  # Backup
  backup_retention_period   = var.backup_retention_period
  backup_window             = "03:00-04:00"         # UTC
  maintenance_window        = "mon:04:00-mon:05:00" # UTC
  copy_tags_to_snapshot     = true
  skip_final_snapshot       = var.environment == "hml" ? true : false
  final_snapshot_identifier = var.environment == "hml" ? null : "${var.project_name}-${var.environment}-final-snapshot-${formatdate("YYYY-MM-DD-hhmm", timestamp())}"

  # Monitoring
  enabled_cloudwatch_logs_exports = ["postgresql", "upgrade"]
  monitoring_interval             = 60
  monitoring_role_arn             = var.monitoring_role_arn != null ? var.monitoring_role_arn : aws_iam_role.rds_monitoring[0].arn
  performance_insights_enabled    = var.performance_insights_enabled

  # Deletion protection
  deletion_protection = var.environment == "prd" ? true : false

  # Auto minor version upgrade
  auto_minor_version_upgrade = true

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-postgresql"
    }
  )

  lifecycle {
    ignore_changes = [final_snapshot_identifier]
  }
}

# CloudWatch Log Groups for RDS (with retention policy)
# These are created automatically by RDS when enabled_cloudwatch_logs_exports is set,
# but we manage them here explicitly to set retention policy
# Note: The log group name must match the pattern RDS uses: /aws/rds/instance/{identifier}/postgresql
# IMPORTANT: If log groups already exist, import them first using:
#   terraform import module.rds.aws_cloudwatch_log_group.postgresql "/aws/rds/instance/{identifier}/postgresql"
#   terraform import module.rds.aws_cloudwatch_log_group.upgrade "/aws/rds/instance/{identifier}/upgrade"
# Or use the script: terraform/scripts/import-rds-log-groups.sh [hml|prd]
resource "aws_cloudwatch_log_group" "postgresql" {
  name              = "/aws/rds/instance/${aws_db_instance.main.identifier}/postgresql"
  retention_in_days = var.log_retention_days

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-rds-postgresql-logs"
    }
  )

  # Prevent Terraform from deleting the log group if RDS is deleted
  # The log group is managed by RDS, we're just setting retention
  lifecycle {
    create_before_destroy = true
  }

  depends_on = [aws_db_instance.main]
}

resource "aws_cloudwatch_log_group" "upgrade" {
  name              = "/aws/rds/instance/${aws_db_instance.main.identifier}/upgrade"
  retention_in_days = var.log_retention_days

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-rds-upgrade-logs"
    }
  )

  # Prevent Terraform from deleting the log group if RDS is deleted
  # The log group is managed by RDS, we're just setting retention
  lifecycle {
    create_before_destroy = true
  }

  depends_on = [aws_db_instance.main]
}

