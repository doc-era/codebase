import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Product from '../../../../database/models/product.model';

// Use Cases
import { ListProductsUseCase } from './useCases/list-products.useCase';

// Controllers
import { ListProductsController } from './controllers/list-products.controller';

@Module({
  imports: [SequelizeModule.forFeature([Product])],
  controllers: [ListProductsController],
  providers: [ListProductsUseCase],
  exports: [ListProductsUseCase],
})
export class OrganizationProductsModule {}
