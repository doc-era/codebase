import dotenv from 'dotenv';
import path from 'node:path';
import 'jest-extended';
import 'reflect-metadata';

dotenv.config({
  path: path.resolve(__dirname, '../../.env.test'),
  override: true,
});
