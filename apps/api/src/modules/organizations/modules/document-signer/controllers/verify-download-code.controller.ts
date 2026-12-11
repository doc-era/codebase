import { Controller, Post, Param, Body, Req } from '@nestjs/common';
import { Request } from 'express';
import { requestLocale } from '../../../../../shared/i18n/request-locale';
import { Throttle } from '@nestjs/throttler';
import { VERIFY_CODE_THROTTLE } from '../../../../../shared/throttle/throttle-limits';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { VerifyDownloadCodeUseCase } from '../useCases/verify-download-code.useCase';
import { VerifyDownloadCodeDto } from '../dto/document-download.dto';

@ApiTags('Public - Document Download')
@Controller('public/download')
export class VerifyDownloadCodeController {
  constructor(
    private readonly verifyDownloadCodeUseCase: VerifyDownloadCodeUseCase,
  ) {}

  @Post(':token/verify-code')
  @Throttle(VERIFY_CODE_THROTTLE)
  @ApiOperation({ summary: 'Verificar código de acesso para download' })
  @ApiResponse({ status: 200, description: 'Código verificado com sucesso' })
  @ApiResponse({ status: 400, description: 'Código inválido ou expirado' })
  @ApiResponse({ status: 404, description: 'Token inválido ou expirado' })
  async handle(
    @Param('token') token: string,
    @Body() body: VerifyDownloadCodeDto,
    @Req() request: Request,
  ) {
    return this.verifyDownloadCodeUseCase.execute({
      token,
      code: body.code,
      locale: requestLocale(request),
    });
  }
}
