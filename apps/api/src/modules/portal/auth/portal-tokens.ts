import { createHash, randomBytes } from 'node:crypto';
import type { Transaction } from 'sequelize';
import CustomerAccountToken, {
  CustomerAccountTokenType,
} from '../../../database/models/customer-account-token.model';

export const PORTAL_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const PORTAL_RESET_TTL_MS = 60 * 60 * 1000;

export function hashPortalToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Creates a single-use token for a portal account and returns the raw value
 * (to put in the e-mailed link). Only its SHA-256 hash is stored.
 */
export async function createPortalToken(
  accountId: string,
  type: CustomerAccountTokenType,
  ttlMs: number,
  transaction: Transaction,
): Promise<string> {
  const rawToken = randomBytes(32).toString('hex');
  await CustomerAccountToken.create(
    {
      customerAccountId: accountId,
      type,
      tokenHash: hashPortalToken(rawToken),
      expiresAt: new Date(Date.now() + ttlMs),
      usedAt: null,
    },
    { transaction },
  );
  return rawToken;
}
