import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import SignatureImage from '../../../../../../database/models/signature-image.model';
import StorageFile from '../../../../../../database/models/storage-file.model';

export type ListMemberSignatureImagesUseCaseParams = {
  organizationId: string;
  memberId: string;
  transaction?: Transaction;
};

export type ListMemberSignatureImagesUseCaseResponse = {
  id: string;
  storageFileId: string;
  type: string;
  metadata: Record<string, unknown>;
  isActive: boolean;
  storageFile: {
    id: string;
    key: string;
  };
  createdAt: Date;
}[];

@Injectable()
export class ListMemberSignatureImagesUseCase
  implements
    IUseCase<
      ListMemberSignatureImagesUseCaseParams,
      ListMemberSignatureImagesUseCaseResponse
    >
{
  private readonly logger = new Logger(ListMemberSignatureImagesUseCase.name);

  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationMemberSignatureImage)
    private readonly memberSignatureImageModel: typeof OrganizationMemberSignatureImage,
  ) {}

  async execute(
    params: ListMemberSignatureImagesUseCaseParams,
  ): Promise<ListMemberSignatureImagesUseCaseResponse> {
    const { organizationId, memberId, transaction } = params;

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

    // Find all signature images for this member
    const memberSignatureImages = await this.memberSignatureImageModel.findAll({
      where: {
        organizationMemberId: memberId,
      },
      include: [
        {
          model: SignatureImage,
          as: 'signatureImage',
          include: [
            {
              model: StorageFile,
              as: 'storageFile',
            },
          ],
        },
      ],
      order: [['createdAt', 'DESC']],
      transaction,
    });

    return memberSignatureImages.map((msi) => ({
      id: msi.signatureImage.id,
      storageFileId: msi.signatureImage.storageFileId,
      type: msi.signatureImage.type,
      metadata: msi.signatureImage.metadata,
      isActive: msi.isActive,
      storageFile: {
        id: msi.signatureImage.storageFile.id,
        key: msi.signatureImage.storageFile.key,
      },
      createdAt: msi.signatureImage.createdAt,
    }));
  }
}
