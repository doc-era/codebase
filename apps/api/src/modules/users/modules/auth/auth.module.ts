import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import {
  ACCESS_TOKEN_TTL,
  getJwtSecret,
} from '../../../../shared/auth/jwt-config';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigModule } from '@nestjs/config';
import User from '../../../../database/models/user.model';
import { EmailModule } from '../../../email/email.module';
import { SharedModule } from '../../../../shared/shared.module';
import { OrganizationsModule } from '../../../organizations/organizations.module';
import Organization from '../../../../database/models/organization.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../../database/models/organization-permission-set.model';
import OrganizationMemberPermissionSet from '../../../../database/models/organization-member-permission-set.model';

// Use Cases
import { RegisterUseCase } from './useCases/register.useCase';
import { LoginUseCase } from './useCases/login.useCase';
import { ValidateTokenUseCase } from './useCases/validate-token.useCase';
import { ForgotPasswordUseCase } from './useCases/forgot-password.useCase';
import { ResetPasswordUseCase } from './useCases/reset-password.useCase';
import { ConfirmEmailUseCase } from './useCases/confirm-email.useCase';
import { ResendVerificationEmailUseCase } from './useCases/resend-verification-email.useCase';
import { ProfileUseCase } from './useCases/profile.useCase';
import { UpdateProfileUseCase } from './useCases/update-profile.useCase';
import { ChangePasswordUseCase } from './useCases/change-password.useCase';

// Controllers
import { RegisterController } from './controllers/register.controller';
import { LoginController } from './controllers/login.controller';
import { LogoutController } from './controllers/logout.controller';
import { ValidateTokenController } from './controllers/validate-token.controller';
import { ForgotPasswordController } from './controllers/forgot-password.controller';
import { ResetPasswordController } from './controllers/reset-password.controller';
import { ConfirmEmailController } from './controllers/confirm-email.controller';
import { ResendVerificationController } from './controllers/resend-verification.controller';
import { ProfileController } from './controllers/profile.controller';
import { ChangePasswordController } from './controllers/change-password.controller';

// Strategies
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: getJwtSecret(),
        signOptions: { expiresIn: ACCESS_TOKEN_TTL },
      }),
    }),
    SequelizeModule.forFeature([
      User,
      Organization,
      OrganizationMember,
      OrganizationPermissionSet,
      OrganizationMemberPermissionSet,
    ]),
    ConfigModule,
    EmailModule,
    SharedModule,
    OrganizationsModule,
  ],
  controllers: [
    RegisterController,
    LoginController,
    LogoutController,
    ValidateTokenController,
    ForgotPasswordController,
    ResetPasswordController,
    ConfirmEmailController,
    ResendVerificationController,
    ProfileController,
    ChangePasswordController,
  ],
  providers: [
    RegisterUseCase,
    LoginUseCase,
    ValidateTokenUseCase,
    ForgotPasswordUseCase,
    ResetPasswordUseCase,
    ConfirmEmailUseCase,
    ResendVerificationEmailUseCase,
    ProfileUseCase,
    UpdateProfileUseCase,
    ChangePasswordUseCase,
    JwtStrategy,
  ],
  exports: [JwtStrategy],
})
export class AuthModule {}
