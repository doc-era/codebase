import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { Sequelize } from 'sequelize-typescript';
import * as bcrypt from 'bcrypt';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { signPortalAccessToken } from '../../../shared/auth/jwt-config';
import Customer from '../../../database/models/customer.model';
import { consumePortalToken, INVALID_PORTAL_LINK_CODE } from './portal-tokens';

type Params = { organizationId: string; token: string; password: string };
type Response = { accessToken: string; customerName: string };

@Injectable()
export class ActivatePortalAccountUseCase
  implements IUseCase<Params, Response>
{
  constructor(private readonly sequelize: Sequelize) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, token, password } = params;
    const passwordHash = await bcrypt.hash(password, 12);

    return this.sequelize.transaction(async (transaction) => {
      const account = await consumePortalToken({
        rawToken: token,
        type: 'invite',
        organizationId,
        accountStatus: 'invited',
        transaction,
      });

      const customer = await Customer.findOne({
        where: { id: account.customerId, organizationId, isActive: true },
        transaction,
      });
      if (!customer) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          INVALID_PORTAL_LINK_CODE,
        );
      }

      const now = new Date();
      await account.update(
        {
          passwordHash,
          status: 'active',
          activatedAt: now,
          lastLoginAt: now,
          lastPasswordChangedAt: now,
          failedLoginCount: 0,
          lockedUntil: null,
        },
        { transaction },
      );

      return {
        accessToken: signPortalAccessToken({
          sub: account.id,
          org: account.organizationId,
          cust: account.customerId,
        }),
        customerName: customer.name,
      };
    });
  }
}
