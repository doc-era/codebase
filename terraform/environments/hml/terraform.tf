terraform {
  # >= 1.10 for S3-native state locking (use_lockfile)
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  backend "s3" {
    bucket = "docera.terraform.bucket"
    key    = "hml/terraform.tfstate"
    region = "us-east-1"

    # Server-side encryption for the state object and S3-native locking
    # (a <key>.tflock object next to the state), so no DynamoDB table is needed.
    # Changing these requires `terraform init -reconfigure`; see terraform/README.md.
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "Docera"
      Environment = "hml"
      ManagedBy   = "Terraform"
    }
  }
}

