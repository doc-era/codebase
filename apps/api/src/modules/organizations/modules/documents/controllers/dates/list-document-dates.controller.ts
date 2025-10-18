import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ListDocumentDatesUseCase } from '../../useCases/dates/list-document-dates.useCase';

@ApiTags('Organizations - Documents - Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates')
@UseGuards(JwtAuthGuard)
export class ListDocumentDatesController {
  constructor(
    private readonly listDocumentDatesUseCase: ListDocumentDatesUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar datas do documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
  ) {
    return this.listDocumentDatesUseCase.execute({
      organizationId,
      documentId,
    });
  }
}
