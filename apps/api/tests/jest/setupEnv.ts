import dotenv from 'dotenv';
import path from 'node:path';
import 'jest-extended';
import 'reflect-metadata';

dotenv.config({
  path: path.resolve(
    __dirname,
    process.env.IS_CI ? '../../.env.ci' : '../../.env.test',
  ),
  quiet: true,
  override: true,
});
