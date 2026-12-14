import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { Sequelize } from 'sequelize-typescript';
import * as crypto from 'crypto';
import { UpdateMemberBiometricVerificationUseCase } from './update-member-biometric-verification.useCase';
import BiometricVerification, {
  BiometricVerificationAttributes,
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';
import { createOrgWithMembers } from '../../../../tests/helpers/organization';

describe('UpdateMemberBiometricVerificationUseCase', () => {
  let module: TestingModule;
  let useCase: UpdateMemberBiometricVerificationUseCase;
  let biometricVerificationModel: typeof BiometricVerification;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateMemberBiometricVerificationUseCase],
    }).compile();

    useCase = module.get(UpdateMemberBiometricVerificationUseCase);
    biometricVerificationModel = module.get<Sequelize>(Sequelize).models
      .BiometricVerification as typeof BiometricVerification;
  });

  afterAll(async () => {
    await module.close();
  });

  const completedVerification = (
    data: Partial<BiometricVerificationAttributes>,
  ) =>
    biometricVerificationModel.create({
      token: crypto.randomBytes(32).toString('hex'),
      verificationStatus: BiometricVerificationStatus.COMPLETED,
      isMatch: true,
      expiresAt: new Date(Date.now() + 3600000),
      usedAt: new Date(),
      notificationSent: false,
      ...data,
    });

  it('should attach a verification generated for this member and consume it', async () => {
    const { organization, members } = await createOrgWithMembers({
      memberCount: 1,
    });
    const { member } = members[0];
    const verification = await completedVerification({
      organizationMemberId: member.id,
    });

    const result = await useCase.execute({
      organizationId: organization.id,
      memberId: member.id,
      biometricVerificationId: verification.id,
    });

    expect(result.biometricVerificationId).toBe(verification.id);
    await verification.reload();
    expect(verification.consumedAt).not.toBeNull();
  });

  it("should reject another member's verification", async () => {
    const { organization, members } = await createOrgWithMembers({
      memberCount: 2,
    });
    const [victim, attacker] = members;
    const attackersVerification = await completedVerification({
      organizationMemberId: attacker.member.id,
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        memberId: victim.member.id,
        biometricVerificationId: attackersVerification.id,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.biometric.notOwnedMember',
    });

    await victim.member.reload();
    expect(victim.member.biometricVerificationId).toBeNull();
  });

  it('should reject a verification generated for an external signer', async () => {
    const { organization, members } = await createOrgWithMembers({
      memberCount: 1,
    });
    const verification = await completedVerification({});

    await expect(
      useCase.execute({
        organizationId: organization.id,
        memberId: members[0].member.id,
        biometricVerificationId: verification.id,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.biometric.notOwnedMember',
    });
  });

  it('should reject a verification that was already consumed', async () => {
    const { organization, members } = await createOrgWithMembers({
      memberCount: 1,
    });
    const { member } = members[0];
    const verification = await completedVerification({
      organizationMemberId: member.id,
    });

    await useCase.execute({
      organizationId: organization.id,
      memberId: member.id,
      biometricVerificationId: verification.id,
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        biometricVerificationId: verification.id,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.biometric.alreadyUsed',
    });
  });
});
