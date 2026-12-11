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
import { RejectDocumentRequestUseCase } from './reject-document-request.useCase';

describe('RejectDocumentRequestUseCase', () => {
  let module: TestingModule;
  let useCase: RejectDocumentRequestUseCase;
  let emailSpy: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        RejectDocumentRequestUseCase,
        GetCurrentMemberUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    useCase = module.get(RejectDocumentRequestUseCase);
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

  it('moves submitted to pending and audits with the request id', async () => {
    const s = await setupRequest('submitted' as any);
    const res = await useCase.execute({ ...params(s), reason: 'Ilegível' });
    expect(res.status).toBe('pending');
    const row = await CustomerDocumentRequest.findByPk(s.request.id);
    expect(row?.status).toBe('pending');
    const log = await AuditLog.findOne({
      where: { organizationId: s.organization.id, resourceId: s.customer.id },
    });
    expect(JSON.stringify(log?.metadata)).toContain(s.request.id);
  });

  it('answers 409 from accepted', async () => {
    const s = await setupRequest('accepted' as any);
    await expect(
      useCase.execute({ ...params(s), reason: 'Ilegível' }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.portal.requests.notAwaitingAction',
    });
  });

  it("404s for another client's or another org's request", async () => {
    const s = await setupRequest('submitted' as any);
    const t = await setupRequest('submitted' as any);
    await expect(
      useCase.execute(
        params(s, { ...{ requestId: t.request.id }, reason: 'Ilegível' }),
      ),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.portal.requests.requestNotFound',
    });
    await expect(
      useCase.execute(
        params(s, { ...{ customerId: t.customer.id }, reason: 'Ilegível' }),
      ),
    ).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      useCase.execute(
        params(s, {
          ...{ organizationId: t.organization.id },
          reason: 'Ilegível',
        }),
      ),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('stores the reason, hides the files, reviews and emails the client', async () => {
    const s = await setupRequest('submitted');
    await useCase.execute({ ...params(s), reason: 'Ilegível' });
    const row = await CustomerDocumentRequest.findByPk(s.request.id);
    expect(row).toMatchObject({
      rejectionReason: 'Ilegível',
      reviewedByMemberId: s.member.id,
    });
    expect(row?.reviewedAt).toBeTruthy();
    const link = await CustomerDocument.findOne({
      where: { documentId: s.file.document.id },
    });
    expect(link?.visibleInPortal).toBe(false);
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: `${s.organization.name}: envie o documento novamente`,
        data: expect.objectContaining({
          reason: 'Ilegível',
          portalLink: expect.stringContaining('/solicitacoes'),
        }),
      }),
    );
  });

  it('does not fail when the email fails', async () => {
    emailSpy.mockRejectedValue(new Error('smtp'));
    const s = await setupRequest('submitted');
    await expect(
      useCase.execute(params(s, { reason: 'x' })),
    ).resolves.toBeDefined();
  });

  it("no longer counts the rejected file as the serviço step's expected document", async () => {
    const s = await setupRequest('submitted');
    const { link, otherLink } = await linkRequestToServiceStep(s);

    await useCase.execute({ ...params(s), reason: 'Ilegível' });

    expect(await CustomerServiceFlowStepDocument.findByPk(link.id)).toBeNull();
    // Another expected document of the same step is untouched
    expect(
      await CustomerServiceFlowStepDocument.findByPk(otherLink.id),
    ).not.toBeNull();
  });

  it('emails in the customer language', async () => {
    const s = await setupRequest('submitted');
    await s.customer.update({ language: 'en' });
    await useCase.execute({ ...params(s), reason: 'Ilegível' });
    expect(emailSpy.mock.calls[0][0]).toMatchObject({
      locale: 'en',
      subject: `${s.organization.name}: please upload the document again`,
    });
  });
});
