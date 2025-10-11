import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SequelizeModule } from '@nestjs/sequelize';
import { ShopeeModule } from '../shopee/shopee.module';
import { StorageModule } from '../storage/storage.module';
import { CreateProductController } from './controllers/create.controller';
import { GetProductsController } from './controllers/getProducts.controller';
import { GetProductByIdController } from './controllers/getProductById.controller';
import { DeleteProductController } from './controllers/deleteProduct.controller';
import { UpdateProductController } from './controllers/updateProduct.controller';
import { CreateProductUseCase } from './useCases/create.useCase';
import { GetProductsUseCase } from './useCases/getProducts.useCase';
import { GetProductByIdUseCase } from './useCases/getProductById.useCase';
import { DeleteProductUseCase } from './useCases/deleteProduct.useCase';
import { UpdateProductUseCase } from './useCases/updateProduct.useCase';
import { Product } from '../../database/models/product.model';
import { ProductFile } from '../../database/models/product-file.model';
import { StorageFile } from '../../database/models/storage-file.model';

@Module({
  imports: [
    ShopeeModule,
    StorageModule,
    HttpModule,
    SequelizeModule.forFeature([Product, ProductFile, StorageFile]),
  ],
  controllers: [
    CreateProductController,
    GetProductsController,
    GetProductByIdController,
    DeleteProductController,
    UpdateProductController,
  ],
  providers: [
    CreateProductUseCase,
    GetProductsUseCase,
    GetProductByIdUseCase,
    DeleteProductUseCase,
    UpdateProductUseCase,
  ],
  exports: [
    CreateProductUseCase,
    GetProductsUseCase,
    GetProductByIdUseCase,
    DeleteProductUseCase,
    UpdateProductUseCase,
  ],
})
export class ProductsModule {}
