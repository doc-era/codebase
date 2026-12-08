import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Product from '../../../../database/models/product.model';
import Subscription from '../../../../database/models/subscription.model';
import OrganizationMember from '../../../../database/models/organization-member.model';

// Use Cases
import { ListProductsUseCase } from './useCases/list-products.useCase';

// Controllers
import { ListProductsController } from './controllers/list-products.controller';
import { CheckProductActiveUseCase } from './useCases/check-product-active.useCase';
import { CheckWorkflowsProductActiveUseCase } from './useCases/check-workflows-product-active.useCase';

@Module({
  imports: [
    SequelizeModule.forFeature([Product, Subscription, OrganizationMember]),
  ],
  controllers: [ListProductsController],
  providers: [
    ListProductsUseCase,
    CheckProductActiveUseCase,
    CheckWorkflowsProductActiveUseCase,
  ],
  exports: [
    ListProductsUseCase,
    CheckProductActiveUseCase,
    CheckWorkflowsProductActiveUseCase,
  ],
})
export class OrganizationProductsModule {}
