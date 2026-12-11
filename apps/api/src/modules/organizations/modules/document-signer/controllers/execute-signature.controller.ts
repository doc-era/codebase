import { Controller, Post, Param, Body, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ExecuteExternalSignatureUseCase } from '../useCases/execute-external-signature.useCase';
import { ExecuteSignatureDto } from '../dto/external-signature.dto';
import { requestLocale } from '../../../../../shared/i18n/request-locale';
import { getClientIp } from '../../../../../shared/utils/get-client-ip';

@ApiTags('Public - Document Signer')
@Controller('public/sign')
export class ExecuteSignatureController {
  constructor(
    private readonly executeExternalSignatureUseCase: ExecuteExternalSignatureUseCase,
  ) {}

  @Post(':token/execute')
  @ApiOperation({
    summary: 'Executar assinatura de documento (público)',
    description:
      'Endpoint público que executa a assinatura do documento usando o session token obtido após verificação do código de acesso e validando o CPF do signatário.',
  })
  async handle(
    @Param('token') token: string,
    @Body() body: ExecuteSignatureDto,
    @Req() request: Request,
  ) {
    return this.executeExternalSignatureUseCase.execute({
      token,
      sessionToken: body.sessionToken,
      cpf: body.cpf,
      signatureImageId: body.signatureImageId,
      ipAddress: getClientIp(request),
      userAgent: request.headers['user-agent'],
      locale: requestLocale(request),
    });
  }
}
