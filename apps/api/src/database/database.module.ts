import { Module, OnModuleDestroy } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { databaseModels } from './database-models';

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      imports: [],
      useFactory: () => {
        const isDevelopment = process.env.NODE_ENV === 'development';
        const isTest = process.env.NODE_ENV === 'test';

        return {
          ...{
            dialect: 'postgres',
            host: process.env.DATABASE_HOST,
            port: +process.env.DATABASE_PORT!,
            username: process.env.DATABASE_USERNAME,
            password: process.env.DATABASE_PASSWORD,
            database: process.env.DATABASE_NAME,
            benchmark: true,
            logging:
              process.env.DATABASE_LOGGING === 'true'
                ? (sql: string, timing?: number) => {
                    console.log(sql, [timing, 'ms'].join(' '));
                  }
                : false,
            ...(isDevelopment || isTest
              ? {}
              : {
                  dialectOptions: {
                    ssl: {
                      require: true,
                      rejectUnauthorized: false, // Accept RDS self-signed certificates
                    },
                  },
                }),
          },
          models: databaseModels,
          synchronize: true,
        };
      },
      inject: [],
    }),
  ],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(private readonly sequelize: Sequelize) {}

  async onModuleDestroy() {
    await this.sequelize.close();
  }
}
