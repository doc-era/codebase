import { Controller, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../../modules/users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../../../modules/organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../../../modules/organizations/decorators/require-org-permission.decorator';
import { PermanentDeleteUseCase } from '../../useCases/trash/permanent-delete.useCase';

@ApiTags('Organizations - Documents - Trash')
@ApiBearerAuth()
@Controller('organizations/:orgId/trash/:itemType')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class PermanentDeleteController {
  constructor(
    private readonly permanentDeleteUseCase: PermanentDeleteUseCase,
  ) {}

  @Delete(':itemId')
  @RequireOrgPermission('documents.delete')
  @ApiOperation({ summary: 'Deletar permanentemente item da lixeira' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('itemType') itemType: 'document' | 'folder' | 'version',
    @Param('itemId') itemId: string,
  ) {
    return this.permanentDeleteUseCase.execute({
      itemId,
      itemType,
      organizationId,
    });
  }
}
