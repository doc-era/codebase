import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SharedModule } from './shared/shared.module';
import { UsersModule } from './modules/users/users.modules';
import { TasksModule } from './modules/tasks/tasks.module';
import { ShopeeModule } from './modules/shopee/shopee.module';
import { ProductsModule } from './modules/products/products.module';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    SharedModule,
    UsersModule,
    TasksModule,
    ShopeeModule,
    ProductsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
