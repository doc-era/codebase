# EC2 Redirect Module

## Overview

This Terraform module creates a lightweight EC2 instance with an Elastic IP that automatically obtains SSL certificates and redirects HTTP/HTTPS traffic to your Application Load Balancer. This solves the common DNS limitation where root domain (@) records cannot be CNAME records.

## Problem Statement

Many DNS providers (including GoDaddy) don't allow CNAME records for the root domain (@) due to DNS RFC standards. Since AWS ALB only provides a DNS name (not a static IP), you cannot point your @ record directly to the ALB.

## Solution

This module creates:

- **EC2 instance** (t3.nano) with automatic SSL certificate management
- **Elastic IP** for a stable public IP address
- **Nginx** web server for handling redirects
- **Certbot** with automatic certificate acquisition and renewal
- **CloudWatch monitoring** for instance health

## Features

### 🔐 Automatic SSL Certificate Management

- Certbot attempts to obtain Let's Encrypt certificate every minute until successful
- Automatically removes acquisition cron after success
- Certificate auto-renewal every 60 days
- Zero manual intervention required

### 💰 Cost-Effective

- **t3.nano instance**: ~$3.75/month
- **Elastic IP** (when attached): ~$3.60/month
- **Total**: ~$7.35/month

### 🛡️ Secure

- IMDSv2 enforced
- Encrypted root volume (gp3)
- Only ports 80 and 443 open to internet
- SSM Session Manager access (no SSH keys)
- CloudWatch monitoring enabled

### 🎯 Minimal Maintenance

- Self-configuring on first boot
- Automatic certificate renewal
- Auto-recovery enabled
- No persistent state on instance

## Usage

### Basic Example

```hcl
module "ec2_redirect" {
  source = "../../modules/ec2-redirect"

  project_name           = "docera"
  environment            = "prd"
  vpc_id                 = "vpc-1234567890abcdef0"
  subnet_id              = "subnet-1234567890abcdef0"
  redirect_target_domain = "docera-prd-alb-123456789.us-east-1.elb.amazonaws.com"
  source_domain          = "docera.com.br"
  certbot_email          = "admin@docera.com.br"

  tags = {
    Environment = "production"
    ManagedBy   = "Terraform"
  }
}
```

### With ALB Integration

```hcl
module "ec2_redirect" {
  source = "../../modules/ec2-redirect"

  project_name           = var.project_name
  environment            = var.environment
  vpc_id                 = module.vpc.vpc_id
  subnet_id              = module.vpc.public_subnet_ids[0]
  redirect_target_domain = module.alb.alb_dns_name
  source_domain          = var.redirect_source_domain
  certbot_email          = var.certbot_email
  tags                   = var.tags

  depends_on = [module.alb]
}
```

## Requirements

| Name      | Version |
| --------- | ------- |
| terraform | >= 1.0  |
| aws       | ~> 5.0  |

## Providers

| Name | Version |
| ---- | ------- |
| aws  | ~> 5.0  |

## Resources Created

- `aws_eip` - Elastic IP for static public IP
- `aws_security_group` - Security group for EC2 (ports 80, 443)
- `aws_iam_role` - IAM role for SSM access
- `aws_iam_role_policy_attachment` - Attach SSM managed policy
- `aws_iam_instance_profile` - Instance profile for EC2
- `aws_instance` - EC2 t3.nano instance
- `aws_eip_association` - Associate EIP with EC2
- `aws_cloudwatch_metric_alarm` - Instance status check alarm

## Inputs

| Name                   | Description                                                     | Type          | Default     | Required |
| ---------------------- | --------------------------------------------------------------- | ------------- | ----------- | :------: |
| project_name           | Project name                                                    | `string`      | n/a         |   yes    |
| environment            | Environment name (hml, prd)                                     | `string`      | n/a         |   yes    |
| vpc_id                 | VPC ID where the EC2 instance will be created                   | `string`      | n/a         |   yes    |
| subnet_id              | Public subnet ID for the EC2 instance                           | `string`      | n/a         |   yes    |
| redirect_target_domain | Target domain to redirect traffic to (e.g., ALB DNS name)       | `string`      | n/a         |   yes    |
| source_domain          | Source domain that will point to this EC2 (e.g., docera.com.br) | `string`      | n/a         |   yes    |
| certbot_email          | Email address for Let's Encrypt certificate notifications       | `string`      | n/a         |   yes    |
| instance_type          | EC2 instance type                                               | `string`      | `"t3.nano"` |    no    |
| tags                   | Additional tags to apply to resources                           | `map(string)` | `{}`        |    no    |

## Outputs

| Name               | Description                                                             |
| ------------------ | ----------------------------------------------------------------------- |
| instance_id        | ID of the EC2 redirect instance                                         |
| elastic_ip         | Elastic IP address (use this for GoDaddy @ record)                      |
| private_ip         | Private IP address of the EC2 instance                                  |
| security_group_id  | Security group ID of the EC2 redirect instance                          |
| setup_instructions | Instructions for configuring DNS and monitoring certificate acquisition |

## How It Works

### 1. Initial Boot

When the EC2 instance boots for the first time:

1. Installs nginx, certbot, and dependencies
2. Configures nginx for HTTP-only traffic with Let's Encrypt validation
3. Creates a certificate acquisition script
4. Sets up a cron job to run every minute

### 2. Certificate Acquisition

The acquisition script (`/usr/local/bin/acquire-cert.sh`):

1. Checks if certificate already exists
2. Attempts to obtain certificate via HTTP-01 challenge
3. If successful:
   - Updates nginx config to support HTTPS
   - Reloads nginx
   - Removes the acquisition cron job
