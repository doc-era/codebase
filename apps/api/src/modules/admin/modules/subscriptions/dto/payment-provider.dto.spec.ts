import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListPaymentsQueryDto } from '../../payments/dto/list-payments-query.dto';
import { ListSubscriptionsQueryDto } from './list-subscriptions-query.dto';
import { UpdateSubscriptionDto } from './update-subscription.dto';

/** Stripe is the only payment provider; Pagar.me was never integrated. */
describe('payment provider in admin DTOs', () => {
  const dtos = [
    ListSubscriptionsQueryDto,
    UpdateSubscriptionDto,
    ListPaymentsQueryDto,
  ] as const;

  const errorsFor = async (dto: new () => object, paymentProvider: string) =>
    (await validate(plainToInstance(dto, { paymentProvider }))).filter(
      (error) => error.property === 'paymentProvider',
    );

  it.each(dtos)('%p accepts stripe', async (dto) => {
    expect(await errorsFor(dto, 'stripe')).toEqual([]);
  });

  it.each(dtos)('%p rejects pagarme', async (dto) => {
    expect(await errorsFor(dto, 'pagarme')).toHaveLength(1);
  });
});
