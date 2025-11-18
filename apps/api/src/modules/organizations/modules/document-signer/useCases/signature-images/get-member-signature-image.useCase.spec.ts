import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { GetMemberSignatureImageUseCase } from './get-member-signature-image.useCase';
import { CreateSignatureImageUseCase } from './create-signature-image.useCase';
import { SetActiveSignatureImageUseCase } from './set-active-signature-image.useCase';
import { Sequelize } from 'sequelize-typescript';
import { SignatureImageType } from '../../../../../../database/models/signature-image.model';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../../events/events.module';
import { MockStorageModule } from '../../../../../../../tests/mocks/storage.mockModule';
import { StorageModule } from '../../../../../storage/storage.module';
import { randomUUID } from 'node:crypto';

describe('GetMemberSignatureImageUseCase', () => {
  let module: TestingModule;
  let getMemberSignatureImageUseCase: GetMemberSignatureImageUseCase;
  let createSignatureImageUseCase: CreateSignatureImageUseCase;
  let setActiveSignatureImageUseCase: SetActiveSignatureImageUseCase;
  let sequelize: Sequelize;
  let memberSignatureImageModel: typeof OrganizationMemberSignatureImage;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .overrideModule(StorageModule)
      .useModule(MockStorageModule)
      .compile();

    getMemberSignatureImageUseCase = module.get<GetMemberSignatureImageUseCase>(
      GetMemberSignatureImageUseCase,
    );
    createSignatureImageUseCase = module.get<CreateSignatureImageUseCase>(
      CreateSignatureImageUseCase,
    );
    setActiveSignatureImageUseCase = module.get<SetActiveSignatureImageUseCase>(
      SetActiveSignatureImageUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    memberSignatureImageModel = sequelize.models
      .OrganizationMemberSignatureImage as typeof OrganizationMemberSignatureImage;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should return active signature image for member', async () => {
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
      const created = await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: {
          name: 'John Doe',
          font: 'Arial',
        },
        userId: user.id,
      });

      // Set it as active
      await setActiveSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: created.id,
      });

      // Get active signature image
      const result = await getMemberSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result).not.toBeNull();
      expect(result).toMatchObject({
        id: created.id,
        storageFileId: created.storageFileId,
        type: SignatureImageType.TEXT,
        metadata: {
          font: 'Arial',
          name: 'John Doe',
        },
        storageFile: {
          id: expect.any(String),
          key: expect.any(String),
        },
        createdAt: expect.any(Date),
      });
    });

    it('should return null when member has no active signature image', async () => {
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

      // Get active signature image (should be null)
      const result = await getMemberSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result).toBeNull();
    });

    it('should return null when member has signature images but none are active', async () => {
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

      // Create a signature image (not active by default)
      await createSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        type: SignatureImageType.TEXT,
        textData: {
          name: 'John Doe',
          font: 'Arial',
        },
        userId: user.id,
      });

      // Get active signature image (should be null since none are active)
      const result = await getMemberSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result).toBeNull();
    });
  });

  describe('Validation Cases', () => {
    it('should throw NotFoundException if member does not exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await expect(
        getMemberSignatureImageUseCase.execute({
          organizationId: organization.id,
          memberId: randomUUID(), // Non-existent member
        }),
      ).rejects.toThrow(NotFoundException);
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
        getMemberSignatureImageUseCase.execute({
          organizationId: organization2.id, // Different organization
          memberId: member.id,
        }),
      ).rejects.toThrow(NotFoundException);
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
        getMemberSignatureImageUseCase.execute({
          organizationId: organization.id,
          memberId: member.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
