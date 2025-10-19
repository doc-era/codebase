# Storage Overage Pricing Implementation

## Overview

This document outlines the implementation of storage-based overage pricing using Stripe's metered billing system. Organizations can use unlimited storage, but are charged progressively after exceeding a threshold.

## Pricing Model

We use Stripe's **"Fixed Fee and Overage"** model with **Graduated Pricing Tiers**:

### Example Pricing Structure

```
Base Plan: $50/month + module fees
Storage Tiers:
- 0-100 GB: $0 (included in base)
- 101-500 GB: $0.10/GB
- 501-2000 GB: $0.08/GB (volume discount)
- 2001+ GB: $0.05/GB (enterprise discount)
```

## Architecture

### Database Changes

#### 1. Organizations Table

- Added `storage_bytes` (BIGINT): Tracks total storage used
- Added `last_storage_sync_at` (TIMESTAMP): Last calculation time

#### 2. Storage Files Table

- Added `organization_id` (UUID): Links files to organizations
- Backfill migration: Populates organization_id from user relationships

### Backend Components

#### Use Cases

**`CalculateStorageUseCase`** (in `apps/api/src/modules/storage/`)

- Calculates total storage for an organization
- Sums file sizes from `storage_files` table
- Updates `storage_bytes` and `last_storage_sync_at`
- Returns storage in both bytes and GB
- Generic storage calculation, not Stripe-specific

**`ReportStorageToStripeUseCase`** (in `apps/api/src/modules/organizations/modules/stripe/`)

- Reports storage usage to Stripe via meter events
- Only processes Stripe subscriptions
- Uses meter event name: `org_storage_gb`
- Sends current storage value (not incremental)
- Stripe-specific integration

**`ReportAllStorageUseCase`** (in `apps/api/src/modules/storage/`)

- Processes all active subscriptions
- Used by the cron job
- Tracks success/failure counts
- Logs errors for failed organizations
- Orchestrates storage reporting for all organizations

#### Cron Job

**`ReportStorageJob`** (in `apps/api/src/modules/storage/jobs/`)

- Runs daily at 2 AM UTC
- Calls `ReportAllStorageUseCase`
- Logs summary statistics
- Non-blocking: Errors don't stop other organizations

#### Controllers

**`GetStorageUsageController`** (in `apps/api/src/modules/storage/controllers/`)

- GET `/organizations/:orgId/storage/usage`
- Returns current storage usage
- Triggers fresh calculation on each call

#### Module Architecture

The implementation follows proper separation of concerns:

- **`StorageModule`** (generic): Contains storage calculation, file management, and cron job
- **`StripeModule`** (Stripe-specific): Contains Stripe integration for storage reporting
- **Circular dependency handling**: Uses `forwardRef()` since StorageModule needs StripeModule (for reporting) and vice-versa (for storage calculation)

### Frontend Components

#### API Hook

**`useStorageUsageQuery`**

- Location: `apps/web/src/hooks/api/organizations/storage/`
- Fetches storage usage for an organization
- Auto-refreshes every 5 minutes
- Stale time: 5 minutes

#### UI Component

**`StorageUsageCard`**

- Location: `apps/web/src/components/subscription/`
- Displays storage usage with progress bar
- Shows file count
- Calculates and displays overage costs
- Color-coded warnings:
  - Green: < 80% of limit
  - Orange: 80-100% of limit (warning)
  - Red: > 100% of limit (overage)

## Stripe Configuration

### 1. Create Storage Meter

```bash
# Via Stripe Dashboard or API
Meter Name: "Organization Storage"
Event Name: "org_storage_gb"
Aggregation: "Last" (current value, not cumulative)
Billing Period: Monthly
```

### 2. Add Metered Price to Products

For each product in Stripe:

1. Keep existing flat rate price (e.g., $50/month)
2. Add new usage-based price with graduated tiers:
   - Tier 1: 0-100 GB = $0/GB
   - Tier 2: 101-500 GB = $0.10/GB
   - Tier 3: 501-2000 GB = $0.08/GB
   - Tier 4: 2001+ GB = $0.05/GB

### 3. Update Subscription Creation

When creating subscriptions via `CreateStripeSubscriptionUseCase`:

- Attach both flat price AND metered storage price
- All subscriptions share the same storage pricing

## File Upload Integration

When files are uploaded, the system automatically:

1. Sets `organization_id` on the storage file record
2. Increments organization's total storage (handled by next sync)

Updated use cases:

- `UploadFileUseCase`: Accepts `organizationId` parameter
- `SaveFileRecordUseCase`: Stores `organizationId` in database

## Usage Flow

### Daily Reporting

```
2:00 AM UTC
    ↓
ReportStorageJob triggers
    ↓
ReportAllStorageUseCase runs
    ↓
For each active Stripe subscription:
    ↓
CalculateStorageUseCase
    → Sums file sizes
    → Updates organization.storage_bytes
    ↓
ReportStorageToStripeUseCase
    → Sends meter event to Stripe
    → Stripe records usage
    ↓
End of month: Stripe calculates charges
```

### User View

```
User visits subscription settings
    ↓
StorageUsageCard loads
    ↓
useStorageUsageQuery fetches data
    ↓
GET /organizations/:orgId/storage/usage
    ↓
CalculateStorageUseCase runs (fresh calc)
    ↓
Returns:
    - storageGB: 235.5
    - fileCount: 1,523
    - lastSyncAt: 2025-10-20T02:00:00Z
    ↓
UI displays:
    - Progress bar
    - Overage warning (if applicable)
    - Estimated cost
```

## Billing Calculation Example

### Customer uses 250 GB

