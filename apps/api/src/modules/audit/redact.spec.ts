import { REDACTED, redact } from './redact';

describe('redact', () => {
  it('removes secrets at any depth', () => {
    expect(
      redact({
        email: 'a@b.com',
        password: 'hunter2',
        newPassword: 'x',
        code: '123456',
        nested: {
          accessToken: 't',
          drawData: 'data:image/png;base64,AAAA',
          name: 'ok',
        },
      }),
    ).toEqual({
      email: 'a@b.com',
      password: REDACTED,
      newPassword: REDACTED,
      code: REDACTED,
      nested: { accessToken: REDACTED, drawData: REDACTED, name: 'ok' },
    });
  });

  it('drops inline files and trims long text and lists', () => {
    expect(redact('data:application/pdf;base64,JVBER')).toBe(REDACTED);
    expect((redact('x'.repeat(600)) as string).length).toBe(501);
    expect(
      (redact(Array.from({ length: 60 }, (_, i) => i)) as unknown[]).length,
    ).toBe(51);
  });

  it('keeps ordinary fields such as names, ids and dates', () => {
    const d = new Date('2026-01-02T03:04:05.000Z');
    expect(
      redact({
        name: 'Contrato',
        folderId: 'f1',
        due: d,
        departmentIds: ['a'],
      }),
    ).toEqual({
      name: 'Contrato',
      folderId: 'f1',
      due: '2026-01-02T03:04:05.000Z',
      departmentIds: ['a'],
    });
  });
});
