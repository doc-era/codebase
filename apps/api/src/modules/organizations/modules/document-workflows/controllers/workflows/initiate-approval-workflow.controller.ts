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
import { InitiateApprovalWorkflowDto } from '../../dto/workflows/initiate-approval-workflow.dto';
import { InitiateApprovalWorkflowUseCase } from '../../useCases/workflows/initiate-approval-workflow.useCase';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class InitiateApprovalWorkflowController {
  constructor(
    private readonly initiateApprovalWorkflowUseCase: InitiateApprovalWorkflowUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireOrgPermission('workflows.create')
  @ApiOperation({
    summary: 'Iniciar workflow de aprovação',
    description:
      'Inicia um novo workflow de aprovação para um documento usando uma política específica.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Body() body: InitiateApprovalWorkflowDto,
    @Request() req: any,
  ) {
    return this.initiateApprovalWorkflowUseCase.execute({
      documentId,
      documentVersionId: body.documentVersionId,
      policyId: body.policyId,
      organizationId,
      userId: req.user.id,
    });
  }
}
