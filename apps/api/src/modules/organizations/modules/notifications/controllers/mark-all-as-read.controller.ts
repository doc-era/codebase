import {
  Controller,
  Patch,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { MarkAllAsReadUseCase } from '../useCases/mark-all-as-read.useCase';
import { GetCurrentMemberUseCase } from '../useCases/get-current-member.useCase';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class MarkAllAsReadController {
  constructor(
    private readonly markAllAsReadUseCase: MarkAllAsReadUseCase,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  @Patch('mark-all-read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Marcar todas as notificações como lidas',
    description: 'Marca todas as notificações não lidas do membro como lidas',
  })
  @ApiResponse({
    status: 200,
    description: 'Todas as notificações marcadas como lidas',
    schema: {
      type: 'object',
      properties: {
        updatedCount: { type: 'number', example: 10 },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  async handle(@Param('orgId') organizationId: string, @Request() req: any) {
    const currentMemberId = await this.getCurrentMemberUseCase.execute({
      userId: req.user.id,
      organizationId,
    });

    return this.markAllAsReadUseCase.execute({
      organizationId,
      currentMemberId,
    });
  }
}
