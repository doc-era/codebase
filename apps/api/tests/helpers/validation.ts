import { BadRequestException, Type } from '@nestjs/common';
import { createAppValidationPipe } from '../../src/shared/i18n/validation-exception.factory';

/**
 * Runs `body` through the app's global ValidationPipe as `dto`. Resolves to
 * the transformed DTO, or to the catalog keys / messages of the 400.
 */
export async function validateDto<T>(
  dto: Type<T>,
  body: Record<string, unknown>,
): Promise<{ ok: true; value: T } | { ok: false; keys: string[] }> {
  try {
    const value = await createAppValidationPipe().transform(body, {
      type: 'body',
      metatype: dto,
    });
    return { ok: true, value };
  } catch (error) {
    if (!(error instanceof BadRequestException)) throw error;
    const response = error.getResponse() as {
      validation: { key: string }[];
    };
    return { ok: false, keys: response.validation.map((v) => v.key) };
  }
}
