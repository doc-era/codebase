import { defaultLocale, isLocale, type Locale } from '@doc-era/i18n';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerAccount from '../../../database/models/customer-account.model';
import Customer from '../../../database/models/customer.model';
import Organization from '../../../database/models/organization.model';
import type { PortalSession } from './portal-jwt.strategy';

type Response = {
  customerName: string;
  organizationName: string;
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
        attributes: ['id', 'name', 'defaultLanguage'],
      }),
    ]);
    if (!account || !customer || !organization) {
      throw new UnauthorizedException('Sessão inválida. Faça login novamente.');
    }
    return {
      customerName: customer.name,
      organizationName: organization.name,
      representativeName: account.representativeName,
      language: isLocale(customer.language)
        ? customer.language
        : isLocale(organization.defaultLanguage)
          ? organization.defaultLanguage
          : defaultLocale,
    };
  }
}
