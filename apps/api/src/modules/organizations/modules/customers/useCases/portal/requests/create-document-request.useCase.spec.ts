import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../../../tests/mocks/email.mockModule';
import { createCustomerAccount } from '../../../../../../../../tests/factories/customerAccount.factory';
import { setupPortalOrg } from '../../../../../../../../tests/helpers/portal';
import { createDocumentFolder } from '../../../../../../../../tests/factories/documentFolder.factory';
import { createServiceFlow } from '../../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDocument } from '../../../../../../../../tests/factories/service-flow-step-document.factory';
import { createCustomerServiceFlow } from '../../../../../../../../tests/factories/customer-service-flow.factory';
import { createCustomerServiceFlowStep } from '../../../../../../../../tests/factories/customer-service-flow-step.factory';
import { createCustomer } from '../../../../../../../../tests/factories/customer.factory';
import { AuditService } from '../../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../../audit/services/security-alert.service';
import { PortalDocumentRequestedEmailUseCase } from '../../../../../../email/emails/portalDocumentRequested.useCase';
import CustomerSettings from '../../../../../../../database/models/customer-settings.model';
import CustomerDocumentRequest from '../../../../../../../database/models/customer-document-request.model';
import AuditLog from '../../../../../../../database/models/audit-log.model';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import { CreateDocumentRequestUseCase } from './create-document-request.useCase';

