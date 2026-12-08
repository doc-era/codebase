import { Controller, Get, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { CheckVerificationStatusUseCase } from '../useCases/check-verification-status.useCase';

@ApiTags('Biometric Verification')
@Controller('biometric-verification/status')
export class GetVerificationStatusController {
  constructor(
    private readonly checkVerificationStatusUseCase: CheckVerificationStatusUseCase,
  ) {}

  @Get(':token')
  @HttpCode(HttpStatus.OK)
  @ApiParam({
    name: 'token',
    description: 'Verification token',
    type: 'string',
  })
  @ApiOperation({
    summary: 'Get verification status',
    description:
      'Check the status of a biometric verification by token. Used for polling.',
  })
  @ApiResponse({
    status: 200,
    description: 'Verification status retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        status: {
          type: 'string',
          enum: ['pending', 'completed', 'expired', 'failed'],
        },
        isMatch: { type: 'boolean', nullable: true },
        similarityScore: { type: 'number', nullable: true },
        confidenceScore: { type: 'number', nullable: true },
        usedAt: { type: 'string', format: 'date-time', nullable: true },
        expiresAt: { type: 'string', format: 'date-time' },
        isExpired: { type: 'boolean' },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Token not found',
  })
  async handle(@Param('token') token: string) {
    return this.checkVerificationStatusUseCase.execute({ token });
  }
}
