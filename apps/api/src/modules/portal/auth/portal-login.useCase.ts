import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { Sequelize } from 'sequelize-typescript';
import * as bcrypt from 'bcrypt';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { signPortalAccessToken } from '../../../shared/auth/jwt-config';
import { findPortalAccountByDocument } from './portal-account-lookup';

type Params = { organizationId: string; document: string; password: string };
type Response = { accessToken: string; customerName: string };

export const PORTAL_INVALID_LOGIN_CODE = 'errors.portal.auth.invalidLogin';
export const PORTAL_MAX_FAILED_LOGINS = 5;
export const PORTAL_LOCK_MS = 15 * 60 * 1000;

// Compared when no account matches, so unknown documents cost the same time
const DUMMY_HASH = bcrypt.hashSync('portal-dummy-password', 12);

@Injectable()
export class PortalLoginUseCase implements IUseCase<Params, Response> {
  constructor(private readonly sequelize: Sequelize) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, document, password } = params;

    // The transaction commits with its outcome and the 401 is thrown after
    // it, so the failed-attempt counter survives the rejected login.
    const outcome = await this.sequelize.transaction(
      async (transaction): Promise<Response | null> => {
        const found = await findPortalAccountByDocument(
          organizationId,
          document,
          { transaction, lock: true },
        );
        const account = found?.account;

        if (!account || !account.passwordHash) {
          await bcrypt.compare(password, DUMMY_HASH);
          return null;
        }
        if (account.status !== 'active') {
          await bcrypt.compare(password, DUMMY_HASH);
          return null;
        }
        const now = new Date();
        if (account.lockedUntil && account.lockedUntil > now) {
          // Same bcrypt cost as a real check: timing must not reveal the lock
          await bcrypt.compare(password, DUMMY_HASH);
          return null;
        }
        // A lock that ran out starts a fresh count (otherwise the next single
        // failure would lock the account again)
        const lockExpired = !!account.lockedUntil && account.lockedUntil <= now;

        const valid = await bcrypt.compare(password, account.passwordHash);
        if (!valid) {
          const failedLoginCount =
            (lockExpired ? 0 : account.failedLoginCount) + 1;
          await account.update(
            {
              failedLoginCount,
              lockedUntil:
                failedLoginCount >= PORTAL_MAX_FAILED_LOGINS
                  ? new Date(Date.now() + PORTAL_LOCK_MS)
                  : null,
            },
            { transaction },
          );
          return null;
        }

        await account.update(
          { lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null },
          { transaction },
        );
        return {
          accessToken: signPortalAccessToken({
            sub: account.id,
            org: account.organizationId,
            cust: account.customerId,
          }),
          customerName: found!.customer.name,
        };
      },
    );

    if (!outcome) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        PORTAL_INVALID_LOGIN_CODE,
      );
    }
    return outcome;
  }
}
