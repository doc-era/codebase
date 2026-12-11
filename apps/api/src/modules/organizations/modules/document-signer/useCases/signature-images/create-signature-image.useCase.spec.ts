import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { SignatureImageGeneratorService } from '../../services/signature-image-generator.service';
import { CreateSignatureImageUseCase } from './create-signature-image.useCase';
import { Sequelize } from 'sequelize-typescript';
import SignatureImage, {
  SignatureImageType,
} from '../../../../../../database/models/signature-image.model';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { MockStorageModule } from '../../../../../../../tests/mocks/storage.mockModule';
import { randomUUID } from 'node:crypto';

describe('CreateSignatureImageUseCase', () => {
  let module: TestingModule;
  let createSignatureImageUseCase: CreateSignatureImageUseCase;
  let sequelize: Sequelize;
  let signatureImageModel: typeof SignatureImage;
  let memberSignatureImageModel: typeof OrganizationMemberSignatureImage;
  let storageFileModel: typeof StorageFile;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockStorageModule],
      providers: [CreateSignatureImageUseCase, SignatureImageGeneratorService],
    }).compile();

    createSignatureImageUseCase = module.get<CreateSignatureImageUseCase>(
      CreateSignatureImageUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    signatureImageModel = sequelize.models
      .SignatureImage as typeof SignatureImage;
    memberSignatureImageModel = sequelize.models
      .OrganizationMemberSignatureImage as typeof OrganizationMemberSignatureImage;
    storageFileModel = sequelize.models.StorageFile as typeof StorageFile;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create text signature image', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: {
          name: 'John Doe',
          font: 'Arial',
        },
        userId: user.id,
      };

      const result = await createSignatureImageUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        storageFileId: expect.any(String),
        type: SignatureImageType.TEXT,
        metadata: {
          font: 'Arial',
          name: 'John Doe',
        },
        createdAt: expect.any(Date),
      });

      // Verify signature image was created
      const signatureImage = await signatureImageModel.findByPk(result.id);
      expect(signatureImage).toBeDefined();
      expect(signatureImage?.type).toBe(SignatureImageType.TEXT);
      expect(signatureImage?.metadata.font).toBe('Arial');
      expect(signatureImage?.metadata.name).toBe('John Doe');

      // Verify association was created
      const association = await memberSignatureImageModel.findOne({
        where: {
          organizationMemberId: member.id,
          signatureImageId: result.id,
        },
      });
      expect(association).toBeDefined();
      expect(association?.isActive).toBe(false);

      // Verify storage file was created
      const storageFile = await storageFileModel.findByPk(result.storageFileId);
      expect(storageFile).toBeDefined();
      expect(storageFile?.mimeType).toBe('image/png');
      expect(storageFile?.folder).toBe('signature-images');
    });

    it('should create upload signature image', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      // Create a PNG buffer (minimal valid PNG)
      const pngBuffer = Buffer.from([
        0x89,
        0x50,
        0x4e,
        0x47,
        0x0d,
        0x0a,
        0x1a,
        0x0a, // PNG signature
        0x00,
        0x00,
        0x00,
        0x0d,
        0x49,
        0x48,
        0x44,
        0x52, // IHDR chunk
        0x00,
        0x00,
        0x00,
        0x01,
        0x00,
        0x00,
        0x00,
        0x01, // 1x1 image
        0x08,
        0x02,
        0x00,
        0x00,
        0x00,
        0x90,
        0x77,
        0x53,
        0xde,
        0x00,
        0x00,
        0x00,
        0x0c,
        0x49,
        0x44,
        0x41,
        0x54, // IDAT chunk
        0x08,
        0xd7,
        0x63,
        0xf8,
        0x0f,
        0x00,
        0x00,
        0x01,
        0x00,
        0x01,
        0x5c,
        0xc2,
        0x27,
        0xcd,
        0x00,
        0x00,
        0x00,
        0x00,
        0x49,
        0x45,
        0x4e,
        0x44,
        0xae,
        0x42,
        0x60,
        0x82, // IEND chunk
      ]);

      const imageFile: Express.Multer.File = {
        fieldname: 'imageFile',
        originalname: 'signature.png',
        encoding: '7bit',
        mimetype: 'image/png',
        size: pngBuffer.length,
        buffer: pngBuffer,
        destination: '',
        filename: 'signature.png',
        path: '',
        stream: null as any,
      };

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.UPLOAD,
        imageFile,
        userId: user.id,
      };

      const result = await createSignatureImageUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        storageFileId: expect.any(String),
        type: SignatureImageType.UPLOAD,
        metadata: {},
        createdAt: expect.any(Date),
      });

      // Verify signature image was created
      const signatureImage = await signatureImageModel.findByPk(result.id);
      expect(signatureImage).toBeDefined();
      expect(signatureImage?.type).toBe(SignatureImageType.UPLOAD);
    });

    it('should create draw signature image', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      // Create a base64 PNG string
      const pngBuffer = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
        0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
        0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0x0f, 0x00, 0x00,
        0x01, 0x00, 0x01, 0x5c, 0xc2, 0x27, 0xcd, 0x00, 0x00, 0x00, 0x00, 0x49,
        0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
      ]);
      const drawData = `data:image/png;base64,${pngBuffer.toString('base64')}`;

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.DRAW,
        drawData,
        userId: user.id,
      };

      const result = await createSignatureImageUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        storageFileId: expect.any(String),
        type: SignatureImageType.DRAW,
        metadata: {},
        createdAt: expect.any(Date),
      });

      // Verify signature image was created
      const signatureImage = await signatureImageModel.findByPk(result.id);
      expect(signatureImage).toBeDefined();
      expect(signatureImage?.type).toBe(SignatureImageType.DRAW);
    });
  });

  describe('Validation Cases', () => {
    it.each([
      [{}, 'memberOrSignerRequired'],
      [
        { memberId: randomUUID(), signerId: randomUUID() },
        'onlyOneOfMemberSigner',
      ],
      [{ memberId: randomUUID() }, 'organizationIdRequired'],
      [
        { memberId: randomUUID(), organizationId: randomUUID() },
        'userIdRequired',
      ],
      [{ signerId: randomUUID() }, 'externalSignerNotFound'],
    ])('should answer with a code for %j', async (extra, key) => {
      const params = {
        type: SignatureImageType.TEXT,
        textData: { name: 'John Doe', font: 'Arial' },
        ...extra,
      };

      await expect(
        createSignatureImageUseCase.execute(params as any),
      ).rejects.toMatchObject({
        code: `errors.signing.signatureImage.${key}`,
      });
    });

    it('should answer 404 with a code if member does not exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        organizationId: organization.id,
        memberId: randomUUID(), // Non-existent member
        type: SignatureImageType.TEXT,
        textData: {
          name: 'John Doe',
          font: 'Arial',
        },
        userId: user.id,
      };

      await expect(
        createSignatureImageUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureImage.memberNotFound',
      });
    });

    it('should answer 404 with a code if member belongs to different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: {
          name: 'John Doe',
          font: 'Arial',
        },
        userId: user.id,
      };

      await expect(
        createSignatureImageUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureImage.memberNotFound',
      });
    });

    it('should answer 404 with a code if member is inactive', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: false,
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: {
          name: 'John Doe',
          font: 'Arial',
        },
        userId: user.id,
      };

      await expect(
        createSignatureImageUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureImage.memberNotFound',
      });
    });
  });
});
