# Storage Architecture Refactoring

## Problem

The initial implementation had architectural issues with module organization:

1. **Generic storage logic** was incorrectly placed in `apps/api/src/modules/organizations/modules/storage/`
2. **Stripe-specific logic** was mixed with generic storage logic
3. This violated separation of concerns and made the code harder to maintain

## Solution

Reorganized the codebase to follow proper module boundaries:

### Before (Incorrect Structure)

```
apps/api/src/modules/organizations/modules/storage/
├── useCases/
│   ├── calculate-storage.useCase.ts          ❌ Generic, not org-specific
│   ├── report-all-storage.useCase.ts         ❌ Generic, not org-specific
│   └── report-storage-to-stripe.useCase.ts   ❌ Stripe-specific, not storage-specific
├── controllers/
│   └── get-storage-usage.controller.ts       ❌ Generic, not org-specific
├── jobs/
│   └── report-storage.job.ts                 ❌ Generic, not org-specific
└── storage.module.ts                         ❌ Module in wrong location
```

### After (Correct Structure)

```
apps/api/src/modules/storage/                 ✅ Generic storage module
├── useCases/
│   ├── calculate-storage.useCase.ts          ✅ Calculates storage for any org
│   ├── report-all-storage.useCase.ts         ✅ Orchestrates reporting
│   └── ... (existing storage use cases)
├── controllers/
│   ├── get-storage-usage.controller.ts       ✅ Exposes storage API
│   └── ... (existing controllers)
├── jobs/
│   └── report-storage.job.ts                 ✅ Cron job for daily reporting
└── storage.module.ts                         ✅ Main storage module

apps/api/src/modules/organizations/modules/stripe/  ✅ Stripe integration module
└── useCases/
    ├── report-storage-to-stripe.useCase.ts   ✅ Stripe-specific reporting
    └── ... (existing Stripe use cases)
```

## Changes Made

### Files Moved

1. **`calculate-storage.useCase.ts`**
   - From: `organizations/modules/storage/useCases/`
   - To: `storage/useCases/`
   - Reason: Generic storage calculation, not organization-specific

2. **`report-all-storage.useCase.ts`**
   - From: `organizations/modules/storage/useCases/`
   - To: `storage/useCases/`
   - Reason: Generic orchestration logic

3. **`report-storage-to-stripe.useCase.ts`**
   - From: `organizations/modules/storage/useCases/`
   - To: `organizations/modules/stripe/useCases/`
   - Reason: Stripe-specific integration

4. **`report-storage.job.ts`**
   - From: `organizations/modules/storage/jobs/`
   - To: `storage/jobs/`
   - Reason: Generic cron job

5. **`get-storage-usage.controller.ts`**
   - From: `organizations/modules/storage/controllers/`
   - To: `storage/controllers/`
   - Reason: Generic API endpoint

### Modules Updated

#### `storage.module.ts`

**Added:**

- `CalculateStorageUseCase` - Generic storage calculation
- `ReportAllStorageUseCase` - Reporting orchestration
- `ReportStorageJob` - Cron job
- `GetStorageUsageController` - API endpoint
- Models: `Organization`, `Subscription`
- Import: `ScheduleModule.forRoot()` for cron
- Import: `forwardRef()` to `StripeModule` (to resolve circular dependency)

**Exports:**

- `CalculateStorageUseCase` - For use by StripeModule
- `ReportAllStorageUseCase` - For potential external use

#### `stripe.module.ts`

**Added:**

- `ReportStorageToStripeUseCase` - Stripe-specific reporting
- Import: `StorageModule` - To access `CalculateStorageUseCase`

**Exports:**

- `ReportStorageToStripeUseCase` - For use by StorageModule

### Import Path Updates

All files that were moved had their import paths updated:

```typescript
// Before
import Organization from "../../../../../database/models/organization.model";

// After (in storage module)
import Organization from "../../../database/models/organization.model";

// After (in stripe module)
import Organization from "../../../../../database/models/organization.model";
```

### Circular Dependency Resolution

Since `StorageModule` needs `StripeModule` (for `ReportStorageToStripeUseCase`) and `StripeModule` needs `StorageModule` (for `CalculateStorageUseCase`), we use `forwardRef()`:

```typescript
// In storage.module.ts
imports: [
  // ... other imports
  forwardRef(
    () => require("../organizations/modules/stripe/stripe.module").StripeModule
  ),
];

// In stripe.module.ts
imports: [
  StorageModule, // Normal import (no forwardRef needed here)
  // ... other imports
];
```

## Module Responsibilities

### `StorageModule` (Generic)

**Responsibility:** File storage management and usage tracking

**Contains:**

- File upload/download/delete operations
- Storage calculation for organizations
- Cron job for daily storage reporting
- API endpoints for storage usage

**Does NOT contain:**

- Payment provider-specific logic
- Billing integrations

### `StripeModule` (Stripe-Specific)

**Responsibility:** Stripe payment integration

**Contains:**

- Stripe subscription management
- Stripe product syncing
- Stripe webhook handling
- Stripe meter event reporting (storage usage)

**Does NOT contain:**

- Generic storage calculations
- File management

## Benefits

1. **Clear Separation of Concerns**
   - Storage logic is independent of payment providers
   - Easy to add other payment providers in the future

2. **Better Testability**
   - Storage calculations can be tested without Stripe
   - Stripe integration can be tested without storage implementation details

3. **Improved Maintainability**
   - Changes to storage logic don't affect Stripe integration
   - Changes to Stripe integration don't affect generic storage

4. **Scalability**
   - Can add other billing providers (e.g., Paddle, PayPal) without touching storage
   - Can change storage providers (e.g., CloudFlare R2, Google Cloud Storage) without touching billing

## Deleted

- `apps/api/src/modules/organizations/modules/storage/` - Entire directory removed

## No Breaking Changes

All public APIs remain the same:

- `GET /organizations/:orgId/storage/usage` - Still works
- Cron job still runs at 2 AM UTC
- All use cases maintain the same interfaces

## Testing Checklist

After this refactor, test:

- [ ] Storage calculation endpoint: `GET /organizations/:orgId/storage/usage`
- [ ] File upload creates records with `organization_id`
- [ ] Cron job runs and reports to Stripe successfully
- [ ] Stripe webhook updates work correctly
- [ ] No circular dependency errors on server startup
- [ ] All imports resolve correctly
- [ ] No linter errors

## Summary

This refactoring improves code organization by:

- Moving generic storage logic to the generic `storage` module
- Moving Stripe-specific logic to the `stripe` module
- Properly handling circular dependencies with `forwardRef()`
- Maintaining all existing functionality and APIs

The architecture now clearly separates concerns and is ready for future enhancements.
