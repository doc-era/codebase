import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../database/models/organization-member.model';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';

type Params = {
  organizationId: string;
  memberId: string;
  biometricVerificationId: string;
};

type Response = OrganizationMember;

@Injectable()
export class UpdateMemberBiometricVerificationUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(
    UpdateMemberBiometricVerificationUseCase.name,
  );

  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(BiometricVerification)
    private readonly biometricVerificationModel: typeof BiometricVerification,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, memberId, biometricVerificationId } = params;

    // Find the organization member
    const member = await this.organizationMemberModel.findOne({
      where: {
        id: memberId,
        organizationId,
      },
      transaction,
    });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.biometric.memberNotFound',
      );
    }

    // Validate the biometric verification
    // Locked so two concurrent attaches cannot both consume it
    const verification = await this.biometricVerificationModel.findByPk(
      biometricVerificationId,
      { lock: transaction.LOCK.UPDATE, transaction },
    );

    if (!verification) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.biometric.notFound');
    }

    // The verification must have been generated for this member
    if (verification.organizationMemberId !== member.id) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.notOwnedMember',
      );
    }

    if (verification.consumedAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.alreadyUsed',
      );
    }

    // Validate verification status
    if (
      verification.verificationStatus !== BiometricVerificationStatus.COMPLETED
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.notCompleted',
      );
    }

    // Validate that faces matched
    if (!verification.isMatch) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.memberFailed',
      );
    }

    // Consume the verification and update the member
    await verification.update({ consumedAt: new Date() }, { transaction });
    await member.update(
      {
        biometricVerificationId,
      },
      { transaction },
    );

    this.logger.log(
      `Updated member ${memberId} in organization ${organizationId} with biometric verification ${biometricVerificationId}`,
    );

    // Reload to get updated data
    await member.reload({ transaction });

    return member;
  }
}
