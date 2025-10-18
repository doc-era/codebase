import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Product from '../../../../database/models/product.model';

// Use Cases
import { CreateProductUseCase } from './useCases/create-product.useCase';
import { ListProductsUseCase } from './useCases/list-products.useCase';
import { GetProductUseCase } from './useCases/get-product.useCase';
import { UpdateProductUseCase } from './useCases/update-product.useCase';
import { DeleteProductUseCase } from './useCases/delete-product.useCase';

// Controllers
import { CreateProductController } from './controllers/create-product.controller';
import { ListProductsController } from './controllers/list-products.controller';
import { GetProductController } from './controllers/get-product.controller';
import { UpdateProductController } from './controllers/update-product.controller';
import { DeleteProductController } from './controllers/delete-product.controller';
import Admin from '../../../../database/models/admin.model';

@Module({
  imports: [SequelizeModule.forFeature([Product, Admin])],
  controllers: [
    CreateProductController,
    ListProductsController,
    GetProductController,
    UpdateProductController,
    DeleteProductController,
  ],
  providers: [
    CreateProductUseCase,
    ListProductsUseCase,
    GetProductUseCase,
    UpdateProductUseCase,
    DeleteProductUseCase,
  ],
  exports: [
    CreateProductUseCase,
    ListProductsUseCase,
    GetProductUseCase,
    UpdateProductUseCase,
    DeleteProductUseCase,
  ],
})
export class AdminProductsModule {}
