/** Fake only Date: pg and Sequelize still need real timers. */
export const freezeTime = (iso: string) => {
  jest.useFakeTimers({
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
  jest.setSystemTime(new Date(iso));
};

/**
 * Run the spec file's code in `timeZone` (production runs in UTC; dev
 * machines usually in America/Sao_Paulo). Node picks up TZ changes at
 * runtime. Call at the top of a describe block.
 */
export const useProcessTimeZone = (timeZone: string) => {
  const original = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = timeZone;
  });
  afterAll(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });
};
