import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import SignatureImage from '../../../../../../database/models/signature-image.model';

export type DeleteSignatureImageUseCaseParams = {
  organizationId: string;
  memberId: string;
  signatureImageId: string;
  transaction?: Transaction;
};

export type DeleteSignatureImageUseCaseResponse = void;

@Injectable()
export class DeleteSignatureImageUseCase
  implements
    IUseCase<
      DeleteSignatureImageUseCaseParams,
      DeleteSignatureImageUseCaseResponse
    >
{
  private readonly logger = new Logger(DeleteSignatureImageUseCase.name);

  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationMemberSignatureImage)
    private readonly memberSignatureImageModel: typeof OrganizationMemberSignatureImage,
    @InjectModel(SignatureImage)
    private readonly signatureImageModel: typeof SignatureImage,
  ) {}

  async execute(
    params: DeleteSignatureImageUseCaseParams,
  ): Promise<DeleteSignatureImageUseCaseResponse> {
    const { organizationId, memberId, signatureImageId, transaction } = params;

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
    const memberSignatureImage = await this.memberSignatureImageModel.findOne({
      where: {
        organizationMemberId: memberId,
        signatureImageId,
      },
      include: [
        {
          model: SignatureImage,
          as: 'signatureImage',
        },
      ],
      transaction,
    });

    if (!memberSignatureImage) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.signatureNotFoundForMember',
      );
    }

    // Check if it's active - warn but allow deletion
    if (memberSignatureImage.isActive) {
      this.logger.warn(
        `Deleting active signature image ${signatureImageId} for member ${memberId}`,
      );
    }

    // Delete the association
    await memberSignatureImage.destroy({ transaction });

    // The signature image itself is intentionally kept even if no other member
    // uses it (might be reused later).
    // The storage file will be cleaned up by a separate cleanup job if needed

    this.logger.debug(
      `Deleted signature image association ${signatureImageId} for member ${memberId}`,
    );
  }
}
