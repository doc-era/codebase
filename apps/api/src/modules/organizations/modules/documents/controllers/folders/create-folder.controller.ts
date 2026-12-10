import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { CreateFolderDto } from '../../dto/create-folder.dto';
import { CreateFolderUseCase } from '../../useCases/folders/create-folder.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Folders')
@ApiBearerAuth()
@Controller('organizations/:orgId/folders')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateFolderController {
  constructor(private readonly createFolderUseCase: CreateFolderUseCase) {}

  @Post()
  @RequireOrgPermission('folders.create')
  @ApiOperation({ summary: 'Criar uma nova pasta' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateFolderDto,
    @Request() req: any,
  ) {
    return this.createFolderUseCase.execute({
      organizationId,
      name: body.name,
      description: body.description,
      parentFolderId: body.parentFolderId,
      departmentIds: body.departmentIds,
      creator: { userId: req.user.id },
    });
  }
}
