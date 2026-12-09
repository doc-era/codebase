import {
  Controller,
  Patch,
  Param,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { AcceptSuggestedDateDto } from '../../dto/accept-suggested-date.dto';
import { AcceptSuggestedDateUseCase } from '../../useCases/suggested-dates/accept-suggested-date.useCase';

@ApiTags('Organizations - Documents - Suggested Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/suggested-dates')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class AcceptSuggestedDateController {
  constructor(
    private readonly acceptSuggestedDateUseCase: AcceptSuggestedDateUseCase,
  ) {}

  @Patch(':id/accept')
  @RequireOrgPermission('dates.create')
  @ApiOperation({
    summary: 'Aceitar data sugerida',
    description:
      'Aceita uma data sugerida e cria um registro de data no documento. Permite editar o rótulo antes de aceitar.',
  })
  @ApiResponse({
    status: 200,
    description: 'Data aceita com sucesso',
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
    @Body() body: AcceptSuggestedDateDto,
    @Request() req: any,
  ) {
    return this.acceptSuggestedDateUseCase.execute({
      organizationId,
      suggestedDateId,
      userId: req.user.id,
      customLabel: body.customLabel,
    });
  }
}
