import { Logger, Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../database/models/customer-account.model';
import CustomerAccountToken from '../../../../../../database/models/customer-account-token.model';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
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
import {
  isCnpj,
  isValidCpf,
  normalizeTaxId,
} from '../../../../../../shared/utils/tax-id';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { GetCustomerPortalAccessUseCase } from './get-customer-portal-access.useCase';
import { PortalAccessResponse } from './portal-access.response';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
  email: string;
  representativeName?: string;
  representativeCpf?: string;
};

@Injectable()
export class InviteCustomerToPortalUseCase
  implements IUseCase<Params, PortalAccessResponse>
{
  private readonly logger = new Logger(InviteCustomerToPortalUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    @InjectModel(CustomerAccountToken)
    private readonly tokenModel: typeof CustomerAccountToken,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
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
    const email = params.email.trim().toLowerCase();

    const issued = await this.sequelize.transaction(async (transaction) => {
      const memberId = await this.getCurrentMemberUseCase.execute(
        { userId, organizationId },
        transaction,
      );

      // Scoped by the organization of the request: the account is created
      // with this same organization, never with an id taken from elsewhere.
      // The row lock serializes concurrent invites of the same customer.
      const customer = await this.customerModel.findOne({
        where: { id: customerId, organizationId },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });
      if (!customer) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.customers.notFound',
        );
      }
      // The portal login skips inactive customers: an invite could never be used
      if (!customer.isActive) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.inactiveInvite',
        );
      }

      const settings = await this.settingsModel.findByPk(organizationId, {
        transaction,
      });
      if (!settings?.portalEnabled) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.portalInactive',
        );
      }

      const taxId = normalizeTaxId(customer.document ?? '');
      if (!taxId) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.taxIdRequiredToInvite',
        );
      }
      if (!isCnpj(taxId) && !isValidCpf(taxId)) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.taxIdInvalid',
        );
      }

      let representativeName: string | null = null;
      let representativeCpf: string | null = null;
      if (isCnpj(taxId)) {
        const name = params.representativeName?.trim();
        const cpf = normalizeTaxId(params.representativeCpf ?? '');
        if (!name || !isValidCpf(cpf)) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.customers.representativeRequired',
          );
        }
        representativeName = name;
        representativeCpf = cpf;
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

      const existing = await this.accountModel.findOne({
        where: { customerId: customer.id, organizationId },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });
      if (existing?.status === 'active') {
        throw new AppException(
          HttpStatus.CONFLICT,
          'errors.customers.portalAccessExists',
        );
      }

      const now = new Date();
      const fields = {
        email,
        status: 'invited' as const,
        passwordHash: null,
        representativeName,
        representativeCpf,
        invitedByMemberId: memberId,
        invitedAt: now,
        activatedAt: null,
        failedLoginCount: 0,
        lockedUntil: null,
      };

      let account: CustomerAccount;
      if (existing) {
        // Re-invite (pending or disabled): old sessions and links stop working
        await existing.update(
          { ...fields, lastPasswordChangedAt: now },
          { transaction },
        );
        await this.tokenModel.update(
          { usedAt: now },
          {
            where: { customerAccountId: existing.id, usedAt: null },
            transaction,
          },
        );
        account = existing;
      } else {
        account = await this.accountModel.create(
          {
            ...fields,
            organizationId: customer.organizationId,
            customerId: customer.id,
          },
          { transaction },
        );
      }

      const rawToken = await createPortalToken(
        account.id,
        'invite',
        PORTAL_INVITE_TTL_MS,
        transaction,
      );

      await this.auditService.log(
        {
          organizationId,
          userId,
          memberId,
          action: AuditAction.INVITE,
          resourceType: AuditResourceType.CUSTOMER,
          resourceId: customer.id,
          metadata: {
            details: {
              portalAccess: existing ? 'reinvited' : 'invited',
              email,
            },
          },
        },
        transaction,
      );

      return { rawToken, organization, customerName: customer.name };
    });

    // The account and token are committed: a mail failure must not turn into a
    // 500 (a retry would rotate the token). The user can resend the invite.
    try {
      // Resolved at send time, in the customer's own language
      const locale = await this.i18n.localeForCustomer(customerId);
      await this.portalInvitationEmailUseCase.execute({
        to: email,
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
