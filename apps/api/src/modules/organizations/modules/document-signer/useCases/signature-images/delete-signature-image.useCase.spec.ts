import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { DeleteSignatureImageUseCase } from './delete-signature-image.useCase';
import { CreateSignatureImageUseCase } from './create-signature-image.useCase';
import { ListMemberSignatureImagesUseCase } from './list-member-signature-images.useCase';
import { SetActiveSignatureImageUseCase } from './set-active-signature-image.useCase';
import { Sequelize } from 'sequelize-typescript';
import SignatureImage from '../../../../../../database/models/signature-image.model';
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
import { SignatureImageType } from '../../../../../../database/models/signature-image.model';
import { randomUUID } from 'node:crypto';

describe('DeleteSignatureImageUseCase', () => {
  let module: TestingModule;
  let deleteSignatureImageUseCase: DeleteSignatureImageUseCase;
  let createSignatureImageUseCase: CreateSignatureImageUseCase;
  let listMemberSignatureImagesUseCase: ListMemberSignatureImagesUseCase;
  let setActiveSignatureImageUseCase: SetActiveSignatureImageUseCase;
  let sequelize: Sequelize;
  let signatureImageModel: typeof SignatureImage;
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

    deleteSignatureImageUseCase = module.get<DeleteSignatureImageUseCase>(
      DeleteSignatureImageUseCase,
    );
    createSignatureImageUseCase = module.get<CreateSignatureImageUseCase>(
      CreateSignatureImageUseCase,
    );
    listMemberSignatureImagesUseCase =
      module.get<ListMemberSignatureImagesUseCase>(
        ListMemberSignatureImagesUseCase,
      );
    setActiveSignatureImageUseCase = module.get<SetActiveSignatureImageUseCase>(
      SetActiveSignatureImageUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    signatureImageModel = sequelize.models
      .SignatureImage as typeof SignatureImage;
    memberSignatureImageModel = sequelize.models
      .OrganizationMemberSignatureImage as typeof OrganizationMemberSignatureImage;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete signature image association', async () => {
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

      // Verify it exists
      const before = await listMemberSignatureImagesUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });
      expect(before).toHaveLength(1);

      // Delete it
      await deleteSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig.id,
      });

      // Verify it's deleted
      const after = await listMemberSignatureImagesUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });
      expect(after).toHaveLength(0);
    });

    it('should delete active signature image', async () => {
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

      // Delete it (should work even if active)
      await deleteSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig.id,
      });

      // Verify it's deleted
      const after = await listMemberSignatureImagesUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });
      expect(after).toHaveLength(0);
    });

    it('should delete one signature image without affecting others', async () => {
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

      // Delete first one
      await deleteSignatureImageUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        signatureImageId: sig1.id,
      });

      // Verify only second one remains
      const after = await listMemberSignatureImagesUseCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });
      expect(after).toHaveLength(1);
      expect(after[0].id).toBe(sig2.id);
    });
  });

  describe('Validation Cases', () => {
    it('should throw NotFoundException if member does not exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await expect(
        deleteSignatureImageUseCase.execute({
          organizationId: organization.id,
          memberId: randomUUID(), // Non-existent member
          signatureImageId: randomUUID(),
        }),
      ).rejects.toThrow(NotFoundException);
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

      // Try to delete it for member2
      await expect(
        deleteSignatureImageUseCase.execute({
          organizationId: organization.id,
          memberId: member2.id,
          signatureImageId: sig.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
