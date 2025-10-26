import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Product from '../../../../database/models/product.model';
import Subscription from '../../../../database/models/subscription.model';

// Use Cases
import { ListProductsUseCase } from './useCases/list-products.useCase';

// Controllers
import { ListProductsController } from './controllers/list-products.controller';
import { CheckProductActiveUseCase } from './useCases/check-product-active.useCase';

@Module({
  imports: [SequelizeModule.forFeature([Product, Subscription])],
  controllers: [ListProductsController],
  providers: [ListProductsUseCase, CheckProductActiveUseCase],
  exports: [ListProductsUseCase, CheckProductActiveUseCase],
})
export class OrganizationProductsModule {}
