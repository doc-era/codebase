# Fix: Storage Metered Pricing Integration

## Problem

The Stripe subscription integration was missing two critical components for storage-based overage pricing:

1. **Missing Database Field**: The `products` table didn't have a column to store the Stripe storage metered price ID
2. **Missing Sync Logic**: The product sync use case wasn't fetching or storing storage metered prices from Stripe
3. **Missing Subscription Logic**: When creating/updating subscriptions, the storage metered price wasn't being added to the subscription items

## Solution Overview

Implemented complete storage metered pricing integration following Stripe's "Fixed Fee + Overage" model with graduated pricing tiers.

### How It Works

1. Each product in Stripe has:
   - **Flat Rate Price** (e.g., $50/month for the base plan)
   - **Storage Metered Price** (usage-based billing with graduated tiers)

2. When a subscription is created:
   - All product flat rate prices are added as subscription items
   - ONE shared storage metered price is added (same for all products)

3. Storage billing is calculated automatically by Stripe based on meter events we report daily

## Implementation Details

### 1. Database Migration

**File**: `apps/api/db/migrations/20251020000003-add-storage-metered-price-to-products.js`

Added new column to `products` table:

```javascript
await queryInterface.addColumn("products", "storage_metered_price_id", {
  type: Sequelize.STRING(255),
  allowNull: true,
  comment: "Stripe price ID for metered storage billing",
});
```

**To run**:

```bash
npm run migration:run
```

### 2. Product Model Update

**File**: `apps/api/src/database/models/product.model.ts`

Added new field:

```typescript
@AllowNull(true)
@Column({
  type: DataType.STRING(255),
  field: 'storage_metered_price_id',
})
storageMeteredPriceId!: string | null;
```

### 3. Product Sync Enhancement

**File**: `apps/api/src/modules/admin/modules/stripe/useCases/syncProducts.useCase.ts`

**Changes**:

1. Fetch all prices for each product (not just default price)
2. Identify storage metered price by checking:
   - `price.recurring.usage_type === 'metered'`
   - `price.recurring.meter` exists
3. Store storage metered price ID in database

**Logic**:

```typescript
// Fetch all prices for this product
const allPrices = await this.stripeClient.prices.list({
  product: stripeProduct.id,
  active: true,
});

// Find storage metered price
// Note: recurring.meter is NOT expandable, it's already in the response
// It will be a meter ID string if the price is metered, or null for licensed prices
let storageMeteredPriceId: string | null = null;
for (const price of allPrices.data) {
  if (
    price.recurring?.usage_type === "metered" &&
    price.recurring?.meter !== null
  ) {
    storageMeteredPriceId = price.id;
    break;
  }
}

// Save to database
localProduct.storageMeteredPriceId = storageMeteredPriceId;
```

**Price Object Structure** (from Stripe API):

```typescript
{
  id: "price_xxx",
  amount: null, // null for metered
  currency: "brl",
  product: "prod_xxx",
  type: "recurring",
  recurring: {
    interval: "month",
    interval_count: 1,
    meter: "mtr_xxx", // meter ID for metered prices, null for licensed
    trial_period_days: null,
    usage_type: "metered" // or "licensed"
  }
}
```

### 4. Create Subscription Enhancement

**File**: `apps/api/src/modules/organizations/modules/stripe/useCases/createStripeSubscription.useCase.ts`

**Changes**:

1. Add flat rate prices for all products
2. Extract storage metered price ID from first product that has it
3. Add storage metered price as additional subscription item

**Logic**:

```typescript
const subscriptionItems = [];
let storageMeteredPriceId: string | null = null;

// Add flat rate prices
for (const product of localSubscription.products) {
  subscriptionItems.push({
    price: product.stripePriceId,
    quantity: 1,
  });

  // Capture storage price (same for all products)
  if (product.storageMeteredPriceId && !storageMeteredPriceId) {
    storageMeteredPriceId = product.storageMeteredPriceId;
  }
}

// Add storage metered price
if (storageMeteredPriceId) {
  subscriptionItems.push({
    price: storageMeteredPriceId,
  });
}
```

