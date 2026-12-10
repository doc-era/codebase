import { Injectable, Logger } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import Organization from '../../../database/models/organization.model';
import { PortalPasswordResetEmailUseCase } from '../../email/emails/portalPasswordReset.useCase';
import { buildPortalUrl } from '../portal-url';
import { findPortalAccountByDocument } from './portal-account-lookup';
import { createPortalToken, PORTAL_RESET_TTL_MS } from './portal-tokens';

type Params = { organizationId: string; document: string };

/**
 * Always resolves, whether or not the document has an active account, so the
 * endpoint cannot be used to discover which documents are clients.
 */
@Injectable()
export class PortalForgotPasswordUseCase implements IUseCase<Params, void> {
  private readonly logger = new Logger(PortalForgotPasswordUseCase.name);

  constructor(
    private readonly sequelize: Sequelize,
    private readonly portalPasswordResetEmailUseCase: PortalPasswordResetEmailUseCase,
  ) {}

  public async execute({ organizationId, document }: Params): Promise<void> {
    const found = await findPortalAccountByDocument(organizationId, document);
    if (!found || found.account.status !== 'active') return;
    const { account, customer } = found;

    const organization = await Organization.findByPk(organizationId, {
      attributes: ['id', 'name', 'slug'],
    });
    if (!organization) return;

    const rawToken = await this.sequelize.transaction((transaction) =>
      createPortalToken(account.id, 'reset', PORTAL_RESET_TTL_MS, transaction),
    );

    // Not awaited: the response must take the same time whether or not the
    // document has an active account
    void this.sendResetEmail(account.email, account.id, {
      organizationName: organization.name,
      customerName: customer.name,
      resetLink: buildPortalUrl(
        organization.slug,
        `/redefinir-senha?token=${rawToken}`,
      ),
    });
  }

  private async sendResetEmail(
    to: string,
    accountId: string,
    data: { organizationName: string; customerName: string; resetLink: string },
  ): Promise<void> {
    try {
      await this.portalPasswordResetEmailUseCase.execute({
        to,
        subject: `Redefinição de senha do portal de ${data.organizationName}`,
        data,
      });
    } catch (error) {
      this.logger.error(
        `Failed to send portal password reset email (account ${accountId})`,
        error instanceof Error ? error.stack : '',
      );
    }
  }
}