4. If failed: Exits silently (cron retries in 1 minute)

### 3. Traffic Flow

**Before Certificate:**

```
HTTP Request → nginx (port 80) → 301 Redirect → https://[ALB_DOMAIN]/path
```

**After Certificate:**

```
HTTP Request → nginx (port 80) → 301 Redirect → https://[SOURCE_DOMAIN]/path
HTTPS Request → nginx (port 443, SSL termination) → 301 Redirect → https://[ALB_DOMAIN]/path
```

### 4. Certificate Renewal

- Certbot checks for renewal twice daily (00:00 and 12:00 UTC)
- Automatically renews certificates 30 days before expiration
- Reloads nginx after successful renewal

## Setup Instructions

### Step 1: Enable the Module

Uncomment the module in your environment's `main.tf`:

```hcl
module "ec2_redirect" {
  source = "../../modules/ec2-redirect"
  # ... configuration ...
}
```

### Step 2: Set Variables

Add to your `terraform.tfvars`:

```hcl
redirect_source_domain = "docera.com.br"
certbot_email          = "admin@docera.com.br"
```

### Step 3: Apply Terraform

```bash
terraform apply
```

Note the Elastic IP from the output.

### Step 4: Configure DNS

In your GoDaddy DNS settings:

- **Type**: A Record
- **Host**: @ (root domain)
- **Points to**: [Elastic IP from output]
- **TTL**: 600 (10 minutes)

### Step 5: Wait for Certificate

The certificate will be automatically obtained within 5-10 minutes after DNS propagates.

## Monitoring

### Access Instance via SSM

```bash
aws ssm start-session --target [INSTANCE_ID]
```

### Check Certificate Acquisition Progress

```bash
tail -f /var/log/certbot-acquire.log
```

### Check Nginx Logs

```bash
# Access logs
tail -f /var/log/nginx/access.log

# Error logs
tail -f /var/log/nginx/error.log
```

### Check Certificate Renewal Logs

```bash
tail -f /var/log/certbot-renew.log
```

### Verify Certificate

```bash
# Check if certificate exists
ls -la /etc/letsencrypt/live/[SOURCE_DOMAIN]/

# Test certificate
curl -I https://[SOURCE_DOMAIN]
```

## Troubleshooting

### Certificate Not Being Obtained

**Check DNS Propagation:**

```bash
dig [SOURCE_DOMAIN]
nslookup [SOURCE_DOMAIN]
```

**Check Acquisition Logs:**

```bash
tail -100 /var/log/certbot-acquire.log
```

**Verify Nginx is Running:**

```bash
systemctl status nginx
```

**Check Certbot Manually:**

```bash
certbot certonly --webroot -w /var/www/certbot \
  -d [SOURCE_DOMAIN] \
  --non-interactive \
  --agree-tos \
  --email [EMAIL] \
  --dry-run
```

### Redirect Not Working

**Test Nginx Configuration:**

```bash
nginx -t
```

**Check Certificate Files:**

```bash
ls /etc/letsencrypt/live/
```

**Verify Security Group:**

- Ensure ports 80 and 443 are open to 0.0.0.0/0
- Check instance security group in AWS Console

**Test Redirect Manually:**

```bash
curl -I http://[SOURCE_DOMAIN]
curl -I https://[SOURCE_DOMAIN]
```

### Force Certificate Renewal

If you need to force renewal:

```bash
certbot renew --force-renewal --post-hook "systemctl reload nginx"
```

### Reset Everything

If something goes wrong and you need to start over:

```bash
# Remove certificate
rm -rf /etc/letsencrypt/live/[SOURCE_DOMAIN]
rm -rf /etc/letsencrypt/archive/[SOURCE_DOMAIN]
rm -rf /etc/letsencrypt/renewal/[SOURCE_DOMAIN].conf

# Reset nginx to initial config (will be in user data)
# Then reboot or run acquisition script manually
/usr/local/bin/acquire-cert.sh
```

## Security Considerations

- **Public Access Required**: The instance MUST be accessible from the internet on ports 80 and 443 for Let's Encrypt validation and redirect functionality
- **No SSH Keys**: Use SSM Session Manager for access
- **IMDSv2**: Instance metadata service v2 is enforced
- **Encrypted Storage**: Root volume is encrypted with gp3
- **Minimal Software**: Only nginx and certbot are installed
- **No Sensitive Data**: No secrets or credentials stored on instance

## Cost Optimization

To minimize costs:

- Using **t3.nano** (smallest general-purpose instance)
- Using **gp3** storage (cost-effective)
- **8GB** root volume (minimal size)
- **Single instance** (no redundancy for cost savings)
- **Auto-recovery enabled** for basic high availability

## Limitations

- **Single Point of Failure**: This is a single instance without redundancy
- **No Auto-Scaling**: If traffic increases, the instance won't scale
- **Manual Recovery**: If instance fails, it will auto-recover but may have downtime
- **Certificate Limit**: Let's Encrypt has rate limits (50 certificates per domain per week)

## Future Improvements

Potential enhancements (not implemented):

- Multi-AZ deployment with Auto Scaling Group
- CloudFront distribution for better global performance
- Route53 health checks and failover
- CloudWatch Logs agent for centralized logging
- SNS notifications for certificate expiration

## License

This module is part of the Docera infrastructure and follows the project's licensing terms.

## Author

Created for the Docera project infrastructure team.

## Support

For issues or questions:

1. Check the troubleshooting section above
2. Review CloudWatch logs and metrics
3. Check instance via SSM Session Manager
4. Review AWS Console for resource status
