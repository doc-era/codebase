import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '../shared/config/config.service';
import User from './models/user.model';
import { ScheduledTask } from './models/scheduled-task.model';
import { TaskWorker } from './models/task-worker.model';
import { TaskExecutionLog } from './models/task-execution-log.model';

export const databaseProviders = [
  {
    provide: 'SEQUELIZE',
    useFactory: async (configService: ConfigService) => {
      const sequelize = new Sequelize(configService.sequelizeOrmConfig);
      sequelize.addModels([User, ScheduledTask, TaskWorker, TaskExecutionLog]);

      await sequelize.authenticate();

      return sequelize;
    },
    inject: [ConfigService],
  },
];
