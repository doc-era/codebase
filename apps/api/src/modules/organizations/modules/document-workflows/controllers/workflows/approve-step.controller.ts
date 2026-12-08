import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import { ApproveStepDto } from '../../dto/workflows/approve-step.dto';
import { ApproveStepUseCase } from '../../useCases/actions/approve-step.useCase';
import OrganizationMember from '../../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class ApproveStepController {
  constructor(private readonly approveStepUseCase: ApproveStepUseCase) {}

  @Post(':workflowId/steps/:stepId/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Aprovar etapa do workflow',
    description: 'Registra a aprovação de uma etapa por um membro aprovador.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('workflowId') workflowId: string,
    @Param('stepId') stepId: string,
    @Body() body: ApproveStepDto,
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.approveStepUseCase.execute({
      workflowId,
      stepId,
      memberId: member.id,
      organizationId,
      comment: body.comment,
    });
  }
}
