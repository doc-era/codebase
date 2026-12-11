import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module';
import { CertificatesModule } from './modules/certificates/certificates.module';
import { SequelizeModule } from '@nestjs/sequelize';
import { User } from '../../database/models/user.model';
import { EmailModule } from '../email/email.module';
import OrganizationMember from '../../database/models/organization-member.model';
import { ListUserOrganizationsUseCase } from './useCases/list-user-organizations.useCase';
import { ListUserOrganizationsController } from './controllers/list-user-organizations.controller';
import { OrganizationsModule } from '../organizations/organizations.module';
import { CreateFirstOrganizationUseCase } from './useCases/create-first-organization.useCase';
import { CreateFirstOrganizationController } from './controllers/create-first-organization.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([User, OrganizationMember]),
    AuthModule,
    CertificatesModule,
    EmailModule,
    OrganizationsModule,
  ],
  controllers: [
    ListUserOrganizationsController,
    CreateFirstOrganizationController,
  ],
  providers: [ListUserOrganizationsUseCase, CreateFirstOrganizationUseCase],
})
export class UsersModule {}
