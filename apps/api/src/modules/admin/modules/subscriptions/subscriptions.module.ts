import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Subscription from '../../../../database/models/subscription.model';
import Organization from '../../../../database/models/organization.model';
import Product from '../../../../database/models/product.model';
import Payment from '../../../../database/models/payment.model';

// Use Cases
import { ListSubscriptionsUseCase } from './useCases/list-subscriptions.useCase';
import { GetSubscriptionUseCase } from './useCases/get-subscription.useCase';
import { UpdateSubscriptionUseCase } from './useCases/update-subscription.useCase';
import { CancelSubscriptionUseCase } from './useCases/cancel-subscription.useCase';

// Controllers
import { ListSubscriptionsController } from './controllers/list-subscriptions.controller';
import { GetSubscriptionController } from './controllers/get-subscription.controller';
import { UpdateSubscriptionController } from './controllers/update-subscription.controller';
import { CancelSubscriptionController } from './controllers/cancel-subscription.controller';
import Admin from '../../../../database/models/admin.model';
import { StripeModule } from '../../../organizations/modules/stripe/stripe.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Subscription,
      Organization,
      Product,
      Payment,
      Admin,
    ]),
    StripeModule,
  ],
  providers: [
    ListSubscriptionsUseCase,
    GetSubscriptionUseCase,
    UpdateSubscriptionUseCase,
    CancelSubscriptionUseCase,
  ],
  controllers: [
    ListSubscriptionsController,
    GetSubscriptionController,
    UpdateSubscriptionController,
    CancelSubscriptionController,
  ],
})
export class AdminSubscriptionsModule {}
