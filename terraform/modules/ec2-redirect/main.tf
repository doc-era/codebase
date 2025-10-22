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
      Module      = "EC2Redirect"
    }
  )
}

# Data source for latest Amazon Linux 2023 AMI
data "aws_ami" "amazon_linux_2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-*-x86_64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

# Elastic IP for static public IP
resource "aws_eip" "redirect" {
  domain = "vpc"

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-redirect-eip"
    }
  )
}

# Security Group for EC2 redirect instance
resource "aws_security_group" "redirect" {
  name_prefix = "${var.project_name}-${var.environment}-redirect-"
  description = "Security group for EC2 redirect instance"
  vpc_id      = var.vpc_id

  ingress {
    description = "HTTP from Internet"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS from Internet"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "All outbound traffic"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-redirect-sg"
    }
  )

  lifecycle {
    create_before_destroy = true
  }
}

# IAM Role for EC2 instance (SSM access)
resource "aws_iam_role" "redirect" {
  name_prefix = "${var.project_name}-${var.environment}-redirect-"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ec2.amazonaws.com"
        }
      }
    ]
  })

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-redirect-role"
    }
  )
}

# Attach SSM managed policy for Session Manager access
resource "aws_iam_role_policy_attachment" "redirect_ssm" {
  role       = aws_iam_role.redirect.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

# IAM Instance Profile
resource "aws_iam_instance_profile" "redirect" {
  name_prefix = "${var.project_name}-${var.environment}-redirect-"
  role        = aws_iam_role.redirect.name

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-redirect-profile"
    }
  )
}

