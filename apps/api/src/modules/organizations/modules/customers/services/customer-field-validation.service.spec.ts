import CustomerField, {
  CustomerFieldType,
} from '../../../../../database/models/customer-field.model';
import { CustomerFieldValidationService } from './customer-field-validation.service';

function build(fields: Partial<CustomerField>[]) {
  const model = { findAll: jest.fn().mockResolvedValue(fields) };
  return new CustomerFieldValidationService(model as any);
}

async function error(
  fields: Partial<CustomerField>[],
  metadata: Record<string, unknown>,
): Promise<unknown> {
  try {
    await build(fields).validateMetadata('org-1', metadata);
  } catch (e) {
    return e;
  }
  throw new Error('expected validateMetadata to throw');
}

const field = (
  over: Partial<CustomerField> & { type: CustomerFieldType },
): Partial<CustomerField> => ({
  key: 'f',
  name: 'Data de nascimento',
  isRequired: false,
  ...over,
});

describe('CustomerFieldValidationService', () => {
  it('accepts valid values and skips empty optional ones', async () => {
    await expect(
      build([
        field({ type: CustomerFieldType.TEXT, key: 'a' }),
        field({ type: CustomerFieldType.NUMBER, key: 'b' }),
      ]).validateMetadata('org-1', { a: 'x', b: '' }),
    ).resolves.toBeUndefined();
  });

  it('keeps the user field name verbatim in the params', async () => {
    const name = 'Nome da "mãe" {x} \'a\'';
    expect(
      await error(
        [
          field({
            type: CustomerFieldType.TEXT,
            key: 'k',
            name,
            isRequired: true,
          }),
        ],
        {},
      ),
    ).toMatchObject({
      status: 400,
      code: 'errors.customers.fieldValue.required',
      params: { name },
    });
  });

  const cases: Array<
    [string, Partial<CustomerField>, unknown, string, Record<string, unknown>?]
  > = [
    ['text not a string', { type: CustomerFieldType.TEXT }, 5, 'notString'],
    [
      'text too short',
      { type: CustomerFieldType.TEXT, validationRules: { minLength: 3 } },
      'ab',
      'minLength',
      { min: 3 },
    ],
    [
      'text too long',
      { type: CustomerFieldType.TEXT, validationRules: { maxLength: 2 } },
      'abc',
      'maxLength',
      { max: 2 },
    ],
    [
      'text pattern',
      { type: CustomerFieldType.TEXT, validationRules: { pattern: '^a$' } },
      'b',
      'pattern',
    ],
    ['not a number', { type: CustomerFieldType.NUMBER }, 'abc', 'notNumber'],
    [
      'number min',
      { type: CustomerFieldType.NUMBER, validationRules: { min: 5 } },
      1,
      'min',
      { min: 5 },
    ],
    [
      'number max',
      { type: CustomerFieldType.NUMBER, validationRules: { max: 5 } },
      9,
      'max',
      { max: 5 },
    ],
    ['not a date', { type: CustomerFieldType.DATE }, 'nope', 'notDate'],
    [
      'date after',
      {
        type: CustomerFieldType.DATE,
        validationRules: { minDate: '2030-01-01T00:00:00.000Z' },
      },
      '2020-01-01',
      'after',
      { date: '2030-01-01T00:00:00.000Z' },
    ],
    [
      'date before',
      {
        type: CustomerFieldType.DATE,
        validationRules: { maxDate: '2000-01-01T00:00:00.000Z' },
      },
      '2020-01-01',
      'before',
      { date: '2000-01-01T00:00:00.000Z' },
    ],
    ['not a boolean', { type: CustomerFieldType.BOOLEAN }, 'yes', 'notBoolean'],
    [
      'select without options',
      { type: CustomerFieldType.SELECT, options: [] },
      'a',
      'noOptions',
    ],
    [
      'select not an option',
      { type: CustomerFieldType.SELECT, options: ['a', 'b'] },
      'c',
      'notOption',
      { options: 'a, b' },
    ],
    [
      'unknown type',
      { type: 'weird' as CustomerFieldType },
      'x',
      'invalidType',
      { type: 'weird' },
    ],
  ];

  it.each(cases)('%s', async (_label, def, value, key, params = {}) => {
    expect(
      await error([field({ key: 'k', ...def } as any)], { k: value }),
    ).toMatchObject({
      status: 400,
      code: `errors.customers.fieldValue.${key}`,
      params: {
        ...(key === 'invalidType' ? {} : { name: 'Data de nascimento' }),
        ...(params ?? {}),
      },
    });
  });
});
