import { Module, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import Stripe from 'stripe';

// Modules
import { StorageModule } from '../../../storage/storage.module';

// Models
import Product from '../../../../database/models/product.model';
import Subscription from '../../../../database/models/subscription.model';
import SubscriptionProduct from '../../../../database/models/subscription-product.model';
import Organization from '../../../../database/models/organization.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import User from '../../../../database/models/user.model';
import Payment from '../../../../database/models/payment.model';

// Use Cases
import { ListAvailableProductsUseCase } from './useCases/listAvailableProducts.useCase';
import { CreateStripeSubscriptionUseCase } from './useCases/createStripeSubscription.useCase';
import { UpdateStripeSubscriptionUseCase } from './useCases/updateStripeSubscription.useCase';
import { SyncStripeSubscriptionUseCase } from './useCases/syncStripeSubscription.useCase';
import { ProcessStripeInvoicePaymentUseCase } from './useCases/processStripeInvoicePayment.useCase';
import { CancelStripeSubscriptionUseCase } from './useCases/cancelStripeSubscription.useCase';
import { ReportStorageToStripeUseCase } from './useCases/report-storage-to-stripe.useCase';
import { ReportOcrPagesToStripeUseCase } from './useCases/reportOcrToStripe.useCase';
import { ListPaymentMethodsUseCase } from './useCases/listPaymentMethods.useCase';
import { AddPaymentMethodUseCase } from './useCases/addPaymentMethod.useCase';
import { SetDefaultPaymentMethodUseCase } from './useCases/setDefaultPaymentMethod.useCase';
import { RemovePaymentMethodUseCase } from './useCases/removePaymentMethod.useCase';

// Controllers
import { ListProductsController } from './controllers/listProducts.controlelr';
import { ActivateSubscriptionController } from './controllers/activateSubscription.controller';
import { UpdateSubscriptionProductsController } from './controllers/updateSubscriptionProducts.controller';
import { StripeWebhookController } from './controllers/webhook.controller';
import { CancelSubscriptionController } from './controllers/cancelSubscription.controller';
import { PaymentMethodsController } from './controllers/paymentMethods.controller';
import { ReportDocumentSignedToStripeUseCase } from './useCases/reportDocumentSignedToStripe.useCase';

@Module({
  imports: [
    forwardRef(() => StorageModule),
    SequelizeModule.forFeature([
      Product,
      Subscription,
      SubscriptionProduct,
      Organization,
      OrganizationMember,
      User,
      Payment,
    ]),
  ],
  providers: [
    {
      provide: 'STRIPE_CLIENT',
      useFactory: (configService: ConfigService) => {
        const apiKey = configService.get<string>('STRIPE_SECRET_KEY');
        if (!apiKey) {
          throw new Error('STRIPE_SECRET_KEY is not configured');
        }
        return new Stripe(apiKey, {
          apiVersion: '2025-09-30.clover',
        });
      },
      inject: [ConfigService],
    },
    ListAvailableProductsUseCase,
    CreateStripeSubscriptionUseCase,
    UpdateStripeSubscriptionUseCase,
    SyncStripeSubscriptionUseCase,
    ProcessStripeInvoicePaymentUseCase,
    CancelStripeSubscriptionUseCase,
    ReportStorageToStripeUseCase,
    ReportOcrPagesToStripeUseCase,
    ListPaymentMethodsUseCase,
    AddPaymentMethodUseCase,
    SetDefaultPaymentMethodUseCase,
    RemovePaymentMethodUseCase,
    ReportDocumentSignedToStripeUseCase,
  ],
  controllers: [
    ListProductsController,
    ActivateSubscriptionController,
    UpdateSubscriptionProductsController,
    StripeWebhookController,
    CancelSubscriptionController,
    PaymentMethodsController,
  ],
  exports: [
    'STRIPE_CLIENT',
    CreateStripeSubscriptionUseCase,
    UpdateStripeSubscriptionUseCase,
    SyncStripeSubscriptionUseCase,
    ReportStorageToStripeUseCase,
    ReportOcrPagesToStripeUseCase,
    ReportDocumentSignedToStripeUseCase,
  ],
})
export class StripeModule {}
