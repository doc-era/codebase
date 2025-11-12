import { Controller, Get, Param, HttpCode, HttpStatus } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { GetSignerStatusByTokenUseCase } from '../useCases/get-signer-status-by-token.useCase';

@ApiTags('Public - External Signatures')
@Controller('external-signatures')
export class GetSignerStatusController {
  constructor(
    private readonly getSignerStatusByTokenUseCase: GetSignerStatusByTokenUseCase,
  ) {}

  @Get(':token/status')
  @HttpCode(HttpStatus.OK)
  @ApiParam({
    name: 'token',
    description: 'Token de acesso do assinante externo',
    type: String,
  })
  @ApiOperation({
    summary: 'Obter status do assinante externo',
    description:
      'Retorna informações sobre o status do assinante, incluindo se já possui verificação biométrica. Endpoint público que usa o token de assinatura para autenticação.',
  })
  @ApiResponse({
    status: 200,
    description: 'Status do assinante retornado com sucesso',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        signatureRequestId: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        email: { type: 'string', format: 'email' },
        status: {
          type: 'string',
          enum: ['pending', 'signed', 'declined'],
        },
        biometricVerificationId: {
          type: 'string',
          format: 'uuid',
          nullable: true,
        },
        signedAt: {
          type: 'string',
          format: 'date-time',
          nullable: true,
        },
        declinedAt: {
          type: 'string',
          format: 'date-time',
          nullable: true,
        },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Token expirado' })
  @ApiResponse({ status: 404, description: 'Assinante não encontrado' })
  async handle(@Param('token') token: string) {
    return this.getSignerStatusByTokenUseCase.execute({ token });
  }
}

