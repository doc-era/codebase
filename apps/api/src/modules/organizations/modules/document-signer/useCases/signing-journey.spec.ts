import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { HttpService } from '@nestjs/axios';
import { TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import {
  createPdf,
  createSigner,
  extractPageTexts,
  stubHttp,
  verifyPdfSignatures,
} from '../../../../../../tests/fixtures/signing';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { OrganizationAttributes } from '../../../../../database/models/organization.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  SignatureFlowType,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { SignatureAuthMethod } from '../../../../../database/models/signature.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignedDocumentVersion } from '../../../../../database/models/signed-document-version.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import { CertificateValidationService } from '../../../../users/modules/certificates/services/certificate-validation.service';
import { GetDecryptedCertificateUseCase } from '../../../../users/modules/certificates/useCases/get-decrypted-certificate.useCase';
import { UploadCertificateUseCase } from '../../../../users/modules/certificates/useCases/upload-certificate.useCase';
import { ReportDocumentSignedToStripeUseCase } from '../../stripe/useCases/reportDocumentSignedToStripe.useCase';
import { DocumentSignedPublisher } from '../events/documentSigned.publisher';
import { SignatureRequestCompletedPublisher } from '../events/signatureRequestCompleted.publisher';
import { SignatureRequestCreatedPublisher } from '../events/signatureRequestCreated.publisher';
import { SignedDocumentGeneratedPublisher } from '../events/signedDocumentGenerated.publisher';
import { CertificateChainExtractorService } from '../services/certificate-chain-extractor.service';
import { CertificateRevocationCheckerService } from '../services/certificate-revocation-checker.service';
import { CrlCacheService } from '../services/crl-cache.service';
import { CrlValidatorService } from '../services/crl-validator.service';
import { EmailPasswordSignatureProvider } from '../services/email-password-signature-provider.service';
import { OcspValidatorService } from '../services/ocsp-validator.service';
import { PadesLtvService } from '../services/pades-ltv.service';
import { PdfDigitalSignatureService } from '../services/pdf-digital-signature.service';
import { PdfSignatureExtractorService } from '../services/pdf-signature-extractor.service';
import { PdfSignatureRendererService } from '../services/pdf-signature-renderer.service';
import { AuthenticateAndSignUseCase } from './authenticate-and-sign.useCase';
import { CreateSignatureRequestUseCase } from './create-signature-request.useCase';
import { DecryptProtectedPdfUseCase } from './decrypt-protected-pdf.useCase';
import { GenerateSignedDocumentUseCase } from './generate-signed-document.useCase';
import { GetMemberSignatureImageUseCase } from './signature-images/get-member-signature-image.useCase';
import { ValidateSignedDocumentUseCase } from './validate-signed-document.useCase';

/**
 * End-to-end signing journey at the use-case level: create a request, sign
 * it, generate the signed document and validate it. Every signing service is
 * real (renderer, P12 signer, revocation checker, chain extractor, PAdES-LTV);
 * only S3 (in-memory), RabbitMQ, Stripe and HTTP are replaced.
 */
