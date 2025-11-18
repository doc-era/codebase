import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import SignatureImage, {
  SignatureImageType,
} from '../../../../../../database/models/signature-image.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationMemberSignatureImage from '../../../../../../database/models/organization-member-signature-image.model';
import { SignatureImageGeneratorService } from '../../services/signature-image-generator.service';
import { UploadFileUseCase } from '../../../../../storage/useCases/uploadFile.useCase';
import { randomUUID } from 'crypto';

export type CreateSignatureImageUseCaseParams = {
  organizationId: string;
  memberId: string;
  type: SignatureImageType;
  textData?: { name: string; font: string };
  imageFile?: Express.Multer.File;
  drawData?: string; // base64 PNG string
  userId: string;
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
    private readonly signatureImageGeneratorService: SignatureImageGeneratorService,
    private readonly uploadFileUseCase: UploadFileUseCase,
  ) {}

  async execute(
    params: CreateSignatureImageUseCaseParams,
  ): Promise<CreateSignatureImageUseCaseResponse> {
    const {
      organizationId,
      memberId,
      type,
      textData,
      imageFile,
      drawData,
      userId,
      transaction,
    } = params;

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
      throw new NotFoundException('Membro não encontrado na organização');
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
      userId,
      organizationId,
      transaction,
    });

    // Create signature image record
    const signatureImage = await this.signatureImageModel.create(
      {
        storageFileId: uploadedFile.id,
        type,
        metadata,
      },
      { transaction },
    );

    // Create association with member (not active by default)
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

    return {
      id: signatureImage.id,
      storageFileId: signatureImage.storageFileId,
      type: signatureImage.type,
      metadata: signatureImage.metadata,
      createdAt: signatureImage.createdAt,
    };
  }
}
