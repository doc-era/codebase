import fs from 'node:fs';
import path from 'node:path';
import { QueryTypes, Sequelize as SequelizeStatic } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

export const MIGRATIONS_DIR = path.resolve(__dirname, '../../db/migrations');

/**
 * Rebuilds the test database schema from `db/migrations`, the same files the
 * production migrations image runs (`sequelize-cli db:migrate`).
 *
 * The schema is dropped and recreated, then every migration's `up` runs in
 * filename order with the same `(queryInterface, Sequelize)` arguments
 * sequelize-cli passes, and is recorded in `SequelizeMeta` like sequelize-cli
 * does. Models are never synced: the test schema is exactly production's.
 */
export const migrateTestDatabase = async (
  sequelize: Sequelize,
): Promise<string[]> => {
  const database = sequelize.getDatabaseName();
  if (!/test/i.test(database)) {
    throw new Error(
      `Refusing to rebuild "${database}": the test database name must contain "test".`,
    );
  }

  await sequelize.query('DROP SCHEMA IF EXISTS public CASCADE');
  await sequelize.query('CREATE SCHEMA public');
  await sequelize.query(
    'CREATE TABLE "SequelizeMeta" (name VARCHAR(255) NOT NULL PRIMARY KEY)',
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.js'))
    .sort();

  const queryInterface = sequelize.getQueryInterface();
  for (const file of files) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const migration = require(path.join(MIGRATIONS_DIR, file));
    try {
      await migration.up(queryInterface, SequelizeStatic);
    } catch (error) {
      const original = error as Error & { parent?: Error };
      throw new Error(
        `Migration ${file} failed: ${original.parent?.message ?? original.message}`,
      );
    }
    await sequelize.query('INSERT INTO "SequelizeMeta" (name) VALUES (:file)', {
      replacements: { file },
      type: QueryTypes.INSERT,
    });
  }

  return files;
};
