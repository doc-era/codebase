import {
  Body,
  Controller,
  Param,
  Patch,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { MoveFolderDto } from '../../dto/move-folder.dto';
import { MoveFolderUseCase } from '../../useCases/folders/move-folder.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Folders')
@ApiBearerAuth()
@Controller('organizations/:orgId/folders')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class MoveFolderController {
  constructor(private readonly moveFolderUseCase: MoveFolderUseCase) {}

  @Patch(':folderId/move')
  @RequireOrgPermission('folders.edit')
  @ApiOperation({ summary: 'Mover uma pasta para outra localização' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('folderId') folderId: string,
    @Body() body: MoveFolderDto,
    @Request() req: any,
  ) {
    return this.moveFolderUseCase.execute({
      folderId,
      organizationId,
      userId: req.user.id,
      targetParentFolderId: body.targetParentFolderId,
    });
  }
}
