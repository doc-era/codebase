import { INestApplication, ValidationPipe } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import * as crypto from 'crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { createExternalSigner } from '../../../../tests/helpers/signature-request';
import {
  setupPortalOrg,
  VALID_CNPJ,
  VALID_CPF,
} from '../../../../tests/helpers/portal';
import { createDocument } from '../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../tests/factories/documentVersion.factory';
import { createSignatureRequest } from '../../../../tests/factories/signature-request.factory';
import { createClientSigner } from '../../../../tests/helpers/portal-signer';
import { createStorageFile } from '../../../../tests/factories/storageFile.factory';
import CustomerAccount from '../../../database/models/customer-account.model';
import Customer from '../../../database/models/customer.model';
import {
  SignatureRequest,
  SignatureRequestStatus,
  SignatureFlowType,
} from '../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import {
  Signature,
  SignatureAuthMethod,
} from '../../../database/models/signature.model';
import SignatureImage from '../../../database/models/signature-image.model';
import BiometricVerification, {
  BiometricVerificationAttributes,
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';
import AuditLog from '../../../database/models/audit-log.model';
import { signPortalAccessToken } from '../../../shared/auth/jwt-config';
import { EmailModule } from '../../email/email.module';
import { AllExceptionsFilter } from '../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { PortalModule } from '../portal.module';

jest.setTimeout(60_000);

/** Another valid CPF (check digits), different from VALID_CPF. */
const OTHER_CPF = '11144477735';
const REPRESENTATIVE_CPF = '39053344705';
const UA = 'jest-portal-signing/1.0';

describe('Portal signing (biometric, signature image, sign)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [PortalModule, MockEmailModule],
    })
      .overrideModule(EmailModule)
      .useModule(MockEmailModule)
      // PortalModule brings the real StorageModule; keep signature-image
      // uploads off the network (CI has no MinIO).
      .overrideProvider('S3_CLIENT')
      .useValue({ send: jest.fn().mockResolvedValue({}) })
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(
      new AllExceptionsFilter(
        { log: jest.fn() } as any,
        { memberId: jest.fn() } as any,
        module.get(I18nService),
      ),
    );
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  async function clientOf(
    c: Awaited<ReturnType<typeof createClientSigner>>,
    organizationId: string,
  ) {
    const account = await CustomerAccount.findOne({
      where: { customerId: c.customer.id },
    });
    const cookie = `de_portal_at=${signPortalAccessToken({
      sub: account!.id,
      org: organizationId,
      cust: c.customer.id,
    })}`;
    const with_ = (t: request.Test) =>
      t
        .set('X-Portal-Slug', c.slug)
        .set('Cookie', cookie)
        .set('User-Agent', UA);
    const get = (path: string) => with_(request(app.getHttpServer()).get(path));
    const post = (path: string, body: object = {}) =>
      with_(request(app.getHttpServer()).post(path)).send(body);
    const multipart = (path: string) =>
      with_(request(app.getHttpServer()).post(path));
    return { account: account!, get, post, multipart };
  }

  async function createRequest({
    request: data = {},
    organizationId,
  }: {
    request?: Partial<SignatureRequest['dataValues']>;
    organizationId?: string;
  } = {}) {
    const o = await setupPortalOrg();
    const orgId = organizationId ?? o.organization.id;
    const storageFile = await createStorageFile({
      data: { originalFilename: 'test.pdf' },
    });
    const document = await createDocument({
      data: {
        organizationId: orgId,
        name: 'Contrato',
        createdByUserId: o.user.id,
      },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        versionNumber: 1,
        storageFileId: storageFile.id,
        uploadedByUserId: o.user.id,
      },
    });
    return createSignatureRequest({
      data: {
        organizationId: orgId,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: o.user.id,
        ...data,
      },
    });
  }

  /** A CPF client (document stored formatted) with a portal session. */
  async function scenario(
    data: Partial<SignatureRequest['dataValues']> = {},
    document: string | null = '529.982.247-25',
  ) {
    const req = await createRequest({ request: data });
    const c = await createClientSigner(req);
    await Customer.update(
      { document, name: 'Ana Cliente' },
      { where: { id: c.customer.id } },
    );
    const client = await clientOf(c, req.organizationId);
    return { req, c, client };
  }

  const verification = (data: Partial<BiometricVerificationAttributes>) =>
    BiometricVerification.create({
      token: crypto.randomBytes(32).toString('hex'),
      verificationStatus: BiometricVerificationStatus.COMPLETED,
      isMatch: true,
      expiresAt: new Date(Date.now() + 3600_000),
      usedAt: new Date(),
      notificationSent: false,
      ...data,
    } as any);

  const setCreatedAt = (v: BiometricVerification, at: Date) =>
    BiometricVerification.sequelize!.query(
      'UPDATE biometric_verifications SET created_at = :at WHERE id = :id',
      { replacements: { at, id: v.id } },
    );

  /** Gives the signer an attached, consumed biometric match (as the GET does). */
  async function attachMatch(signer: SignatureRequestSigner) {
    const v = await verification({
      signatureRequestSignerId: signer.id,
      consumedAt: new Date(),
    });
    await signer.update({ biometricVerificationId: v.id });
    return v;
  }

  const base = (id: string) => `/portal/signatures/${id}`;

  it.each([
    ['POST', 'biometric'],
    ['GET', 'biometric'],
    ['POST', 'signature-image'],
    ['POST', 'sign'],
  ])('%s …/%s requires a portal session', async (method, suffix) => {
    const { c } = await scenario();
    const r = request(app.getHttpServer());
    const path = `${base(c.signer.id)}/${suffix}`;
    const res = await (method === 'GET' ? r.get(path) : r.post(path))
      .set('X-Portal-Slug', c.slug)
      .send({});
    expect(res.status).toBe(401);
  });

  it('404 "Assinatura não encontrada" on every signing route for another client, another org and an untied signer', async () => {
    const mine = await scenario();
    const sibling = await createClientSigner(mine.req);
    const other = await scenario();
    const untied = await createExternalSigner(mine.req);

    for (const signer of [sibling.signer, other.c.signer, untied]) {
      // A completed match bound to that signer must stay untouched
      const v = await verification({ signatureRequestSignerId: signer.id });
      const id = signer.id;
      for (const res of [
        await mine.client.post(`${base(id)}/biometric`),
        await mine.client.get(`${base(id)}/biometric`),
        await mine.client
          .multipart(`${base(id)}/signature-image`)
          .field('type', 'text')
          .field('textData', JSON.stringify({ name: 'X', font: 'Arial' })),
        await mine.client.post(`${base(id)}/sign`, { cpf: VALID_CPF }),
      ]) {
        expect(res.status).toBe(404);
        expect(res.body.code).toBe(
          'errors.portal.signatures.signatureNotFound',
        );
      }
      const after = await SignatureRequestSigner.findByPk(id);
      expect(after!.status).toBe(SignerStatus.PENDING);
      expect(after!.biometricVerificationId).toBeNull();
      expect((await v.reload()).consumedAt).toBeNull();
      expect(
        await BiometricVerification.count({
          where: { signatureRequestSignerId: id },
        }),
      ).toBe(1);
      expect(await SignatureImage.count({ where: { signerId: id } })).toBe(0);
      expect(await Signature.count({ where: { signerId: id } })).toBe(0);
    }
  });

  describe('POST /biometric', () => {
    it('starts a verification bound to the signer and returns { token, url, qrCodeDataUrl }', async () => {
      const { req, c, client } = await scenario();

      const res = await client.post(`${base(c.signer.id)}/biometric`);

      expect(res.status).toBe(201);
      expect(Object.keys(res.body).sort()).toEqual([
        'qrCodeDataUrl',
        'token',
        'url',
      ]);
      expect(res.body.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(res.body.token).toMatch(/^[0-9a-f]{64}$/);
      expect(res.body.url).toBe(
        `${process.env.FRONTEND_URL}/biometric-verification/${res.body.token}`,
      );
      const v = await BiometricVerification.findOne({
        where: { token: res.body.token },
      });
      expect(v).toMatchObject({
        signatureRequestSignerId: c.signer.id,
        organizationMemberId: null,
        consumedAt: null,
        verificationStatus: BiometricVerificationStatus.PENDING,
      });
      const ttl = v!.expiresAt.getTime() - Date.now();
      expect(ttl).toBeGreaterThan(24 * 3600_000 - 60_000);
      expect(ttl).toBeLessThanOrEqual(24 * 3600_000);
      expect(
        await AuditLog.findOne({
          where: { resourceId: v!.id, action: 'create' },
        }),
      ).toMatchObject({
        organizationId: req.organizationId,
        customerAccountId: client.account.id,
        resourceType: 'biometric_verification',
      });
    });

    it('refuses a signer that already signed', async () => {
      const { c, client } = await scenario();
      await c.signer.update({
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
      });

      const res = await client.post(`${base(c.signer.id)}/biometric`);

      expect(res.status).toBe(400);
      expect(
        await BiometricVerification.count({
          where: { signatureRequestSignerId: c.signer.id },
        }),
      ).toBe(0);
    });
  });

  describe('GET /biometric', () => {
    it('none → { status: none, attached: false }', async () => {
      const { c, client } = await scenario();
      const res = await client.get(`${base(c.signer.id)}/biometric`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'none', attached: false });
    });

    it('pending, then expired once past expiresAt', async () => {
      const { c, client } = await scenario();
      const v = await verification({
        signatureRequestSignerId: c.signer.id,
        verificationStatus: BiometricVerificationStatus.PENDING,
        isMatch: null,
        usedAt: null,
      });
      expect((await client.get(`${base(c.signer.id)}/biometric`)).body).toEqual(
        { status: 'pending', attached: false },
      );
      await v.update({ expiresAt: new Date(Date.now() - 1000) });
      expect((await client.get(`${base(c.signer.id)}/biometric`)).body).toEqual(
        { status: 'expired', attached: false },
      );
    });

    it('attaches the latest completed match once: consumes it and sets the signer', async () => {
      const { c, client } = await scenario();
      const older = await verification({
        signatureRequestSignerId: c.signer.id,
        verificationStatus: BiometricVerificationStatus.FAILED,
        isMatch: false,
      });
      const v = await verification({ signatureRequestSignerId: c.signer.id });
      // Explicit, distinct creation times: "latest" does not rely on insert order
      await setCreatedAt(older, new Date(Date.now() - 120_000));
      await setCreatedAt(v, new Date(Date.now() - 60_000));

      const res = await client.get(`${base(c.signer.id)}/biometric`);

      expect(res.body).toEqual({ status: 'completed', attached: true });
      expect((await v.reload()).consumedAt).not.toBeNull();
      expect((await c.signer.reload()).biometricVerificationId).toBe(v.id);
      const log = await AuditLog.findOne({
        where: {
          resourceId: c.signer.signatureRequestId,
          action: 'verify_identity',
        },
      });
      expect(log).toMatchObject({ customerAccountId: client.account.id });

      // Asking again keeps the same attachment
      const again = await client.get(`${base(c.signer.id)}/biometric`);
      expect(again.body).toEqual({ status: 'completed', attached: true });
      expect((await c.signer.reload()).biometricVerificationId).toBe(v.id);
    });

    it('a failed or non-matching verification is reported as failed and not attached', async () => {
      const { c, client } = await scenario();
      await verification({
        signatureRequestSignerId: c.signer.id,
        isMatch: false,
      });
      let res = await client.get(`${base(c.signer.id)}/biometric`);
      expect(res.body).toEqual({ status: 'failed', attached: false });

      await verification({
        signatureRequestSignerId: c.signer.id,
        verificationStatus: BiometricVerificationStatus.FAILED,
        isMatch: null,
      });
      res = await client.get(`${base(c.signer.id)}/biometric`);
      expect(res.body).toEqual({ status: 'failed', attached: false });
      expect((await c.signer.reload()).biometricVerificationId).toBeNull();
    });

    it('a match bound to another signer (portal or token flow) is never attached', async () => {
      const { req, c, client } = await scenario();
      const tokenSigner = await createExternalSigner(req);
      const foreign = await verification({
        signatureRequestSignerId: tokenSigner.id,
      });
      const memberOnly = await verification({
        signatureRequestSignerId: null,
      });

      const res = await client.get(`${base(c.signer.id)}/biometric`);

      expect(res.body).toEqual({ status: 'none', attached: false });
      expect((await c.signer.reload()).biometricVerificationId).toBeNull();
      expect((await foreign.reload()).consumedAt).toBeNull();
      expect((await memberOnly.reload()).consumedAt).toBeNull();
    });

    it('an already consumed match of this signer is not attached again', async () => {
      const { c, client } = await scenario();
      await verification({
        signatureRequestSignerId: c.signer.id,
        consumedAt: new Date(),
      });

      const res = await client.get(`${base(c.signer.id)}/biometric`);

      expect(res.body.attached).toBe(false);
      expect((await c.signer.reload()).biometricVerificationId).toBeNull();
    });
  });

  describe('POST /signature-image', () => {
    it('creates an image owned by the signer, usable to sign', async () => {
      const { c, client } = await scenario();

      const res = await client
        .multipart(`${base(c.signer.id)}/signature-image`)
        .field('type', 'text')
        .field('textData', JSON.stringify({ name: 'Ana', font: 'Arial' }));

      expect(res.status).toBe(201);
      expect(Object.keys(res.body)).toEqual(['id']);
      const image = await SignatureImage.findByPk(res.body.id);
      expect(image!.signerId).toBe(c.signer.id);

      await attachMatch(c.signer);
      const sign = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CPF,
        signatureImageId: res.body.id,
      });
      expect(sign.status).toBe(200);
      expect((await c.signer.reload()).signatureImageId).toBe(res.body.id);
    });

    it('applies the external validation (textData required for text)', async () => {
      const { c, client } = await scenario();
      const res = await client
        .multipart(`${base(c.signer.id)}/signature-image`)
        .field('type', 'text');
      expect(res.status).toBe(400);
      // No AllExceptionsFilter in this app: the body carries the pt-BR text.
      expect(res.body.message).toBe(
        'Os dados do texto são obrigatórios para o tipo texto',
      );

      const upload = await client
        .multipart(`${base(c.signer.id)}/signature-image`)
        .field('type', 'upload');
      expect(upload.status).toBe(400);
      expect(upload.body.message).toBe(
        'O arquivo de imagem é obrigatório para o tipo upload',
      );
    });

    it('refuses a signer that already signed', async () => {
      const { c, client } = await scenario();
      await c.signer.update({
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
      });
      const res = await client
        .multipart(`${base(c.signer.id)}/signature-image`)
        .field('type', 'text')
        .field('textData', JSON.stringify({ name: 'Ana', font: 'Arial' }));
      expect(res.status).toBe(400);
      expect(
        await SignatureImage.count({ where: { signerId: c.signer.id } }),
      ).toBe(0);
    });
  });

  describe('POST /sign', () => {
    it('CPF client: signs with the portal session evidence and completes the request', async () => {
      const { req, c, client } = await scenario();
      // Through the real attach (GET), not a shortcut
      const v = await verification({ signatureRequestSignerId: c.signer.id });
      await client.get(`${base(c.signer.id)}/biometric`);

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: '529.982.247-25',
      });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'signed', requestCompleted: true });
      const signature = await Signature.findOne({
        where: { signerId: c.signer.id },
      });
      expect(signature).toMatchObject({
        signatureRequestId: req.id,
        authenticationMethod: SignatureAuthMethod.PORTAL_SESSION,
        metadata: {
          accountId: client.account.id,
          customerId: c.customer.id,
          // The account that signed, whatever email the firm typed for the signer
          accountEmail: client.account.email,
          accountName: 'Ana Cliente',
        },
        additionalValidation: { cpf: VALID_CPF },
        userAgent: UA,
      });
      expect(signature!.ipAddress).toBeTruthy();
      expect(signature!.createdAt).toBeInstanceOf(Date);
      const signer = await c.signer.reload();
      expect(signer.status).toBe(SignerStatus.SIGNED);
      expect(signer.signedAt).toBeInstanceOf(Date);
      expect(signer.biometricVerificationId).toBe(v.id);
      expect((await req.reload()).status).toBe(
        SignatureRequestStatus.COMPLETED,
      );
      expect(
        await AuditLog.findOne({
          where: { resourceId: req.id, action: 'sign' },
        }),
      ).toMatchObject({
        organizationId: req.organizationId,
        customerAccountId: client.account.id,
      });
    });

    it('requestCompleted is false while another signer is pending', async () => {
      const { req, c, client } = await scenario();
      await createExternalSigner(req);
      await attachMatch(c.signer);

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CPF,
      });

      expect(res.body).toEqual({ status: 'signed', requestCompleted: false });
      expect((await req.reload()).status).toBe(
        SignatureRequestStatus.IN_PROGRESS,
      );
    });

    it('400 without an attached biometric match', async () => {
      const { c, client } = await scenario();
      // A completed match that was never attached does not count
      await verification({ signatureRequestSignerId: c.signer.id });

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CPF,
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe(
        'Validação biométrica obrigatória. Por favor, valide sua identidade antes de assinar.',
      );
      expect(await Signature.count({ where: { signerId: c.signer.id } })).toBe(
        0,
      );
    });

    it('400 "O CPF informado não confere com o cadastro" for a CPF that is not the client\'s', async () => {
      const { c, client } = await scenario();
      await attachMatch(c.signer);

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: OTHER_CPF,
      });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('errors.portal.signatures.cpfMismatch');
      expect((await c.signer.reload()).status).toBe(SignerStatus.PENDING);
      expect(await Signature.count({ where: { signerId: c.signer.id } })).toBe(
        0,
      );
    });

    it.each([
      ['no document', null],
      ['an empty document', ''],
    ])(
      '400 "Seu cadastro não tem CPF…" for a client with %s on file',
      async (_name, document) => {
        const { c, client } = await scenario({}, document);
        await attachMatch(c.signer);
        const res = await client.post(`${base(c.signer.id)}/sign`, {
          cpf: VALID_CPF,
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('errors.portal.signatures.noCpfOnFile');
        expect((await c.signer.reload()).status).toBe(SignerStatus.PENDING);
      },
    );

    it('400 "Seu cadastro não tem CPF…" for a company client without a representative CPF', async () => {
      const { c, client } = await scenario({}, '11.222.333/0001-81');
      await client.account.update({
        representativeName: 'Rita Representante',
        representativeCpf: null,
      });
      await attachMatch(c.signer);
      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: REPRESENTATIVE_CPF,
      });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('errors.portal.signatures.noCpfOnFile');
    });

    it('CNPJ client: the representative CPF signs "em nome de" the company', async () => {
      const { c, client } = await scenario({}, '11.222.333/0001-81');
      await Customer.update(
        { name: 'Empresa Exemplo Ltda' },
        { where: { id: c.customer.id } },
      );
      await client.account.update({
        representativeName: 'Rita Representante',
        representativeCpf: REPRESENTATIVE_CPF,
      });
      await attachMatch(c.signer);

      // The company's own digits are not a CPF and do not match
      const wrong = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CNPJ,
      });
      expect(wrong.status).toBe(400);
      const other = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CPF,
      });
      expect(other.status).toBe(400);
      expect(other.body.code).toBe('errors.portal.signatures.cpfMismatch');

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: '390.533.447-05',
      });

      expect(res.status).toBe(200);
      const signature = await Signature.findOne({
        where: { signerId: c.signer.id },
      });
      expect(signature!.additionalValidation).toEqual({
        cpf: REPRESENTATIVE_CPF,
        onBehalfOf: 'Empresa Exemplo Ltda',
        representativeName: 'Rita Representante',
      });
      expect(signature!.metadata).toMatchObject({
        accountEmail: client.account.email,
        accountName: 'Rita Representante',
      });
    });

    it('CNPJ client without a representative name: evidence has onBehalfOf only', async () => {
      const { c, client } = await scenario({}, '11.222.333/0001-81');
      await Customer.update(
        { name: 'Empresa Exemplo Ltda' },
        { where: { id: c.customer.id } },
      );
      await client.account.update({
        representativeName: null,
        representativeCpf: REPRESENTATIVE_CPF,
      });
      await attachMatch(c.signer);

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: REPRESENTATIVE_CPF,
      });

      expect(res.status).toBe(200);
      const signature = await Signature.findOne({
        where: { signerId: c.signer.id },
      });
      expect(signature!.additionalValidation).toEqual({
        cpf: REPRESENTATIVE_CPF,
        onBehalfOf: 'Empresa Exemplo Ltda',
      });
      expect(signature!.metadata).toMatchObject({
        accountName: 'Empresa Exemplo Ltda',
      });
    });

    it('out of turn in a sequential flow → 400 "Ainda não é a sua vez de assinar"', async () => {
      const { req, c, client } = await scenario({
        flowType: SignatureFlowType.SEQUENTIAL,
      });
      await c.signer.update({ order: 2 });
      await createExternalSigner(req, { order: 1 });
      await attachMatch(c.signer);

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CPF,
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Ainda não é a sua vez de assinar');
      expect(await Signature.count({ where: { signerId: c.signer.id } })).toBe(
        0,
      );
    });

    it('expired request → 400 "Esta solicitação de assinatura expirou"', async () => {
      const { c, client } = await scenario({
        expiresAt: new Date(Date.now() - 60_000),
      });
      await attachMatch(c.signer);

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CPF,
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Esta solicitação de assinatura expirou');
    });

    it('already signed → 400 "Documento já foi assinado"', async () => {
      const { req, c, client } = await scenario();
      await createExternalSigner(req); // keeps the request open
      await attachMatch(c.signer);
      await client.post(`${base(c.signer.id)}/sign`, { cpf: VALID_CPF });

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CPF,
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Documento já foi assinado');
      expect(await Signature.count({ where: { signerId: c.signer.id } })).toBe(
        1,
      );
    });

    it("refuses another signer's signature image", async () => {
      const { req, c, client } = await scenario();
      const otherSigner = await createExternalSigner(req);
      const storage = await createStorageFile({ data: {} });
      const foreignImage = await SignatureImage.create({
        storageFileId: storage.id,
        type: 'text',
        metadata: {},
        signerId: otherSigner.id,
      } as any);
      await attachMatch(c.signer);

      const res = await client.post(`${base(c.signer.id)}/sign`, {
        cpf: VALID_CPF,
        signatureImageId: foreignImage.id,
      });

      expect(res.status).toBe(404);
      expect(res.body.message).toBe('Imagem de assinatura não encontrada');
    });

    it('validates the body', async () => {
      const { c, client } = await scenario();
      expect((await client.post(`${base(c.signer.id)}/sign`, {})).status).toBe(
        400,
      );
      expect(
        (
          await client.post(`${base(c.signer.id)}/sign`, {
            cpf: VALID_CPF,
            signatureImageId: 'nope',
          })
        ).status,
      ).toBe(400);
    });
  });
});
