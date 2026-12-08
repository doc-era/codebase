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
import { RejectStepDto } from '../../dto/workflows/reject-step.dto';
import { RejectStepUseCase } from '../../useCases/actions/reject-step.useCase';
import OrganizationMember from '../../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class RejectStepController {
  constructor(private readonly rejectStepUseCase: RejectStepUseCase) {}

  @Post(':workflowId/steps/:stepId/reject')
  @HttpCode(HttpStatus.OK)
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
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.rejectStepUseCase.execute({
      workflowId,
      stepId,
      memberId: member.id,
      organizationId,
      comment: body.comment,
    });
  }
}
