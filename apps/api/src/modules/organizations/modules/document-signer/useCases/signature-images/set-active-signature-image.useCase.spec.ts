import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { SignatureImageGeneratorService } from '../../services/signature-image-generator.service';
import { SetActiveSignatureImageUseCase } from './set-active-signature-image.useCase';
import { CreateSignatureImageUseCase } from './create-signature-image.useCase';
import { GetMemberSignatureImageUseCase } from './get-member-signature-image.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { MockStorageModule } from '../../../../../../../tests/mocks/storage.mockModule';
import { SignatureImageType } from '../../../../../../database/models/signature-image.model';
import { randomUUID } from 'node:crypto';

describe('SetActiveSignatureImageUseCase', () => {
  let module: TestingModule;
  let setActiveSignatureImageUseCase: SetActiveSignatureImageUseCase;
  let createSignatureImageUseCase: CreateSignatureImageUseCase;
  let getMemberSignatureImageUseCase: GetMemberSignatureImageUseCase;
  let sequelize: Sequelize;
  let memberSignatureImageModel: typeof OrganizationMemberSignatureImage;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockStorageModule],
      providers: [
        SetActiveSignatureImageUseCase,
        CreateSignatureImageUseCase,
        GetMemberSignatureImageUseCase,
        SignatureImageGeneratorService,
      ],
    }).compile();

    setActiveSignatureImageUseCase = module.get<SetActiveSignatureImageUseCase>(
      SetActiveSignatureImageUseCase,
    );
    createSignatureImageUseCase = module.get<CreateSignatureImageUseCase>(
      CreateSignatureImageUseCase,
    );
    getMemberSignatureImageUseCase = module.get<GetMemberSignatureImageUseCase>(
      GetMemberSignatureImageUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    memberSignatureImageModel = sequelize.models
      .OrganizationMemberSignatureImage as typeof OrganizationMemberSignatureImage;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should set signature image as active', async () => {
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

      // Create a signature image
      const sig = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'John Doe', font: 'Arial' },
        userId: user.id,
      });

      // Set it as active
      const result = await setActiveSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig.id,
      });

      expect(result).toMatchObject({
        id: expect.any(String),
        isActive: true,
      });

      // Verify it's active
      const activeSig = await getMemberSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(activeSig).not.toBeNull();
      expect(activeSig?.id).toBe(sig.id);
    });

    it('should deactivate other signature images when setting a new one as active', async () => {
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

      // Create two signature images
      const sig1 = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'First', font: 'Arial' },
        userId: user.id,
      });

      const sig2 = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'Second', font: 'Arial' },
        userId: user.id,
      });

      // Set first one as active
      await setActiveSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig1.id,
      });

      // Set second one as active (should deactivate first)
      await setActiveSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig2.id,
      });

      // Verify second is active
      const activeSig = await getMemberSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(activeSig).not.toBeNull();
      expect(activeSig?.id).toBe(sig2.id);

      // Verify first is not active
      const memberSig1 = await memberSignatureImageModel.findOne({
        where: {
          organizationMemberId: member.id,
          signatureImageId: sig1.id,
        },
      });

      expect(memberSig1?.isActive).toBe(false);
    });

    it('should return same result if signature is already active', async () => {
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

      // Create and set as active
      const sig = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'John Doe', font: 'Arial' },
        userId: user.id,
      });

      await setActiveSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig.id,
      });

      // Set as active again
      const result = await setActiveSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig.id,
      });

      expect(result).toMatchObject({
        id: expect.any(String),
        isActive: true,
      });
    });
  });

  describe('Validation Cases', () => {
    it('should throw NotFoundException if member does not exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await expect(
        setActiveSignatureImageUseCase.execute({
          organizationId: organization.id,
          memberId: randomUUID(), // Non-existent member
          signatureImageId: randomUUID(),
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureImage.memberNotFound',
      });
    });

    it('should throw NotFoundException if signature image does not exist', async () => {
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

      await expect(
        setActiveSignatureImageUseCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          signatureImageId: randomUUID(), // Non-existent signature image
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureImageNotFound',
      });
    });

    it('should throw NotFoundException if signature image does not belong to member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
        },
      });

      // Create signature for member1
      const sig = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member1.id,
        type: SignatureImageType.TEXT,
        textData: { name: 'John Doe', font: 'Arial' },
        userId: user1.id,
      });

      // Try to set it as active for member2
      await expect(
        setActiveSignatureImageUseCase.execute({
          organizationId: organization.id,
          memberId: member2.id,
          signatureImageId: sig.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureNotFoundForMember',
      });
    });
  });
});
