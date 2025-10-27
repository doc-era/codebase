import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { GetCommentRepliesUseCase } from '../../useCases/comments/get-comment-replies.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Comments')
@ApiBearerAuth()
@Controller('organizations/:orgId/comments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetCommentRepliesController {
  constructor(
    private readonly getCommentRepliesUseCase: GetCommentRepliesUseCase,
  ) {}

  @Get(':commentId/replies')
  @RequireOrgPermission('comments.view')
  @ApiOperation({
    summary: 'Obter respostas de um comentário',
    description:
      'Lista todas as respostas (thread) de um comentário específico.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('commentId') commentId: string,
    @Request() req: any,
  ) {
    return this.getCommentRepliesUseCase.execute({
      organizationId,
      commentId,
      userId: req.user.id,
    });
  }
}
