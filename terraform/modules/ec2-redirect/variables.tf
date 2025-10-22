variable "project_name" {
  description = "Project name"
  type        = string
}

variable "environment" {
  description = "Environment name (hml, prd)"
  type        = string
}

variable "vpc_id" {
  description = "VPC ID where the EC2 instance will be created"
  type        = string
}

variable "subnet_id" {
  description = "Public subnet ID for the EC2 instance"
  type        = string
}

variable "redirect_target_domain" {
  description = "Target domain to redirect traffic to (e.g., ALB DNS name: docera-prd-alb-123.us-east-1.elb.amazonaws.com)"
  type        = string
}

variable "source_domain" {
  description = "Source domain that will point to this EC2 instance (e.g., docera.com.br)"
  type        = string
}

variable "certbot_email" {
  description = "Email address for Let's Encrypt certificate notifications"
  type        = string
}

variable "instance_type" {
  description = "EC2 instance type"
  type        = string
  default     = "t3.nano"
}

variable "tags" {
  description = "Additional tags to apply to resources"
  type        = map(string)
  default     = {}
}

