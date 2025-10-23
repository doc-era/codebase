import {
  Controller,
  Delete,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { DeleteFolderUseCase } from '../../useCases/folders/delete-folder.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Folders')
@ApiBearerAuth()
@Controller('organizations/:orgId/folders')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class DeleteFolderController {
  constructor(private readonly deleteFolderUseCase: DeleteFolderUseCase) {}

  @Delete(':folderId')
  @RequireOrgPermission('folders.delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Deletar pasta recursivamente',
    description:
      'Deleta uma pasta e todos os seus conteúdos (subpastas, documentos e arquivos)',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('folderId') folderId: string,
    @Request() req: any,
  ) {
    await this.deleteFolderUseCase.execute({
      folderId,
      organizationId,
      userId: req.user.id,
    });
  }
}
