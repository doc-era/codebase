import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import Stripe from 'stripe';

// Models
import Product from '../../../../database/models/product.model';

// Use Cases
import { SyncProductsUseCase } from './useCases/syncProducts.useCase';

// Controllers
import { SyncProductsController } from './controllers/syncProducts.controller';
import Admin from '../../../../database/models/admin.model';

@Module({
  imports: [SequelizeModule.forFeature([Product, Admin])],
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
    SyncProductsUseCase,
  ],
  controllers: [SyncProductsController],
  exports: [SyncProductsUseCase],
})
export class AdminStripeModule {}
