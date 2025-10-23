import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { GetFolderStatsUseCase } from '../../useCases/folders/get-folder-stats.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Folders')
@ApiBearerAuth()
@Controller('organizations/:orgId/folders')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetFolderStatsController {
  constructor(private readonly getFolderStatsUseCase: GetFolderStatsUseCase) {}

  @Get(':folderId/stats')
  @RequireOrgPermission('folders.view')
  @ApiOperation({
    summary: 'Obter estatísticas da pasta',
    description: 'Retorna contagem de subpastas e documentos contidos na pasta',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('folderId') folderId: string,
  ) {
    return this.getFolderStatsUseCase.execute({
      folderId,
      organizationId,
    });
  }
}
