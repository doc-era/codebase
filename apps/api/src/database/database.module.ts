import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigModule } from '@nestjs/config';
import User from './models/user.model';
import Admin from './models/admin.model';
import { AdminPermission } from './models/admin-permission.model';
import { AdminPermissionSet } from './models/admin-permission-set.model';
import { AdminAdminPermissionSet } from './models/admin-admin-permission-set.model';
import { AdminPermissionSetPermission } from './models/admin-permission-set-permission.model';
import { ScheduledTask } from './models/scheduled-task.model';
import { TaskWorker } from './models/task-worker.model';
import { TaskExecutionLog } from './models/task-execution-log.model';
import { StorageFile } from './models/storage-file.model';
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
            Admin,
            AdminPermission,
            AdminPermissionSet,
            AdminAdminPermissionSet,
            AdminPermissionSetPermission,
            ScheduledTask,
            TaskWorker,
            TaskExecutionLog,
            StorageFile,
          ],
          synchronize: false, // We use migrations
        };
      },
      inject: [ConfigService],
    }),
  ],
})
export class DatabaseModule {}
