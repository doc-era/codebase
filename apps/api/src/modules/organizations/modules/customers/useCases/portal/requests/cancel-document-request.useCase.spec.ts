import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../../../tests/mocks/email.mockModule';
import {
  setupRequest,
  params,
  linkRequestToServiceStep,
} from './requests-test-setup';
import CustomerServiceFlowStepDocument from '../../../../../../../database/models/customer-service-flow-step-document.model';
import { AuditService } from '../../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../../audit/services/security-alert.service';
import { PortalDocumentRequestRejectedEmailUseCase } from '../../../../../../email/emails/portalDocumentRequestRejected.useCase';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerDocumentRequest from '../../../../../../../database/models/customer-document-request.model';
import AuditLog from '../../../../../../../database/models/audit-log.model';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import { CancelDocumentRequestUseCase } from './cancel-document-request.useCase';

describe('CancelDocumentRequestUseCase', () => {
  let module: TestingModule;
  let useCase: CancelDocumentRequestUseCase;
  let emailSpy: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        CancelDocumentRequestUseCase,
        GetCurrentMemberUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    useCase = module.get(CancelDocumentRequestUseCase);
  });
  beforeEach(() => {
    process.env.PORTAL_BASE_DOMAIN = 'portal.test';
    emailSpy = jest
      .spyOn(module.get(PortalDocumentRequestRejectedEmailUseCase), 'execute')
      .mockResolvedValue();
  });
  afterEach(() => emailSpy.mockRestore());
  afterAll(async () => {
    await module.close();
  });

  it('moves pending to cancelled and audits with the request id', async () => {
    const s = await setupRequest('pending' as any);
    const res = await useCase.execute(params(s));
    expect(res.status).toBe('cancelled');
    const row = await CustomerDocumentRequest.findByPk(s.request.id);
    expect(row?.status).toBe('cancelled');
    const log = await AuditLog.findOne({
      where: { organizationId: s.organization.id, resourceId: s.customer.id },
    });
    expect(JSON.stringify(log?.metadata)).toContain(s.request.id);
  });

  it('answers 409 from submitted', async () => {
    const s = await setupRequest('submitted' as any);
    await expect(useCase.execute(params(s))).rejects.toMatchObject({
      status: 409,
      code: 'errors.portal.requests.notAwaitingAction',
    });
  });

  it("404s for another client's or another org's request", async () => {
    const s = await setupRequest('pending' as any);
    const t = await setupRequest('pending' as any);
    await expect(
      useCase.execute(params(s, { requestId: t.request.id })),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.portal.requests.requestNotFound',
    });
    await expect(
      useCase.execute(params(s, { customerId: t.customer.id })),
    ).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      useCase.execute(params(s, { organizationId: t.organization.id })),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('keeps the uploaded files visible and sends no email', async () => {
    const s = await setupRequest('pending' as any);
    await useCase.execute(params(s));
    const link = await CustomerDocument.findOne({
      where: { documentId: s.file.document.id },
    });
    expect(link?.visibleInPortal).toBe(true);
    expect(emailSpy).not.toHaveBeenCalled();
  });

  it('a pending request with files from a rejected submission: the serviço step no longer counts them', async () => {
    const s = await setupRequest('pending');
    const { link, otherLink } = await linkRequestToServiceStep(s);

    await useCase.execute(params(s));

    expect(await CustomerServiceFlowStepDocument.findByPk(link.id)).toBeNull();
    // Another expected document of the same step is untouched
    expect(
      await CustomerServiceFlowStepDocument.findByPk(otherLink.id),
    ).not.toBeNull();
  });
});
