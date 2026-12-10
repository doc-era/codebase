import { BadRequestException } from '@nestjs/common';

export const FOLDER_TEMPLATE_MAX = 20;
export const FOLDER_TEMPLATE_NAME_MAX = 120;

/**
 * Validates a default-subfolder list (client or serviço template) and returns
 * the trimmed names in the given order. Duplicates are compared ignoring case.
 */
export function normalizeFolderTemplate(names: unknown): string[] {
  if (!Array.isArray(names) || names.some((n) => typeof n !== 'string')) {
    throw new BadRequestException('Lista de pastas inválida');
  }
  if (names.length > FOLDER_TEMPLATE_MAX) {
    throw new BadRequestException(
      `Use até ${FOLDER_TEMPLATE_MAX} pastas padrão`,
    );
  }

  const trimmed = (names as string[]).map((n) => n.trim());
  for (const name of trimmed) {
    if (!name) {
      throw new BadRequestException('O nome da pasta não pode ficar vazio');
    }
    if (name.includes('/')) {
      throw new BadRequestException('O nome da pasta não pode ter "/"');
    }
    if (Array.from(name).length > FOLDER_TEMPLATE_NAME_MAX) {
      throw new BadRequestException(
        `O nome da pasta pode ter até ${FOLDER_TEMPLATE_NAME_MAX} caracteres`,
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
    throw new BadRequestException(
      `Pastas repetidas: ${[...repeated].map((k) => firstSpelling.get(k)).join(', ')}`,
    );
  }

  return trimmed;
}
