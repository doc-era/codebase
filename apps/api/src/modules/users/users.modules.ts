import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module';
import { CertificatesModule } from './modules/certificates/certificates.module';
import { SequelizeModule } from '@nestjs/sequelize';
import { User } from '../../database/models/user.model';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    SequelizeModule.forFeature([User]),
    AuthModule,
    CertificatesModule,
    EmailModule,
  ],
  controllers: [],
  providers: [],
})
export class UsersModule {}
