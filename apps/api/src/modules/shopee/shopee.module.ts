import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { PassportModule } from '@nestjs/passport';
import { DatabaseModule } from '../../database/database.module';
import ShopeeCredential from '../../database/models/shopee-credential.model';
import { RequestUseCase } from './useCases/request.useCase';
import { GetShopeeOfferListUseCase } from './useCases/getShopeeOfferList/useCase';
import { GetShopOfferListUseCase } from './useCases/getShopOfferList';
import { GetProductOfferListUseCase } from './useCases/getProductOfferList';
import { CreateShopeeCredentialUseCase } from './useCases/createShopeeCredential.useCase';
import { DeleteShopeeCredentialUseCase } from './useCases/deleteShopeeCredential.useCase';
import { CreateShopeeCredentialController } from './controllers/create-shopee-credential.controller';
import { DeleteShopeeCredentialController } from './controllers/delete-shopee-credential.controller';

@Module({
  imports: [
    HttpModule,
    DatabaseModule,
    PassportModule,
    SequelizeModule.forFeature([ShopeeCredential]),
  ],
  controllers: [
    CreateShopeeCredentialController,
    DeleteShopeeCredentialController,
  ],
  providers: [
    RequestUseCase,
    GetShopeeOfferListUseCase,
    GetShopOfferListUseCase,
    GetProductOfferListUseCase,
    CreateShopeeCredentialUseCase,
    DeleteShopeeCredentialUseCase,
  ],
  exports: [
    RequestUseCase,
    GetShopeeOfferListUseCase,
    GetShopOfferListUseCase,
    GetProductOfferListUseCase,
    CreateShopeeCredentialUseCase,
    DeleteShopeeCredentialUseCase,
  ],
})
export class ShopeeModule {}
