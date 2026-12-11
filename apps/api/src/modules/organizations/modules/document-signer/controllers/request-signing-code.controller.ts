import { Controller, Post, Param, Body, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { RequestSigningCodeUseCase } from '../useCases/request-signing-code.useCase';
import { RequestSigningCodeDto } from '../dto/external-signature.dto';
import { requestLocale } from '../../../../../shared/i18n/request-locale';
import { getClientIp } from '../../../../../shared/utils/get-client-ip';

@ApiTags('Public - Document Signer')
@Controller('public/sign')
export class RequestSigningCodeController {
  constructor(
    private readonly requestSigningCodeUseCase: RequestSigningCodeUseCase,
  ) {}

  @Post(':token/request-code')
  @ApiOperation({
    summary: 'Solicitar código de acesso para assinatura (público)',
    description:
      'Endpoint público que gera e envia um código de 6 dígitos por email para permitir acesso ao documento para assinatura. Código válido por 15 minutos e invalidado após 5 tentativas incorretas.',
  })
  async handle(
    @Param('token') token: string,
    @Body() body: RequestSigningCodeDto,
    @Req() request: Request,
  ) {
    return this.requestSigningCodeUseCase.execute({
      token,
      email: body.email,
      ipAddress: getClientIp(request),
      locale: requestLocale(request),
    });
  }
}
