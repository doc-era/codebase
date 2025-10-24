import { Controller, Post, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../../modules/users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../../../modules/organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../../../modules/organizations/decorators/require-org-permission.decorator';
import { RestoreItemUseCase } from '../../useCases/trash/restore-item.useCase';

@ApiTags('Organizations - Documents - Trash')
@ApiBearerAuth()
@Controller('organizations/:orgId/trash/:itemType/:itemId')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class RestoreItemController {
  constructor(private readonly restoreItemUseCase: RestoreItemUseCase) {}

  @Post('restore')
  @RequireOrgPermission('documents.edit')
  @ApiOperation({ summary: 'Restaurar item da lixeira' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('itemType') itemType: 'document' | 'folder' | 'version',
    @Param('itemId') itemId: string,
  ) {
    return this.restoreItemUseCase.execute({
      itemId,
      itemType,
      organizationId,
    });
  }
}
