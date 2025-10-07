import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { RegisterController } from './modules/auth/controllers/register.controller';
import { LoginController } from './modules/auth/controllers/login.controller';
import { ValidateTokenController } from './modules/auth/controllers/validate-token.controller';
import { ForgotPasswordController } from './modules/auth/controllers/forgot-password.controller';
import { ResetPasswordController } from './modules/auth/controllers/reset-password.controller';
import { RegisterUseCase } from './modules/auth/useCases/register.useCase';
import { LoginUseCase } from './modules/auth/useCases/login.useCase';
import { ValidateTokenUseCase } from './modules/auth/useCases/validate-token.useCase';
import { ForgotPasswordUseCase } from './modules/auth/useCases/forgot-password.useCase';
import { ResetPasswordUseCase } from './modules/auth/useCases/reset-password.useCase';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [
    RegisterController,
    LoginController,
    ValidateTokenController,
    ForgotPasswordController,
    ResetPasswordController,
  ],
  providers: [
    RegisterUseCase,
    LoginUseCase,
    ValidateTokenUseCase,
    ForgotPasswordUseCase,
    ResetPasswordUseCase,
  ],
})
export class UsersModule {}
