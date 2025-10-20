terraform {
  required_version = ">= 1.0"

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

    # Habilitar depois de criar o bucket
    # dynamodb_table = "docera-terraform-locks"
    # encrypt        = true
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

