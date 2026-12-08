import { ConfigService } from '@nestjs/config';
import { getConfigFlag } from './config-flag';

const configWith = (value: unknown) =>
  ({ get: () => value }) as unknown as ConfigService;

describe('getConfigFlag', () => {
  it.each(['true', 'TRUE', ' True ', '1', 'yes', 'on', true])(
    'treats %p as on',
    (value) => {
      expect(getConfigFlag(configWith(value), 'FLAG', false)).toBeTrue();
    },
  );

  it.each(['false', 'FALSE', '0', 'no', 'off', 'anything', false])(
    'treats %p as off',
    (value) => {
      expect(getConfigFlag(configWith(value), 'FLAG', true)).toBeFalse();
    },
  );

  it.each([undefined, null, ''])(
    'falls back to the default for %p',
    (value) => {
      expect(getConfigFlag(configWith(value), 'FLAG', true)).toBeTrue();
      expect(getConfigFlag(configWith(value), 'FLAG', false)).toBeFalse();
    },
  );
});
