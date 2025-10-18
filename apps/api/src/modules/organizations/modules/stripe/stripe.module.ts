import { Module } from '@nestjs/common';
import Stripe from 'stripe';
import { StripeListProductsUseCase } from './useCases/listProducts.useCase';
import { ListProductsController } from './controllers/listProducts.controlelr';

@Module({
  imports: [],
  providers: [
    {
      provide: 'STRIPE_CLIENT',
      useFactory: () => {
        return new Stripe(
          'sk_test_51SJgSyBaW9cTzlz40U5R3HEfbk9fBqadCUZQhSUtswfBxrOUcyxvAwPtS6uUPOPRHsmFs6MaRfYBhFmOlXKDqZkc00l7CDgvwH',
        );
      },
    },
    StripeListProductsUseCase,
  ],
  controllers: [ListProductsController],
})
export class StripeModule {}
