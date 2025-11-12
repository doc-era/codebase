import {
  Controller,
  Patch,
  Param,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { UpdateSignerBiometricVerificationUseCase } from '../useCases/update-signer-biometric-verification.useCase';
import { UpdateSignerBiometricVerificationDto } from '../dto/update-signer-biometric-verification.dto';

@ApiTags('Public - External Signatures')
@Controller('external-signatures')
export class UpdateSignerBiometricVerificationController {
  constructor(
    private readonly updateSignerBiometricVerificationUseCase: UpdateSignerBiometricVerificationUseCase,
  ) {}

  @Patch(':token/biometric-verification')
  @HttpCode(HttpStatus.OK)
  @ApiParam({
    name: 'token',
    description: 'Token de acesso do assinante externo',
    type: String,
  })
  @ApiOperation({
    summary:
      'Atualizar ID de verificação biométrica de um assinante externo',
    description:
      'Vincula um ID de verificação biométrica concluída a um assinante externo. Endpoint público que usa o token de assinatura para autenticação.',
  })
  @ApiResponse({
    status: 200,
    description: 'ID de verificação biométrica atualizado com sucesso',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        signerId: { type: 'string', format: 'uuid' },
        biometricVerificationId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Requisição inválida' })
  @ApiResponse({
    status: 404,
    description: 'Assinante ou verificação não encontrada',
  })
  async handle(
    @Param('token') token: string,
    @Body() body: UpdateSignerBiometricVerificationDto,
  ) {
    return this.updateSignerBiometricVerificationUseCase.execute({
      token,
      biometricVerificationId: body.biometricVerificationId,
    });
  }
}

