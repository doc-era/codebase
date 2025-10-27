import 'jest-extended';
import 'reflect-metadata';

import dotenv from 'dotenv';
import path from 'node:path';

import { Sequelize } from 'sequelize-typescript';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module';
import { seedDefaultProducts } from '../factories/product.factory';

export default async () => {
  dotenv.config({
    path: path.resolve(
      __dirname,
      process.env.IS_CI ? '../../.env.ci' : '../../.env.test',
    ),
    quiet: true,
    override: true,
  });

  if (process.env.SKIP_DB_SEED !== 'true') {
    const app = await NestFactory.create(AppModule);
    const sequelize = app.get(Sequelize);

    await sequelize.sync({ force: true, logging: true });

    await seedDefaultProducts();
  }
};
