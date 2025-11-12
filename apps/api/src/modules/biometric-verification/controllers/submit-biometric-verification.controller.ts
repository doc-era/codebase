import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
  Req,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiConsumes,
} from '@nestjs/swagger';
import { SubmitBiometricVerificationUseCase } from '../useCases/submit-biometric-verification.useCase';
import { SubmitBiometricVerificationDto } from '../dto/submit-biometric-verification.dto';
import { Request } from 'express';

@ApiTags('Biometric Verification')
@Controller('biometric-verification/submit')
export class SubmitBiometricVerificationController {
  constructor(
    private readonly submitBiometricVerificationUseCase: SubmitBiometricVerificationUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'documentPhoto', maxCount: 1 },
      { name: 'selfiePhoto', maxCount: 1 },
    ]),
  )
  @ApiOperation({
    summary: 'Submit biometric verification',
    description:
      'Submit document photo and selfie for biometric verification. Compares faces using AWS Rekognition.',
  })
  @ApiResponse({
    status: 200,
    description: 'Verification processed successfully',
    schema: {
      type: 'object',
      properties: {
        verificationId: { type: 'string', format: 'uuid' },
        success: { type: 'boolean' },
        isMatch: { type: 'boolean' },
        similarityScore: { type: 'number' },
        confidenceScore: { type: 'number' },
        message: { type: 'string' },
        status: {
          type: 'string',
          enum: ['pending', 'completed', 'expired', 'failed'],
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid request - token expired, already used, or invalid photos',
  })
  @ApiResponse({
    status: 404,
    description: 'Token not found',
  })
  async handle(
    @Body() body: SubmitBiometricVerificationDto,
    @UploadedFiles()
    files: {
      documentPhoto?: Express.Multer.File[];
      selfiePhoto?: Express.Multer.File[];
    },
    @Req() req: Request,
  ) {
    // Validate uploaded files
    if (!files?.documentPhoto || !files.documentPhoto[0]) {
      throw new BadRequestException('Foto do documento é obrigatória');
    }

    if (!files?.selfiePhoto || !files.selfiePhoto[0]) {
      throw new BadRequestException('Foto de selfie é obrigatória');
    }

    // Extract IP and user agent
    const ipAddress =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      (req.headers['x-real-ip'] as string) ||
      req.socket.remoteAddress ||
      undefined;

    const userAgent = req.headers['user-agent'] || undefined;

    return this.submitBiometricVerificationUseCase.execute({
      token: body.token,
      documentPhoto: files.documentPhoto[0],
      selfiePhoto: files.selfiePhoto[0],
      ipAddress,
      userAgent,
    });
  }
}
