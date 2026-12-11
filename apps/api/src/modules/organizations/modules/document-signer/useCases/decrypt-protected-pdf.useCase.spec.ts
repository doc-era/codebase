import { execFileSync } from 'child_process';
import { existsSync, promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Readable } from 'stream';
import { TestingModule } from '@nestjs/testing';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { PDFDocument } from 'pdf-lib';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import {
  GetFileUseCase,
  TempFile,
} from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import StorageFile from '../../../../../database/models/storage-file.model';
import { SignatureRequestDecryptedFile } from '../../../../../database/models/signature-request-decrypted-file.model';
import { DecryptProtectedPdfUseCase } from './decrypt-protected-pdf.useCase';

const hasQpdf = (() => {
  try {
    execFileSync('qpdf', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();
const itWithQpdf = hasQpdf ? it : it.skip;

const PASSWORD = "s3cr'et";

/** A one-page PDF encrypted with qpdf (AES-256) using PASSWORD. */
const buildEncryptedPdf = async (): Promise<Buffer> => {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  const plain = Buffer.from(await doc.save());
  if (!hasQpdf) return plain;

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'decrypt-spec-'));
  try {
    const input = path.join(dir, 'in.pdf');
    const output = path.join(dir, 'out.pdf');
    await fs.writeFile(input, plain);
    execFileSync('qpdf', [
      '--encrypt',
      PASSWORD,
      PASSWORD,
      '256',
      '--',
      input,
      output,
    ]);
    return await fs.readFile(output);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
};

describe('DecryptProtectedPdfUseCase', () => {
  let module: TestingModule;
  let useCase: DecryptProtectedPdfUseCase;
  let getFileUseCase: GetFileUseCase;
  let encryptedPdf: Buffer;
  const s3Send = jest.fn();

  beforeAll(async () => {
    encryptedPdf = await buildEncryptedPdf();

    module = await createTestModuleBuilder({
      providers: [
        DecryptProtectedPdfUseCase,
        GetFileUseCase,
        SaveFileRecordUseCase,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue({ send: s3Send })
      .compile();

    useCase = module.get(DecryptProtectedPdfUseCase);
    getFileUseCase = module.get(GetFileUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    s3Send.mockImplementation(async (command) => {
      if (command instanceof GetObjectCommand) {
        return { Body: Readable.from([encryptedPdf]) };
      }
      return {};
    });
  });

  const setup = async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('decrypt') },
    });
    const storageFile = await createStorageFile({
      data: { organizationId: organization.id, originalFilename: 'doc.pdf' },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        name: 'Protected',
        createdByUserId: user.id,
      },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        versionNumber: 1,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      },
    });
    const signatureRequest = await createSignatureRequest({
      data: {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: user.id,
      },
    });

    return {
      storageFile,
      params: {
        signatureRequestId: signatureRequest.id,
        originalVersionId: version.id,
        storageFileId: storageFile.id,
        password: PASSWORD,
        organizationId: organization.id,
      },
    };
  };

  /** Spies on downloadToTempFile and returns the temp files it created. */
  const trackTempFiles = () => {
    const spy = jest.spyOn(getFileUseCase, 'downloadToTempFile');
    return {
      spy,
      paths: async () =>
        Promise.all(
          spy.mock.results.map(async (r) => (await r.value) as TempFile),
        ).then((files) => files.map((f) => f.path)),
    };
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  itWithQpdf(
    'streams the file to disk, uploads the decrypted PDF and cleans up',
    async () => {
      const { storageFile, params } = await setup();
      const temp = trackTempFiles();
      const bufferedDownload = jest.spyOn(getFileUseCase, 'execute');

      const result = await useCase.execute(params);

      expect(temp.spy).toHaveBeenCalledWith(storageFile.key, {
        extension: '.pdf',
      });
      expect(bufferedDownload).not.toHaveBeenCalled();

      const put = s3Send.mock.calls
        .map(([command]) => command)
        .find((command) => command instanceof PutObjectCommand);
      expect(put).toBeDefined();
      const body = put.input.Body as Buffer;
      expect(put.input.Key).toStartWith(
        `decrypted-pdfs/${params.organizationId}/`,
      );
      expect(put.input.ContentLength).toBe(body.length);
      // No password needed any more
      await expect(PDFDocument.load(body)).resolves.toBeDefined();
      expect(body.includes('/Encrypt')).toBe(false);

      const decrypted = await SignatureRequestDecryptedFile.findByPk(
        result.decryptedFileId,
      );
      expect(decrypted?.signatureRequestId).toBe(params.signatureRequestId);
      expect(decrypted?.storageFileId).toBe(result.storageFileId);

      const uploaded = await StorageFile.findByPk(result.storageFileId);
      expect(uploaded?.key).toBe(put.input.Key);
      expect(uploaded?.size).toBe(body.length);
      expect(uploaded?.originalFilename).toBe('decrypted-doc.pdf');

      const [tempPath] = await temp.paths();
      expect(existsSync(path.dirname(tempPath))).toBe(false);
    },
  );

  itWithQpdf(
    'rejects a wrong password and still removes the temp files',
    async () => {
      const { params } = await setup();
      const temp = trackTempFiles();

      await expect(
        useCase.execute({ ...params, password: 'wrong' }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.decryptFailedPassword',
      });

      const [tempPath] = await temp.paths();
      expect(existsSync(path.dirname(tempPath))).toBe(false);
      expect(
        await SignatureRequestDecryptedFile.count({
          where: { signatureRequestId: params.signatureRequestId },
        }),
      ).toBe(0);
    },
  );

  it('returns the existing decrypted file without downloading again', async () => {
    const { params, storageFile } = await setup();
    const existing = await SignatureRequestDecryptedFile.create({
      signatureRequestId: params.signatureRequestId,
      originalVersionId: params.originalVersionId,
      storageFileId: storageFile.id,
    });
    const temp = trackTempFiles();

    await expect(useCase.execute(params)).resolves.toEqual({
      decryptedFileId: existing.id,
      storageFileId: storageFile.id,
    });
    expect(temp.spy).not.toHaveBeenCalled();
  });

  it('fails when the storage file does not exist', async () => {
    const { params } = await setup();
    const temp = trackTempFiles();

    await expect(
      useCase.execute({
        ...params,
        storageFileId: '00000000-0000-4000-8000-000000000000',
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.signing.decryptFailedPassword',
    });
    expect(temp.spy).not.toHaveBeenCalled();
  });
});
