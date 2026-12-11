import type { Locale } from '@doc-era/i18n';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import Customer from '../../../database/models/customer.model';
import type { PortalSession } from './portal-jwt.strategy';

type Params = { session: PortalSession; language: Locale };
type Response = { language: Locale };

/**
 * The portal client's own language choice (portal and emails to them). Only
 * the session's customer, within the session's organization, is touched.
 */
@Injectable()
export class UpdatePortalLanguageUseCase implements IUseCase<Params, Response> {
  public async execute({ session, language }: Params): Promise<Response> {
    const [updated] = await Customer.update(
      { language },
      {
        where: {
          id: session.customerId,
          organizationId: session.organizationId,
        },
      },
    );
    if (updated === 0) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.portal.auth.invalidSession',
      );
    }
    return { language };
  }
}
