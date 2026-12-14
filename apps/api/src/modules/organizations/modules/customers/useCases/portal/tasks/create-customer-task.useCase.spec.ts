import { TestingModule } from '@nestjs/testing';
import { createCustomerAccount } from '../../../../../../../../tests/factories/customerAccount.factory';
import {
  linkNewDocument,
  setupPortalOrg,
} from '../../../../../../../../tests/helpers/portal';
import { createDocument } from '../../../../../../../../tests/factories/document.factory';
import { createOrganizationDepartment } from '../../../../../../../../tests/factories/organizationDepartment.factory';
import { createDocumentDepartment } from '../../../../../../../../tests/factories/documentDepartment.factory';
import { createCustomer } from '../../../../../../../../tests/factories/customer.factory';
import { PortalTaskCreatedEmailUseCase } from '../../../../../../email/emails/portalTaskCreated.useCase';
import CustomerTask from '../../../../../../../database/models/customer-task.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerSettings from '../../../../../../../database/models/customer-settings.model';
import Document from '../../../../../../../database/models/document.model';
import AuditLog from '../../../../../../../database/models/audit-log.model';
import { CreateCustomerTaskUseCase } from './create-customer-task.useCase';
import {
  buildTasksModule,
  setupTasksOrg,
  taskParams,
} from './tasks-test-setup';

