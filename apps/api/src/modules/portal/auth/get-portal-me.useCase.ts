import { defaultLocale, isLocale, type Locale } from '@doc-era/i18n';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerAccount from '../../../database/models/customer-account.model';
import Customer from '../../../database/models/customer.model';
import Organization from '../../../database/models/organization.model';
import type { PortalSession } from './portal-jwt.strategy';

type Response = {
  customerName: string;
  organizationName: string;
  /** IANA time zone of the organization. */
  timezone: string;
  representativeName: string | null;
  /** The customer's language, else the organization default. */
  language: Locale;
};

@Injectable()
export class GetPortalMeUseCase implements IUseCase<PortalSession, Response> {
  public async execute(session: PortalSession): Promise<Response> {
    const { accountId, organizationId, customerId } = session;
    const [account, customer, organization] = await Promise.all([
      CustomerAccount.findOne({
        where: { id: accountId, organizationId, customerId },
      }),
      Customer.findOne({ where: { id: customerId, organizationId } }),
      Organization.findByPk(organizationId, {
        attributes: ['id', 'name', 'defaultLanguage', 'timezone'],
      }),
    ]);
    if (!account || !customer || !organization) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.portal.auth.invalidSession',
      );
    }
    return {
      customerName: customer.name,
      organizationName: organization.name,
      timezone: organization.timezone,
      representativeName: account.representativeName,
      language: isLocale(customer.language)
        ? customer.language
        : isLocale(organization.defaultLanguage)
          ? organization.defaultLanguage
          : defaultLocale,
    };
  }
}
