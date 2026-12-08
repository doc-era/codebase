import { Controller, Post, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ResolveCommentUseCase } from '../../useCases/comments/resolve-comment.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Comments')
@ApiBearerAuth()
@Controller('organizations/:orgId/comments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ResolveCommentController {
  constructor(private readonly resolveCommentUseCase: ResolveCommentUseCase) {}

  @Post(':commentId/resolve')
  @RequireOrgPermission('comments.resolve')
  @ApiOperation({
    summary: 'Resolver um comentário',
    description:
      'Marca um comentário como resolvido. Resolve automaticamente todas as respostas do comentário.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('commentId') commentId: string,
    @Request() req: any,
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.resolveCommentUseCase.execute({
      organizationId,
      commentId,
      userId: req.user.id,
      memberId: member.id,
    });
  }
}
