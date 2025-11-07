import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GenerateDownloadUrlUseCase } from '../useCases/generate-download-url.useCase';

@ApiTags('Public - Document Download')
@Controller('public/download')
export class DownloadDocumentFileController {
  constructor(
    private readonly generateDownloadUrlUseCase: GenerateDownloadUrlUseCase,
  ) {}

  @Get(':token/file')
  @ApiOperation({ summary: 'Gerar URL de download do documento assinado' })
  @ApiResponse({ status: 200, description: 'URL gerada com sucesso' })
  @ApiResponse({ status: 401, description: 'Sessão inválida ou expirada' })
  @ApiResponse({ status: 404, description: 'Documento não encontrado' })
  async handle(@Param('token') token: string) {
    return this.generateDownloadUrlUseCase.execute({ token });
  }
}









