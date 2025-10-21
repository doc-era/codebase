# Network Architecture Diagram

## Current Architecture (After Fix)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              INTERNET                                    │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     │ HTTPS (443)
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│                         AWS REGION: us-east-1                           │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                    VPC: 10.0.0.0/16                              │  │
│  │                                                                  │  │
│  │  ┌─────────────────────────────────────────────────────────┐   │  │
│  │  │            INTERNET GATEWAY (IGW)                       │   │  │
│  │  └─────────────────────────────────────────────────────────┘   │  │
│  │                              │                                  │  │
│  │  ┌───────────────────────────┴──────────────────────────────┐  │  │
│  │  │          PUBLIC SUBNETS (AZ a & b)                       │  │  │
│  │  │          10.0.1.0/24 | 10.0.2.0/24                       │  │  │
│  │  │                                                           │  │  │
│  │  │  ┌──────────────────────────────────────────┐            │  │  │
│  │  │  │  APPLICATION LOAD BALANCER (ALB)         │            │  │  │
│  │  │  │  • HTTPS Listener (443)                  │            │  │  │
│  │  │  │  • Target Groups: API, Web               │            │  │  │
│  │  │  │  • ACM Certificate                       │            │  │  │
│  │  │  └──────────────┬───────────────────────────┘            │  │  │
│  │  │                 │                                         │  │  │
│  │  │  ┌──────────────▼───────────────────────┐                │  │  │
│  │  │  │  NAT GATEWAY                         │                │  │  │
│  │  │  │  • Elastic IP: XX.XX.XX.XX           │                │  │  │
│  │  │  │  • Single NAT (HML)                  │                │  │  │
│  │  │  └──────────────┬───────────────────────┘                │  │  │
│  │  └─────────────────┼──────────────────────────────────────┬─┘  │  │
│  │                    │                                      │    │  │
│  │                    │ (Outbound Internet)                  │    │  │
│  │                    │                                      │    │  │
│  │  ┌─────────────────▼──────────────────────────────────────▼─┐  │  │
│  │  │         PRIVATE SUBNETS (AZ a & b)                      │  │  │
│  │  │         10.0.10.0/24 | 10.0.11.0/24                     │  │  │
│  │  │         ✅ NO PUBLIC IPs ✅                              │  │  │
│  │  │                                                          │  │  │
│  │  │  ┌────────────────────┐     ┌────────────────────┐     │  │  │
│  │  │  │  ECS FARGATE       │     │  ECS FARGATE       │     │  │  │
│  │  │  │  ┌──────────────┐  │     │  ┌──────────────┐  │     │  │  │
│  │  │  │  │  API Task    │  │     │  │  Web Task    │  │     │  │  │
│  │  │  │  │  • No Pub IP │  │     │  │  • No Pub IP │  │     │  │  │
│  │  │  │  │  • Port 3000 │  │     │  │  • Port 3000 │  │     │  │  │
│  │  │  │  └──────────────┘  │     │  └──────────────┘  │     │  │  │
│  │  │  └────────────────────┘     └────────────────────┘     │  │  │
│  │  │                                                          │  │  │
│  │  │  ┌──────────────────────────────────────────────────┐  │  │  │
│  │  │  │  RDS PostgreSQL (db.t4g.micro)                   │  │  │  │
│  │  │  │  • Multi-AZ Disabled (HML)                       │  │  │  │
│  │  │  │  • 20GB Storage                                  │  │  │  │
│  │  │  │  • Private only (no public access)               │  │  │  │
│  │  │  └──────────────────────────────────────────────────┘  │  │  │
│  │  │                                                          │  │  │
│  │  └──────────────────────────────────────────────────────────┘  │  │
│  │                                                                  │  │
│  │  ┌──────────────────────────────────────────────────────────┐  │  │
│  │  │      VPC ENDPOINTS (Disabled in HML for cost savings)    │  │  │
│  │  │                                                           │  │  │
│  │  │  ❌ VPC Endpoints: DISABLED                              │  │  │
│  │  │                                                           │  │  │
│  │  │  All AWS service traffic (ECR, Secrets Manager,          │  │  │
│  │  │  CloudWatch Logs) goes through NAT Gateway instead       │  │  │
│  │  │                                                           │  │  │
│  │  │  Cost savings: ~$73/month                                │  │  │
│  │  │  Trade-off: Slightly higher NAT data transfer costs      │  │  │
│  │  └──────────────────────────────────────────────────────────┘  │  │
│  │                                                                  │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

## Traffic Flow Explained

### 1. Incoming User Traffic (HTTPS)

```
Internet User
    ↓
Internet Gateway
    ↓
Application Load Balancer (Public Subnet)
    ↓
ECS Tasks (Private Subnet - NO PUBLIC IP)
    ↓
RDS Database (Private Subnet)
```

### 2. Outbound Internet (Updates, External APIs)

