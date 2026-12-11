import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../database/models/customer-account.model';
import CustomerAccountToken from '../../../../../../database/models/customer-account-token.model';
import Organization from '../../../../../../database/models/organization.model';
import { AuditService } from '../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';
import { PortalInvitationEmailUseCase } from '../../../../../email/emails/portalInvitation.useCase';
import {
  createPortalToken,
  PORTAL_INVITE_TTL_MS,
} from '../../../../../portal/auth/portal-tokens';
import { buildPortalUrl } from '../../../../../portal/portal-url';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { GetCustomerPortalAccessUseCase } from './get-customer-portal-access.useCase';
import { PortalAccessResponse } from './portal-access.response';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
};

@Injectable()
export class ResendPortalInviteUseCase
  implements IUseCase<Params, PortalAccessResponse>
{
  private readonly logger = new Logger(ResendPortalInviteUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    @InjectModel(CustomerAccountToken)
    private readonly tokenModel: typeof CustomerAccountToken,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly getCustomerPortalAccessUseCase: GetCustomerPortalAccessUseCase,
    private readonly portalInvitationEmailUseCase: PortalInvitationEmailUseCase,
    private readonly i18n: I18nService,
  ) {}

  public async execute(params: Params): Promise<PortalAccessResponse> {
    const { organizationId, customerId, userId } = params;

    const issued = await this.sequelize.transaction(async (transaction) => {
      const memberId = await this.getCurrentMemberUseCase.execute(
        { userId, organizationId },
        transaction,
      );

      const customer = await this.customerModel.findOne({
        where: { id: customerId, organizationId },
        attributes: ['id', 'name'],
        transaction,
      });
      if (!customer) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.customers.notFound',
        );
      }

      const account = await this.accountModel.findOne({
        where: { customerId, organizationId },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });
      if (!account) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.customers.portalNoAccess',
        );
      }
      if (account.status !== 'invited') {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.resendOnlyPending',
        );
      }

      const organization = await this.organizationModel.findByPk(
        organizationId,
        { attributes: ['id', 'name', 'slug'], transaction },
      );
      if (!organization) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.portal.requests.organizationNotFound',
        );
      }

      await this.tokenModel.update(
        { usedAt: new Date() },
        {
          where: {
            customerAccountId: account.id,
            type: 'invite',
            usedAt: null,
          },
          transaction,
        },
      );
      const rawToken = await createPortalToken(
        account.id,
        'invite',
        PORTAL_INVITE_TTL_MS,
        transaction,
      );
      await account.update({ invitedAt: new Date() }, { transaction });

      await this.auditService.log(
        {
          organizationId,
          userId,
          memberId,
          action: AuditAction.INVITE,
          resourceType: AuditResourceType.CUSTOMER,
          resourceId: customerId,
          metadata: { details: { portalAccess: 'invite_resent' } },
        },
        transaction,
      );

      return {
        rawToken,
        email: account.email,
        organization,
        customerName: customer.name,
      };
    });

    // The account and token are committed: a mail failure must not turn into a
    // 500 (a retry would rotate the token). The user can resend the invite.
    try {
      // Resolved at send time, in the customer's own language
      const locale = await this.i18n.localeForCustomer(customerId);
      await this.portalInvitationEmailUseCase.execute({
        to: issued.email,
        subject: this.i18n.t(locale, 'emails.portal.invitation.subject', {
          organizationName: issued.organization.name,
        }),
        locale,
        data: {
          organizationName: issued.organization.name,
          customerName: issued.customerName,
          activationLink: buildPortalUrl(
            issued.organization.slug,
            `/ativar?token=${issued.rawToken}`,
          ),
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to send portal invitation email (customer ${customerId})`,
        error instanceof Error ? error.stack : '',
      );
    }

    return this.getCustomerPortalAccessUseCase.execute({
      organizationId,
      customerId,
    });
  }
}