# User data script for EC2 instance
locals {
  user_data = <<-EOF
    #!/bin/bash
    set -e
    
    # Log everything
    exec > >(tee /var/log/user-data.log)
    exec 2>&1
    
    echo "Starting EC2 redirect instance setup..."
    
    # Update system
    yum update -y
    
    # Install nginx and certbot
    yum install -y nginx certbot python3-certbot-nginx cronie
    
    # Create webroot directory for certbot
    mkdir -p /var/www/certbot
    
    # Configure initial nginx (HTTP only, with certbot webroot)
    cat > /etc/nginx/nginx.conf <<'NGINX_CONF'
    user nginx;
    worker_processes auto;
    error_log /var/log/nginx/error.log;
    pid /run/nginx.pid;

    events {
        worker_connections 1024;
    }

    http {
        log_format  main  '$remote_addr - $remote_user [$time_local] "$request" '
                          '$status $body_bytes_sent "$http_referer" '
                          '"$http_user_agent" "$http_x_forwarded_for"';

        access_log  /var/log/nginx/access.log  main;

        sendfile            on;
        tcp_nopush          on;
        tcp_nodelay         on;
        keepalive_timeout   65;
        types_hash_max_size 2048;

        include             /etc/nginx/mime.types;
        default_type        application/octet-stream;

        server {
            listen 80 default_server;
            server_name ${var.source_domain};

            # Allow certbot to validate domain
            location /.well-known/acme-challenge/ {
                root /var/www/certbot;
            }

            # Redirect all other traffic to ALB
            location / {
                return 301 https://${var.redirect_target_domain}$request_uri;
            }
        }
    }
    NGINX_CONF
    
    # Create certbot acquisition script
    cat > /usr/local/bin/acquire-cert.sh <<'ACQUIRE_SCRIPT'
    #!/bin/bash
    
    # Log file
    LOG_FILE="/var/log/certbot-acquire.log"
    
    # Check if certificate already exists
    if [ -d "/etc/letsencrypt/live/${var.source_domain}" ]; then
        echo "$(date): Certificate already exists, removing cron job..." | tee -a "$LOG_FILE"
        crontab -l 2>/dev/null | grep -v 'acquire-cert.sh' | crontab - || true
        exit 0
    fi
    
    echo "$(date): Attempting to acquire certificate for ${var.source_domain}..." | tee -a "$LOG_FILE"
    
    # Attempt to obtain certificate
    certbot certonly --webroot -w /var/www/certbot \
        -d ${var.source_domain} \
        --non-interactive \
        --agree-tos \
        --email ${var.certbot_email} \
        --preferred-challenges http \
        2>&1 | tee -a "$LOG_FILE"
    
    # Check if certbot was successful
    if [ $? -eq 0 ] && [ -d "/etc/letsencrypt/live/${var.source_domain}" ]; then
        echo "$(date): Certificate acquired successfully! Updating nginx configuration..." | tee -a "$LOG_FILE"
        
        # Update nginx configuration to include HTTPS
        cat > /etc/nginx/nginx.conf <<'NGINX_HTTPS_CONF'
    user nginx;
    worker_processes auto;
    error_log /var/log/nginx/error.log;
    pid /run/nginx.pid;

    events {
        worker_connections 1024;
    }

    http {
        log_format  main  '$remote_addr - $remote_user [$time_local] "$request" '
                          '$status $body_bytes_sent "$http_referer" '
                          '"$http_user_agent" "$http_x_forwarded_for"';

        access_log  /var/log/nginx/access.log  main;

        sendfile            on;
        tcp_nopush          on;
        tcp_nodelay         on;
        keepalive_timeout   65;
        types_hash_max_size 2048;

        include             /etc/nginx/mime.types;
        default_type        application/octet-stream;

        # HTTP server - redirect to HTTPS on same domain
        server {
            listen 80 default_server;
            server_name ${var.source_domain};
            
            # Allow certbot renewals
            location /.well-known/acme-challenge/ {
                root /var/www/certbot;
            }
            
            # Redirect HTTP to HTTPS
            location / {
                return 301 https://${var.source_domain}$request_uri;
            }
        }

        # HTTPS server - redirect to ALB
        server {
            listen 443 ssl default_server;
            server_name ${var.source_domain};

            ssl_certificate /etc/letsencrypt/live/${var.source_domain}/fullchain.pem;
            ssl_certificate_key /etc/letsencrypt/live/${var.source_domain}/privkey.pem;
            
            # SSL configuration
            ssl_protocols TLSv1.2 TLSv1.3;
            ssl_ciphers HIGH:!aNULL:!MD5;
            ssl_prefer_server_ciphers on;

            # Redirect all traffic to ALB
            location / {
                return 301 https://${var.redirect_target_domain}$request_uri;
            }
        }
    }
    NGINX_HTTPS_CONF
        
        # Test nginx configuration
        nginx -t
        
        if [ $? -eq 0 ]; then
            echo "$(date): Nginx configuration valid, reloading..." | tee -a "$LOG_FILE"
            systemctl reload nginx
            
            # Remove the acquisition cron job
            echo "$(date): Removing acquisition cron job..." | tee -a "$LOG_FILE"
            crontab -l 2>/dev/null | grep -v 'acquire-cert.sh' | crontab - || true
            
            echo "$(date): Setup complete! HTTPS redirect is now active." | tee -a "$LOG_FILE"
        else
            echo "$(date): ERROR: Nginx configuration test failed!" | tee -a "$LOG_FILE"
        fi
    else
        echo "$(date): Certificate acquisition failed. Will retry in 1 minute..." | tee -a "$LOG_FILE"
    fi
    ACQUIRE_SCRIPT
    
    chmod +x /usr/local/bin/acquire-cert.sh
    
    # Add cron job to run acquisition script every minute
    crontab -l 2>/dev/null | { cat; echo "* * * * * /usr/local/bin/acquire-cert.sh >> /var/log/certbot-acquire.log 2>&1"; } | crontab -
    
    # Add renewal cron job (runs twice daily)
    crontab -l 2>/dev/null | { cat; echo "0 0,12 * * * certbot renew --quiet --post-hook 'systemctl reload nginx' >> /var/log/certbot-renew.log 2>&1"; } | crontab -
    
    # Enable and start services
    systemctl enable nginx
    systemctl start nginx
    systemctl enable crond
    systemctl start crond
    
    echo "EC2 redirect instance setup completed!"
    echo "Waiting for DNS propagation to acquire SSL certificate..."
    echo "Check /var/log/certbot-acquire.log for certificate acquisition progress"
  EOF
}

# EC2 Instance
resource "aws_instance" "redirect" {
  ami                    = data.aws_ami.amazon_linux_2023.id
  instance_type          = var.instance_type
  subnet_id              = var.subnet_id
  vpc_security_group_ids = [aws_security_group.redirect.id]
  iam_instance_profile   = aws_iam_instance_profile.redirect.name

  root_block_device {
    volume_type           = "gp3"
    volume_size           = 8
    delete_on_termination = true
    encrypted             = true
  }

  user_data = local.user_data

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required" # IMDSv2
    http_put_response_hop_limit = 1
  }

  monitoring = true

  tags = merge(
    local.common_tags,
    {
      Name = "${var.project_name}-${var.environment}-redirect"
    }
  )
}

# Associate Elastic IP with EC2 instance
resource "aws_eip_association" "redirect" {
  instance_id   = aws_instance.redirect.id
  allocation_id = aws_eip.redirect.id
}

# CloudWatch Alarm for instance status checks
resource "aws_cloudwatch_metric_alarm" "redirect_status_check" {
  alarm_name          = "${var.project_name}-${var.environment}-redirect-status-check"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "StatusCheckFailed"
  namespace           = "AWS/EC2"
  period              = "60"
  statistic           = "Maximum"
  threshold           = "0"
  alarm_description   = "This metric monitors EC2 redirect instance status checks"
  alarm_actions       = [] # Add SNS topic ARN here if you want notifications

  dimensions = {
    InstanceId = aws_instance.redirect.id
  }

  tags = local.common_tags
}

