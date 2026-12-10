import { BadRequestException } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import {
  buildStorageFile,
  createStorageFile,
} from '../../../../tests/factories/storageFile.factory';
import { createSubscription } from '../../../../tests/factories/subscription.factory';
import { createOrgWithUser } from '../../../../tests/helpers/documents';
import { StorageQuotaService } from './storage-quota.service';

const MAX_INT = 2_147_483_647; // storage_files.size is an INTEGER
const LIMIT = 40 * 1024 * 1024 * 1024;

describe('StorageQuotaService', () => {
  let module: TestingModule;
  let quota: StorageQuotaService;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [StorageQuotaService],
    }).compile();
    quota = module.get(StorageQuotaService);
  });

  afterAll(async () => {
    await module.close();
  });

  /** Fill an organization to exactly 20 bytes under the trial limit. */
  const fillNearLimit = async (organizationId: string) => {
    for (let i = 0; i < 20; i++)
      await createStorageFile({ data: { organizationId, size: MAX_INT } });
    expect(LIMIT - 20 * MAX_INT).toBe(20);
  };

  it('allows reaching the 40 GiB trial limit exactly and refuses one byte more', async () => {
    const { organization } = await createOrgWithUser();
    await fillNearLimit(organization.id);

    await expect(quota.assertCanStore(organization.id, 20)).resolves.toBe(
      undefined,
    );
    await expect(quota.assertCanStore(organization.id, 21)).rejects.toThrow(
      new BadRequestException(
        'Seu período trial atingiu o limite de 40GB. Ative uma assinatura para continuar.',
      ),
    );
  });

  it('does not limit an organization with a Stripe subscription', async () => {
    const { organization } = await createOrgWithUser();
    await fillNearLimit(organization.id);
    await createSubscription({
      data: {
        organizationId: organization.id,
        providerSubscriptionId: 'sub_quota_test',
      },
    });

    await expect(
      quota.assertCanStore(organization.id, 1_000_000),
    ).resolves.toBe(undefined);
  });

  it('counts files created earlier in the same transaction', async () => {
    const { organization } = await createOrgWithUser();
    await fillNearLimit(organization.id);
    const sequelize = module.get(Sequelize);

    await expect(
      sequelize.transaction(async (transaction) => {
        await buildStorageFile({
          data: { organizationId: organization.id, size: 10 },
        }).save({ transaction });
        await quota.assertCanStore(organization.id, 11, transaction);
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
