import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';

export const FOLDER_TEMPLATE_MAX = 20;
export const FOLDER_TEMPLATE_NAME_MAX = 120;

/**
 * Validates a default-subfolder list (client or serviço template) and returns
 * the trimmed names in the given order. Duplicates are compared ignoring case.
 */
export function normalizeFolderTemplate(names: unknown): string[] {
  if (!Array.isArray(names) || names.some((n) => typeof n !== 'string')) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.customers.folderTemplate.invalid',
    );
  }
  if (names.length > FOLDER_TEMPLATE_MAX) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.customers.folderTemplate.max',
      { max: FOLDER_TEMPLATE_MAX },
    );
  }

  const trimmed = (names as string[]).map((n) => n.trim());
  for (const name of trimmed) {
    if (!name) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.folderTemplate.nameEmpty',
      );
    }
    if (name.includes('/')) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.folderTemplate.nameSlash',
      );
    }
    if (Array.from(name).length > FOLDER_TEMPLATE_NAME_MAX) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.folderTemplate.nameMax',
        { max: FOLDER_TEMPLATE_NAME_MAX },
      );
    }
  }

  const seen = new Set<string>();
  const repeated = new Set<string>();
  const firstSpelling = new Map<string, string>();
  for (const name of trimmed) {
    const key = name.toLowerCase();
    if (seen.has(key)) repeated.add(key);
    else {
      seen.add(key);
      firstSpelling.set(key, name);
    }
  }
  if (repeated.size > 0) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.customers.folderTemplate.repeated',
      { names: [...repeated].map((k) => firstSpelling.get(k)).join(', ') },
    );
  }

  return trimmed;
}
