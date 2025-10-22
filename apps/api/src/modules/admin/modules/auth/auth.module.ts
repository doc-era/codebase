import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { SequelizeModule } from '@nestjs/sequelize';
import Admin from '../../../../database/models/admin.model';

// Use Cases
import { LoginUseCase } from './useCases/login.useCase';
import { RefreshUseCase } from './useCases/refresh.useCase';
import { ProfileUseCase } from './useCases/profile.useCase';
import { UpdateAdminProfileUseCase } from './useCases/update-profile.useCase';
import { ChangeAdminPasswordUseCase } from './useCases/change-password.useCase';

// Controllers
import { LoginController } from './controllers/login.controller';
import { RefreshController } from './controllers/refresh.controller';
import { LogoutController } from './controllers/logout.controller';
import { ProfileController } from './controllers/profile.controller';
import { ChangePasswordController } from './controllers/change-password.controller';

// Strategies
import { AdminJwtStrategy } from './strategies/admin-jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_PRIVATE_KEY || 'secret',
      signOptions: { expiresIn: '24h' },
    }),
    SequelizeModule.forFeature([Admin]),
  ],
  controllers: [
    LoginController,
    RefreshController,
    LogoutController,
    ProfileController,
    ChangePasswordController,
  ],
  providers: [
    LoginUseCase,
    RefreshUseCase,
    ProfileUseCase,
    UpdateAdminProfileUseCase,
    ChangeAdminPasswordUseCase,
    AdminJwtStrategy,
  ],
  exports: [AdminJwtStrategy],
})
export class AdminAuthModule {}
