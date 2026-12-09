import { NotFoundException } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createOcrScenario } from '../../../../../../tests/helpers/document-intelligence';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import OcrUsageRecord from '../../../../../database/models/ocr-usage-record.model';
import { CalculateOcrUsageUseCase } from './calculate-ocr-usage.useCase';

describe('CalculateOcrUsageUseCase', () => {
  let module: TestingModule;
  let useCase: CalculateOcrUsageUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CalculateOcrUsageUseCase],
    }).compile();
    useCase = module.get(CalculateOcrUsageUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  let nextVersionNumber = 2;
  const recordUsage = async (
    scenario: Awaited<ReturnType<typeof createOcrScenario>>,
    pageCount: number,
    processedAt: Date,
  ) => {
    const version = await createDocumentVersion({
      data: {
        documentId: scenario.document.id,
        storageFileId: scenario.storageFile.id,
        uploadedByUserId: scenario.user.id,
        versionNumber: nextVersionNumber++,
      },
    });
    await OcrUsageRecord.create({
      organizationId: scenario.organization.id,
      documentVersionId: version.id,
      pageCount,
      processedAt,
      billingPeriodStart: scenario.periodStart,
      billingPeriodEnd: scenario.periodEnd,
      syncedToStripe: true,
    } as any);
  };

  it('sums the pages processed in the current billing period of the organization only', async () => {
    // Subscription period: 2026-12-01 .. 2027-01-01
    const scenario = await createOcrScenario();
    const otherOrg = await createOcrScenario();

    await recordUsage(scenario, 3, new Date('2026-12-02T10:00:00Z'));
    await recordUsage(scenario, 5, new Date('2026-12-20T10:00:00Z'));
    await recordUsage(scenario, 100, new Date('2026-11-30T10:00:00Z')); // previous period
    await recordUsage(otherOrg, 7, new Date('2026-12-10T10:00:00Z'));

    const result = await useCase.execute({
      organizationId: scenario.organization.id,
    });

    expect(result).toMatchObject({
      organizationId: scenario.organization.id,
      totalPages: 8,
      documentCount: 2,
    });
    expect(new Date(result.lastProcessedAt!).toISOString()).toBe(
      '2026-12-20T10:00:00.000Z',
    );
  });

  it('is zero for an organization that processed nothing', async () => {
    const scenario = await createOcrScenario();

    expect(
      await useCase.execute({ organizationId: scenario.organization.id }),
    ).toEqual({
      organizationId: scenario.organization.id,
      totalPages: 0,
      documentCount: 0,
      lastProcessedAt: null,
    });
  });

  it('is zero for an organization without a subscription', async () => {
    const scenario = await createOcrScenario({ noSubscription: true });

    const result = await useCase.execute({
      organizationId: scenario.organization.id,
    });

    expect(result.totalPages).toBe(0);
  });

  it('fails for an unknown organization', async () => {
    await expect(
      useCase.execute({ organizationId: randomUUID() }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
