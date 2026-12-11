import { HttpStatus, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import CustomerAccount from '../../../database/models/customer-account.model';
import Customer from '../../../database/models/customer.model';
import CustomerSettings from '../../../database/models/customer-settings.model';
import { AppException } from '../../../shared/i18n/app.exception';
import { readPortalAuthCookie } from '../../../shared/auth/auth-cookies';
import {
  getJwtSecret,
  JWT_ALGORITHM,
  PORTAL_TOKEN_AUDIENCE,
} from '../../../shared/auth/jwt-config';

export type PortalSession = {
  accountId: string;
  organizationId: string;
  customerId: string;
};

const UNAUTHORIZED_CODE = 'errors.portal.auth.invalidSession';

@Injectable()
export class PortalJwtStrategy extends PassportStrategy(
  Strategy,
  'portal-jwt',
) {
  constructor() {
    super({
      // Cookie only: the portal never accepts a Bearer token
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => readPortalAuthCookie(req),
      ]),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
      algorithms: [JWT_ALGORITHM],
      audience: PORTAL_TOKEN_AUDIENCE,
    });
  }

  async validate(payload: {
    sub?: string;
    org?: string;
    cust?: string;
    iat?: number;
  }): Promise<PortalSession> {
    const { sub, org, cust } = payload;
    if (!sub || !org || !cust) {
      throw new AppException(HttpStatus.UNAUTHORIZED, UNAUTHORIZED_CODE);
    }

    const account = await CustomerAccount.findOne({
      where: { id: sub, organizationId: org, customerId: cust },
    });
    if (!account || account.status !== 'active') {
      throw new AppException(HttpStatus.UNAUTHORIZED, UNAUTHORIZED_CODE);
    }

    // Default scope hides soft-deleted customers
    const customer = await Customer.findOne({
      where: { id: cust, organizationId: org },
    });
    if (!customer || !customer.isActive) {
      throw new AppException(HttpStatus.UNAUTHORIZED, UNAUTHORIZED_CODE);
    }

    const settings = await CustomerSettings.findByPk(org);
    if (!settings?.portalEnabled) {
      throw new AppException(HttpStatus.UNAUTHORIZED, UNAUTHORIZED_CODE);
    }

    // iat has whole-second precision, lastPasswordChangedAt has milliseconds:
    // compare in seconds so a session issued in the same request that set the
    // password (activation/reset) is accepted. A missing iat is rejected.
    if (account.lastPasswordChangedAt) {
      const changedAtSeconds = Math.floor(
        account.lastPasswordChangedAt.getTime() / 1000,
      );
      if (typeof payload.iat !== 'number' || payload.iat < changedAtSeconds) {
        throw new AppException(HttpStatus.UNAUTHORIZED, UNAUTHORIZED_CODE);
      }
    }

    return { accountId: account.id, organizationId: org, customerId: cust };
  }
}
