import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '../shared/config/config.service';
import User from './models/user.model';

export const databaseProviders = [
  {
    provide: 'SEQUELIZE',
    useFactory: async (configService: ConfigService) => {
      const sequelize = new Sequelize(configService.sequelizeOrmConfig);
      sequelize.addModels([User]);

      await sequelize.authenticate();

      return sequelize;
    },
    inject: [ConfigService],
  },
];
