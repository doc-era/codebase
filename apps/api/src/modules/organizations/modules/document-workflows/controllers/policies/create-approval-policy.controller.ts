import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CreateApprovalPolicyUseCase } from '../../useCases/policies/create-approval-policy.useCase';
import { CreateApprovalPolicyDto } from '../../dto/policies/create-approval-policy.dto';

@ApiTags('Organizations - Workflows - Approval Policies')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-policies')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class CreateApprovalPolicyController {
  constructor(
    private readonly createApprovalPolicyUseCase: CreateApprovalPolicyUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireOrgPermission('workflows.create')
  @ApiOperation({
    summary: 'Criar política de aprovação',
    description:
      'Cria uma nova política de aprovação com suas etapas sequenciais.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateApprovalPolicyDto,
    @Request() req: any,
  ) {
    return this.createApprovalPolicyUseCase.execute({
      organizationId,
      userId: req.user.id,
      name: body.name,
      description: body.description,
      triggerType: body.triggerType,
      documentTypeIds: body.documentTypeIds,
      steps: body.steps,
    });
  }
}
