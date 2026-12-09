import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { GetPendingDatesCountUseCase } from '../../useCases/suggested-dates/get-pending-dates-count.useCase';

@ApiTags('Organizations - Documents - Suggested Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/suggested-dates')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetPendingCountController {
  constructor(
    private readonly getPendingDatesCountUseCase: GetPendingDatesCountUseCase,
  ) {}

  @Get('pending-count')
  @RequireOrgPermission('dates.view')
  @ApiOperation({
    summary: 'Obter contagem de datas pendentes',
    description:
      'Retorna a quantidade de datas sugeridas que ainda não foram revisadas',
  })
  @ApiResponse({
    status: 200,
    description: 'Contagem retornada com sucesso',
    schema: {
      type: 'object',
      properties: {
        count: { type: 'number', example: 3 },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
  ) {
    return this.getPendingDatesCountUseCase.execute({
      organizationId,
      documentId,
    });
  }
}
