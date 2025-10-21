# Migration Guide: Fixing ECS Rate Limit Error

## Quick Summary

**Problem**: Rate limit exceeded when creating network interfaces with public IPs  
**Solution**: Move ECS tasks to private subnets with NAT Gateway (VPC endpoints disabled for cost savings)  
**Estimated Time**: 10-15 minutes  
**Downtime**: 2-5 minutes during ECS service update  
**Additional Cost**: ~$37-43/month (cost-optimized for HML)

## Prerequisites

- [ ] Terraform installed (>= 1.0)
- [ ] AWS CLI configured with appropriate credentials
- [ ] Access to AWS Console (for verification)
- [ ] Backup of current Terraform state

## Migration Steps

### Step 1: Review Changes

```bash
cd terraform/environments/hml

# Initialize Terraform (if needed)
terraform init

# Review what will be created/modified
terraform plan
```

**Expected Changes**:

- **Create**: 2 private subnets, 1 NAT Gateway, 1 Elastic IP, route tables
- **Modify**: 2 ECS services (API & Web)
- **Destroy**: None

**Note**: VPC endpoints are disabled in HML configuration for cost savings (~$73/month savings).

### Step 2: Pre-Migration Verification

```bash
# Check current ECS services status
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api docera-hml-web \
  --region us-east-1 \
  --query 'services[*].[serviceName,status,runningCount,desiredCount]' \
  --output table

# Verify application is accessible
curl -I https://hml.docera.com.br/api/health
```

### Step 3: Apply Terraform Changes

```bash
# Apply changes (you'll be prompted to confirm)
terraform apply

# Type 'yes' when prompted
```

**Monitor the output**: Terraform will create resources in the following order:

1. Private subnets (~30 seconds)
2. Elastic IP for NAT (~10 seconds)
3. NAT Gateway (~2-3 minutes)
4. Route tables (~30 seconds)
5. Update ECS services (~2-3 minutes)

**Total Time**: ~6-8 minutes

**Note**: VPC endpoints are NOT created (disabled for cost savings).

### Step 4: Post-Migration Verification

#### 4.1 Check ECS Services

```bash
# Wait for services to stabilize
aws ecs wait services-stable \
  --cluster docera-hml-cluster \
  --services docera-hml-api docera-hml-web \
  --region us-east-1

# Verify services are running in private subnets
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api docera-hml-web \
  --region us-east-1 \
  --query 'services[*].networkConfiguration.awsvpcConfiguration' \
  --output json
```

**Expected**: `assignPublicIp` should be `DISABLED`

#### 4.2 Check NAT Gateway

```bash
aws ec2 describe-nat-gateways \
  --filter "Name=tag:Name,Values=docera-hml-nat*" \
  --region us-east-1 \
  --query 'NatGateways[*].[NatGatewayId,State,PublicIp]' \
  --output table
```

**Expected**: State should be `available`

#### 4.3 Verify VPC Endpoints (Disabled in HML)

VPC endpoints are disabled in your HML configuration for cost savings. If you want to verify they're not created:

```bash
# Get VPC ID first
VPC_ID=$(terraform output -raw vpc_id 2>/dev/null || \
  aws ec2 describe-vpcs \
    --filters "Name=tag:Name,Values=docera-hml-vpc" \
    --query 'Vpcs[0].VpcId' \
    --output text)

# Check endpoints (should be empty or only show S3 gateway)
aws ec2 describe-vpc-endpoints \
  --filters "Name=vpc-id,Values=$VPC_ID" \
  --region us-east-1 \
  --query 'VpcEndpoints[*].[ServiceName,State,VpcEndpointType]' \
  --output table
```

**Expected**: No Interface endpoints (or empty list). This is correct and saves ~$73/month.

#### 4.4 Test Application

```bash
# Test API health endpoint
curl -I https://hml.docera.com.br/api/health

# Expected: HTTP 200 OK

# Test web application
curl -I https://hml.docera.com.br

# Expected: HTTP 200 OK
```

#### 4.5 Check CloudWatch Logs

```bash
# API logs
aws logs tail /ecs/docera-hml/api --follow --region us-east-1

# Web logs
aws logs tail /ecs/docera-hml/web --follow --region us-east-1
```

**Expected**: New log entries should appear

### Step 5: Monitor for 24 Hours

#### Check for Rate Limit Errors (Should be Gone)

```bash
# Check ECS events for errors
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api docera-hml-web \
  --region us-east-1 \
  --query 'services[*].events[:5]' \
  --output table
```

#### Monitor NAT Gateway Usage

