import { Controller, Post, Param, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../../modules/users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../../../modules/organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../../../modules/organizations/decorators/require-org-permission.decorator';
import { RestoreItemUseCase } from '../../useCases/trash/restore-item.useCase';
import {
  TrashAccessService,
  TrashItemType,
} from '../../useCases/trash/trash-access.service';

@ApiTags('Organizations - Documents - Trash')
@ApiBearerAuth()
@Controller('organizations/:orgId/trash/:itemType/:itemId')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class RestoreItemController {
  constructor(
    private readonly restoreItemUseCase: RestoreItemUseCase,
    private readonly trashAccess: TrashAccessService,
  ) {}

  @Post('restore')
  @RequireOrgPermission('documents.edit')
  @ApiOperation({ summary: 'Restaurar item da lixeira' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('itemType') itemType: TrashItemType,
    @Param('itemId') itemId: string,
    @Request() req: any,
  ) {
    // Only items the member could see before deletion can be acted on.
    await this.trashAccess.assertVisible({
      organizationId,
      userId: req.user.id,
      itemType,
      itemId,
    });
    return this.restoreItemUseCase.execute({
      itemId,
      itemType,
      organizationId,
    });
  }
}
