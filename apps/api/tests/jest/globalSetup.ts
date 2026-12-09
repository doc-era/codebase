import 'jest-extended';
import 'reflect-metadata';

import dotenv from 'dotenv';
import path from 'node:path';

import { Sequelize } from 'sequelize-typescript';
import { seedDefaultProducts } from '../factories/product.factory';
import { migrateTestDatabase } from '../utils/migrateTestDatabase';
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

  // The schema comes from db/migrations (what production runs), never from
  // model sync, so FKs, ON DELETE rules, indexes and defaults match prod.
  // Models are registered only so the seed below can use them. A plain
  // Sequelize connection is enough: booting the AppModule here loaded every
  // native/PDF/AWS dependency and kept its pool open in the jest parent.
  const sequelize = new Sequelize({
    ...testDatabaseOptions(),
    models: loadAllModels(),
  });

  try {
    const started = Date.now();
    const migrations = await migrateTestDatabase(sequelize);
    if (process.env.DATABASE_LOGGING === 'true') {
      console.log(
        `\nTest DB: ${migrations.length} migrations in ${Date.now() - started} ms`,
      );
    }
    await seedDefaultProducts();
  } finally {
    await sequelize.close();
  }
};
