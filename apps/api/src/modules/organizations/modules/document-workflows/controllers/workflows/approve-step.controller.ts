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
import { ApproveStepDto } from '../../dto/workflows/approve-step.dto';
import { ApproveStepUseCase } from '../../useCases/actions/approve-step.useCase';
import OrganizationMember from '../../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class ApproveStepController {
  constructor(
    private readonly approveStepUseCase: ApproveStepUseCase,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  @Post(':workflowId/steps/:stepId/approve')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.approve')
  @ApiOperation({
    summary: 'Aprovar etapa do workflow',
    description: 'Registra a aprovação de uma etapa por um membro aprovador.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('workflowId') workflowId: string,
    @Param('stepId') stepId: string,
    @Body() body: ApproveStepDto,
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

    return this.approveStepUseCase.execute({
      workflowId,
      stepId,
      memberId: member.id,
      organizationId,
      comment: body.comment,
    });
  }
}
