import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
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
      throw new NotFoundException('Membro da organização não encontrado');
    }

    // Validate the biometric verification
    const verification = await this.biometricVerificationModel.findByPk(
      biometricVerificationId,
      { transaction },
    );

    if (!verification) {
      throw new NotFoundException('Verificação biométrica não encontrada');
    }

    // Validate verification status
    if (
      verification.verificationStatus !== BiometricVerificationStatus.COMPLETED
    ) {
      throw new BadRequestException(
        'A verificação biométrica ainda não foi concluída',
      );
    }

    // Validate that faces matched
    if (!verification.isMatch) {
      throw new BadRequestException(
        'A verificação biométrica falhou. As faces não correspondem',
      );
    }

    // Update member with biometric verification ID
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
