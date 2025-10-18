import Stripe from 'stripe';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Inject } from '@nestjs/common';

type Params = void;

type Response = {
  products: Stripe.Product[];
};

export class StripeListProductsUseCase implements IUseCase<Params, Response> {
  constructor(@Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe) {}

  async execute(): Promise<Response> {
    const products = await this.stripeClient.products.list({
      active: true,
      expand: ['data.default_price'],
    });

    return {
      products: products.data,
    };
  }
}
