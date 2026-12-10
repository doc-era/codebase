import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerStorageService } from '@nestjs/throttler';
import {
  HttpThrottlerGuard,
  resolveThrottleTracker,
} from './http-throttler.guard';
import { buildThrottlerOptions } from './throttle-limits';

const storages: ThrottlerStorageService[] = [];

function makeGuard() {
  const storage = new ThrottlerStorageService();
  storages.push(storage);
  return new HttpThrottlerGuard(
    buildThrottlerOptions(),
    storage,
    new Reflector(),
  );
}

// Clears the storages' expiry timers so the worker can exit
afterAll(() => storages.forEach((storage) => storage.onApplicationShutdown()));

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

describe('resolveThrottleTracker', () => {
  const original = process.env.PORTAL_PROXY_SECRET;
  afterEach(() => {
    if (original === undefined) delete process.env.PORTAL_PROXY_SECRET;
    else process.env.PORTAL_PROXY_SECRET = original;
  });

  const req = (headers: Record<string, string>) => ({
    ip: '10.0.0.9',
    ips: [],
    headers,
  });

  it('uses X-Portal-Client-IP when the proxy secret matches', () => {
    process.env.PORTAL_PROXY_SECRET = 's3cret-value';
    expect(
      resolveThrottleTracker(
        req({
          'x-portal-client-ip': '203.0.113.7',
          'x-portal-proxy-secret': 's3cret-value',
        }),
      ),
    ).toBe('203.0.113.7');
  });

  it('ignores the header with a wrong or missing secret', () => {
    process.env.PORTAL_PROXY_SECRET = 's3cret-value';
    expect(
      resolveThrottleTracker(
        req({
          'x-portal-client-ip': '203.0.113.7',
          'x-portal-proxy-secret': 's3cret-valuX',
        }),
      ),
    ).toBe('10.0.0.9');
    expect(
      resolveThrottleTracker(
        req({
          'x-portal-client-ip': '203.0.113.7',
          'x-portal-proxy-secret': 'short',
        }),
      ),
    ).toBe('10.0.0.9');
    expect(
      resolveThrottleTracker(req({ 'x-portal-client-ip': '203.0.113.7' })),
    ).toBe('10.0.0.9');
  });

  it('ignores the headers when PORTAL_PROXY_SECRET is not configured', () => {
    delete process.env.PORTAL_PROXY_SECRET;
    expect(
      resolveThrottleTracker(
        req({
          'x-portal-client-ip': '203.0.113.7',
          'x-portal-proxy-secret': '',
        }),
      ),
    ).toBe('10.0.0.9');
  });

  it('keys separate portal clients behind the same proxy separately', async () => {
    process.env.PORTAL_PROXY_SECRET = 's3cret-value';
    const guard = makeGuard();
    await guard.onModuleInit();
    const contextFor = (clientIp: string) =>
      ({
        getType: () => 'http',
        getHandler: () => () => undefined,
        getClass: () => class {},
        switchToHttp: () => ({
          getRequest: () => ({
            ip: '10.0.0.9',
            ips: [],
            headers: {
              'x-portal-client-ip': clientIp,
              'x-portal-proxy-secret': 's3cret-value',
            },
          }),
          getResponse: () => ({ header: jest.fn() }),
        }),
      }) as unknown as ExecutionContext;

    // Global default is 300/min: exhaust it for one client only
    for (let i = 0; i < 300; i++) {
      await guard.canActivate(contextFor('203.0.113.1'));
    }
    await expect(
      guard.canActivate(contextFor('203.0.113.1')),
    ).rejects.toThrow();
    await expect(guard.canActivate(contextFor('203.0.113.2'))).resolves.toBe(
      true,
    );
  });
});
