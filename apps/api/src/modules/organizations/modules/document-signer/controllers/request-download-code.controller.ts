import { Controller, Post, Param, Body, Req } from '@nestjs/common';
import { Request } from 'express';
import { requestLocale } from '../../../../../shared/i18n/request-locale';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { RequestDownloadCodeUseCase } from '../useCases/request-download-code.useCase';
import { RequestDownloadCodeDto } from '../dto/document-download.dto';

@ApiTags('Public - Document Download')
@Controller('public/download')
export class RequestDownloadCodeController {
  constructor(
    private readonly requestDownloadCodeUseCase: RequestDownloadCodeUseCase,
  ) {}

  @Post(':token/request-code')
  @ApiOperation({ summary: 'Solicitar código de acesso para download' })
  @ApiResponse({ status: 200, description: 'Código enviado com sucesso' })
  @ApiResponse({ status: 404, description: 'Token inválido ou expirado' })
  @ApiResponse({ status: 429, description: 'Muitas solicitações' })
  async handle(
    @Param('token') token: string,
    @Body() body: RequestDownloadCodeDto,
    @Req() request: Request,
  ) {
    return this.requestDownloadCodeUseCase.execute({
      token,
      email: body.email,
      locale: requestLocale(request),
    });
  }
}
