import { Controller, Delete, Param, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../../modules/users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../../../modules/organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../../../modules/organizations/decorators/require-org-permission.decorator';
import { EmptyTrashUseCase } from '../../useCases/trash/empty-trash.useCase';

@ApiTags('Organizations - Documents - Trash')
@ApiBearerAuth()
@Controller('organizations/:orgId/trash')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class EmptyTrashController {
  constructor(private readonly emptyTrashUseCase: EmptyTrashUseCase) {}

  @Delete()
  @RequireOrgPermission('documents.delete')
  @ApiOperation({ summary: 'Esvaziar lixeira' })
  async handle(@Param('orgId') organizationId: string, @Request() req: any) {
    return this.emptyTrashUseCase.execute({
      organizationId,
      userId: req.user.id,
    });
  }
}