```
ECS Tasks (Private Subnet)
    ↓
NAT Gateway (Public Subnet)
    ↓
Internet Gateway
    ↓
Internet
```

### 3. AWS Service Access (ECR, Secrets Manager, Logs)

**HML Configuration (VPC Endpoints Disabled for Cost Savings)**:

```
ECS Tasks (Private Subnet)
    ↓
NAT Gateway (Public Subnet)
    ↓
Internet Gateway
    ↓
AWS Services (via public internet)
```

**Production Configuration (With VPC Endpoints)**:

```
ECS Tasks (Private Subnet)
    ↓
VPC Endpoints (Private Subnet)
    ↓
AWS Services (via AWS PrivateLink - stays on AWS backbone)
```

### 4. Container Image Pull

```
ECS Task starts
    ↓
ECR API Endpoint (get image manifest)
    ↓
ECR DKR Endpoint (pull image layers)
    ↓
Task starts running
    ↓
CloudWatch Logs Endpoint (send logs)
    ↓
Secrets Manager Endpoint (get DB credentials)
```

## Security Groups

```
┌─────────────────────────────────────────────────────────┐
│ ALB Security Group                                      │
│ Inbound:  0.0.0.0/0:443 (HTTPS from internet)          │
│ Outbound: ECS Security Groups:3000                     │
└─────────────────────────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────┐
│ ECS Security Group (API & Web)                         │
│ Inbound:  ALB Security Group:3000                      │
│ Outbound: 0.0.0.0/0:443 (HTTPS to AWS services)       │
│           RDS Security Group:5432                      │
└─────────────────────────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────┐
│ RDS Security Group                                      │
│ Inbound:  ECS Security Groups:5432 (PostgreSQL)        │
│ Outbound: None                                         │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│ VPC Endpoints Security Group                           │
│ Inbound:  VPC CIDR (10.0.0.0/16):443                   │
│ Outbound: 0.0.0.0/0:* (Allow all)                      │
└─────────────────────────────────────────────────────────┘
```

## Comparison: Before vs After

### BEFORE (Public Subnets - ❌ Rate Limited)

```
┌──────────────────────────────┐
│ Public Subnet                │
│                              │
│ ┌──────────────────┐         │
│ │ ECS Task         │         │
│ │ Public IP: ✅    │ ← Rate limit!
│ │ Cost: Lower      │         │
│ └──────────────────┘         │
└──────────────────────────────┘
```

### AFTER (Private Subnets - ✅ No Rate Limits)

```
┌─────────────────────┐    ┌──────────────────────────┐
│ Public Subnet       │    │ Private Subnet           │
│                     │    │                          │
│ ┌─────────────┐     │    │ ┌──────────────────┐    │
│ │ NAT Gateway │────────▶  │ │ ECS Task         │    │
│ │ 1 Public IP │     │    │ │ Public IP: ❌    │    │
│ └─────────────┘     │    │ │ Cost: Higher     │    │
│                     │    │ └──────────────────┘    │
└─────────────────────┘    └──────────────────────────┘
```

## Cost Analysis (HML Configuration)

| Component             | Before              | After             | Difference        |
| --------------------- | ------------------- | ----------------- | ----------------- |
| Public IPs            | $0/month (included) | $0/month          | -                 |
| NAT Gateway           | -                   | $32.85/month      | +$32.85           |
| NAT Data Transfer     | -                   | $5-10/month       | +$5-10            |
| VPC Endpoints         | -                   | **$0/month**      | - (Disabled)      |
| **Rate Limit Issues** | ❌ Frequent         | ✅ None           | Priceless         |
| **Total**             | $0/month            | **~$37-43/month** | **+$37-43/month** |

**ROI**: Eliminates production incidents caused by rate limiting at minimal cost. Cost-optimized for non-production environments.

## Scaling Considerations

### Current Setup (HML)

- Single NAT Gateway (cost-effective)
- Single point of failure (acceptable for non-prod)
- VPC Endpoints in both AZs

### Production Setup (Recommended)

```hcl
single_nat_gateway = false  # One NAT per AZ
```

- Cost: ~$108/month (dual NAT)
- High Availability (no single point of failure)
- Better performance during AZ failures

## Monitoring Dashboard

**Key Metrics to Watch**:

1. **NAT Gateway**
   - BytesOutToSource
   - BytesInFromDestination
   - ErrorPortAllocation

2. **VPC Endpoints**
   - PacketsIn / PacketsOut
   - Endpoint availability

3. **ECS Services**
   - Task launch time
   - Task failures (should drop to zero)

4. **Cost**
   - VPC costs per month
   - NAT data transfer costs

## References

- 📘 [Complete Architecture Details](./NETWORK_ARCHITECTURE.md)
- 📗 [Migration Guide](./environments/hml/MIGRATION_GUIDE.md)
- 📙 [Quick Fix Guide](./environments/hml/QUICK_FIX.md)
