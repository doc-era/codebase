import type { Locale } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { generateUniqueSlug } from '../../../../../shared/utils/slug';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import User from '../../../../../database/models/user.model';
import { EmailVerificationEmailUseCase } from '../../../../email/emails/emailVerification.useCase';
import { GenerateRandomTokenUseCase } from '../../../../../shared/useCases/generate-random-token.useCase';
import Organization from '../../../../../database/models/organization.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../../../database/models/organization-permission-set.model';
import OrganizationMemberPermissionSet from '../../../../../database/models/organization-member-permission-set.model';
import { InitializeOrganizationPermissionSetsUseCase } from '../../../../organizations/useCases/initialize-organization-permission-sets.useCase';
import { AcceptInvitationUseCase } from '../../../../organizations/useCases/accept-invitation.useCase';
import { InitializeOrganizationDepartmentsUseCase } from '../../../../organizations/modules/departments/useCases/initialize-organization-departments.useCase';
import { CreateSubscriptionUseCase } from '../../../../organizations/modules/subscriptions/useCases/create-subscription.useCase';

type Params = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  invitationToken?: string;
  /**
   * UI/email language (from the request's Accept-Language), also the default
   * language of the auto-created workspace; default pt-BR.
   */
  language?: Locale;
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  createdAt: Date;
  invitedOrganization?: {
    id: string;
    name: string;
    joinedAt: string;
    permissionSets: Array<{
      id: string;
      name: string;
      permissions: string[];
    }>;
  };
};

@Injectable()
export class RegisterUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(RegisterUseCase.name);

  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationPermissionSet)
    private readonly organizationPermissionSetModel: typeof OrganizationPermissionSet,
    @InjectModel(OrganizationMemberPermissionSet)
    private readonly organizationMemberPermissionSetModel: typeof OrganizationMemberPermissionSet,
    private readonly sequelize: Sequelize,
    private readonly emailVerificationEmailUseCase: EmailVerificationEmailUseCase,
    private readonly generateRandomTokenUseCase: GenerateRandomTokenUseCase,
    private readonly initializeOrgPermissionSetsUseCase: InitializeOrganizationPermissionSetsUseCase,
    private readonly initializeOrgDepartmentsUseCase: InitializeOrganizationDepartmentsUseCase,
    private readonly createSubscriptionUseCase: CreateSubscriptionUseCase,
    private readonly acceptInvitationUseCase: AcceptInvitationUseCase,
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

    const { email, password, firstName, lastName, invitationToken, language } =
      params;

    // Check if user already exists
    const existingUser = await this.userModel.findOne({
      attributes: ['id', 'email'],
      where: { email },
      transaction,
    });

    if (existingUser) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'errors.auth.emailAlreadyRegistered',
      );
    }

    let invitedOrganization;

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Generate email verification token
    const { token: verificationToken } =
      await this.generateRandomTokenUseCase.execute();
    const verificationExpiresAt = new Date();
    verificationExpiresAt.setHours(verificationExpiresAt.getHours() + 24); // 24 hours

    // Create user with verification token
    const user = await this.userModel.create(
      {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        isActive: true,
        emailVerificationToken: verificationToken,
        emailVerificationExpiresAt: verificationExpiresAt,
        emailVerifiedAt: null,
        ...(language && { language }),
      },
      { transaction },
    );

    // If invitation token is provided, accept the invitation
    if (invitationToken?.trim()) {
      invitedOrganization = await this.acceptInvitationUseCase.execute(
        {
          token: invitationToken,
          userId: user.id,
        },
        transaction,
      );
    }

    // Create default organization for the user only if no invitation was accepted
    if (!invitedOrganization) {
      const organization = await this.organizationModel.create(
        {
          name: 'Workspace',
          slug: await generateUniqueSlug('Workspace', async (candidate) =>
            Boolean(
              await this.organizationModel.findOne({
                where: { slug: candidate },
                attributes: ['id'],
                paranoid: false,
                transaction,
              }),
            ),
          ),
          isActive: true,
          metadata: {},
          // Org-wide content (customer/signer emails) in the registrant's language
          ...(language && { defaultLanguage: language }),
        },
        { transaction },
      );

      // Initialize permission sets for the organization (Owner, Admin, Member)
      const { ownerSetId } =
        await this.initializeOrgPermissionSetsUseCase.execute(
          { organizationId: organization.id },
          transaction,
        );

      // Initialize default departments for the organization
      await this.initializeOrgDepartmentsUseCase.execute(
        { organizationId: organization.id },
        transaction,
      );

      // Create subscription for the organization with trial
      await this.createSubscriptionUseCase.execute(
        organization.id,
        transaction,
      );

      // Create organization member (link user to organization)
      const member = await this.organizationMemberModel.create(
        {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
        { transaction },
      );

      // Find Owner permission set for this organization
      const ownerSet = await this.organizationPermissionSetModel.findOne({
        where: {
          id: ownerSetId,
          organizationId: organization.id,
        },
        transaction,
      });

      if (!ownerSet) {
        throw new Error('Owner permission set not found');
      }

      // Assign Owner permission set to the member
      await this.organizationMemberPermissionSetModel.create(
        {
          memberId: member.id,
          permissionSetId: ownerSet.id,
        },
        { transaction },
      );
    }

    // Send verification email after commit (don't fail if email fails)
    transaction.afterCommit(async () => {
      try {
        const frontendUrl =
          this.configService.getOrThrow<string>('FRONTEND_URL');
        const confirmationLink = `${frontendUrl}/auth/confirm-email?token=${verificationToken}`;

        const locale = await this.i18n.localeForUser(user.id);

        await this.emailVerificationEmailUseCase.execute({
          to: user.email,
          subject: this.i18n.t(locale, 'emails.auth.verification.subject'),
          locale,
          data: {
            firstName: user.firstName,
            confirmationLink,
          },
        });
      } catch (error) {
        this.logger.error(
          'Failed to send verification email',
          error instanceof Error ? error.stack : '',
          {
            email: user.email,
          },
        );
        // Don't fail registration if email fails
      }
    });

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
      createdAt: user.createdAt,
      invitedOrganization: invitedOrganization?.organization,
    };
  }
}
