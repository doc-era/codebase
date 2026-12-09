import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { ListSuggestedDatesDto } from '../../dto/list-suggested-dates.dto';
import { ListSuggestedDatesUseCase } from '../../useCases/suggested-dates/list-suggested-dates.useCase';

@ApiTags('Organizations - Documents - Suggested Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/suggested-dates')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListSuggestedDatesController {
  constructor(
    private readonly listSuggestedDatesUseCase: ListSuggestedDatesUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('dates.view')
  @ApiOperation({
    summary: 'Listar datas sugeridas de um documento',
    description:
      'Retorna a lista de datas extraídas automaticamente do documento pelo OCR',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de datas sugeridas retornada com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Query() query: ListSuggestedDatesDto,
  ) {
    return this.listSuggestedDatesUseCase.execute({
      organizationId,
      documentId,
      ...query,
    });
  }
}
