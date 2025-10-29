import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
  Request,
  NotFoundException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/sequelize';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { RejectStepDto } from '../../dto/workflows/reject-step.dto';
import { RejectStepUseCase } from '../../useCases/actions/reject-step.useCase';
import OrganizationMember from '../../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class RejectStepController {
  constructor(
    private readonly rejectStepUseCase: RejectStepUseCase,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  @Post(':workflowId/steps/:stepId/reject')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.approve')
  @ApiOperation({
    summary: 'Rejeitar etapa do workflow',
    description:
      'Registra a rejeição de uma etapa por um membro aprovador. Se a etapa for obrigatória, todo o workflow será rejeitado.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('workflowId') workflowId: string,
    @Param('stepId') stepId: string,
    @Body() body: RejectStepDto,
    @Request() req: any,
  ) {
    const member = await this.organizationMemberModel.findOne({
      where: {
        userId: req.user.id,
        organizationId,
      },
    });

    if (!member) {
      throw new NotFoundException('Membro da organização não encontrado');
    }

    return this.rejectStepUseCase.execute({
      workflowId,
      stepId,
      memberId: member.id,
      organizationId,
      comment: body.comment,
    });
  }
}
