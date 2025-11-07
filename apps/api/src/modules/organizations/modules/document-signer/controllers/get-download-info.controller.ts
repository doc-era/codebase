import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GetDownloadInfoByTokenUseCase } from '../useCases/get-download-info-by-token.useCase';

@ApiTags('Public - Document Download')
@Controller('public/download')
export class GetDownloadInfoController {
  constructor(
    private readonly getDownloadInfoByTokenUseCase: GetDownloadInfoByTokenUseCase,
  ) {}

  @Get(':token/info')
  @ApiOperation({
    summary: 'Obter informações do documento para download por token',
  })
  @ApiResponse({ status: 200, description: 'Informações obtidas com sucesso' })
  @ApiResponse({ status: 404, description: 'Token inválido ou expirado' })
  async handle(@Param('token') token: string) {
    return this.getDownloadInfoByTokenUseCase.execute({ token });
  }
}








