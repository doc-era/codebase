import { Injectable } from '@nestjs/common';
import { config } from '../../../config/config';
import { SequelizeOptions } from 'sequelize-typescript';

@Injectable()
export class ConfigService {
  get sequelizeOrmConfig(): SequelizeOptions {
    return config.database as SequelizeOptions;
  }

  get jwtConfig() {
    return { privateKey: config.jwtPrivateKey };
  }
}