```bash
# Get NAT Gateway ID
NAT_ID=$(aws ec2 describe-nat-gateways \
  --filter "Name=tag:Name,Values=docera-hml-nat*" \
  --query 'NatGateways[0].NatGatewayId' \
  --output text)

# Check metrics (last hour)
aws cloudwatch get-metric-statistics \
  --namespace AWS/NATGateway \
  --metric-name BytesOutToSource \
  --dimensions Name=NatGatewayId,Value=$NAT_ID \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Sum \
  --region us-east-1
```

## Rollback Plan

If something goes wrong, you can rollback:

### Option 1: Quick Rollback (Terraform)

```bash
# If you haven't committed the changes yet
git stash

# Revert to previous Terraform state
cd terraform/environments/hml
terraform apply

# This will revert services to public subnets
# Note: You'll need to manually update main.tf to use public_subnet_ids again
```

### Option 2: Manual Rollback (AWS Console)

1. Go to **ECS Console** → **Clusters** → `docera-hml-cluster`
2. For each service (API, Web):
   - Click **Update Service**
   - Under **Network Configuration**:
     - Select public subnets
     - Enable **Auto-assign public IP**
   - Click **Update**

### Option 3: Keep New Architecture, Disable Endpoints

If you want to keep the private subnet architecture but reduce costs:

```hcl
# In terraform.tfvars
enable_vpc_endpoints = false
```

Then run:

```bash
terraform apply
```

This keeps NAT Gateway but removes VPC endpoints (~$36/month savings).

## Common Issues & Solutions

### Issue 1: Tasks Stuck in PENDING State

**Symptom**: ECS tasks never reach RUNNING state

**Solution**:

```bash
# Check task stopped reason
aws ecs describe-tasks \
  --cluster docera-hml-cluster \
  --tasks $(aws ecs list-tasks --cluster docera-hml-cluster --service-name docera-hml-api --query 'taskArns[0]' --output text) \
  --region us-east-1 \
  --query 'tasks[0].stoppedReason'

# Common causes:
# 1. NAT Gateway not ready → Wait 2-3 minutes
# 2. VPC Endpoints not available → Check with describe-vpc-endpoints
# 3. Security group issues → Verify VPC endpoint security group allows 443
```

### Issue 2: Can't Pull Docker Images

**Symptom**: `CannotPullContainerError`

**Solution**:

```bash
# Verify ECR endpoints are working
aws ec2 describe-vpc-endpoints \
  --filters "Name=service-name,Values=*ecr*" \
  --region us-east-1

# Check security group allows traffic from VPC CIDR
aws ec2 describe-security-groups \
  --group-ids $(terraform output -raw vpc_endpoint_security_group_id) \
  --region us-east-1
```

### Issue 3: High NAT Costs

**Symptom**: Unexpected NAT data transfer charges

**Solution**:

```bash
# Verify VPC endpoints are enabled and working
terraform output enable_vpc_endpoints

# Should output: true

# Check if traffic is going through endpoints
aws cloudwatch get-metric-statistics \
  --namespace AWS/PrivateLinkEndpoints \
  --metric-name PacketsIn \
  --start-time $(date -u -d '1 day ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Sum \
  --region us-east-1
```

## Cost Monitoring

### Set Up Cost Alerts

```bash
# Create billing alarm (requires AWS CLI)
aws cloudwatch put-metric-alarm \
  --alarm-name "vpc-monthly-cost-alarm" \
  --alarm-description "Alert when VPC costs exceed $100/month" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 21600 \
  --evaluation-periods 1 \
  --threshold 100 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=ServiceName,Value=AmazonVPC \
  --region us-east-1
```

### Monitor Costs in AWS Console

1. Go to **AWS Cost Explorer**
2. Filter by:
   - Service: Amazon VPC
   - Usage Type: NatGateway
   - Time Range: Last 30 days
3. Expected monthly cost: ~$73

## Next Steps

- [ ] Update documentation for team members
- [ ] Set up cost monitoring alerts
- [ ] Schedule review in 1 week to assess costs
- [ ] Consider production migration (with dual NAT for HA)
- [ ] Document any application-specific configurations

## Support

If you encounter issues:

1. Check CloudWatch Logs for ECS tasks
2. Review ECS service events
3. Verify VPC endpoint status
4. Check NAT Gateway connectivity

**Related Documentation**:

- [NETWORK_ARCHITECTURE.md](../NETWORK_ARCHITECTURE.md) - Detailed architecture explanation
- [AWS ECS Troubleshooting](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/troubleshooting.html)
- [NAT Gateway Troubleshooting](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-troubleshooting.html)
