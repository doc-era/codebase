# Quick Fix: Rate Limit Error

## The Problem

```
Rate limit exceeded while attempting to Create Network Interface
with public IP assignment enabled in subnet 'subnet-0f207453d82e49559'
```

## The Solution (TL;DR)

Move ECS tasks from **public subnets** → **private subnets** with NAT Gateway and VPC Endpoints.

## Quick Apply

```bash
cd terraform/environments/hml

# Review changes
terraform plan

# Apply (takes ~10 minutes)
terraform apply
```

**Downtime**: 2-5 minutes  
**Additional Cost**: ~$37-43/month (cost-optimized for HML)

## What Changed

### Before (Public Subnets)

```
Internet → ALB → ECS Tasks (with public IPs) ❌ Rate Limited!
```

### After (Private Subnets)

```
Internet → ALB → ECS Tasks (private IPs) ✅ No rate limits!
                      ↓
                 NAT Gateway → Internet (outbound + AWS services)
```

**Note**: VPC endpoints are disabled in HML for cost savings.

## Cost Breakdown (HML Configuration)

| Item              | Cost/Month                            |
| ----------------- | ------------------------------------- |
| NAT Gateway       | $32.85                                |
| NAT Data Transfer | $5-10                                 |
| VPC Endpoints     | **$0.00** (Disabled for cost savings) |
| **Total**         | **~$37-43/month**                     |

**Note**: VPC endpoints disabled for HML to reduce costs. AWS service traffic goes through NAT Gateway instead.

## Verification

```bash
# 1. Check ECS services are running
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api docera-hml-web \
  --region us-east-1 \
  --query 'services[*].[serviceName,status,runningCount]' \
  --output table

# 2. Test application
curl -I https://hml.docera.com.br/api/health

# 3. Check for rate limit errors (should be none)
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api \
  --query 'services[0].events[:3]' \
  --output table
```

## Files Modified

- ✅ `terraform/modules/vpc/main.tf` - Added private subnets, NAT, VPC endpoints
- ✅ `terraform/modules/vpc/variables.tf` - Added new variables
- ✅ `terraform/modules/vpc/outputs.tf` - Added private subnet outputs
- ✅ `terraform/environments/hml/main.tf` - Updated services to use private subnets
- ✅ `terraform/environments/hml/variables.tf` - Added networking variables
- ✅ `terraform/environments/hml/terraform.tfvars` - Added configuration

## Documentation

- 📘 [NETWORK_ARCHITECTURE.md](../../NETWORK_ARCHITECTURE.md) - Full architecture details
- 📗 [MIGRATION_GUIDE.md](./MIGRATION_GUIDE.md) - Step-by-step migration
- 📙 This file - Quick reference

## Benefits

✅ **Fixes rate limit error** - No more public IP requests  
✅ **Better security** - Tasks in private subnets  
✅ **Better performance** - VPC endpoints for AWS services  
✅ **Database security** - RDS moved to private subnet  
✅ **Production-ready** - Can scale to dual NAT for HA

## Need Help?

See [MIGRATION_GUIDE.md](./MIGRATION_GUIDE.md) for:

- Detailed migration steps
- Troubleshooting common issues
- Rollback procedures
- Cost monitoring setup
