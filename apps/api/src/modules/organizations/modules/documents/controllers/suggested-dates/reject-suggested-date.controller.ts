import { Controller, Patch, Param, Body, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { RejectSuggestedDateDto } from '../../dto/reject-suggested-date.dto';
import { RejectSuggestedDateUseCase } from '../../useCases/suggested-dates/reject-suggested-date.useCase';

@ApiTags('Organizations - Documents - Suggested Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/suggested-dates')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class RejectSuggestedDateController {
  constructor(
    private readonly rejectSuggestedDateUseCase: RejectSuggestedDateUseCase,
  ) {}

  @Patch(':id/reject')
  @RequireOrgPermission('dates.edit')
  @ApiOperation({
    summary: 'Rejeitar data sugerida',
    description:
      'Rejeita uma data sugerida com motivo opcional. A data não será criada no documento.',
  })
  @ApiResponse({
    status: 200,
    description: 'Data rejeitada com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Data já foi aceita ou rejeitada',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Data sugerida não encontrada',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') suggestedDateId: string,
    @Body() body: RejectSuggestedDateDto,
  ) {
    return this.rejectSuggestedDateUseCase.execute({
      organizationId,
      suggestedDateId,
      reason: body.reason,
    });
  }
}
