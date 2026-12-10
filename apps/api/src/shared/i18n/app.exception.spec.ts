import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

describe('AppException', () => {
  it('carries status, code and params; message falls back to the code', () => {
    const e = new AppException(HttpStatus.CONFLICT, 'errors.x.y' as any, {
      n: 1,
    });
    expect(e.getStatus()).toBe(409);
    expect(e.code).toBe('errors.x.y');
    expect(e.params).toEqual({ n: 1 });
    expect(e.message).toBe('errors.x.y');
  });
});
