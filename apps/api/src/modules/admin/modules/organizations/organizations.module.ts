import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Organization } from '../../../../database/models/organization.model';
import { OrganizationMember } from '../../../../database/models/organization-member.model';
import { Subscription } from '../../../../database/models/subscription.model';
import { Product } from '../../../../database/models/product.model';

// Use Cases
import { ListOrganizationsUseCase } from './useCases/list-organizations.useCase';

// Controllers
import { ListOrganizationsController } from './controllers/list-organizations.controller';
import Admin from '../../../../database/models/admin.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Organization,
      OrganizationMember,
      Subscription,
      Product,
      Admin,
    ]),
  ],
  controllers: [ListOrganizationsController],
  providers: [ListOrganizationsUseCase],
})
export class OrganizationsModule {}
