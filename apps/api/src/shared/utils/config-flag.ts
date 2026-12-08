import { ConfigService } from '@nestjs/config';

/**
 * Reads a boolean flag from config. Environment variables are strings, so
 * `configService.get<boolean>()` returns "false" for FLAG=false — which is
 * truthy. Only "true" (any case) or a real `true` turns the flag on.
 */
export const getConfigFlag = (
  configService: ConfigService,
  key: string,
  defaultValue: boolean,
): boolean => {
  const value = configService.get<string | boolean>(key);
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }
  if (typeof value === 'boolean') return value;
  return String(value).trim().toLowerCase() === 'true';
};
