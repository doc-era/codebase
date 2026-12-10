import { isCnpj, isValidCpf, normalizeTaxId } from './tax-id';

describe('tax-id', () => {
  it('normalizeTaxId keeps digits only', () => {
    expect(normalizeTaxId('123.456.789-09')).toBe('12345678909');
    expect(normalizeTaxId('11.222.333/0001-81')).toBe('11222333000181');
  });

  it('isCnpj checks the digit count', () => {
    expect(isCnpj('11222333000181')).toBe(true);
    expect(isCnpj('12345678909')).toBe(false);
  });

  it('isValidCpf validates check digits', () => {
    expect(isValidCpf('12345678909')).toBe(true);
    expect(isValidCpf('12345678900')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
    expect(isValidCpf('123')).toBe(false);
  });
});
