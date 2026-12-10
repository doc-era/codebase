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
      Module      = "S3"
    }
  )
}

# S3 Bucket for storage
resource "aws_s3_bucket" "storage" {
  bucket = var.bucket_name

  tags = merge(
    local.common_tags,
    {
      Name = var.bucket_name
    }
  )
}

# Bucket Versioning
resource "aws_s3_bucket_versioning" "storage" {
  bucket = aws_s3_bucket.storage.id

  versioning_configuration {
    status = "Enabled"
  }
}

# Bucket Encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "storage" {
  bucket = aws_s3_bucket.storage.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Block Public Access
resource "aws_s3_bucket_public_access_block" "storage" {
  bucket = aws_s3_bucket.storage.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# CORS Configuration
resource "aws_s3_bucket_cors_configuration" "storage" {
  bucket = aws_s3_bucket.storage.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST", "DELETE", "HEAD"]
    allowed_origins = var.cors_allowed_origins
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }

  # Portal client uploads: the browser PUTs straight to a presigned URL that
  # signs Content-Type and x-amz-tagging. Origins are wildcard hosts such as
  # "https://*.portal.<brand>.com.br" (S3 accepts one "*" per origin).
  dynamic "cors_rule" {
    for_each = length(var.portal_cors_allowed_origins) > 0 ? [1] : []

    content {
      allowed_headers = ["Content-Type", "x-amz-tagging"]
      allowed_methods = ["PUT"]
      allowed_origins = var.portal_cors_allowed_origins
      expose_headers  = ["ETag"]
      max_age_seconds = 3000
    }
  }
}

# Lifecycle Rules
resource "aws_s3_bucket_lifecycle_configuration" "storage" {
  bucket = aws_s3_bucket.storage.id

  rule {
    id     = "delete-incomplete-multipart-uploads"
    status = "Enabled"

    filter {}

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }

  rule {
    id     = "transition-old-versions"
    status = "Enabled"

    filter {}

    noncurrent_version_transition {
      noncurrent_days = 30
      storage_class   = "STANDARD_IA"
    }

    noncurrent_version_transition {
      noncurrent_days = 90
      storage_class   = "GLACIER"
    }

    noncurrent_version_expiration {
      noncurrent_days = 365
    }
  }

  # Portal uploads are tagged portal-upload=pending by the presigned PUT and
  # retagged "committed" when a request submit accepts them. Expire ONLY the
  # pending ones (never submitted). Do NOT make this a prefix-only rule:
  # committed objects live under the same prefix and are client documents.
  rule {
    id     = "expire-pending-portal-uploads"
    status = "Enabled"

    filter {
      and {
        prefix = "portal-uploads/"

        tags = {
          "portal-upload" = "pending"
        }
      }
    }

    expiration {
      days = 1
    }

    noncurrent_version_expiration {
      noncurrent_days = 1
    }
  }
}
