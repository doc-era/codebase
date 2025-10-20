# Data source para obter AWS account ID dinamicamente
data "aws_caller_identity" "current" {}

# Módulo ECR
module "ecr" {
  source = "../../modules/ecr"

  project_name = var.project_name
  environment  = var.environment

  tags = var.tags
}

# Módulo GitHub OIDC
module "github_oidc" {
  source = "../../modules/github-oidc"

  project_name         = var.project_name
  environment          = var.environment
  github_organization  = var.github_organization
  github_repository    = var.github_repository
  create_oidc_provider = var.create_oidc_provider

  ecr_repository_arns = values(module.ecr.repository_arns)

  tags = var.tags

  depends_on = [module.ecr]
}

