import { Module } from '@nestjs/common';
import { AdminAuthModule } from './modules/auth/auth.module';
import { AdminPermissionsModule } from './modules/permissions/permissions.module';
import { AdminsModule } from './modules/admins/admins.module';
import { AdminProductsModule } from './modules/products/products.module';
import { AdminSubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { AdminPaymentsModule } from './modules/payments/payments.module';
import { AdminStripeModule } from './modules/stripe/stripe.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { SequelizeModule } from '@nestjs/sequelize';
import { Admin } from '../../database/models/admin.model';

@Module({
  imports: [
    SequelizeModule.forFeature([Admin]),
    AdminAuthModule,
    AdminPermissionsModule,
    AdminsModule,
    AdminProductsModule,
    AdminSubscriptionsModule,
    AdminPaymentsModule,
    AdminStripeModule,
    OrganizationsModule,
  ],
  controllers: [],
  providers: [],
})
export class AdminModule {}
