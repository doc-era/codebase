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
import { CreateCommentDto } from '../../dto/comments/create-comment.dto';
import { CreateCommentUseCase } from '../../useCases/comments/create-comment.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Comments')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:documentId/comments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateCommentController {
  constructor(private readonly createCommentUseCase: CreateCommentUseCase) {}

  @Post()
  @RequireOrgPermission('comments.create')
  @ApiOperation({
    summary: 'Criar um novo comentário em um documento',
    description:
      'Cria um comentário em um documento. Pode ser vinculado a uma versão específica ou ser uma resposta a outro comentário.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Body() body: CreateCommentDto,
    @Request() req: any,
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.createCommentUseCase.execute({
      organizationId,
      documentId,
      content: body.content,
      documentVersionId: body.documentVersionId,
      parentCommentId: body.parentCommentId,
      annotation: body.annotation,
      userId: req.user.id,
      memberId: member.id,
    });
  }
}
