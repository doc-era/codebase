import { Test, TestingModule } from '@nestjs/testing';
import { I18nModule } from './i18n.module';
import { I18N_MESSAGES, I18nService } from './i18n.service';
import { requestLocale } from './request-locale';

const fixture = {
  'pt-BR': {
    common: {
      languages: { en: 'Inglês' },
      count: { items: '{count, plural, one {# item} other {# itens}}' },
    },
  },
  en: {
    common: {
      languages: { en: 'English' },
      count: { items: '{count, plural, one {# item} other {# items}}' },
    },
  },
};

describe('I18nService', () => {
  let module: TestingModule;
  let service: I18nService;
  // The real catalog is nearly empty; call through string-typed keys.
  const t = (
    locale: 'pt-BR' | 'en',
    key: string,
    params?: Record<string, unknown>,
  ) => (service.t as any)(locale, key, params) as string;

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [I18nModule] })
      .overrideProvider(I18N_MESSAGES)
      .useValue((locale: 'pt-BR' | 'en') => fixture[locale])
      .compile();
    service = module.get(I18nService);
  });

  afterAll(() => module.close());

  it('translates a simple key', () => {
    expect(t('en', 'common.languages.en')).toBe('English');
    expect(t('pt-BR', 'common.languages.en')).toBe('Inglês');
  });

  it('formats ICU plurals', () => {
    expect(t('pt-BR', 'common.count.items', { count: 2 })).toBe('2 itens');
    expect(t('en', 'common.count.items', { count: 2 })).toBe('2 items');
    expect(t('en', 'common.count.items', { count: 1 })).toBe('1 item');
  });

  it('returns the key for unknown keys without throwing', () => {
    expect(t('en', 'common.nope')).toBe('common.nope');
    expect(t('en', 'common.languages')).toBe('common.languages');
  });

  it('has() reports key existence', () => {
    expect(service.has('common.languages.en')).toBe(true);
    expect(service.has('common.nope')).toBe(false);
  });
});

describe('requestLocale', () => {
  it('negotiates Accept-Language', () => {
    expect(requestLocale({ headers: { 'accept-language': 'en-GB' } })).toBe(
      'en',
    );
  });
  it('falls back to pt-BR', () => {
    expect(requestLocale({ headers: {} })).toBe('pt-BR');
    expect(requestLocale({ headers: { 'accept-language': 'fr' } })).toBe(
      'pt-BR',
    );
  });
});
