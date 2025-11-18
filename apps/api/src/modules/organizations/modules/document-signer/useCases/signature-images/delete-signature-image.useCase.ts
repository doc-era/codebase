import { Injectable, Logger, NotFoundException } from '@nestjs/common';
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
      throw new NotFoundException('Membro não encontrado na organização');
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
      throw new NotFoundException('Assinatura não encontrada para este membro');
    }

    // Check if it's active - warn but allow deletion
    if (memberSignatureImage.isActive) {
      this.logger.warn(
        `Deleting active signature image ${signatureImageId} for member ${memberId}`,
      );
    }

    // Delete the association
    await memberSignatureImage.destroy({ transaction });

    // Check if this signature image is used by other members
    const otherAssociations = await this.memberSignatureImageModel.count({
      where: {
        signatureImageId,
      },
      transaction,
    });

    // If no other associations, we could delete the signature image itself
    // But for safety, we'll keep it (might be reused later)
    // The storage file will be cleaned up by a separate cleanup job if needed

    this.logger.debug(
      `Deleted signature image association ${signatureImageId} for member ${memberId}`,
    );
  }
}
