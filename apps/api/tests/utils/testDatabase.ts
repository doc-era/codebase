import { SequelizeOptions } from 'sequelize-typescript';

/**
 * Connection options for the test database. Mirrors the test branch of
 * `DatabaseModule` (no SSL, optional SQL logging) and reads the same env vars
 * loaded from `.env.test` / `.env.ci`.
 */
export const testDatabaseOptions = (): SequelizeOptions => ({
  dialect: 'postgres',
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT),
  username: process.env.DATABASE_USERNAME,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  logging:
    process.env.DATABASE_LOGGING === 'true'
      ? (sql: string, timing?: number) =>
          console.log(sql, [timing, 'ms'].join(' '))
      : false,
});
