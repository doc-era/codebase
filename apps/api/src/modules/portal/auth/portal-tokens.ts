import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { Op, type Transaction } from 'sequelize';
import CustomerAccount, {
  CustomerAccountStatus,
} from '../../../database/models/customer-account.model';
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

export const INVALID_PORTAL_LINK_CODE = 'errors.portal.auth.invalidLink';

/**
 * Validates and consumes a single-use token inside `transaction`: looked up by
 * its hash with a row lock (so two concurrent requests cannot both use it),
 * of the expected type, unused, not expired, and belonging to an account of
 * `organizationId` in the expected status. Returns the locked account.
 * Every failure is the same 400.
 */
export async function consumePortalToken(params: {
  rawToken: string;
  type: CustomerAccountTokenType;
  organizationId: string;
  accountStatus: CustomerAccountStatus;
  transaction: Transaction;
}): Promise<CustomerAccount> {
  const { rawToken, type, organizationId, accountStatus, transaction } = params;
  const invalid = () =>
    new AppException(HttpStatus.BAD_REQUEST, INVALID_PORTAL_LINK_CODE);

  const token = await CustomerAccountToken.findOne({
    where: {
      tokenHash: hashPortalToken(rawToken),
      type,
      usedAt: null,
      expiresAt: { [Op.gt]: new Date() },
    },
    lock: transaction.LOCK.UPDATE,
    transaction,
  });
  if (!token) throw invalid();

  const account = await CustomerAccount.findOne({
    where: { id: token.customerAccountId, organizationId },
    lock: transaction.LOCK.UPDATE,
    transaction,
  });
  if (!account || account.status !== accountStatus) throw invalid();

  await token.update({ usedAt: new Date() }, { transaction });
  return account;
}
