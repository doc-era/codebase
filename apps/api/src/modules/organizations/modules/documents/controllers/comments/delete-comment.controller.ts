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
import { DeleteCommentUseCase } from '../../useCases/comments/delete-comment.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Comments')
@ApiBearerAuth()
@Controller('organizations/:orgId/comments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class DeleteCommentController {
  constructor(private readonly deleteCommentUseCase: DeleteCommentUseCase) {}

  @Delete(':commentId')
  @RequireOrgPermission('comments.delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Deletar um comentário',
    description:
      'Deleta um comentário. Se o comentário tiver respostas, marca como deletado. Caso contrário, remove permanentemente.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('commentId') commentId: string,
    @Request() req: any,
    @CurrentMember() member: OrganizationMember,
  ) {
    await this.deleteCommentUseCase.execute({
      organizationId,
      commentId,
      userId: req.user.id,
      memberId: member.id,
    });
  }
}
