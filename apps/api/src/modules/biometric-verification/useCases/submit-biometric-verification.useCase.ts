import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';
import { UploadFileUseCase } from '../../storage/useCases/uploadFile.useCase';
import { RekognitionService } from '../services/rekognition.service';

type Params = {
  token: string;
  documentPhoto: Express.Multer.File;
  selfiePhoto: Express.Multer.File;
  ipAddress?: string;
  userAgent?: string;
};

type Response = {
  verificationId: string;
  success: boolean;
  isMatch: boolean;
  similarityScore: number;
  confidenceScore: number;
  message: string;
  status: BiometricVerificationStatus;
};

@Injectable()
export class SubmitBiometricVerificationUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(SubmitBiometricVerificationUseCase.name);

  constructor(
    @InjectModel(BiometricVerification)
    private readonly biometricVerificationModel: typeof BiometricVerification,
    private readonly uploadFileUseCase: UploadFileUseCase,
    private readonly rekognitionService: RekognitionService,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    // Transaction wrapper for data consistency
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { token, documentPhoto, selfiePhoto, ipAddress, userAgent } = params;

    this.logger.log(`Processing biometric verification for token: ${token}`);

    // 1. Find and validate verification record
    const verification = await this.biometricVerificationModel.findOne({
      where: { token },
      transaction,
    });

    if (!verification) {
      throw new NotFoundException(
        'Token de verificação não encontrado ou inválido',
      );
    }

    // 2. Check if token has already been used
    if (verification.usedAt) {
      throw new BadRequestException(
        'Este token já foi utilizado e não pode ser reutilizado',
      );
    }

    // 3. Check if token has expired
    const now = new Date();
    if (now > verification.expiresAt) {
      await verification.update(
        { verificationStatus: BiometricVerificationStatus.EXPIRED },
        { transaction },
      );
      throw new BadRequestException('Token de verificação expirado');
    }

    // 4. Check token is in pending status
    if (
      verification.verificationStatus !== BiometricVerificationStatus.PENDING
    ) {
      throw new BadRequestException(
        `Token de verificação está no estado: ${verification.verificationStatus}`,
      );
    }

    // 5. Validate photos
    this.validatePhoto(documentPhoto, 'Foto do documento');
    this.validatePhoto(selfiePhoto, 'Foto de selfie');

    this.logger.debug('Uploading document photo to S3...');

    // 6. Upload document photo to S3
    const documentPhotoRecord = await this.uploadFileUseCase.execute({
      file: documentPhoto,
      folder: 'biometric-verifications/documents',
      organizationId: undefined,
      transaction,
    });

    this.logger.debug('Uploading selfie photo to S3...');

    // 7. Upload selfie to S3
    const selfiePhotoRecord = await this.uploadFileUseCase.execute({
      file: selfiePhoto,
      folder: 'biometric-verifications/selfies',
      organizationId: undefined,
      transaction,
    });

    this.logger.debug('Comparing faces with AWS Rekognition...');

    let comparisonResult;
    let status: BiometricVerificationStatus;

    try {
      // 8. Compare faces using AWS Rekognition
      // Use bytes directly in local mode (development), S3 keys in production
      if (this.rekognitionService.isLocalMode()) {
        this.logger.debug('Using local mode (bytes) for Rekognition');
        comparisonResult = await this.rekognitionService.compareFacesWithBytes(
          documentPhoto.buffer,
          selfiePhoto.buffer,
        );
      } else {
        this.logger.debug('Using S3 mode for Rekognition');
        comparisonResult = await this.rekognitionService.compareFaces(
          documentPhotoRecord.key,
          selfiePhotoRecord.key,
        );
      }

      status = comparisonResult.isMatch
        ? BiometricVerificationStatus.COMPLETED
        : BiometricVerificationStatus.FAILED;

      this.logger.log(
        `Face comparison completed: isMatch=${comparisonResult.isMatch}, similarity=${comparisonResult.similarityScore}%`,
      );
    } catch (error) {
      this.logger.error('Error during face comparison', error);
      status = BiometricVerificationStatus.FAILED;
      comparisonResult = {
        isMatch: false,
        similarityScore: 0,
        confidenceScore: 0,
        fullResponse: {},
      };
    }

    // 9. Update verification record with results
    await verification.update(
      {
        documentPhotoFileId: documentPhotoRecord.id,
        selfiePhotoFileId: selfiePhotoRecord.id,
        similarityScore: comparisonResult.similarityScore,
        confidenceScore: comparisonResult.confidenceScore,
        isMatch: comparisonResult.isMatch,
        verificationStatus: status,
        usedAt: now,
        rekognitionResponse: comparisonResult.fullResponse as any,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      },
      { transaction },
    );

    this.logger.log(
      `Biometric verification completed: ${verification.id}, status: ${status}`,
    );

    // TODO: Emit websocket event for real-time notification
    // This will be implemented when websocket functionality is added
    // await this.websocketGateway.emitVerificationCompleted({
    //   verificationId: verification.id,
    //   isMatch: comparisonResult.isMatch,
    // });

    const message = comparisonResult.isMatch
      ? 'Verificação biométrica bem-sucedida! As fotos correspondem.'
      : 'Verificação biométrica falhou. As fotos não correspondem ou não puderam ser comparadas.';

    return {
      verificationId: verification.id,
      success: status === BiometricVerificationStatus.COMPLETED,
      isMatch: comparisonResult.isMatch,
      similarityScore: comparisonResult.similarityScore,
      confidenceScore: comparisonResult.confidenceScore,
      message,
      status,
    };
  }

  /**
   * Validate uploaded photo file
   */
  private validatePhoto(photo: Express.Multer.File, photoType: string): void {
    if (!photo) {
      throw new BadRequestException(`${photoType} é obrigatória`);
    }

    // Check file size (max 10MB)
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    if (photo.size > MAX_SIZE) {
      throw new BadRequestException(
        `${photoType} excede o tamanho máximo de 10MB`,
      );
    }

    // Check file type (only images)
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedMimeTypes.includes(photo.mimetype)) {
      throw new BadRequestException(
        `${photoType} deve ser uma imagem (JPEG ou PNG)`,
      );
    }

    this.logger.debug(
      `${photoType} validated: ${photo.originalname}, size: ${(photo.size / 1024).toFixed(2)}KB`,
    );
  }
}
