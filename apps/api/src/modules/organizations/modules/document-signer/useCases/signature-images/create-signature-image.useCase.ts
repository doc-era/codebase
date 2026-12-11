import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import SignatureImage, {
  SignatureImageType,
} from '../../../../../../database/models/signature-image.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import SignatureRequestSigner from '../../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../../database/models/signature-request.model';
import { SignatureImageGeneratorService } from '../../services/signature-image-generator.service';
import { UploadFileUseCase } from '../../../../../storage/useCases/uploadFile.useCase';
import { randomUUID } from 'crypto';
import { AppException } from '../../../../../../shared/i18n/app.exception';

export type CreateSignatureImageUseCaseParams = {
  organizationId?: string;
  memberId?: string;
  signerId?: string; // For external signers
  type: SignatureImageType;
  textData?: { name: string; font: string };
  imageFile?: Express.Multer.File;
  drawData?: string; // base64 PNG string
  userId?: string;
  transaction?: Transaction;
};

export type CreateSignatureImageUseCaseResponse = {
  id: string;
  storageFileId: string;
  type: SignatureImageType;
  metadata: Record<string, any>;
  createdAt: Date;
};

@Injectable()
export class CreateSignatureImageUseCase
  implements
    IUseCase<
      CreateSignatureImageUseCaseParams,
      CreateSignatureImageUseCaseResponse
    >
{
  private readonly logger = new Logger(CreateSignatureImageUseCase.name);

  constructor(
    @InjectModel(SignatureImage)
    private readonly signatureImageModel: typeof SignatureImage,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationMemberSignatureImage)
    private readonly memberSignatureImageModel: typeof OrganizationMemberSignatureImage,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    private readonly signatureImageGeneratorService: SignatureImageGeneratorService,
    private readonly uploadFileUseCase: UploadFileUseCase,
  ) {}

  async execute(
    params: CreateSignatureImageUseCaseParams,
  ): Promise<CreateSignatureImageUseCaseResponse> {
    const {
      organizationId,
      memberId,
      signerId,
      type,
      textData,
      imageFile,
      drawData,
      userId,
      transaction,
    } = params;

    // Validate that either memberId or signerId is provided, but not both
    if (!memberId && !signerId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signatureImage.memberOrSignerRequired',
      );
    }
    if (memberId && signerId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signatureImage.onlyOneOfMemberSigner',
      );
    }

    let finalOrganizationId: string | undefined;
    let finalUserId: string | undefined;

    // Handle organization member case
    if (memberId) {
      if (!organizationId) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.signatureImage.organizationIdRequired',
        );
      }
      if (!userId) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.signatureImage.userIdRequired',
        );
      }

      // Verify member exists and belongs to organization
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

      finalOrganizationId = organizationId;
      finalUserId = userId;
    }

    // Handle external signer case
    if (signerId) {
      const signer = await this.signerModel.findOne({
        where: { id: signerId, isExternal: true },
        include: [
          {
            model: SignatureRequest,
            as: 'signatureRequest',
          },
        ],
        transaction,
      });

      if (!signer) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.signing.signatureImage.externalSignerNotFound',
        );
      }

      finalOrganizationId = signer.signatureRequest?.organizationId;
      finalUserId = undefined; // External signers don't have userId
    }

    // Generate PNG image buffer
    const imageBuffer =
      await this.signatureImageGeneratorService.generateSignatureImage(type, {
        textData,
        imageFile,
        drawData,
      });

    // Prepare metadata
    const metadata: Record<string, any> = {};
    if (type === SignatureImageType.TEXT && textData) {
      metadata.font = textData.font;
      metadata.name = textData.name;
    }

    // Create a file-like object for upload
    const fileName = `signature-${randomUUID()}.png`;
    const fileForUpload: Express.Multer.File = {
      fieldname: 'signature',
      originalname: fileName,
      encoding: '7bit',
      mimetype: 'image/png',
      size: imageBuffer.length,
      buffer: imageBuffer,
      destination: '',
      filename: fileName,
      path: '',
      stream: null as any,
    };

    // Upload to S3
    const uploadedFile = await this.uploadFileUseCase.execute({
      file: fileForUpload,
      folder: 'signature-images',
      userId: finalUserId,
      organizationId: finalOrganizationId,
      transaction,
    });

    // Create signature image record
    const signatureImage = await this.signatureImageModel.create(
      {
        storageFileId: uploadedFile.id,
        type,
        metadata,
        // Owner for external signers; checked when the image is used to sign
        signerId: signerId ?? null,
      },
      { transaction },
    );

    // Create association with member (if memberId provided)
    if (memberId) {
      await this.memberSignatureImageModel.create(
        {
          organizationMemberId: memberId,
          signatureImageId: signatureImage.id,
          isActive: false,
        },
        { transaction },
      );

      this.logger.debug(
        `Created signature image ${signatureImage.id} for member ${memberId}`,
      );
    } else if (signerId) {
      // For external signers, ownership is recorded on the image (signerId)
      // and the signatureImageId is stored on the signer when they sign
      this.logger.debug(
        `Created signature image ${signatureImage.id} for external signer ${signerId}`,
      );
    }

    return {
      id: signatureImage.id,
      storageFileId: signatureImage.storageFileId,
      type: signatureImage.type,
      metadata: signatureImage.metadata,
      createdAt: signatureImage.createdAt,
    };
  }
}
