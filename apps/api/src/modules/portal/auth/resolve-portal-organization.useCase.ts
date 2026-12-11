import type { Locale } from '@doc-era/i18n';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import Organization from '../../../database/models/organization.model';
import CustomerSettings from '../../../database/models/customer-settings.model';
import { CheckCustomerProductActiveUseCase } from '../../organizations/modules/customers/useCases/check-customer-product-active.useCase';

type Params = { slug: string };
type Response = {
  organizationId: string;
  name: string;
  defaultLanguage: Locale;
  /** IANA time zone of the organization. */
  timezone: string;
};

export const PORTAL_NOT_FOUND_CODE = 'errors.portal.auth.portalNotFound';

/**
 * Resolves the organization behind a portal address. Unknown slug, inactive
 * or deleted organization, portal off and lapsed Clientes product all give the
 * same 404 so nothing leaks about which organizations exist.
 */
@Injectable()
export class ResolvePortalOrganizationUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    private readonly checkCustomerProductActiveUseCase: CheckCustomerProductActiveUseCase,
  ) {}

  public async execute({ slug }: Params): Promise<Response> {
    const notFound = () =>
      new AppException(HttpStatus.NOT_FOUND, PORTAL_NOT_FOUND_CODE);

    const normalized = (slug ?? '').trim().toLowerCase();
    if (!normalized) throw notFound();

    // Organization is paranoid: soft-deleted rows are excluded
    const organization = await Organization.findOne({
      where: { slug: normalized, isActive: true },
      attributes: ['id', 'name', 'defaultLanguage', 'timezone'],
    });
    if (!organization) throw notFound();

    const settings = await CustomerSettings.findByPk(organization.id);
    if (!settings?.portalEnabled || !settings.clientFoldersEnabled) {
      throw notFound();
    }

    const productActive = await this.checkCustomerProductActiveUseCase.execute({
      organizationId: organization.id,
    });
    if (!productActive) throw notFound();

    return {
      organizationId: organization.id,
      name: organization.name,
      defaultLanguage: organization.defaultLanguage,
      timezone: organization.timezone,
    };
  }
}
