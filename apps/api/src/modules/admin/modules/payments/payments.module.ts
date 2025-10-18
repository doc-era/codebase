import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Payment from '../../../../database/models/payment.model';
import Subscription from '../../../../database/models/subscription.model';
import Organization from '../../../../database/models/organization.model';

// Use Cases
import { ListPaymentsUseCase } from './useCases/list-payments.useCase';
import { GetPaymentUseCase } from './useCases/get-payment.useCase';

// Controllers
import { ListPaymentsController } from './controllers/list-payments.controller';
import { GetPaymentController } from './controllers/get-payment.controller';
import Admin from '../../../../database/models/admin.model';

@Module({
  imports: [
    SequelizeModule.forFeature([Payment, Subscription, Organization, Admin]),
  ],
  providers: [ListPaymentsUseCase, GetPaymentUseCase],
  controllers: [ListPaymentsController, GetPaymentController],
})
export class AdminPaymentsModule {}