describe('Signing journey (create → sign → generate → validate)', () => {
  let module: TestingModule;
  const objects = new Map<string, Buffer>();
  const platform = createSigner({ commonName: 'DOC ERA PLATAFORMA TESTE' });
  const reportToStripe = { execute: jest.fn() };
  const http = stubHttp(); // any HTTP call fails the step that makes it

  const ENV = {
    PDF_SIGNATURE_CERTIFICATE_BASE64: platform.p12.toString('base64'),
    PDF_SIGNATURE_CERTIFICATE_PASSWORD: platform.password,
    PLATFORM_NAME: 'Doc Era',
    ENABLE_PADES_LTV: 'true',
    ENABLE_REVOCATION_CHECK: 'false',
    DOWNLOAD_ROOT_CERTIFICATES: 'false',
    // .env.test's key is not hex; certificate upload encrypts the P12.
    ENCRYPTION_KEY: 'ab'.repeat(32),
  };
  const previousEnv: Record<string, string | undefined> = {};

  const fakeS3 = {
    send: jest.fn(async (command: unknown) => {
      if (command instanceof PutObjectCommand) {
        objects.set(
          command.input.Key!,
          Buffer.from(command.input.Body as Buffer),
        );
        return {};
      }
      if (command instanceof GetObjectCommand) {
        const body = objects.get(command.input.Key!);
        if (!body) throw new Error(`NoSuchKey: ${command.input.Key}`);
        return { Body: Readable.from([body]) };
      }
      throw new Error(`Unexpected S3 command ${String(command)}`);
    }),
  };

  beforeAll(async () => {
    for (const [key, value] of Object.entries(ENV)) {
      previousEnv[key] = process.env[key];
      process.env[key] = value;
    }

    module = await createTestModuleBuilder({
      providers: [
        CreateSignatureRequestUseCase,
        SignatureRequestCreatedPublisher,
        DecryptProtectedPdfUseCase,
        AuthenticateAndSignUseCase,
        DocumentSignedPublisher,
        SignatureRequestCompletedPublisher,
        UploadCertificateUseCase,
        CertificateValidationService,
        GetDecryptedCertificateUseCase,
        GenerateSignedDocumentUseCase,
        GetMemberSignatureImageUseCase,
        SignedDocumentGeneratedPublisher,
        GetFileUseCase,
        SaveFileRecordUseCase,
        PdfSignatureRendererService,
        EmailPasswordSignatureProvider,
        PdfDigitalSignatureService,
        CertificateRevocationCheckerService,
        OcspValidatorService,
        CrlValidatorService,
        CrlCacheService,
        CertificateChainExtractorService,
        PadesLtvService,
        ValidateSignedDocumentUseCase,
        { provide: HttpService, useValue: http.service },
        {
          provide: ReportDocumentSignedToStripeUseCase,
          useValue: reportToStripe,
        },
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(fakeS3)
      .compile();
  });

  afterAll(async () => {
    await module.close();
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  /** Org with a requester, a signer (member with password) and a 2-page PDF. */
  const setupScenario = async (
    signerName: string,
    organizationData: Partial<OrganizationAttributes> = {},
  ) => {
    const password = 'SenhaForte123!';
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName(), ...organizationData },
    });
    const requester = await createUser({
      data: { email: generateUniqueEmail('requester') },
    });
    const signer = await createUser({
      data: {
        email: generateUniqueEmail('signer'),
        password: await bcrypt.hash(password, 4),
      },
    });
    for (const user of [requester, signer]) {
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
    }

    const original = await createPdf(2, 'Contrato de prestação de serviços');
    const storageFile = await createStorageFile({
      data: {
        originalFilename: 'contrato.pdf',
        organizationId: organization.id,
      },
    });
    objects.set(storageFile.key, original);
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        name: 'Contrato de prestação de serviços',
        createdByUserId: requester.id,
      },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        versionNumber: 1,
        storageFileId: storageFile.id,
        uploadedByUserId: requester.id,
      },
    });

    const request = await module.get(CreateSignatureRequestUseCase).execute({
      organizationId: organization.id,
      documentVersionId: version.id,
      flowType: SignatureFlowType.PARALLEL,
      requestedByUserId: requester.id,
      signers: [
        {
          userId: signer.id,
          email: signer.email,
          name: signerName,
          isExternal: false,
          order: 0,
          signaturePosition: {
            pageNumber: 2,
            x: 60,
            y: 80,
            width: 220,
            height: 80,
          },
        },
      ],
    });

    return {
      organization,
      signer,
      password,
      request,
      original,
      originalKey: storageFile.key,
    };
  };

  const generateAndDownload = async (signatureRequestId: string) => {
    const { signedDocumentVersion } = await module
      .get(GenerateSignedDocumentUseCase)
      .execute({ signatureRequestId });
    const storageFile = await StorageFile.findByPk(
      signedDocumentVersion.storageFileId,
    );
    return { signedDocumentVersion, pdf: objects.get(storageFile!.key)! };
  };

  it('signs with email and password and produces a document that validates', async () => {
    const { organization, signer, password, request, original, originalKey } =
      await setupScenario('José da Conceição');

    const signed = await module.get(AuthenticateAndSignUseCase).execute({
      signatureRequestId: request.id,
      signerId: request.signers[0].id,
      email: signer.email,
      password,
    });
    expect(signed.signatureRequest.status).toBe(
      SignatureRequestStatus.COMPLETED,
    );

    const { signedDocumentVersion, pdf } = await generateAndDownload(
      request.id,
    );

    // Stored hash is the hash of the stored file.
    expect(signedDocumentVersion.documentHash).toBe(
      createHash('sha256').update(pdf).digest('hex'),
    );
    expect(signedDocumentVersion.signaturesCount).toBe(1);

    // Platform signature is cryptographically valid.
    const signatures = verifyPdfSignatures(pdf);
    expect(signatures).toHaveLength(1);
    expect(signatures[0]).toMatchObject({
      digestMatches: true,
      signatureValid: true,
      signerCommonName: 'DOC ERA PLATAFORMA TESTE',
    });

    // Stamp on page 2, validation page appended with the visual hash.
    const pages = await extractPageTexts(pdf);
    expect(pages).toHaveLength(3);
    expect(pages[1]).toContain('Assinado por: José da Conceição');
    expect(pages[2]).toContain(signedDocumentVersion.visualDocumentHash);

    // PAdES-LTV data was embedded after the signature.
    const doc = await PDFDocument.load(pdf);
    expect(doc.catalog.lookup(PDFName.of('DSS'))).toBeInstanceOf(PDFDict);

    // Public validation by uploaded file and by the hash printed on the page.
    const validate = module.get(ValidateSignedDocumentUseCase);
    const byFile = await validate.execute({ fileBuffer: pdf });
    expect(byFile).toMatchObject({
      documentName: 'Contrato de prestação de serviços',
      organizationName: organization.name,
      signaturesCount: 1,
      signatures: [
        {
          signerName: 'José da Conceição',
          authenticationMethod: 'Email e Senha',
        },
      ],
    });
    await expect(
      validate.execute({
        visualDocumentHash: signedDocumentVersion.visualDocumentHash,
      }),
    ).resolves.toMatchObject({
      documentName: 'Contrato de prestação de serviços',
    });

    // The original upload is untouched.
    expect(objects.get(originalKey)).toEqual(original);

    // A tampered copy is neither valid nor recognised.
    const tampered = Buffer.from(pdf);
    tampered[200] ^= 0x01;
    expect(verifyPdfSignatures(tampered)[0].digestMatches).toBe(false);
    await expect(
      validate.execute({ fileBuffer: tampered }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.signing.validateDocumentNotFound',
    });

    // Generation is idempotent (event redelivery).
    const again = await module
      .get(GenerateSignedDocumentUseCase)
      .execute({ signatureRequestId: request.id });
    expect(again.signedDocumentVersion.id).toBe(signedDocumentVersion.id);
    expect(
      await SignedDocumentVersion.count({
        where: { signatureRequestId: request.id },
      }),
    ).toBe(1);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('signs with the user A1 certificate and the platform certificate, both valid', async () => {
    const { signer, password, request } = await setupScenario('Fulano de Tal');
    const userCertificate = createSigner({
      commonName: 'FULANO DE TAL:12345678901',
    });

    const uploaded = await module.get(UploadCertificateUseCase).execute({
      userId: signer.id,
      dto: {
        certificateFile: userCertificate.p12.toString('base64'),
        password: userCertificate.password,
        name: 'Meu e-CPF',
      },
    });
    expect(uploaded.isValid).toBe(true);

    await module.get(AuthenticateAndSignUseCase).execute({
      signatureRequestId: request.id,
      signerId: request.signers[0].id,
      email: signer.email,
      password,
      authenticationMethod: SignatureAuthMethod.CERTIFICATE,
      certificateId: uploaded.id,
    });

    const { pdf } = await generateAndDownload(request.id);

    const signatures = verifyPdfSignatures(pdf);
    expect(signatures.map((s) => s.signerCommonName)).toEqual([
      'FULANO DE TAL:12345678901',
      'DOC ERA PLATAFORMA TESTE',
    ]);
    expect(signatures.every((s) => s.digestMatches && s.signatureValid)).toBe(
      true,
    );

    const extracted =
      await new PdfSignatureExtractorService().extractSignatures(pdf);
    expect(
      extracted.map((s) => [s.signerName, s.certificateSerialNumber]),
    ).toEqual([
      ['Fulano de Tal', userCertificate.leaf.cert.serialNumber],
      ['Doc Era', platform.leaf.cert.serialNumber],
    ]);

    await expect(
      module.get(ValidateSignedDocumentUseCase).execute({ fileBuffer: pdf }),
    ).resolves.toMatchObject({
      signatures: [
        {
          signerName: 'Fulano de Tal',
          authenticationMethod: 'Certificado Digital',
        },
      ],
    });
  });

  it("generates the PDF in the organization's language and zone whatever the signer's language", async () => {
    // Organization in Portuguese; the signer asked for English on the signing page.
    const { signer, password, request } = await setupScenario('Maria Silva', {
      defaultLanguage: 'pt-BR',
      timezone: 'America/Sao_Paulo',
    });
    await SignatureRequestSigner.update(
      { language: 'en' },
      { where: { id: request.signers[0].id } },
    );
    await module.get(AuthenticateAndSignUseCase).execute({
      signatureRequestId: request.id,
      signerId: request.signers[0].id,
      email: signer.email,
      password,
    });

    const { pdf } = await generateAndDownload(request.id);

    const pages = await extractPageTexts(pdf);
    expect(pages[1]).toContain('Assinado por: Maria Silva');
    expect(pages[2]).toContain('Documento Assinado Digitalmente');
    expect(pages[2]).not.toContain('Digitally Signed Document');
  });

  it('generates an English PDF in the organization time zone', async () => {
    const { signer, password, request } = await setupScenario('Maria Silva', {
      defaultLanguage: 'en',
      timezone: 'America/New_York',
    });
    await module.get(AuthenticateAndSignUseCase).execute({
      signatureRequestId: request.id,
      signerId: request.signers[0].id,
      email: signer.email,
      password,
    });

    const { pdf } = await generateAndDownload(request.id);

    const pages = await extractPageTexts(pdf);
    expect(pages[1]).toContain('Signed by: Maria Silva');
    expect(pages[2]).toContain('Digitally Signed Document');
    expect(pages[2]).toContain('Signing History');
    expect(pages[2]).not.toContain('Assinado');
  });
});
