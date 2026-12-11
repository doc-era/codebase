import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import SignatureImage from '../../../../../../database/models/signature-image.model';
import { Sequelize } from 'sequelize-typescript';

export type SetActiveSignatureImageUseCaseParams = {
  organizationId: string;
  memberId: string;
  signatureImageId: string;
  transaction?: Transaction;
};

export type SetActiveSignatureImageUseCaseResponse = {
  id: string;
  isActive: boolean;
};

@Injectable()
export class SetActiveSignatureImageUseCase
  implements
    IUseCase<
      SetActiveSignatureImageUseCaseParams,
      SetActiveSignatureImageUseCaseResponse
    >
{
  private readonly logger = new Logger(SetActiveSignatureImageUseCase.name);

  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationMemberSignatureImage)
    private readonly memberSignatureImageModel: typeof OrganizationMemberSignatureImage,
    @InjectModel(SignatureImage)
    private readonly signatureImageModel: typeof SignatureImage,
    private readonly sequelize: Sequelize,
  ) {}

  async execute(
    params: SetActiveSignatureImageUseCaseParams,
  ): Promise<SetActiveSignatureImageUseCaseResponse> {
    const { organizationId, memberId, signatureImageId, transaction } = params;

    if (!transaction) {
      return this.sequelize.transaction(async (t) => {
        return this.execute({ ...params, transaction: t });
      });
    }

    // Verify member exists
    const member = await this.organizationMemberModel.findOne({
      where: {
        id: memberId,
        organizationId,
        isActive: true,
      },
      transaction,
    });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.signatureImage.memberNotFound',
      );
    }

    // Verify signature image exists and belongs to this member
    const signatureImage = await this.signatureImageModel.findOne({
      where: { id: signatureImageId },
      transaction,
    });

    if (!signatureImage) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.signatureImageNotFound',
      );
    }

    const memberSignatureImage = await this.memberSignatureImageModel.findOne({
      where: {
        organizationMemberId: memberId,
        signatureImageId,
      },
      transaction,
    });

    if (!memberSignatureImage) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.signatureNotFoundForMember',
      );
    }

    // Deactivate all other signature images for this member
    await this.memberSignatureImageModel.update(
      { isActive: false },
      {
        where: {
          organizationMemberId: memberId,
          id: { [Op.ne]: memberSignatureImage.id },
        },
        transaction,
      },
    );

    // Activate this signature image
    await memberSignatureImage.update({ isActive: true }, { transaction });

    this.logger.debug(
      `Activated signature image ${signatureImageId} for member ${memberId}`,
    );

    return {
      id: memberSignatureImage.id,
      isActive: true,
    };
  }
}