describe('CreateCustomerTaskUseCase', () => {
  let module: TestingModule;
  let create: CreateCustomerTaskUseCase;
  let emailSpy: jest.SpyInstance;

  beforeAll(async () => {
    module = await buildTasksModule();
    create = module.get(CreateCustomerTaskUseCase);
  });
  beforeEach(() => {
    process.env.PORTAL_BASE_DOMAIN = 'portal.test';
    emailSpy = jest
      .spyOn(module.get(PortalTaskCreatedEmailUseCase), 'execute')
      .mockResolvedValue();
  });
  afterEach(() => emailSpy.mockRestore());
  afterAll(async () => {
    await module.close();
  });

  const input = (s: Awaited<ReturnType<typeof setupTasksOrg>>, extra = {}) =>
    taskParams(s, { title: 'Enviar extrato', dueDate: '2999-01-31', ...extra });

  it('creates an open task as its own series, emails the client and audits', async () => {
    const s = await setupTasksOrg();
    const res = await create.execute(
      input(s, { description: 'Do mês', recurrence: 'monthly' }),
    );

    expect(res).toMatchObject({
      title: 'Enviar extrato',
      description: 'Do mês',
      dueDate: '2999-01-31',
      recurrence: 'monthly',
      status: 'open',
      overdue: false,
      document: null,
      completedAt: null,
      completedBy: null,
      nextTaskId: null,
    });
    expect(res.seriesId).toBe(res.id);
    const row = await CustomerTask.findByPk(res.id);
    expect(row?.createdByMemberId).toBe(s.member.id);
    expect(row?.seriesId).toBe(res.id);

    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: `${s.organization.name}: nova tarefa`,
        data: expect.objectContaining({
          title: 'Enviar extrato',
          dueDate: '31/01/2999',
          portalLink: expect.stringMatching(/\/tarefas$/),
        }),
      }),
    );
    const log = await AuditLog.findOne({
      where: { organizationId: s.organization.id, resourceId: s.customer.id },
    });
    expect(log?.metadata).toMatchObject({
      details: { task: 'created', taskId: res.id, title: 'Enviar extrato' },
    });
  });

  it('defaults the recurrence to none', async () => {
    const s = await setupTasksOrg();
    expect((await create.execute(input(s))).recurrence).toBe('none');
  });

  it('still succeeds when the email fails', async () => {
    const s = await setupTasksOrg();
    emailSpy.mockRejectedValue(new Error('smtp down'));
    const res = await create.execute(input(s));
    expect(await CustomerTask.findByPk(res.id)).not.toBeNull();
  });

  it('rejects a past, impossible or malformed due date', async () => {
    const s = await setupTasksOrg();
    await expect(
      create.execute(input(s, { dueDate: '2000-01-01' })),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.dueDatePast',
    });
    await expect(
      create.execute(input(s, { dueDate: '2999-02-31' })),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.dueDateInvalid',
    });
  });

  it('accepts today as the due date', async () => {
    const s = await setupTasksOrg();
    const today = new Date().toLocaleDateString('en-CA', {
      timeZone: 'America/Sao_Paulo',
    });
    const res = await create.execute(input(s, { dueDate: today }));
    expect(res.dueDate).toBe(today);
  });

  it('requires the portal to be enabled', async () => {
    const s = await setupTasksOrg();
    await CustomerSettings.update(
      { portalEnabled: false },
      { where: { organizationId: s.organization.id } },
    );
    await expect(create.execute(input(s))).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.portalInactive',
    });
  });

  it('requires an active portal account', async () => {
    const s = await setupPortalOrg();
    await expect(create.execute(input(s))).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.noPortalAccessYet',
    });
    await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      status: 'invited' as any,
    });
    await expect(create.execute(input(s))).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.noPortalAccessYet',
    });
  });

  it('rejects an inactive client, who cannot open the portal', async () => {
    const s = await setupTasksOrg();
    await s.customer.update({ isActive: false });
    await expect(create.execute(input(s))).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.noPortalAccessYet',
    });
    expect(emailSpy).not.toHaveBeenCalled();
  });

  it('404s for a client of another organization', async () => {
    const s = await setupTasksOrg();
    const other = await setupTasksOrg();
    await expect(
      create.execute({ ...input(s), customerId: other.customer.id }),
    ).rejects.toMatchObject({ status: 404, code: 'errors.customers.notFound' });
  });

  describe('attached document', () => {
    it('attaches a client document and shares it in the portal', async () => {
      const s = await setupTasksOrg();
      const doc = await linkNewDocument(s);
      const res = await create.execute(
        input(s, { documentId: doc.document.id }),
      );
      expect(res.document).toEqual({
        id: doc.document.id,
        name: doc.document.name,
      });
      const link = await CustomerDocument.findOne({
        where: { documentId: doc.document.id },
      });
      expect(link?.visibleInPortal).toBe(true);
      expect(link?.portalVersionId).toBe(doc.v1.id);
    });

    it('keeps the pinned version of an already shared document', async () => {
      const s = await setupTasksOrg();
      const doc = await linkNewDocument(s);
      await doc.link.update({
        visibleInPortal: true,
        portalVersionId: doc.v1.id,
      });
      const sharedAt = new Date('2020-01-01T00:00:00Z');
      await doc.link.update({ sharedAt });
      await create.execute(input(s, { documentId: doc.document.id }));
      const link = await CustomerDocument.findByPk(doc.link.id);
      expect(link?.sharedAt?.toISOString()).toBe(sharedAt.toISOString());
    });

    const expectInvalid = async (
      s: Awaited<ReturnType<typeof setupTasksOrg>>,
      documentId: string,
    ) => {
      const err = await create
        .execute(input(s, { documentId }))
        .catch((e) => e);
      expect(err).toMatchObject({
        status: 400,
        code: 'errors.customers.chooseClientDocument',
      });
      // nothing was created
      expect(
        await CustomerTask.count({ where: { customerId: s.customer.id } }),
      ).toBe(0);
    };

    it('rejects a document linked to another client', async () => {
      const s = await setupTasksOrg();
      const otherCustomer = await createCustomer({
        data: {
          organizationId: s.organization.id,
          name: 'Outro',
          createdByMemberId: s.member.id,
        },
      });
      const doc = await linkNewDocument({ ...s, customer: otherCustomer });
      await expectInvalid(s, doc.document.id);
    });

    it('rejects a document of the organization not linked to the client', async () => {
      const s = await setupTasksOrg();
      const doc = await createDocument({
        data: { organizationId: s.organization.id, createdByUserId: s.user.id },
      });
      await expectInvalid(s, doc.id);
    });

    it('rejects a document of another organization', async () => {
      const s = await setupTasksOrg();
      const other = await setupTasksOrg();
      const doc = await linkNewDocument(other);
      await expectInvalid(s, doc.document.id);
    });

    it('rejects a trashed document', async () => {
      const s = await setupTasksOrg();
      const doc = await linkNewDocument(s);
      await Document.update(
        { deletedAt: new Date() },
        { where: { id: doc.document.id } },
      );
      await expectInvalid(s, doc.document.id);
    });

    it('rejects a document the member cannot access (department ACL)', async () => {
      const s = await setupTasksOrg();
      const doc = await linkNewDocument(s);
      const department = await createOrganizationDepartment({
        organizationId: s.organization.id,
        data: { name: 'Restrito' },
      });
      await createDocumentDepartment({
        data: { documentId: doc.document.id, departmentId: department.id },
      });
      await expectInvalid(s, doc.document.id);
    });

    it('rejects an unknown document id', async () => {
      const s = await setupTasksOrg();
      await expectInvalid(s, '00000000-0000-4000-8000-000000000000');
    });
  });

  it('emails in the customer language with the due date in that format', async () => {
    const s = await setupTasksOrg();
    await s.customer.update({ language: 'en' });
    await create.execute(input(s, { dueDate: '2999-03-01' }));
    expect(emailSpy.mock.calls[0][0]).toMatchObject({
      locale: 'en',
      subject: `${s.organization.name}: new task`,
      data: { dueDate: '03/01/2999' },
    });

    emailSpy.mockClear();
    await s.customer.update({ language: null });
    await create.execute(input(s, { dueDate: '2999-03-01' }));
    expect(emailSpy.mock.calls[0][0]).toMatchObject({
      locale: 'pt-BR',
      subject: `${s.organization.name}: nova tarefa`,
      data: { dueDate: '01/03/2999' },
    });
  });
});
