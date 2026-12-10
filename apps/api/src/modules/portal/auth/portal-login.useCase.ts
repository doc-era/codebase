import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import * as bcrypt from 'bcrypt';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { signPortalAccessToken } from '../../../shared/auth/jwt-config';
import { findPortalAccountByDocument } from './portal-account-lookup';

type Params = { organizationId: string; document: string; password: string };
type Response = { accessToken: string; customerName: string };

export const PORTAL_INVALID_LOGIN_MESSAGE = 'CPF/CNPJ ou senha inválidos';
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
        if (account.lockedUntil && account.lockedUntil > new Date()) {
          return null;
        }

        const valid = await bcrypt.compare(password, account.passwordHash);
        if (!valid) {
          const failedLoginCount = account.failedLoginCount + 1;
          await account.update(
            {
              failedLoginCount,
              lockedUntil:
                failedLoginCount >= PORTAL_MAX_FAILED_LOGINS
                  ? new Date(Date.now() + PORTAL_LOCK_MS)
                  : account.lockedUntil,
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
      throw new UnauthorizedException(PORTAL_INVALID_LOGIN_MESSAGE);
    }
    return outcome;
  }
}
