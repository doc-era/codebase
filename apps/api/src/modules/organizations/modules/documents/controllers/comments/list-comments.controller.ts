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
import { ListCommentsQueryDto } from '../../dto/comments/list-comments-query.dto';
import { ListCommentsUseCase } from '../../useCases/comments/list-comments.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Comments')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:documentId/comments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListCommentsController {
  constructor(private readonly listCommentsUseCase: ListCommentsUseCase) {}

  @Get()
  @RequireOrgPermission('comments.view')
  @ApiOperation({
    summary: 'Listar comentários de um documento',
    description:
      'Lista todos os comentários de um documento com opções de filtro por versão e status de resolução.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Query() query: ListCommentsQueryDto,
    @Request() req: any,
  ) {
    return this.listCommentsUseCase.execute({
      organizationId,
      documentId,
      documentVersionId: query.documentVersionId,
      isResolved: query.isResolved,
      page: query.page,
      limit: query.limit,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
      userId: req.user.id,
    });
  }
}
