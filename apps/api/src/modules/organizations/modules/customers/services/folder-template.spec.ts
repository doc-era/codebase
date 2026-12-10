import { BadRequestException } from '@nestjs/common';
import { normalizeFolderTemplate } from './folder-template';

describe('normalizeFolderTemplate', () => {
  it('trims names and keeps the given order', () => {
    expect(normalizeFolderTemplate(['  Fiscal ', 'Contábil'])).toEqual([
      'Fiscal',
      'Contábil',
    ]);
  });

  it('accepts an empty list', () => {
    expect(normalizeFolderTemplate([])).toEqual([]);
  });

  it('rejects repeated names ignoring case and spaces', () => {
    expect(() => normalizeFolderTemplate(['Fiscal', 'fiscal'])).toThrow(
      'Pastas repetidas: Fiscal',
    );
    expect(() => normalizeFolderTemplate(['A', ' a ', 'B', 'b'])).toThrow(
      'Pastas repetidas: A, B',
    );
  });

  it('rejects empty names', () => {
    expect(() => normalizeFolderTemplate([''])).toThrow(
      'O nome da pasta não pode ficar vazio',
    );
    expect(() => normalizeFolderTemplate(['   '])).toThrow(
      'O nome da pasta não pode ficar vazio',
    );
  });

  it('rejects names with "/"', () => {
    expect(() => normalizeFolderTemplate(['a/b'])).toThrow(
      'O nome da pasta não pode ter "/"',
    );
  });

  it('rejects names over 120 characters', () => {
    expect(() => normalizeFolderTemplate(['x'.repeat(121)])).toThrow(
      'O nome da pasta pode ter até 120 caracteres',
    );
    expect(normalizeFolderTemplate(['x'.repeat(120)])).toHaveLength(1);
  });

  it('rejects more than 20 folders', () => {
    expect(() =>
      normalizeFolderTemplate(Array.from({ length: 21 }, (_, i) => `P${i}`)),
    ).toThrow('Use até 20 pastas padrão');
    expect(
      normalizeFolderTemplate(Array.from({ length: 20 }, (_, i) => `P${i}`)),
    ).toHaveLength(20);
  });

  it('throws BadRequestException for non-list or non-string input', () => {
    expect(() => normalizeFolderTemplate('Fiscal')).toThrow(
      BadRequestException,
    );
    expect(() => normalizeFolderTemplate([1])).toThrow(BadRequestException);
  });
});
