import 'jest-extended';
import 'reflect-metadata';

import dotenv from 'dotenv';
import path from 'node:path';

import { Sequelize } from 'sequelize-typescript';
import { seedDefaultProducts } from '../factories/product.factory';
import { loadAllModels } from '../utils/models';
import { testDatabaseOptions } from '../utils/testDatabase';

export default async () => {
  dotenv.config({
    path: path.resolve(
      __dirname,
      process.env.IS_CI ? '../../.env.ci' : '../../.env.test',
    ),
    quiet: true,
    override: true,
  });

  if (process.env.SKIP_DB_SEED === 'true') return;

  // A plain Sequelize connection is enough to (re)create the schema; booting
  // the whole AppModule here loaded every native/PDF/AWS dependency and left
  // its connection pool open for the lifetime of the jest parent process.
  const sequelize = new Sequelize({
    ...testDatabaseOptions(),
    models: loadAllModels(),
  });

  try {
    await sequelize.sync({ force: true });
    await seedDefaultProducts();
  } finally {
    await sequelize.close();
  }
};
