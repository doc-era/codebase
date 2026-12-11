import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import SignatureImage from '../../../../../../database/models/signature-image.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { Sequelize } from 'sequelize-typescript';

export type GetMemberSignatureImageUseCaseParams = {
  organizationId: string;
  memberId: string;
};

export type GetMemberSignatureImageUseCaseResponse = {
  id: string;
  storageFileId: string;
  type: string;
  metadata: Record<string, any>;
  storageFile: {
    id: string;
    key: string;
    url?: string;
  };
  createdAt: Date;
} | null;

@Injectable()
export class GetMemberSignatureImageUseCase
  implements
    IUseCase<
      GetMemberSignatureImageUseCaseParams,
      GetMemberSignatureImageUseCaseResponse
    >
{
  private readonly logger = new Logger(GetMemberSignatureImageUseCase.name);

  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationMemberSignatureImage)
    private readonly memberSignatureImageModel: typeof OrganizationMemberSignatureImage,
    private readonly sequelize: Sequelize,
  ) {}

  async execute(
    params: GetMemberSignatureImageUseCaseParams,
    transaction?: Transaction,
  ): Promise<GetMemberSignatureImageUseCaseResponse> {
    if (!transaction) {
      return this.sequelize.transaction(async (t) => {
        return this.execute({ ...params }, t);
      });
    }

    const { organizationId, memberId } = params;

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

    // Find active signature image
    const memberSignatureImage = await this.memberSignatureImageModel.findOne({
      where: {
        organizationMemberId: memberId,
        isActive: true,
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
      transaction,
    });

    if (!memberSignatureImage || !memberSignatureImage.signatureImage) {
      return null;
    }

    const signatureImage = memberSignatureImage.signatureImage;

    // The image must have been made by this member's own user. Before
    // signature-image routes checked :memberId, another member could attach
    // an image to someone else; such an image is never used to sign.
    if (signatureImage.storageFile?.uploadedBy !== member.userId) {
      this.logger.warn(
        `Ignoring signature image ${signatureImage.id} of member ${memberId}: not uploaded by the member`,
      );
      return null;
    }

    return {
      id: signatureImage.id,
      storageFileId: signatureImage.storageFileId,
      type: signatureImage.type,
      metadata: signatureImage.metadata,
      storageFile: {
        id: signatureImage.storageFile.id,
        key: signatureImage.storageFile.key,
        url: signatureImage.storageFile.key, // URL will be generated via signed URL if needed
      },
      createdAt: signatureImage.createdAt,
    };
  }
}
