import {
  Controller,
  Get,
  Param,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../../modules/users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../../../modules/organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../../../modules/organizations/decorators/require-org-permission.decorator';
import { ListTrashUseCase } from '../../useCases/trash/list-trash.useCase';

@ApiTags('Organizations - Documents - Trash')
@ApiBearerAuth()
@Controller('organizations/:orgId/trash')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListTrashController {
  constructor(private readonly listTrashUseCase: ListTrashUseCase) {}

  @Get()
  @RequireOrgPermission('documents.view')
  @ApiOperation({ summary: 'Listar itens na lixeira' })
  async handle(
    @Param('orgId') organizationId: string,
    @Request() req: any,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('type') type?: 'document' | 'folder' | 'version' | 'all',
  ) {
    return this.listTrashUseCase.execute({
      organizationId,
      userId: req.user.id,
      page,
      limit,
      type,
    });
  }
}
