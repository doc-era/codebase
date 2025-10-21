# Cost-Optimized HML Configuration Summary

## Final Configuration

✅ **VPC Endpoints**: DISABLED (saves ~$73/month)  
✅ **NAT Gateway**: Single NAT for both AZs (cost-effective for non-prod)  
✅ **RDS**: Kept in public subnet (as requested)  
✅ **ECS Tasks**: Moved to private subnets (fixes rate limit issue)

## Total Monthly Cost Impact

| Component                      | Monthly Cost     |
| ------------------------------ | ---------------- |
| NAT Gateway                    | $32.85           |
| NAT Data Transfer (~100-150GB) | $5-10            |
| VPC Endpoints                  | **$0.00** ✅     |
| **Total Additional Cost**      | **$37-43/month** |

## What This Fixes

### Before (Problems)

- ❌ Rate limit error when creating network interfaces with public IPs
- ❌ ECS tasks fail to start during scaling
- ❌ Production incidents and downtime

### After (Solution)

- ✅ **Rate limit issue eliminated** - ECS tasks in private subnets without public IPs
- ✅ **Minimal cost increase** - Only ~$40/month instead of ~$110/month
- ✅ **Improved ECS security** - Tasks not directly accessible from internet
- ✅ **Scalable** - Can add VPC endpoints later if needed

## Architecture Overview

```
Internet
    ↓
Internet Gateway
    ↓
Application Load Balancer (Public Subnet)
    ↓
ECS Tasks (Private Subnet - NO PUBLIC IP) ✅ No rate limits!
    ↓
NAT Gateway (for outbound + AWS services)
    ↓
Internet (ECR, CloudWatch, Secrets Manager, etc.)

RDS Database (Public Subnet) ⚠️ Your preference
```

## Trade-offs Made

### Cost Savings

- **Saved**: ~$73/month by disabling VPC endpoints
- **Cost**: All AWS service calls (ECR, Secrets Manager, CloudWatch) go through NAT Gateway

### Security Considerations

1. **ECS Tasks**: ✅ In private subnets (no public IPs) - More secure
2. **RDS Database**: ⚠️ In public subnet - Your choice, but ensure security groups are properly configured

**Recommendation**: Even without VPC endpoints, your RDS should have security groups that:

- Allow inbound PostgreSQL (5432) ONLY from ECS security groups
- Deny all other inbound traffic
- This prevents internet access even though it's in a public subnet

## What Gets Created

When you run `terraform apply`:

1. ✅ 2 Private subnets (10.0.10.0/24, 10.0.11.0/24)
2. ✅ 1 Elastic IP for NAT
3. ✅ 1 NAT Gateway in public subnet
4. ✅ 2 Private route tables (routing to NAT)
5. ✅ ECS services updated to use private subnets
6. ❌ NO VPC endpoints created (cost savings)

## Next Steps

### 1. Apply Configuration

```bash
cd terraform/environments/hml
terraform plan   # Review changes
terraform apply  # Apply (takes 6-8 minutes)
```

### 2. Verify Everything Works

```bash
# Check ECS services
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api docera-hml-web \
  --region us-east-1

# Test application
curl -I https://hml.docera.com.br/api/health
```

### 3. Monitor Costs

- Track NAT Gateway usage in AWS Cost Explorer
- Expected: ~$37-43/month additional cost
- If costs are higher than expected, consider adding VPC endpoints

## Future Options

### If NAT costs get too high (>$50/month)

You can enable VPC endpoints later:

```hcl
# In terraform.tfvars
enable_vpc_endpoints = true
```

**Additional cost**: +$73/month  
**Benefit**: Reduces NAT data transfer costs, AWS traffic on private network

### For Production Environment

Recommended configuration:

```hcl
enable_nat_gateway   = true
single_nat_gateway   = false  # NAT in each AZ for HA
enable_vpc_endpoints = true   # Better performance & security
```

**Cost**: ~$145/month (production-grade with high availability)

## Cost Comparison

| Configuration                     | Monthly Cost | Best For                          |
| --------------------------------- | ------------ | --------------------------------- |
| **Current HML** (NAT only)        | ~$37-43      | ✅ Non-production, cost-sensitive |
| With VPC Endpoints                | ~$110        | Staging, production-like          |
| Production (Dual NAT + Endpoints) | ~$145        | Production (HA)                   |
| No changes (public subnets)       | $0           | ❌ Rate limit errors persist      |

## Important Notes

1. **RDS in Public Subnet**: While this works, ensure your security groups are properly configured:

   ```
   Inbound: ECS Security Groups on port 5432 ONLY
   Outbound: Not typically needed for RDS
   ```

2. **NAT Data Transfer**: The ~$5-10/month estimate is based on typical usage:
   - ECR image pulls
   - CloudWatch log uploads
   - Secrets Manager API calls
   - External API calls

3. **Monitoring**: Watch your NAT Gateway data transfer in AWS Cost Explorer. If it exceeds $15/month, enabling VPC endpoints becomes cost-effective.

## Questions?

- **Q: Can I reduce costs further?**
  - A: Not without keeping the rate limit issue. NAT Gateway is required for private subnet internet access.

- **Q: Should I enable VPC endpoints later?**
  - A: Yes, if NAT data transfer costs exceed $15/month, or if you want better security/performance.

- **Q: Is my RDS secure in a public subnet?**
  - A: It can be, if security groups are properly configured to only allow ECS access. However, private subnet is best practice.

- **Q: What about production?**
  - A: For production, strongly recommend:
    - Dual NAT Gateways (HA)
    - VPC Endpoints enabled
    - RDS in private subnets
    - Cost: ~$145/month but production-grade

## Support

See also:

- [QUICK_FIX.md](./QUICK_FIX.md) - Quick reference
- [MIGRATION_GUIDE.md](./MIGRATION_GUIDE.md) - Detailed migration steps
- [NETWORK_ARCHITECTURE.md](../../NETWORK_ARCHITECTURE.md) - Architecture deep dive

