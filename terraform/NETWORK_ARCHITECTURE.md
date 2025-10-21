# Network Architecture & Rate Limit Fix

## Problem

**Error:** `Rate limit exceeded while attempting to Create Network Interface with public IP assignment enabled`

This error occurs when ECS Fargate tasks are deployed in **public subnets with public IP assignment**. AWS has strict rate limits on creating network interfaces with public IPs to prevent abuse. When tasks scale or restart frequently, you hit this limit.

## Root Cause

Your ECS tasks were configured to run in public subnets with `assign_public_ip = true`. This caused each task to request a new public IP, triggering AWS's rate limiting mechanism.

## Solution

We've migrated to a **private subnet architecture** with the following components:

### Architecture Overview

```
Internet
    │
    ├─── Internet Gateway
    │         │
    │         ├─── Public Subnet (10.0.1.0/24, 10.0.2.0/24)
    │         │         │
    │         │         ├─── Application Load Balancer
    │         │         └─── NAT Gateway (Elastic IP)
    │         │
    └─── NAT Gateway
              │
              └─── Private Subnet (10.0.10.0/24, 10.0.11.0/24)
                        │
                        ├─── ECS Tasks (API & Web) - NO PUBLIC IP
                        ├─── RDS Database
                        │
                        └─── VPC Endpoints (ECR, Secrets Manager, CloudWatch, S3)
```

### Key Changes

1. **Private Subnets**: ECS tasks now run in private subnets (10.0.10.0/24, 10.0.11.0/24)
2. **No Public IPs**: `assign_public_ip = false` for all ECS services
3. **NAT Gateway**: Enables outbound internet access for tasks (software updates, external APIs)
4. **VPC Endpoints**: AWS service traffic stays on AWS network (security + cost optimization)

### VPC Endpoints Deployed

| Endpoint            | Type      | Purpose                        | Cost         |
| ------------------- | --------- | ------------------------------ | ------------ |
| **ECR API**         | Interface | Pull container images metadata | ~$7.20/month |
| **ECR DKR**         | Interface | Pull Docker image layers       | ~$7.20/month |
| **CloudWatch Logs** | Interface | Send application logs          | ~$7.20/month |
| **Secrets Manager** | Interface | Retrieve application secrets   | ~$7.20/month |
| **SSM**             | Interface | Systems Manager access         | ~$7.20/month |
| **S3**              | Gateway   | S3 storage access              | **FREE**     |

**Total VPC Endpoints Cost**: ~$36/month (Interface endpoints only, S3 is free)

## Cost Implications

### HML Environment (Current Configuration - Cost Optimized)

| Component                 | Configuration               | Monthly Cost (Estimated) |
| ------------------------- | --------------------------- | ------------------------ |
| **NAT Gateway**           | Single NAT (non-prod)       | ~$32.85                  |
| **NAT Data Transfer**     | ~100-150GB/month            | ~$5-10                   |
| **VPC Endpoints**         | **Disabled** (cost savings) | **$0.00**                |
| **Elastic IP**            | 1 EIP (attached to NAT)     | **FREE**                 |
| **Total Additional Cost** |                             | **~$37-43/month**        |

**Note**: VPC endpoints are disabled in HML to reduce costs. All AWS service traffic (ECR, Secrets Manager, CloudWatch) goes through NAT Gateway.

### Cost Optimization Options

#### Option 1: Cost-Optimized Setup (Current HML Configuration)

```hcl
enable_nat_gateway   = true
single_nat_gateway   = true   # Single NAT for all AZs
enable_vpc_endpoints = false  # Disabled for cost savings
```

**Cost**: ~$37-43/month  
**Benefits**:

- ✅ Fixes rate limit issue
- ✅ Improved security (no public IPs on ECS)
- ✅ Lower cost for non-production
- ⚠️ Higher NAT data transfer costs (AWS traffic through NAT)
- ⚠️ Single point of failure (acceptable for non-prod)

#### Option 2: With VPC Endpoints (Better Performance)

```hcl
enable_nat_gateway   = true
single_nat_gateway   = true
enable_vpc_endpoints = true   # AWS traffic stays on AWS network
```

**Cost**: ~$110/month  
**Benefits**:

- ✅ Fixes rate limit issue
- ✅ AWS service traffic on private network (faster, more secure)
- ✅ Lower NAT data transfer costs
- ✅ Better for production-like environments

#### Option 3: Production Setup (High Availability)

```hcl
enable_nat_gateway   = true
single_nat_gateway   = false  # NAT in each AZ
enable_vpc_endpoints = true
```

**Cost**: ~$108/month  
**Benefits**:

