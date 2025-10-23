import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ListFoldersUseCase } from '../../useCases/folders/list-folders.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Folders')
@ApiBearerAuth()
@Controller('organizations/:orgId/folders')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListFoldersController {
  constructor(private readonly listFoldersUseCase: ListFoldersUseCase) {}

  @Get()
  @RequireOrgPermission('folders.view')
  @ApiOperation({
    summary: 'Listar pastas e documentos',
    description:
      'Lista pastas e documentos do nível atual com controle de acesso',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query('parentFolderId') parentFolderId: string,
    @Request() req: any,
  ) {
    return this.listFoldersUseCase.execute({
      organizationId,
      parentFolderId: parentFolderId || undefined,
      userId: req.user.id,
    });
  }
}
