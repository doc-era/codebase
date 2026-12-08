import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerStorageService } from '@nestjs/throttler';
import { HttpThrottlerGuard } from './http-throttler.guard';
import { buildThrottlerOptions } from './throttle-limits';

function makeGuard() {
  return new HttpThrottlerGuard(
    buildThrottlerOptions(),
    new ThrottlerStorageService(),
    new Reflector(),
  );
}

describe('HttpThrottlerGuard', () => {
  it('lets RabbitMQ handlers through without touching an HTTP response', async () => {
    const guard = makeGuard();
    await guard.onModuleInit();
    const switchToHttp = jest.fn();
    const context = {
      getType: () => 'rmq',
      getHandler: () => () => undefined,
      getClass: () => class {},
      switchToHttp,
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(switchToHttp).not.toHaveBeenCalled();
  });

  it('still throttles HTTP requests', async () => {
    const guard = makeGuard();
    await guard.onModuleInit();
    const header = jest.fn();
    const context = {
      getType: () => 'http',
      getHandler: () => () => undefined,
      getClass: () => class {},
      switchToHttp: () => ({
        getRequest: () => ({ ip: '1.2.3.4', ips: [], headers: {} }),
        getResponse: () => ({ header }),
      }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(header).toHaveBeenCalled();
  });
});
