import { S3Client } from '@aws-sdk/client-s3';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createCustomer } from '../../../../tests/factories/customer.factory';
import { createCustomerDocumentRequest } from '../../../../tests/factories/customerDocumentRequest.factory';
import { setupPortalRequest } from '../../../../tests/helpers/portal-requests';
import { CustomerDocumentRequestStatus } from '../../../database/models/customer-document-request.model';
import { CreatePortalUploadUrlUseCase } from './create-portal-upload-url.useCase';

describe('CreatePortalUploadUrlUseCase', () => {
  let module: TestingModule;
  let useCase: CreatePortalUploadUrlUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CreatePortalUploadUrlUseCase],
    })
      // Presigning is local (no network): a real client signs real URLs
      .overrideProvider('S3_PRESIGN_CLIENT')
      .useValue(
        new S3Client({
          region: 'us-east-1',
          endpoint: 'http://127.0.0.1:9000',
          forcePathStyle: true,
          credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
        }),
      )
      .compile();
    useCase = module.get(CreatePortalUploadUrlUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const file = {
    filename: 'Contrato.pdf',
    mimeType: 'application/pdf',
    size: 2048,
  };

  it('signs a 15-minute PUT for a server-generated key, with type and size signed', async () => {
    const s = await setupPortalRequest();

    const res = await useCase.execute({
      session: s.session,
      requestId: s.request.id,
      ...file,
    });

    expect(res.key).toMatch(
      new RegExp(
        `^portal-uploads/${s.organization.id}/${s.request.id}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.pdf$`,
      ),
    );
    // The browser sends the tag with the PUT: objects stay "pending" (and
    // expire) until a submit commits them
    expect(res.headers).toEqual({
      'Content-Type': 'application/pdf',
      'x-amz-tagging': 'portal-upload=pending',
    });
    expect(res.expiresIn).toBe(900);
    const url = new URL(res.url);
    expect(url.pathname).toBe(`/${process.env.AWS_S3_BUCKET_NAME}/${res.key}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('900');
    expect(url.searchParams.get('X-Amz-SignedHeaders')?.split(';')).toEqual(
      expect.arrayContaining([
        'content-length',
        'content-type',
        'host',
        'x-amz-tagging',
      ]),
    );
    // Signed as a header the browser must send, not hoisted into the query
    expect(url.searchParams.has('x-amz-tagging')).toBe(false);
    expect(url.searchParams.has('X-Amz-Tagging')).toBe(false);
  });

  it('a hostile file name never reaches the key; the extension comes from the type', async () => {
    const s = await setupPortalRequest();
    const res = await useCase.execute({
      session: s.session,
      requestId: s.request.id,
      filename: '../../outra-org/x.exe',
      mimeType: 'image/png',
      size: 10,
    });
    expect(res.key).toMatch(/^portal-uploads\/[^.]+\.png$/);
  });

  it("another client's request (same organization) is a 404", async () => {
    const s = await setupPortalRequest();
    const sibling = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    const other = await createCustomerDocumentRequest({
      organizationId: s.organization.id,
      customerId: sibling.id,
    });

    await expect(
      useCase.execute({ session: s.session, requestId: other.id, ...file }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.portal.requests.requestNotFound',
    });
  });

  it("another organization's request is a 404", async () => {
    const s = await setupPortalRequest();
    const b = await setupPortalRequest();
    await expect(
      useCase.execute({ session: s.session, requestId: b.request.id, ...file }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.portal.requests.requestNotFound',
    });
  });

  it('a cancelled request is a 404 (the client no longer sees it)', async () => {
    const s = await setupPortalRequest({
      status: CustomerDocumentRequestStatus.CANCELLED,
    });
    await expect(
      useCase.execute({ session: s.session, requestId: s.request.id, ...file }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.portal.requests.requestNotFound',
    });
  });

  it.each([
    CustomerDocumentRequestStatus.SUBMITTED,
    CustomerDocumentRequestStatus.ACCEPTED,
  ])('a %s request is a 409', async (status) => {
    const s = await setupPortalRequest({ status });
    await expect(
      useCase.execute({ session: s.session, requestId: s.request.id, ...file }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.portal.requests.notAwaitingAction',
    });
  });

  it.each(['application/x-msdownload', 'text/html', 'image/svg+xml', ''])(
    'refuses the type "%s"',
    async (mimeType) => {
      const s = await setupPortalRequest();
      await expect(
        useCase.execute({
          session: s.session,
          requestId: s.request.id,
          ...file,
          mimeType,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.fileTypeNotAccepted',
      });
    },
  );

  it('refuses a file over 50 MB, saying its size', async () => {
    const s = await setupPortalRequest();
    await expect(
      useCase.execute({
        session: s.session,
        requestId: s.request.id,
        ...file,
        size: 60 * 1024 * 1024,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.portal.requests.uploadTooLarge',
      params: { mb: 60, maxMb: 50 },
    });
    await expect(
      useCase.execute({
        session: s.session,
        requestId: s.request.id,
        ...file,
        size: 52_428_800,
      }),
    ).resolves.toMatchObject({ expiresIn: 900 });
  });
});