**Graduated Pricing**:

- First 100 GB: $0 (included)
- Next 150 GB (101-250): 150 × $0.10 = $15.00
- **Total: $15.00 overage charge**

### Customer uses 750 GB

**Graduated Pricing**:

- First 100 GB: $0 (included)
- Next 400 GB (101-500): 400 × $0.10 = $40.00
- Next 250 GB (501-750): 250 × $0.08 = $20.00
- **Total: $60.00 overage charge**

## Migration Path

For existing customers:

1. **Run Migrations**

   ```bash
   npx sequelize-cli db:migrate
   ```

   - Adds storage tracking fields
   - Backfills organization_id on storage_files

2. **Create Stripe Meter**
   - Use Stripe Dashboard or API
   - Record meter ID for configuration

3. **Add Metered Prices**
   - Update existing products in Stripe
   - Add graduated storage pricing to each

4. **Update Active Subscriptions**
   - Attach storage metered price to existing subscriptions
   - Use `UpdateStripeSubscriptionUseCase`

5. **Test Reporting**
   - Manually trigger `ReportAllStorageUseCase`
   - Verify meter events in Stripe Dashboard

6. **Enable Cron Job**
   - Cron is auto-enabled via `@Cron` decorator
   - Monitor logs for first few days

## Configuration

### Environment Variables

```env
# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Storage (existing AWS S3 config)
AWS_REGION=us-east-1
AWS_S3_BUCKET_NAME=your-bucket
```

### Adjustable Parameters

In `StorageUsageCard` component:

```typescript
<StorageUsageCard
  storageIncludedGB={100}      // Base storage included
  overagePricePerGB={0.10}     // Price per GB over limit
/>
```

In Stripe Dashboard:

- Adjust pricing tiers
- Change per-GB pricing
- Modify thresholds

## Monitoring

### Key Metrics to Track

1. **Storage Growth**
   - Average storage per organization
   - Month-over-month growth
   - Top storage users

2. **Revenue**
   - Overage charges per month
   - Percentage of customers with overages
   - Average overage cost

3. **System Health**
   - Cron job success rate
   - Failed meter event reports
   - API response times for storage endpoints

### Logs to Monitor

```
# Cron job execution
Daily storage reporting completed successfully: 45/50 succeeded

# Failed reports
Failed to report storage for organization abc-123: No Stripe customer ID

# Meter events
Reported 235.5 GB to Stripe meter for organization abc-123
```

## Testing

### Manual Testing

1. **Upload files to test organization**

   ```bash
   # Upload test files via UI or API
   ```

2. **Check storage calculation**

   ```bash
   GET /organizations/:orgId/storage/usage
   ```

3. **Manually trigger reporting**

   ```typescript
   // In backend, call directly
   await reportStorageToStripeUseCase.execute({
     organizationId: "test-org-id",
   });
   ```

4. **Verify in Stripe Dashboard**
   - Navigate to Billing → Meters
   - Check "org_storage_gb" meter
   - Verify events are recorded

### Automated Tests (To Implement)

- Unit tests for storage calculation
- Integration tests for Stripe reporting
- E2E tests for billing flow

## Cost Analysis

### Threshold Selection

Analyze customer data to determine optimal free tier:

- 50th percentile: Most customers stay free
- 75th percentile: Balance between free and paid
- 90th percentile: Only power users pay

Example:

```
50% of customers: < 25 GB → Set to 100 GB (generous)
75% of customers: < 100 GB → Most stay in free tier
90% of customers: < 300 GB → Top 10% generate revenue
```

### Per-GB Pricing

Calculate your costs:

```
AWS S3 Storage: $0.023/GB/month
Data Transfer: ~$0.01/GB
Total Cost: ~$0.033/GB

Markup: 3x → $0.10/GB
Profit Margin: ~70%
```

## Troubleshooting

### Storage not updating

- Check cron job logs
- Verify `organization_id` is set on files
- Run manual calculation via API

### Meter events not appearing in Stripe

- Verify `STRIPE_SECRET_KEY` is correct
- Check Stripe API version (2025-09-30.clover)
- Ensure subscription has `stripeCustomerId`

### Overage charges not applying

- Verify metered price is attached to subscription
- Check graduated tier configuration
- Wait for billing period to end (Stripe bills monthly)

## Future Enhancements

1. **Real-time Storage Updates**
   - Update `storage_bytes` on file upload/delete
   - Reduce need for nightly calculations

2. **Storage Alerts**
   - Email notifications at 80% usage
   - Webhook when exceeding threshold
   - Admin dashboard with usage alerts

3. **Storage Optimization**
   - File compression recommendations
   - Duplicate file detection
   - Archive old files to cheaper storage tier

4. **Advanced Reporting**
   - Storage trends over time
   - Storage by department
   - Cost forecasting

5. **Customer Portal Features**
   - Storage usage history graph
   - Download usage reports
   - Set custom alert thresholds

## Support Resources

- [Stripe Metered Billing Documentation](https://docs.stripe.com/billing/subscriptions/usage-based)
- [Graduated Pricing Guide](https://docs.stripe.com/products-prices/pricing-models#graduated-pricing)
- [Meter Events API](https://docs.stripe.com/api/billing/meter-event)

## Summary

This implementation provides flexible, scalable storage billing without imposing hard limits on customers. Organizations can grow their storage usage organically, while you maintain healthy margins through graduated pricing tiers.

Key benefits:

- ✅ No hard limits - better UX
- ✅ Automatic billing via Stripe
- ✅ Transparent pricing for customers
- ✅ Scales with business growth
- ✅ Daily reporting ensures accuracy
