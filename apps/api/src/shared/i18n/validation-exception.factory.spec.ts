import { validationExceptionFactory } from './validation-exception.factory';

describe('validationExceptionFactory', () => {
  it('builds a structured body and flattens nested errors', () => {
    const exception = validationExceptionFactory([
      {
        property: 'name',
        value: 'x',
        constraints: { a: 'k.one', b: 'Literal' },
      },
      {
        property: 'address',
        value: { street: 1 },
        children: [
          {
            property: 'street',
            value: 1,
            constraints: { c: 'k.nested' },
          },
        ],
      },
    ] as any);
    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toEqual({
      validation: [
        {
          property: 'name',
          key: 'k.one',
          params: { property: 'name', value: 'x' },
        },
        {
          property: 'name',
          key: 'Literal',
          params: { property: 'name', value: 'x' },
        },
        {
          property: 'address.street',
          key: 'k.nested',
          params: { property: 'address.street', value: 1 },
        },
      ],
    });
  });

  it('omits non-primitive values from params', () => {
    const exception = validationExceptionFactory([
      { property: 'tags', value: ['a'], constraints: { c: 'k' } },
    ] as any);
    expect((exception.getResponse() as any).validation[0].params).toEqual({
      property: 'tags',
    });
  });
});
