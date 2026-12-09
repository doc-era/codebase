import {
  FOLDER_NAME_MAX_LENGTH,
  customerFolderBaseName,
  withNameSuffix,
} from './customer-folder-name';

describe('customer folder names', () => {
  describe('customerFolderBaseName', () => {
    it('appends the document when the client has one', () => {
      expect(
        customerFolderBaseName({
          name: 'Maria Souza',
          document: '123.456.789-00',
        }),
      ).toBe('Maria Souza (123.456.789-00)');
    });

    it('is just the name when the client has no document', () => {
      expect(
        customerFolderBaseName({ name: 'Maria Souza', document: null }),
      ).toBe('Maria Souza');
      expect(
        customerFolderBaseName({ name: 'Maria Souza', document: '' }),
      ).toBe('Maria Souza');
    });
  });

  describe('withNameSuffix', () => {
    it('keeps the base for n = 1 and appends " (n)" from 2 on', () => {
      expect(withNameSuffix('Maria', 1)).toBe('Maria');
      expect(withNameSuffix('Maria', 2)).toBe('Maria (2)');
      expect(withNameSuffix('Maria', 13)).toBe('Maria (13)');
    });

    it('truncates the base so the suffixed name fits in 255 characters', () => {
      const name = withNameSuffix('a'.repeat(255), 2);
      expect(name).toHaveLength(FOLDER_NAME_MAX_LENGTH);
      expect(name.endsWith(' (2)')).toBe(true);
    });

    it('truncates a base longer than 255 characters for n = 1', () => {
      expect(withNameSuffix('a'.repeat(300), 1)).toHaveLength(255);
    });

    it('does not split a multi-byte character when truncating', () => {
      const name = withNameSuffix('😀'.repeat(255), 2);
      expect(Array.from(name)).toHaveLength(255);
      expect(name.endsWith('😀 (2)')).toBe(true);
    });
  });
});