### 5. Update Subscription Enhancement

**File**: `apps/api/src/modules/organizations/modules/stripe/useCases/updateStripeSubscription.useCase.ts`

**Changes**:

1. **Protection**: Don't remove storage metered price when removing products
2. **Auto-add**: Add storage metered price if it doesn't exist when adding products

**Protection Logic**:

```typescript
// Don't remove metered prices
if (
  itemToRemove.price.recurring?.usage_type === "metered" &&
  itemToRemove.price.recurring?.meter
) {
  this.logger.log(
    `Skipping removal of storage metered price: ${itemToRemove.price.id}`
  );
  continue;
}
```

**Auto-add Logic**:

```typescript
// Check if storage price already exists
let hasStorageMeteredPrice = subscriptionItems.some(
  (item) =>
    item.price.recurring?.usage_type === "metered" &&
    item.price.recurring?.meter
);

// Add if missing
if (!hasStorageMeteredPrice && storageMeteredPriceId) {
  await this.stripeClient.subscriptionItems.create({
    subscription: subscriptionId,
    price: storageMeteredPriceId,
  });
}
```

### 6. Frontend Type Update

**File**: `apps/web/src/types/product.ts`

Added storage metered price ID to Product interface:

```typescript
export interface Product {
  // ... other fields
  storageMeteredPriceId?: string | null;
}
```

## Stripe Product Structure

Each product in Stripe should have:

### Example: "Basic Plan" Product

**Product**: Basic Plan

- **Price 1** (Flat Rate): $50/month
  - Type: Recurring
  - Billing: Monthly
  - **This is the default price**

- **Price 2** (Storage Metered): Graduated Tiers
  - Type: Recurring + Metered
  - Meter: "Organization Storage" (event: `org_storage_gb`)
  - Tiers:
    - 0-100 GB: $0/GB (included)
    - 101-500 GB: $0.10/GB
    - 501-2000 GB: $0.08/GB
    - 2001+ GB: $0.05/GB

### Metadata Required

Each product must have in `metadata`:

```json
{
  "slug": "basic-plan"
}
```

This slug is used to match Stripe products with local database products.

## Testing Checklist

### 1. Run Migration

```bash
cd apps/api
npm run migration:run
```

Verify column exists:

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'products'
AND column_name = 'storage_metered_price_id';
```

### 2. Create Stripe Products

For each product in Stripe:

1. Create base product with metadata `{ "slug": "product-slug" }`
2. Add flat rate price (monthly/yearly)
3. Add metered storage price with graduated tiers
4. Set flat rate price as default

### 3. Sync Products

Call admin endpoint to sync:

```bash
POST /admin/stripe/products/sync
Authorization: Bearer <admin-token>
```

Expected result:

- Products updated with `stripeProductId`, `stripePriceId`, and `storageMeteredPriceId`

Verify in database:

```sql
SELECT
  name,
  slug,
  stripe_product_id,
  stripe_price_id,
  storage_metered_price_id
FROM products;
```

### 4. Create Test Subscription

1. Add products to local subscription
2. Activate subscription (provide payment method)
3. Check Stripe Dashboard

Expected subscription items:

- Product 1 flat rate price (quantity: 1)
- Product 2 flat rate price (quantity: 1)
- Storage metered price (quantity: based on usage)

### 5. Update Subscription

Test adding/removing products:

```bash
# Add product
PATCH /organizations/:orgId/subscription/products
{
  "productIdsToAdd": ["product-uuid"],
  "productIdsToRemove": []
}

