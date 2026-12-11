import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '@nestjs/config';
import { Op, Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationInvitation, {
  InvitationStatus,
  invitationExpiryFromNow,
} from '../../../database/models/organization-invitation.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import User from '../../../database/models/user.model';
import { GenerateRandomTokenUseCase } from '../../../shared/useCases/generate-random-token.useCase';
import { OrganizationInvitationEmailUseCase } from '../../email/emails/organizationInvitation.useCase';
import Organization from '../../../database/models/organization.model';

type Params = {
  organizationId: string;
  email: string;
  invitedBy: string;
  permissionSetId: string;
};

type Response = {
  id: string;
  email: string;
  organizationId: string;
  permissionSetId: string;
  status: InvitationStatus;
  createdAt: Date;
};

@Injectable()
export class InviteUserUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(InviteUserUseCase.name);

  constructor(
    @InjectModel(OrganizationInvitation)
    private readonly invitationModel: typeof OrganizationInvitation,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(OrganizationPermissionSet)
    private readonly permissionSetModel: typeof OrganizationPermissionSet,
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
    private readonly generateRandomTokenUseCase: GenerateRandomTokenUseCase,
    private readonly invitationEmailUseCase: OrganizationInvitationEmailUseCase,
    private readonly configService: ConfigService,
    private readonly i18n: I18nService,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, email, invitedBy, permissionSetId } = params;

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.invitations.invalidEmail',
      );
    }

    // Check if permission set exists
    const permissionSet = await this.permissionSetModel.findOne({
      where: {
        id: permissionSetId,
        organizationId,
      },
      include: [
        {
          model: Organization,
        },
      ],
      transaction,
    });

    if (!permissionSet) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.invitations.permissionSetNotFound',
      );
    }

    // Check if user with this email is already a member
    const existingUser = await this.userModel.findOne({
      where: { email: email.toLowerCase() },
      transaction,
    });

    if (existingUser) {
      const existingMember = await this.memberModel.findOne({
        where: {
          organizationId,
          userId: existingUser.id,
        },
        transaction,
      });

      if (existingMember) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'errors.invitations.userAlreadyMember',
        );
      }
    }

    // Check if there's already a pending invitation that has not expired
    // (an expired one should not stop the user from being invited again)
    const existingInvitation = await this.invitationModel.findOne({
      where: {
        organizationId,
        email: email.toLowerCase(),
        status: InvitationStatus.PENDING,
        expiresAt: { [Op.gt]: new Date() },
      },
      transaction,
    });

    if (existingInvitation) {
      throw new AppException(HttpStatus.CONFLICT, 'errors.invitations.pending');
    }

    // Generate unique token
    const { token } = await this.generateRandomTokenUseCase.execute();

    // Create invitation
    const invitation = await this.invitationModel.create(
      {
        organizationId,
        email: email.toLowerCase(),
        invitedBy,
        permissionSetId,
        token,
        status: InvitationStatus.PENDING,
        acceptedAt: null,
        cancelledAt: null,
        cancelledBy: null,
        expiresAt: invitationExpiryFromNow(),
      },
      { transaction },
    );

    // Send invitation email after commit
    transaction.afterCommit(async () => {
      try {
        const inviter = await this.userModel.findByPk(invitedBy);
        const organization = permissionSet.organization;

        if (!inviter || !organization) {
          throw new Error('Inviter or organization not found');
        }

        const frontendUrl =
          this.configService.getOrThrow<string>('FRONTEND_URL');
        const acceptLink = `${frontendUrl}/invitations/${token}`;

        // An existing account gets its own language; a new address, the
        // organization's default.
        const invitee = await this.userModel.findOne({
          attributes: ['id'],
          where: { email: email.toLowerCase() },
        });
        const locale = invitee
          ? await this.i18n.localeForUser(invitee.id)
          : await this.i18n.localeForOrganization(organizationId);

        await this.invitationEmailUseCase.execute({
          to: email.toLowerCase(),
          subject: this.i18n.t(locale, 'emails.auth.invitation.subject', {
            organizationName: organization.name,
          }),
          locale,
          data: {
            organizationName: organization.name,
            inviterName: `${inviter.firstName} ${inviter.lastName}`,
            inviteeEmail: email.toLowerCase(),
            acceptLink,
          },
        });
      } catch (error) {
        this.logger.error(
          'Failed to send invitation email',
          error instanceof Error ? error.stack : '',
          {
            email,
            organizationId,
          },
        );
        // Don't fail invitation if email fails
      }
    });

    return {
      id: invitation.id,
      email: invitation.email.toLowerCase(),
      organizationId: invitation.organizationId,
      permissionSetId: invitation.permissionSetId,
      status: invitation.status,
      createdAt: invitation.createdAt,
    };
  }
}
