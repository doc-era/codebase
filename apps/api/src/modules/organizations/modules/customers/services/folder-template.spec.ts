import { normalizeFolderTemplate } from './folder-template';

function thrown(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected function to throw');
}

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
    expect(
      thrown(() => normalizeFolderTemplate(['Fiscal', 'fiscal'])),
    ).toMatchObject({
      status: 400,
      code: 'errors.customers.folderTemplate.repeated',
      params: { names: 'Fiscal' },
    });
    expect(
      thrown(() => normalizeFolderTemplate(['A', ' a ', 'B', 'b'])),
    ).toMatchObject({
      status: 400,
      code: 'errors.customers.folderTemplate.repeated',
      params: { names: 'A, B' },
    });
  });

  it('rejects empty names', () => {
    for (const names of [[''], ['   ']]) {
      expect(thrown(() => normalizeFolderTemplate(names))).toMatchObject({
        status: 400,
        code: 'errors.customers.folderTemplate.nameEmpty',
      });
    }
  });

  it('rejects names with "/"', () => {
    expect(thrown(() => normalizeFolderTemplate(['a/b']))).toMatchObject({
      status: 400,
      code: 'errors.customers.folderTemplate.nameSlash',
    });
  });

  it('rejects names over 120 characters', () => {
    expect(
      thrown(() => normalizeFolderTemplate(['x'.repeat(121)])),
    ).toMatchObject({
      status: 400,
      code: 'errors.customers.folderTemplate.nameMax',
      params: { max: 120 },
    });
    expect(normalizeFolderTemplate(['x'.repeat(120)])).toHaveLength(1);
  });

  it('rejects more than 20 folders', () => {
    expect(
      thrown(() =>
        normalizeFolderTemplate(Array.from({ length: 21 }, (_, i) => `P${i}`)),
      ),
    ).toMatchObject({
      status: 400,
      code: 'errors.customers.folderTemplate.max',
      params: { max: 20 },
    });
    expect(
      normalizeFolderTemplate(Array.from({ length: 20 }, (_, i) => `P${i}`)),
    ).toHaveLength(20);
  });

  it('rejects non-list or non-string input', () => {
    for (const input of ['Fiscal', [1]]) {
      expect(thrown(() => normalizeFolderTemplate(input))).toMatchObject({
        status: 400,
        code: 'errors.customers.folderTemplate.invalid',
      });
    }
  });
});
