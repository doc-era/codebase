import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigModule } from '@nestjs/config';
import User from './models/user.model';
import { ScheduledTask } from './models/scheduled-task.model';
import { TaskWorker } from './models/task-worker.model';
import { TaskExecutionLog } from './models/task-execution-log.model';
import ShopeeCredential from './models/shopee-credential.model';
import { StorageFile } from './models/storage-file.model';
import { Product } from './models/product.model';
import { ProductFile } from './models/product-file.model';
import { ConfigService } from '../shared/config/config.service';

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        return {
          ...configService.sequelizeOrmConfig,
          models: [
            User,
            ScheduledTask,
            TaskWorker,
            TaskExecutionLog,
            ShopeeCredential,
            StorageFile,
            Product,
            ProductFile,
          ],
          synchronize: false, // We use migrations
        };
      },
      inject: [ConfigService],
    }),
  ],
})
export class DatabaseModule {}