- ✅ High availability (no single point of failure)
- ✅ Best for production environments
- ✅ Improved security and performance

## Migration Steps

### 1. Apply Terraform Changes

```bash
cd terraform/environments/hml

# Review the plan
terraform plan

# Apply changes (this will create new resources)
terraform apply
```

### 2. What Terraform Will Create

- ✅ 2 Private subnets in us-east-1a and us-east-1b
- ✅ 1 NAT Gateway in public subnet (with Elastic IP)
- ✅ 2 Private route tables (routing to NAT Gateway)
- ✅ 5 VPC Interface Endpoints (ECR, Logs, Secrets Manager, SSM)
- ✅ 1 VPC Gateway Endpoint (S3 - free)
- ✅ Security group for VPC endpoints

### 3. What Terraform Will Modify

- 🔄 ECS API Service: Move to private subnets, disable public IP
- 🔄 ECS Web Service: Move to private subnets, disable public IP
- 🔄 RDS Database: Move to private subnets (better security)

### 4. Expected Downtime

**Estimated**: 2-5 minutes during ECS service update

The services will be recreated in the private subnets. Load balancer will automatically route traffic to new tasks once healthy.

### 5. Rollback Plan

If you need to rollback:

```bash
# Revert the changes
git revert <commit-hash>

# Apply the old configuration
terraform apply
```

Or temporarily disable by setting in `terraform.tfvars`:

```hcl
enable_nat_gateway   = false
enable_vpc_endpoints = false
# Revert services to use public_subnet_ids manually
```

## Verification Steps

### After applying changes:

1. **Check ECS Services**

   ```bash
   aws ecs describe-services \
     --cluster docera-hml-cluster \
     --services docera-hml-api docera-hml-web \
     --region us-east-1
   ```

   Verify:
   - Tasks are running in private subnets
   - `assignPublicIp` is set to `DISABLED`

2. **Check NAT Gateway**

   ```bash
   aws ec2 describe-nat-gateways \
     --filter "Name=tag:Name,Values=docera-hml-nat*" \
     --region us-east-1
   ```

   Verify: State is `available`

3. **Check VPC Endpoints**

   ```bash
   aws ec2 describe-vpc-endpoints \
     --filters "Name=vpc-id,Values=<your-vpc-id>" \
     --region us-east-1
   ```

   Verify: All endpoints are in `available` state

4. **Test Application**
   - Access the application through ALB
   - Verify API responses
   - Check CloudWatch Logs are being written
   - Verify S3 file uploads work

## Security Improvements

With this architecture:

1. ✅ **No Public IPs on ECS Tasks**: Reduces attack surface
2. ✅ **Database in Private Subnet**: RDS not accessible from internet
3. ✅ **VPC Endpoints**: AWS service traffic stays on AWS backbone
4. ✅ **ALB as Gateway**: Only entry point from internet
5. ✅ **NAT for Outbound Only**: ECS tasks can make outbound calls but not receive inbound

## Monitoring

### CloudWatch Metrics to Watch

1. **NAT Gateway Metrics**:
   - `BytesOutToSource`: Data transfer from NAT to ECS
   - `BytesInFromDestination`: Data transfer from internet to NAT
   - `ErrorPortAllocation`: NAT Gateway errors

2. **VPC Endpoint Metrics**:
   - `PacketsIn` / `PacketsOut`: Traffic through endpoints

3. **ECS Service Metrics**:
   - Verify tasks start successfully in private subnets
   - Check task startup time (should be similar or faster with endpoints)

## Troubleshooting

### Issue: Tasks fail to pull ECR images

**Solution**: Verify VPC endpoints are in `available` state and have correct security group rules.

```bash
aws ec2 describe-vpc-endpoints --query 'VpcEndpoints[?State!=`available`]'
```

### Issue: Tasks can't reach internet

**Solution**: Verify NAT Gateway is active and route tables are configured correctly.

```bash
aws ec2 describe-route-tables --filters "Name=tag:Type,Values=Private"
```

### Issue: High NAT costs

**Solution**: Ensure VPC endpoints are enabled to keep AWS service traffic on private network.

## References

- [AWS ECS Network Configuration](https://docs.aws.amazon.com/AmazonECS/latest/userguide/task-networking.html)
- [AWS NAT Gateway Pricing](https://aws.amazon.com/vpc/pricing/)
- [AWS VPC Endpoints Pricing](https://aws.amazon.com/privatelink/pricing/)
- [AWS Rate Limiting Documentation](https://docs.aws.amazon.com/AWSEC2/latest/APIReference/throttling.html)
