import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { BIOMETRIC_GENERATE_THROTTLE } from '../../../shared/throttle/throttle-limits';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GenerateVerificationTokenUseCase } from '../useCases/generate-verification-token.useCase';
import { GenerateVerificationTokenDto } from '../dto/generate-verification-token.dto';

@ApiTags('Biometric Verification')
@Controller('biometric-verification/generate')
export class GenerateQRCodeController {
  constructor(
    private readonly generateVerificationTokenUseCase: GenerateVerificationTokenUseCase,
  ) {}

  @Post()
  @Throttle(BIOMETRIC_GENERATE_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate biometric verification QR code',
    description:
      'Generates a unique token and QR code for biometric verification of an external signer. The verification is bound to the signer that owns signerToken and can only be attached to that signer, once. The token is valid for 24 hours.',
  })
  @ApiResponse({
    status: 200,
    description: 'QR code generated successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        token: { type: 'string' },
        qrCodeDataUrl: {
          type: 'string',
          description: 'Data URL of QR code image',
        },
        verificationUrl: {
          type: 'string',
          description: 'Direct URL for verification',
        },
        expiresAt: { type: 'string', format: 'date-time' },
        status: {
          type: 'string',
          enum: ['pending', 'completed', 'expired', 'failed'],
        },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request',
  })
  async handle(@Body() body: GenerateVerificationTokenDto) {
    return this.generateVerificationTokenUseCase.execute({
      signerToken: body.signerToken,
    });
  }
}