# Remove product
PATCH /organizations/:orgId/subscription/products
{
  "productIdsToAdd": [],
  "productIdsToRemove": ["product-uuid"]
}
```

Verify:

- Storage metered price is NOT removed when removing products
- Storage metered price is added if missing when adding products

### 6. Test Storage Reporting

The cron job should report storage daily:

```typescript
// Manual test
const reportStorageJob = app.get(ReportStorageJob);
await reportStorageJob.handleCron();
```

Check Stripe Dashboard → Billing → Meters for events.

## Troubleshooting

### Error: "This property cannot be expanded (data.recurring.meter)"

**Problem**: Sync fails with StripeInvalidRequestError about expanding `data.recurring.meter`

**Cause**: The `recurring.meter` field is NOT expandable in Stripe API. It's already included in the response as either a meter ID string or `null`.

**Solution**: Remove the `expand` parameter from the `prices.list()` call:

```typescript
// ❌ Wrong
const allPrices = await stripe.prices.list({
  product: productId,
  active: true,
  expand: ["data.recurring.meter"], // This causes error!
});

// ✅ Correct
const allPrices = await stripe.prices.list({
  product: productId,
  active: true,
});

// The meter field is already in price.recurring.meter
```

### Storage Metered Price Not Found During Sync

**Problem**: Product synced but `storage_metered_price_id` is NULL

**Solutions**:

1. Verify product has metered price in Stripe
2. Check price has `recurring.usage_type === 'metered'`
3. Check price has `recurring.meter` set
4. Re-run sync

### Subscription Missing Storage Price

**Problem**: Subscription created without storage metered price

**Solutions**:

1. Verify products have `storageMeteredPriceId` in database
2. Check logs for warnings
3. Manually add storage price to subscription:

```typescript
await stripe.subscriptionItems.create({
  subscription: "sub_xxx",
  price: "price_xxx_metered",
});
```

### Storage Price Removed When Updating Products

**Problem**: Storage price disappears when managing products

**Cause**: Protection logic not working

**Solution**: Check logs for "Skipping removal of storage metered price" message

## Architecture Notes

### Why One Shared Storage Price?

Storage is organization-wide, not product-specific:

- Organization uses 250 GB total (not per product)
- Billing should be consistent regardless of which products they have
- Simplifies meter event reporting

### Alternative: Separate Storage Product

Instead of attaching storage price to every product, you could:

1. Create dedicated "Storage" product in Stripe
2. Always add this product to subscriptions
3. Store global `STORAGE_PRODUCT_ID` in environment

**Pros**:

- Cleaner separation of concerns
- Easier to manage storage pricing independently

**Cons**:

- Extra product to manage
- Shows as separate line item (may confuse customers)

Current implementation (storage price per product) is more flexible.

## Related Documentation

- [STORAGE_OVERAGE_PRICING.md](./STORAGE_OVERAGE_PRICING.md) - Overall storage pricing strategy
- [STORAGE_ARCHITECTURE_REFACTOR.md](./STORAGE_ARCHITECTURE_REFACTOR.md) - Module structure
- [STRIPE_INTEGRATION.md](./STRIPE_INTEGRATION.md) - General Stripe integration
- [stripe-subscription-integration.plan.md](./stripe-subscription-integration.plan.md) - Original plan

## Next Steps

1. ✅ Run database migration
2. ✅ Create metered prices in Stripe for each product
3. ✅ Run product sync to populate `storage_metered_price_id`
4. ✅ Test subscription creation with storage price
5. ✅ Test subscription updates preserve storage price
6. ⏳ Configure storage meter in Stripe dashboard
7. ⏳ Set up graduated pricing tiers
8. ⏳ Test meter event reporting
9. ⏳ Monitor first billing cycle

## Summary

This fix completes the storage metered pricing integration by:

- Adding database field for storage metered price ID
- Enhancing product sync to fetch and store storage prices
- Updating subscription creation to include storage pricing
- Protecting storage price during subscription updates
- Ensuring one shared storage price across all products

The system now supports Stripe's usage-based billing model for storage overage charges with graduated pricing tiers.
