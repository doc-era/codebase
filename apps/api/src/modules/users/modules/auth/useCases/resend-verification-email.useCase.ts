import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '@nestjs/config';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import User from '../../../../../database/models/user.model';
import { EmailVerificationEmailUseCase } from '../../../../email/emails/emailVerification.useCase';
import { GenerateRandomTokenUseCase } from '../../../../../shared/useCases/generate-random-token.useCase';

type Params = {
  email: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ResendVerificationEmailUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ResendVerificationEmailUseCase.name);

  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
    private readonly generateRandomTokenUseCase: GenerateRandomTokenUseCase,
    private readonly emailVerificationEmailUseCase: EmailVerificationEmailUseCase,
    private readonly configService: ConfigService,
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

    const { email } = params;

    // Find user by email
    const user = await this.userModel.findOne({
      where: {
        email: email.toLowerCase(),
      },
      transaction,
    });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    // Check if already verified
    if (user.emailVerifiedAt) {
      throw new BadRequestException('Email já foi verificado');
    }

    // Generate new verification token
    const { token: verificationToken } =
      await this.generateRandomTokenUseCase.execute();
    const verificationExpiresAt = new Date();
    verificationExpiresAt.setHours(verificationExpiresAt.getHours() + 24); // 24 hours

    // Update user with new token
    user.emailVerificationToken = verificationToken;
    user.emailVerificationExpiresAt = verificationExpiresAt;
    await user.save({ transaction });

    // Send verification email after commit (don't fail if email fails)
    transaction.afterCommit(async () => {
      try {
        const frontendUrl =
          this.configService.getOrThrow<string>('FRONTEND_URL');
        const confirmationLink = `${frontendUrl}/auth/confirm-email?token=${verificationToken}`;

        await this.emailVerificationEmailUseCase.execute({
          to: user.email,
          subject: 'Confirme seu email',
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
        // Don't fail if email fails
      }
    });

    return {
      message: 'Email de verificação enviado com sucesso',
    };
  }
}
