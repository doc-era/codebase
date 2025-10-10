import { Module } from '@nestjs/common';
import { ShopeeModule } from '../shopee/shopee.module';
import { CreateProductController } from './controllers/create.controller';
import { CreateProductUseCase } from './useCases/create.useCase';

@Module({
  imports: [ShopeeModule],
  controllers: [CreateProductController],
  providers: [CreateProductUseCase],
  exports: [CreateProductUseCase],
})
export class ProductsModule {}
