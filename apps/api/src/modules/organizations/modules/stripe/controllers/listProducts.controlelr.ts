import { Controller, Get } from '@nestjs/common';
import { StripeListProductsUseCase } from '../useCases/listProducts.useCase';

@Controller('organizations/:orgId/stripe/products')
export class ListProductsController {
  constructor(
    private readonly listProductsUseCase: StripeListProductsUseCase,
  ) {}

  @Get()
  async list() {
    return this.listProductsUseCase.execute();
  }
}
