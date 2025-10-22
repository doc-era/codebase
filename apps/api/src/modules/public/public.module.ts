import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Product from '../../database/models/product.model';
import { StripeModule } from '../organizations/modules/stripe/stripe.module';
import { ListPublicProductsController } from './controllers/list-public-products.controller';
import { ListPublicProductsUseCase } from './useCases/list-public-products.useCase';

@Module({
  imports: [SequelizeModule.forFeature([Product]), StripeModule],
  controllers: [ListPublicProductsController],
  providers: [ListPublicProductsUseCase],
  exports: [ListPublicProductsUseCase],
})
export class PublicModule {}
