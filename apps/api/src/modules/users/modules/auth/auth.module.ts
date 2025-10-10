import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { SequelizeModule } from '@nestjs/sequelize';
import User from '../../../../database/models/user.model';

// Use Cases
import { RegisterUseCase } from './useCases/register.useCase';
import { LoginUseCase } from './useCases/login.useCase';
import { ValidateTokenUseCase } from './useCases/validate-token.useCase';
import { ForgotPasswordUseCase } from './useCases/forgot-password.useCase';
import { ResetPasswordUseCase } from './useCases/reset-password.useCase';

// Controllers
import { RegisterController } from './controllers/register.controller';
import { LoginController } from './controllers/login.controller';
import { ValidateTokenController } from './controllers/validate-token.controller';
import { ForgotPasswordController } from './controllers/forgot-password.controller';
import { ResetPasswordController } from './controllers/reset-password.controller';

// Strategies
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_PRIVATE_KEY || 'secret',
      signOptions: { expiresIn: '24h' },
    }),
    SequelizeModule.forFeature([User]),
  ],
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
    JwtStrategy,
  ],
  exports: [JwtStrategy],
})
export class AuthModule {}
