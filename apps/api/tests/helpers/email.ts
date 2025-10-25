import { randomUUID } from 'node:crypto';

export const generateUniqueEmail = (prefix: string = 'test') =>
  `${prefix}-${randomUUID()}@example.com`;
