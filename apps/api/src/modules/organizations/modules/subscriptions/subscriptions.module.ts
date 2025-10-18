import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Subscription from '../../../../database/models/subscription.model';
import Product from '../../../../database/models/product.model';
import SubscriptionProduct from '../../../../database/models/subscription-product.model';
import Organization from '../../../../database/models/organization.model';
import OrganizationMember from '../../../../database/models/organization-member.model';

// Use Cases
import { CreateSubscriptionUseCase } from './useCases/create-subscription.useCase';
import { GetOrganizationSubscriptionUseCase } from './useCases/get-organization-subscription.useCase';
import { AddProductToSubscriptionUseCase } from './useCases/add-product-to-subscription.useCase';
import { RemoveProductFromSubscriptionUseCase } from './useCases/remove-product-from-subscription.useCase';
import { CheckSubscriptionAccessUseCase } from './useCases/check-subscription-access.useCase';

// Controllers
import { GetSubscriptionController } from './controllers/get-subscription.controller';
import { AddProductController } from './controllers/add-product.controller';
import { RemoveProductController } from './controllers/remove-product.controller';
import { CheckSubscriptionAccessController } from './controllers/check-subscription-access.controller';

// Modules
import { StripeModule } from '../stripe/stripe.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Subscription,
      Product,
      SubscriptionProduct,
      Organization,
      OrganizationMember,
    ]),
    StripeModule,
  ],
  providers: [
    CreateSubscriptionUseCase,
    GetOrganizationSubscriptionUseCase,
    AddProductToSubscriptionUseCase,
    RemoveProductFromSubscriptionUseCase,
    CheckSubscriptionAccessUseCase,
  ],
  controllers: [
    GetSubscriptionController,
    AddProductController,
    RemoveProductController,
    CheckSubscriptionAccessController,
  ],
  exports: [CreateSubscriptionUseCase],
})
export class SubscriptionsModule {}
