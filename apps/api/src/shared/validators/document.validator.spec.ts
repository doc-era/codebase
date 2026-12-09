import {
  cleanDocument,
  isValidCNPJ,
  isValidCPF,
  isValidDocument,
} from './document.validator';

describe('document.validator (CPF / CNPJ)', () => {
  describe('isValidCPF', () => {
    it.each(['52998224725', '529.982.247-25', ' 529.982.247-25 '])(
      'accepts a valid CPF with or without formatting: %p',
      (cpf) => {
        expect(isValidCPF(cpf)).toBe(true);
      },
    );

    it.each([
      ['wrong first check digit', '52998224735'],
      ['wrong second check digit', '52998224726'],
      ['all digits equal', '111.111.111-11'],
      ['all zeros', '00000000000'],
      ['too short', '5299822472'],
      ['too long', '529982247250'],
      ['letters only', 'abcdefghijk'],
      ['empty', ''],
    ])('rejects %s', (_, cpf) => {
      expect(isValidCPF(cpf)).toBe(false);
    });

    it('rejects null / undefined without throwing', () => {
      expect(isValidCPF(null as unknown as string)).toBe(false);
      expect(isValidCPF(undefined as unknown as string)).toBe(false);
    });

    it('a check digit that computes to 10 or 11 must be 0', () => {
      // 123.456.789-09: second digit sum % 11 < 2 -> 0
      expect(isValidCPF('12345678909')).toBe(true);
      expect(isValidCPF('12345678901')).toBe(false);
    });
  });

  describe('isValidCNPJ', () => {
    it.each(['11222333000181', '11.222.333/0001-81', '11.444.777/0001-61'])(
      'accepts a valid CNPJ with or without formatting: %p',
      (cnpj) => {
        expect(isValidCNPJ(cnpj)).toBe(true);
      },
    );

    it.each([
      ['wrong first check digit', '11222333000191'],
      ['wrong second check digit', '11222333000182'],
      ['all digits equal', '22.222.222/2222-22'],
      ['too short', '1122233300018'],
      ['too long', '112223330001810'],
      ['empty', ''],
    ])('rejects %s', (_, cnpj) => {
      expect(isValidCNPJ(cnpj)).toBe(false);
    });
  });

  describe('isValidDocument', () => {
    it('validates by length: 11 digits as CPF, 14 as CNPJ', () => {
      expect(isValidDocument('529.982.247-25')).toBe(true);
      expect(isValidDocument('11.222.333/0001-81')).toBe(true);
      expect(isValidDocument('529.982.247-26')).toBe(false);
      expect(isValidDocument('11.222.333/0001-82')).toBe(false);
    });

    it('rejects any other length and empty input', () => {
      expect(isValidDocument('123456789012')).toBe(false);
      expect(isValidDocument('')).toBe(false);
      expect(isValidDocument(null as unknown as string)).toBe(false);
    });

    it('a CPF cannot pass as a CNPJ by padding, nor the other way round', () => {
      expect(isValidDocument('00052998224725')).toBe(false);
      expect(isValidCPF('11222333000181')).toBe(false);
    });
  });

  it('cleanDocument keeps only digits', () => {
    expect(cleanDocument('11.222.333/0001-81')).toBe('11222333000181');
    expect(cleanDocument(' 529.982.247-25 ')).toBe('52998224725');
  });
});
