import { Injectable } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import * as bcrypt from 'bcrypt';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { consumePortalToken } from './portal-tokens';

type Params = { organizationId: string; token: string; password: string };

@Injectable()
export class PortalResetPasswordUseCase implements IUseCase<Params, void> {
  constructor(private readonly sequelize: Sequelize) {}

  public async execute(params: Params): Promise<void> {
    const { organizationId, token, password } = params;
    const passwordHash = await bcrypt.hash(password, 12);

    await this.sequelize.transaction(async (transaction) => {
      const account = await consumePortalToken({
        rawToken: token,
        type: 'reset',
        organizationId,
        accountStatus: 'active',
        transaction,
      });
      // last_password_changed_at invalidates every session issued before now
      await account.update(
        {
          passwordHash,
          lastPasswordChangedAt: new Date(),
          failedLoginCount: 0,
          lockedUntil: null,
        },
        { transaction },
      );
    });
  }
}
