import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { GetDocumentStatsUseCase } from '../../useCases/documents/get-document-stats.useCase';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard)
export class GetDocumentStatsController {
  constructor(
    private readonly getDocumentStatsUseCase: GetDocumentStatsUseCase,
  ) {}

  @Get(':documentId/stats')
  @ApiOperation({
    summary: 'Obter estatísticas do documento',
    description:
      'Retorna contagem de versões e tamanho total dos arquivos do documento',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
  ) {
    return this.getDocumentStatsUseCase.execute({
      organizationId,
      documentId,
    });
  }
}
