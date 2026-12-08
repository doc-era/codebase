import {
  Body,
  Controller,
  Param,
  Put,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { UpdateCommentDto } from '../../dto/comments/update-comment.dto';
import { UpdateCommentUseCase } from '../../useCases/comments/update-comment.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Comments')
@ApiBearerAuth()
@Controller('organizations/:orgId/comments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class UpdateCommentController {
  constructor(private readonly updateCommentUseCase: UpdateCommentUseCase) {}

  @Put(':commentId')
  @RequireOrgPermission('comments.update')
  @ApiOperation({
    summary: 'Atualizar um comentário',
    description:
      'Atualiza o conteúdo de um comentário. Apenas o autor pode editar seu próprio comentário.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('commentId') commentId: string,
    @Body() body: UpdateCommentDto,
    @Request() req: any,
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.updateCommentUseCase.execute({
      organizationId,
      commentId,
      content: body.content,
      userId: req.user.id,
      memberId: member.id,
    });
  }
}
