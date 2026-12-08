import { Controller, Post, Param, Body, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { VERIFY_CODE_THROTTLE } from '../../../../../shared/throttle/throttle-limits';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { VerifySigningCodeUseCase } from '../useCases/verify-signing-code.useCase';
import { VerifySigningCodeDto } from '../dto/external-signature.dto';
import { getClientIp } from '../../../../../shared/utils/get-client-ip';

@ApiTags('Public - Document Signer')
@Controller('public/sign')
export class VerifySigningCodeController {
  constructor(
    private readonly verifySigningCodeUseCase: VerifySigningCodeUseCase,
  ) {}

  @Post(':token/verify-code')
  @Throttle(VERIFY_CODE_THROTTLE)
  @ApiOperation({
    summary: 'Verificar código de acesso e obter documento (público)',
    description:
      'Endpoint público que valida o código de 6 dígitos e retorna um session token temporário junto com a URL do documento. Session token é válido por 15 minutos.',
  })
  async handle(
    @Param('token') token: string,
    @Body() body: VerifySigningCodeDto,
    @Req() request: Request,
  ) {
    return this.verifySigningCodeUseCase.execute({
      token,
      code: body.code,
      ipAddress: getClientIp(request),
    });
  }
}

