import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { SignatureImageGeneratorService } from '../../services/signature-image-generator.service';
import { ListMemberSignatureImagesUseCase } from './list-member-signature-images.useCase';
import { CreateSignatureImageUseCase } from './create-signature-image.useCase';
import { SetActiveSignatureImageUseCase } from './set-active-signature-image.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { MockStorageModule } from '../../../../../../../tests/mocks/storage.mockModule';
import { SignatureImageType } from '../../../../../../database/models/signature-image.model';
import { randomUUID } from 'node:crypto';

describe('ListMemberSignatureImagesUseCase', () => {
  let module: TestingModule;
  let listMemberSignatureImagesUseCase: ListMemberSignatureImagesUseCase;
  let createSignatureImageUseCase: CreateSignatureImageUseCase;
  let setActiveSignatureImageUseCase: SetActiveSignatureImageUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockStorageModule],
      providers: [
        ListMemberSignatureImagesUseCase,
        CreateSignatureImageUseCase,
        SetActiveSignatureImageUseCase,
        SignatureImageGeneratorService,
      ],
    }).compile();

    listMemberSignatureImagesUseCase =
      module.get<ListMemberSignatureImagesUseCase>(
        ListMemberSignatureImagesUseCase,
      );
    createSignatureImageUseCase = module.get<CreateSignatureImageUseCase>(
      CreateSignatureImageUseCase,
    );
    setActiveSignatureImageUseCase = module.get<SetActiveSignatureImageUseCase>(
      SetActiveSignatureImageUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should return empty array when member has no signature images', async () => {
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

      const result = await listMemberSignatureImagesUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result).toEqual([]);
    });

    it('should return all signature images for member', async () => {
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

      // Create multiple signature images
      const sig1 = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'John Doe', font: 'Arial' },
        userId: user.id,
      });

      const sig2 = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'Jane Doe', font: 'Helvetica' },
        userId: user.id,
      });

      // Set first one as active
      await setActiveSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig1.id,
      });

      const result = await listMemberSignatureImagesUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result).toHaveLength(2);
      expect(result.map((r) => r.id)).toContain(sig1.id);
      expect(result.map((r) => r.id)).toContain(sig2.id);

      // Check that first one is active
      const activeSig = result.find((r) => r.id === sig1.id);
      expect(activeSig?.isActive).toBe(true);

      // Check that second one is not active
      const inactiveSig = result.find((r) => r.id === sig2.id);
      expect(inactiveSig?.isActive).toBe(false);
    });

    it('should return signature images ordered by creation date (newest first)', async () => {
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

      // Create first signature
      const sig1 = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'First', font: 'Arial' },
        userId: user.id,
      });

      // Wait a bit to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Create second signature
      const sig2 = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'Second', font: 'Arial' },
        userId: user.id,
      });

      const result = await listMemberSignatureImagesUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result).toHaveLength(2);
      // Newest should be first
      expect(result[0].id).toBe(sig2.id);
      expect(result[1].id).toBe(sig1.id);
    });
  });

  describe('Validation Cases', () => {
    it('should throw NotFoundException if member does not exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await expect(
        listMemberSignatureImagesUseCase.execute({
          organizationId: organization.id,
          memberId: randomUUID(), // Non-existent member
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureImage.memberNotFound',
      });
    });

    it('should throw NotFoundException if member belongs to different organization', async () => {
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

      await expect(
        listMemberSignatureImagesUseCase.execute({
          organizationId: organization2.id, // Different organization
          memberId: member.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureImage.memberNotFound',
      });
    });

    it('should throw NotFoundException if member is inactive', async () => {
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

      await expect(
        listMemberSignatureImagesUseCase.execute({
          organizationId: organization.id,
          memberId: member.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureImage.memberNotFound',
      });
    });
  });
});
