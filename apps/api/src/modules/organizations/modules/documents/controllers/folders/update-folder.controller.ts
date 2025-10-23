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
import { UpdateFolderDto } from '../../dto/update-folder.dto';
import { UpdateFolderUseCase } from '../../useCases/folders/update-folder.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Folders')
@ApiBearerAuth()
@Controller('organizations/:orgId/folders')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class UpdateFolderController {
  constructor(private readonly updateFolderUseCase: UpdateFolderUseCase) {}

  @Patch(':folderId')
  @RequireOrgPermission('folders.edit')
  @ApiOperation({ summary: 'Atualizar uma pasta' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('folderId') folderId: string,
    @Body() body: UpdateFolderDto,
    @Request() req: any,
  ) {
    return this.updateFolderUseCase.execute({
      folderId,
      organizationId,
      userId: req.user.id,
      name: body.name,
      description: body.description,
      departmentIds: body.departmentIds,
    });
  }
}
