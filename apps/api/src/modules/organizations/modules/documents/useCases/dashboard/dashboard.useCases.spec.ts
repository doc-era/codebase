import { TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { createDocumentDepartment } from '../../../../../../../tests/factories/documentDepartment.factory';
import { createDocumentFolderDepartment } from '../../../../../../../tests/factories/documentFolderDepartment.factory';
import {
  addMember,
  createDepartment,
  createDocumentWithFiles,
  createFolder,
  createOrgWithUser,
} from '../../../../../../../tests/helpers/documents';
import {
  freezeTime,
  useProcessTimeZone,
} from '../../../../../../../tests/helpers/time';
import { GetDashboardStatsUseCase } from './get-dashboard-stats.useCase';
import { GetDashboardChartsUseCase } from './get-dashboard-charts.useCase';
import { GetImportantDatesUseCase } from './get-important-dates.useCase';

/** 23:30 on 2026-12-08 in São Paulo, already 2026-12-09 in UTC. */
const NOW = '2026-12-09T02:30:00.000Z';

describe('Dashboard use cases', () => {
  let module: TestingModule;
  let sequelize: Sequelize;
  let stats: GetDashboardStatsUseCase;
  let charts: GetDashboardChartsUseCase;
  let dates: GetImportantDatesUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        GetDashboardStatsUseCase,
        GetDashboardChartsUseCase,
        GetImportantDatesUseCase,
      ],
    }).compile();
    sequelize = module.get(Sequelize);
    stats = module.get(GetDashboardStatsUseCase);
    charts = module.get(GetDashboardChartsUseCase);
    dates = module.get(GetImportantDatesUseCase);
  });

  afterAll(async () => {
    jest.useRealTimers();
    await module.close();
  });

  const setCreatedAt = (documentId: string, iso: string) =>
    sequelize.query('UPDATE documents SET created_at = :at WHERE id = :id', {
      replacements: { at: iso, id: documentId },
    });

  const pendingDate = (documentId: string, userId: string, date: string) =>
    createDocumentDate({
      data: {
        documentId,
        createdByUserId: userId,
        date: date as unknown as Date,
        label: `Vencimento ${date}`,
      },
    });

  /**
   * Organization with two departments (Vendas, Jurídico) and:
   *   openDoc       root, no department, 2 versions (100 + 200 bytes), PDF
   *   salesDoc      Vendas, 300 bytes, XLSX
   *   legalDoc      Jurídico, 400 bytes
   *   inLegalFolder no department, but inside a subfolder of a Jurídico folder
   *   inOpenFolder  inside an unrestricted folder, 50 bytes, PNG, from November
   *   trashedDoc    in the trash
   * Another organization has a document with a date on the same days.
   */
  let fx: Awaited<ReturnType<typeof createFixture>>;

  const createFixture = async () => {
    const { organization, user } = await createOrgWithUser();
    const [sales, legal] = await Promise.all([
      createDepartment(organization.id, 'Vendas'),
      createDepartment(organization.id, 'Jurídico'),
    ]);
    const salesMember = await addMember(organization.id, [sales.id]);
    const legalMember = await addMember(organization.id, [legal.id]);
    const plainMember = await addMember(organization.id);

    const openFolder = await createFolder(organization.id, user.id);
    const legalFolder = await createFolder(organization.id, user.id);
    await createDocumentFolderDepartment({
      data: { documentFolderId: legalFolder.id, departmentId: legal.id },
    });
    const legalSubfolder = await createFolder(organization.id, user.id, {
      parentFolderId: legalFolder.id,
    });
    await createFolder(organization.id, user.id, { deletedAt: new Date() });

    const openDoc = await createDocumentWithFiles(organization.id, user.id, {
      versions: 2,
      size: 100,
      originalFilename: 'contrato.pdf',
    });
    await sequelize.query(
      'UPDATE storage_files SET size = 200 WHERE id = :id',
      { replacements: { id: openDoc.files[1].id } },
    );
    const salesDoc = await createDocumentWithFiles(organization.id, user.id, {
      size: 300,
      originalFilename: 'planilha.xlsx',
    });
    await createDocumentDepartment({
      data: { documentId: salesDoc.document.id, departmentId: sales.id },
    });
    const legalDoc = await createDocumentWithFiles(organization.id, user.id, {
      size: 400,
    });
    await createDocumentDepartment({
      data: { documentId: legalDoc.document.id, departmentId: legal.id },
    });
    const inLegalFolder = await createDocumentWithFiles(
      organization.id,
      user.id,
      { size: 500, folderId: legalSubfolder.id, name: 'Parecer sigiloso' },
    );
    const inOpenFolder = await createDocumentWithFiles(
      organization.id,
      user.id,
      { size: 50, folderId: openFolder.id, originalFilename: 'foto.png' },
    );
    await setCreatedAt(inOpenFolder.document.id, '2026-11-15T12:00:00.000Z');
    const trashedDoc = await createDocumentWithFiles(organization.id, user.id, {
      size: 1000,
      deletedAt: new Date(),
    });

    // Important dates (all pending unless stated)
    await pendingDate(openDoc.document.id, user.id, '2026-12-08'); // today in SP
    await pendingDate(openDoc.document.id, user.id, '2026-12-10');
    await pendingDate(openDoc.document.id, user.id, '2027-01-07'); // +30 days
    await pendingDate(openDoc.document.id, user.id, '2027-01-08'); // +31 days
    await createDocumentDate({
      data: {
        documentId: openDoc.document.id,
        createdByUserId: user.id,
        date: '2026-11-01' as unknown as Date,
        resolved: true,
      },
    });
    await pendingDate(salesDoc.document.id, user.id, '2026-12-07'); // yesterday
    await pendingDate(legalDoc.document.id, user.id, '2026-12-09');
    await pendingDate(inLegalFolder.document.id, user.id, '2026-12-08');
    await pendingDate(trashedDoc.document.id, user.id, '2026-12-08');

    const other = await createOrgWithUser();
    const otherDoc = await createDocumentWithFiles(
      other.organization.id,
      other.user.id,
      { size: 9999 },
    );
    await pendingDate(otherDoc.document.id, other.user.id, '2026-12-08');

    return {
      organization,
      sales,
      legal,
      salesMember,
      legalMember,
      plainMember,
      openDoc,
      salesDoc,
      legalDoc,
      inLegalFolder,
      inOpenFolder,
      trashedDoc,
      other,
      otherDoc,
    };
  };

  beforeAll(async () => {
    freezeTime(NOW);
    fx = await createFixture();
  });

  describe.each(['UTC', 'America/Sao_Paulo'])('server time zone %s', (tz) => {
    useProcessTimeZone(tz);

    beforeEach(() => freezeTime(NOW));
    afterEach(() => jest.useRealTimers());

    describe('GetDashboardStatsUseCase', () => {
      it('counts what a Vendas member can see (no Jurídico items, nothing inside the Jurídico folder, no trash)', async () => {
        const result = await stats.execute({
          organizationId: fx.organization.id,
          userId: fx.salesMember.user.id,
        });

        expect(result.totalDocuments).toBe(3); // openDoc, salesDoc, inOpenFolder
        expect(result.totalFolders).toBe(1); // openFolder
        expect(result.storageUsed).toBe(100 + 200 + 300 + 50);
        expect(result.recentDocuments).toBe(2); // inOpenFolder is from November
        expect(result.documentsWithoutDates).toBe(1); // inOpenFolder
        expect(
          [...result.documentsByDepartment].sort((a, b) =>
            a.departmentName.localeCompare(b.departmentName),
          ),
        ).toEqual(
          [
            { departmentName: 'Sem Departamento', count: 2 },
            { departmentName: fx.sales.name, count: 1 },
          ].sort((a, b) => a.departmentName.localeCompare(b.departmentName)),
        );
      });

      it('a Jurídico member also sees the Jurídico folder tree and its documents', async () => {
        const result = await stats.execute({
          organizationId: fx.organization.id,
          userId: fx.legalMember.user.id,
        });

        // openDoc, legalDoc, inLegalFolder, inOpenFolder
        expect(result.totalDocuments).toBe(4);
        // openFolder, legalFolder, legalSubfolder
        expect(result.totalFolders).toBe(3);
        expect(result.storageUsed).toBe(100 + 200 + 400 + 500 + 50);
      });

      it('a member without departments only counts unrestricted items', async () => {
        const result = await stats.execute({
          organizationId: fx.organization.id,
          userId: fx.plainMember.user.id,
        });

        expect(result.totalDocuments).toBe(2); // openDoc, inOpenFolder
        expect(result.totalFolders).toBe(1);
        expect(result.storageUsed).toBe(100 + 200 + 50);
      });

      it('an empty organization is all zeros', async () => {
        const { organization, user } = await createOrgWithUser();
        expect(
          await stats.execute({
            organizationId: organization.id,
            userId: user.id,
          }),
        ).toEqual({
          totalDocuments: 0,
          totalFolders: 0,
          documentsByDepartment: [],
          recentDocuments: 0,
          storageUsed: 0,
          documentsWithoutDates: 0,
        });
      });

      it("never counts another organization's data", async () => {
        const result = await stats.execute({
          organizationId: fx.other.organization.id,
          userId: fx.other.user.id,
        });
        expect(result.totalDocuments).toBe(1);
        expect(result.storageUsed).toBe(9999);
      });
    });

    describe('GetDashboardChartsUseCase', () => {
      it('charts what a Vendas member can see', async () => {
        const result = await charts.execute({
          organizationId: fx.organization.id,
          userId: fx.salesMember.user.id,
        });

        expect(result.documentsPerMonth).toEqual([
          { month: '2026-07', count: 0 },
          { month: '2026-08', count: 0 },
          { month: '2026-09', count: 0 },
          { month: '2026-10', count: 0 },
          { month: '2026-11', count: 1 },
          { month: '2026-12', count: 2 },
        ]);
        // openDoc: 4 pending + 1 resolved; salesDoc: 1 pending
        expect(result.datesResolvedVsPending).toEqual({
          resolved: 1,
          pending: 5,
        });
        expect(
          [...result.documentsByType].sort((a, b) =>
            a.type.localeCompare(b.type),
          ),
        ).toEqual([
          { type: 'PDF', count: 1 },
          { type: 'PNG', count: 1 },
          { type: 'XLSX', count: 1 },
        ]);
      });

      it('an empty organization still gets six empty months', async () => {
        const { organization, user } = await createOrgWithUser();
        const result = await charts.execute({
          organizationId: organization.id,
          userId: user.id,
        });
        expect(result.documentsPerMonth.map((m) => m.count)).toEqual([
          0, 0, 0, 0, 0, 0,
        ]);
        expect(result.datesResolvedVsPending).toEqual({
          resolved: 0,
          pending: 0,
        });
        expect(result.documentsByType).toEqual([]);
      });

      it('on the 31st every one of the last six months is present (no month skipped)', async () => {
        const { organization, user } = await createOrgWithUser();
        for (const at of [
          '2026-06-15T12:00:00.000Z', // outside the window
          '2026-07-15T12:00:00.000Z',
          '2026-09-15T12:00:00.000Z',
          '2026-11-15T12:00:00.000Z',
        ]) {
          const { document } = await createDocumentWithFiles(
            organization.id,
            user.id,
          );
          await setCreatedAt(document.id, at);
        }
        jest.setSystemTime(new Date('2026-12-31T15:00:00.000Z'));

        const result = await charts.execute({
          organizationId: organization.id,
          userId: user.id,
        });

        expect(result.documentsPerMonth).toEqual([
          { month: '2026-07', count: 1 },
          { month: '2026-08', count: 0 },
          { month: '2026-09', count: 1 },
          { month: '2026-10', count: 0 },
          { month: '2026-11', count: 1 },
          { month: '2026-12', count: 0 },
        ]);
      });

      it('months follow São Paulo time: 22:00 on Nov 30 is still November', async () => {
        const { organization, user } = await createOrgWithUser();
        const { document } = await createDocumentWithFiles(
          organization.id,
          user.id,
        );
        // 2026-11-30 22:00 in São Paulo
        await setCreatedAt(document.id, '2026-12-01T01:00:00.000Z');
        jest.setSystemTime(new Date('2026-12-01T01:30:00.000Z'));

        const result = await charts.execute({
          organizationId: organization.id,
          userId: user.id,
        });

        expect(result.documentsPerMonth).toEqual([
          { month: '2026-06', count: 0 },
          { month: '2026-07', count: 0 },
          { month: '2026-08', count: 0 },
          { month: '2026-09', count: 0 },
          { month: '2026-10', count: 0 },
          { month: '2026-11', count: 1 },
        ]);
      });
    });

    describe('GetImportantDatesUseCase', () => {
      const run = (
        params: Partial<Parameters<GetImportantDatesUseCase['execute']>[0]>,
      ) =>
        dates.execute({
          organizationId: fx.organization.id,
          userId: fx.salesMember.user.id,
          type: 'all',
          limit: 10,
          ...params,
        });

      const summary = (result: Awaited<ReturnType<typeof run>>) =>
        result.dates.map((d) => [d.date, d.daysUntil]);

      it('lists the pending dates a Vendas member can see, soonest first, with days counted in São Paulo', async () => {
        const result = await run({});

        expect(summary(result)).toEqual([
          ['2026-12-07', -1],
          ['2026-12-08', 0], // today in São Paulo, not overdue yet
          ['2026-12-10', 2],
          ['2027-01-07', 30],
          ['2027-01-08', 31],
        ]);
        expect(
          result.dates.find((d) => d.documentId === fx.salesDoc.document.id)
            ?.departments,
        ).toEqual([fx.sales.name]);
        const ids = result.dates.map((d) => d.documentId);
        expect(ids).not.toContain(fx.inLegalFolder.document.id);
        expect(ids).not.toContain(fx.legalDoc.document.id);
        expect(ids).not.toContain(fx.trashedDoc.document.id);
      });

      it('overdue = before today in São Paulo', async () => {
        expect(summary(await run({ type: 'overdue' }))).toEqual([
          ['2026-12-07', -1],
        ]);
      });

      it('upcoming = today through 30 days ahead', async () => {
        expect(summary(await run({ type: 'upcoming' }))).toEqual([
          ['2026-12-08', 0],
          ['2026-12-10', 2],
          ['2027-01-07', 30],
        ]);
      });

      it('an explicit range wins over type and is inclusive', async () => {
        expect(
          summary(
            await run({
              type: 'overdue',
              startDate: '2026-12-08',
              endDate: '2026-12-10',
            }),
          ),
        ).toEqual([
          ['2026-12-08', 0],
          ['2026-12-10', 2],
        ]);
      });

      it('applies the limit after access filtering', async () => {
        expect(summary(await run({ limit: 2 }))).toEqual([
          ['2026-12-07', -1],
          ['2026-12-08', 0],
        ]);
      });

      it('a Jurídico member sees the Jurídico dates, including the folder-restricted document', async () => {
        const result = await run({ userId: fx.legalMember.user.id });
        const ids = result.dates.map((d) => d.documentId);
        expect(ids).toContain(fx.legalDoc.document.id);
        expect(ids).toContain(fx.inLegalFolder.document.id);
        expect(ids).not.toContain(fx.salesDoc.document.id);
      });

      it("never lists another organization's dates", async () => {
        const result = await run({});
        expect(result.dates.map((d) => d.documentId)).not.toContain(
          fx.otherDoc.document.id,
        );
        const theirs = await dates.execute({
          organizationId: fx.other.organization.id,
          userId: fx.other.user.id,
          type: 'all',
          limit: 100,
        });
        expect(theirs.dates).toHaveLength(1);
      });
    });
  });
});