describe('CreateDocumentRequestUseCase', () => {
  let module: TestingModule;
  let create: CreateDocumentRequestUseCase;
  let emailSpy: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        CreateDocumentRequestUseCase,
        GetCurrentMemberUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    create = module.get(CreateDocumentRequestUseCase);
  });

  beforeEach(() => {
    process.env.PORTAL_BASE_DOMAIN = 'portal.test';
    emailSpy = jest
      .spyOn(module.get(PortalDocumentRequestedEmailUseCase), 'execute')
      .mockResolvedValue();
  });
  afterEach(() => emailSpy.mockRestore());
  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const s = await setupPortalOrg();
    const root = await createDocumentFolder({
      data: {
        organizationId: s.organization.id,
        createdByUserId: s.user.id,
        name: 'Cliente',
      },
    });
    await s.customer.update({ folderId: root.id });
    await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
    });
    return { ...s, root };
  };
  const p = (s: Awaited<ReturnType<typeof setupPortalOrg>>, extra = {}) => ({
    organizationId: s.organization.id,
    customerId: s.customer.id,
    userId: s.user.id,
    title: 'Contrato social',
    ...extra,
  });

  it('creates a pending request in the client folder root, emails and audits', async () => {
    const s = await setup();
    const res = await create.execute(
      p(s, { description: 'PDF', dueDate: '2999-01-31' }),
    );

    expect(res).toMatchObject({
      title: 'Contrato social',
      description: 'PDF',
      dueDate: '2999-01-31',
      status: 'pending',
      targetFolder: { id: s.root.id, name: 'Cliente' },
      serviceFlow: null,
      files: [],
    });
    const row = await CustomerDocumentRequest.findByPk(res.id);
    expect(row?.createdByMemberId).toBe(s.member.id);
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: `${s.organization.name}: novo documento solicitado`,
        data: expect.objectContaining({
          portalLink: expect.stringContaining('/solicitacoes'),
        }),
      }),
    );
    const log = await AuditLog.findOne({
      where: { organizationId: s.organization.id, resourceId: s.customer.id },
    });
    expect(JSON.stringify(log?.metadata)).toContain(res.id);
  });

  it('accepts a live descendant of the client folder as target', async () => {
    const s = await setup();
    const child = await createDocumentFolder({
      data: {
        createdByUserId: s.user.id,
        organizationId: s.organization.id,
        parentFolderId: s.root.id,
        name: 'A',
      },
    });
    const grand = await createDocumentFolder({
      data: {
        createdByUserId: s.user.id,
        organizationId: s.organization.id,
        parentFolderId: child.id,
        name: 'B',
      },
    });
    const res = await create.execute(p(s, { targetFolderId: grand.id }));
    expect(res.targetFolder).toEqual({ id: grand.id, name: 'B' });
  });

  it('rejects a folder of another client, a deleted one and an unrelated one', async () => {
    const s = await setup();
    const other = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        createdByMemberId: s.member.id,
      },
    });
    const otherRoot = await createDocumentFolder({
      data: {
        organizationId: s.organization.id,
        createdByUserId: s.user.id,
        name: 'Outro',
      },
    });
    await other.update({ folderId: otherRoot.id });
    const deleted = await createDocumentFolder({
      data: {
        createdByUserId: s.user.id,
        organizationId: s.organization.id,
        parentFolderId: s.root.id,
        deletedAt: new Date(),
      },
    });
    const orphan = await createDocumentFolder({
      data: {
        organizationId: s.organization.id,
        createdByUserId: s.user.id,
      },
    });
    for (const id of [otherRoot.id, deleted.id, orphan.id]) {
      await expect(
        create.execute(p(s, { targetFolderId: id })),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.chooseClientFolder',
      });
    }
    expect(emailSpy).not.toHaveBeenCalled();
  });

  it('requires an active portal account', async () => {
    const s = await setupPortalOrg();
    await expect(create.execute(p(s))).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.noPortalAccessYet',
    });
    await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      status: 'invited',
    });
    await expect(create.execute(p(s))).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.noPortalAccessYet',
    });
  });

  it('requires the portal to be enabled and an existing client of the org', async () => {
    const s = await setup();
    await CustomerSettings.update(
      { portalEnabled: false },
      { where: { organizationId: s.organization.id } },
    );
    await expect(create.execute(p(s))).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.portalInactive',
    });
    const t = await setup();
    await expect(
      create.execute(p(t, { organizationId: s.organization.id })),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.notifications.memberNotFound',
    });
  });

  it('rejects past due dates and missing titles', async () => {
    const s = await setup();
    await expect(
      create.execute(p(s, { dueDate: '2000-01-01' })),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.dueDatePast',
    });
    await expect(
      create.execute(p(s, { title: undefined })),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.requestTitleRequired',
    });
  });

  describe('with a service step', () => {
    const withFlow = async (
      s: Awaited<ReturnType<typeof setup>>,
      customerId = s.customer.id,
    ) => {
      const flow = await createServiceFlow({
        data: {
          organizationId: s.organization.id,
          createdByMemberId: s.member.id,
        },
      });
      const step = await createServiceFlowStep({
        data: { serviceFlowId: flow.id, createdByMemberId: s.member.id },
      });
      const expected = await createServiceFlowStepDocument({
        data: { stepId: step.id, name: 'RG', createdByMemberId: s.member.id },
      });
      const folder = await createDocumentFolder({
        data: {
          createdByUserId: s.user.id,
          organizationId: s.organization.id,
          parentFolderId: s.root.id,
          name: `Serviço ${Math.random()}`,
        },
      });
      const cFlow = await createCustomerServiceFlow({
        data: {
          customerId,
          serviceFlowId: flow.id,
          name: 'Abertura',
          folderId: folder.id,
        },
      });
      const cStep = await createCustomerServiceFlowStep({
        data: { customerServiceFlowId: cFlow.id, serviceFlowStepId: step.id },
      });
      return { cFlow, cStep, expected, folder, step };
    };

    it('defaults title and folder from the step and its expected document', async () => {
      const s = await setup();
      const f = await withFlow(s);
      const res = await create.execute(
        p(s, {
          title: undefined,
          customerServiceFlowStepId: f.cStep.id,
          serviceFlowStepDocumentId: f.expected.id,
        }),
      );
      expect(res.title).toBe('RG');
      expect(res.targetFolder).toEqual({
        id: f.folder.id,
        name: f.folder.name,
      });
      expect(res.serviceFlow).toEqual({ id: f.cFlow.id, name: 'Abertura' });
      const row = await CustomerDocumentRequest.findByPk(res.id);
      expect(row?.customerServiceFlowId).toBe(f.cFlow.id);
    });

    it("rejects another client's serviço or another step's document", async () => {
      const s = await setup();
      const other = await createCustomer({
        data: {
          organizationId: s.organization.id,
          name: 'Outro',
          createdByMemberId: s.member.id,
        },
      });
      const theirs = await withFlow(s, other.id);
      await expect(
        create.execute(p(s, { customerServiceFlowStepId: theirs.cStep.id })),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.stepInvalid',
      });

      const mine = await withFlow(s);
      await expect(
        create.execute(
          p(s, {
            customerServiceFlowStepId: mine.cStep.id,
            serviceFlowStepDocumentId: theirs.expected.id,
          }),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.expectedDocumentInvalid',
      });
      await expect(
        create.execute(p(s, { serviceFlowStepDocumentId: mine.expected.id })),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.stepRequired',
      });
    });
  });

  it('emails in the customer language with the due date in that format', async () => {
    const s = await setup();
    await s.customer.update({ language: 'en' });
    await create.execute(p(s, { dueDate: '2999-03-01' }));
    expect(emailSpy.mock.calls[0][0]).toMatchObject({
      locale: 'en',
      subject: `${s.organization.name}: new document requested`,
      data: { dueDate: '03/01/2999' },
    });

    emailSpy.mockClear();
    await s.customer.update({ language: null });
    await create.execute(p(s, { dueDate: '2999-03-01' }));
    expect(emailSpy.mock.calls[0][0]).toMatchObject({
      locale: 'pt-BR',
      subject: `${s.organization.name}: novo documento solicitado`,
      data: { dueDate: '01/03/2999' },
    });
  });
});
