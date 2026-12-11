import type { Locale } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import User from '../../../../../database/models/user.model';
import { EmailVerificationEmailUseCase } from '../../../../email/emails/emailVerification.useCase';
import { GenerateRandomTokenUseCase } from '../../../../../shared/useCases/generate-random-token.useCase';
import { AcceptInvitationUseCase } from '../../../../organizations/useCases/accept-invitation.useCase';
import { CreateOrganizationUseCase } from '../../../../organizations/useCases/create-organization.useCase';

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
    private readonly sequelize: Sequelize,
    private readonly emailVerificationEmailUseCase: EmailVerificationEmailUseCase,
    private readonly generateRandomTokenUseCase: GenerateRandomTokenUseCase,
    private readonly createOrganizationUseCase: CreateOrganizationUseCase,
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
      await this.createOrganizationUseCase.execute(
        // Org-wide content (customer/signer emails) in the registrant's language
        { userId: user.id, name: 'Workspace', language },
        transaction,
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
