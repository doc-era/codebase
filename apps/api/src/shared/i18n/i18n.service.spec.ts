import { Logger } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../tests/utils/createTestModule';
import { createOrganization } from '../../../tests/factories/organization.factory';
import { buildUser, createUser } from '../../../tests/factories/user.factory';
import { createCustomer } from '../../../tests/factories/customer.factory';
import { createOrganizationMember } from '../../../tests/factories/organizationMember.factory';
import { createSignatureRequestSigner } from '../../../tests/factories/signature-request-signer.factory';
import { createSignatureRequestScenario } from '../../../tests/helpers/signature-request';
import { generateUniqueEmail } from '../../../tests/helpers/email';
import Organization from '../../database/models/organization.model';
import { Sequelize } from 'sequelize-typescript';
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
    module = await createTestModuleBuilder()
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

  it('warns about a missing key once per locale and key', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    try {
      t('en', 'common.warnOnce');
      t('en', 'common.warnOnce');
      t('en', 'common.warnOnce');
      t('pt-BR', 'common.warnOnce');
      const calls = warn.mock.calls.filter(([m]) =>
        String(m).includes('common.warnOnce'),
      );
      expect(calls).toHaveLength(2);
    } finally {
      warn.mockRestore();
    }
  });

  it('warns about a format error once per locale and key', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    try {
      // `count` is required by the plural; formatting without it throws.
      t('en', 'common.count.items');
      t('en', 'common.count.items');
      const calls = warn.mock.calls.filter(([m]) =>
        String(m).includes('common.count.items'),
      );
      expect(calls).toHaveLength(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('has() reports key existence', () => {
    expect(service.has('common.languages.en')).toBe(true);
    expect(service.has('common.nope')).toBe(false);
  });

  describe('localeFor*', () => {
    const newOrg = (defaultLanguage: 'pt-BR' | 'en') =>
      createOrganization({ data: { defaultLanguage } });
    const newUser = (language?: 'pt-BR' | 'en') =>
      createUser({
        data: {
          email: generateUniqueEmail('i18n'),
          ...(language && { language }),
        },
      });

    it('localeForUser returns the user language, pt-BR when missing', async () => {
      expect(await service.localeForUser((await newUser('en')).id)).toBe('en');
      expect(await service.localeForUser((await newUser()).id)).toBe('pt-BR');
      expect(await service.localeForUser(randomUUID())).toBe('pt-BR');
    });

    it('localeForOrganization returns the default language, pt-BR when missing', async () => {
      expect(await service.localeForOrganization((await newOrg('en')).id)).toBe(
        'en',
      );
      expect(
        await service.localeForOrganization((await newOrg('pt-BR')).id),
      ).toBe('pt-BR');
      expect(await service.localeForOrganization(randomUUID())).toBe('pt-BR');
    });

    it('localeForCustomer prefers the customer language over the org default', async () => {
      const org = await newOrg('en');
      const member = await createOrganizationMember({
        data: { organizationId: org.id, userId: (await newUser()).id },
      });
      const base = { organizationId: org.id, createdByMemberId: member.id };
      const inherits = await createCustomer({ data: base });
      const own = await createCustomer({
        data: { ...base, language: 'pt-BR' },
      });
      expect(await service.localeForCustomer(inherits.id)).toBe('en');
      expect(await service.localeForCustomer(own.id)).toBe('pt-BR');
      expect(await service.localeForCustomer(randomUUID())).toBe('pt-BR');
    });

    it('localeForSigner falls back to the org default', async () => {
      const request = await createSignatureRequestScenario();
      await Organization.update(
        { defaultLanguage: 'en' },
        { where: { id: request.organizationId } },
      );
      const inherits = await createSignatureRequestSigner({
        data: { signatureRequestId: request.id },
      });
      const own = await createSignatureRequestSigner({
        data: { signatureRequestId: request.id, language: 'pt-BR' },
      });
      expect(await service.localeForSigner(inherits.id)).toBe('en');
      expect(await service.localeForSigner(own.id)).toBe('pt-BR');
      expect(await service.localeForSigner(randomUUID())).toBe('pt-BR');
    });

    it('sees rows of the caller transaction', async () => {
      const transaction = await module.get(Sequelize).transaction();
      try {
        const user = await buildUser({
          data: { email: generateUniqueEmail('i18n-tx'), language: 'en' },
        }).save({ transaction });
        expect(await service.localeForUser(user.id, transaction)).toBe('en');
        // outside the transaction the row does not exist yet
        expect(await service.localeForUser(user.id)).toBe('pt-BR');
      } finally {
        await transaction.rollback();
      }
    });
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
