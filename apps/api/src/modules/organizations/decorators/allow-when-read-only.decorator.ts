import { SetMetadata } from '@nestjs/common';

export const ALLOW_WHEN_READ_ONLY_KEY = 'allowWhenReadOnly';

/**
 * Lets a write route (POST/PUT/PATCH/DELETE) under `organizations/:orgId`
 * run while the organization is read-only (trial over, subscription
 * canceled, past due or paused): what is needed to get out of that state
 * (billing, activation, organization data required to activate), to finish
 * signature requests already sent, and the member's own things
 * (notifications read, own signature images). Every other org write is
 * refused by OrganizationPermissionsGuard. `reason` documents why.
 */
export const AllowWhenReadOnly = (reason: string) =>
  SetMetadata(ALLOW_WHEN_READ_ONLY_KEY, reason);
