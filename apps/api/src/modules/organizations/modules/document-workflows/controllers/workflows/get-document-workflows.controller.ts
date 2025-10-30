import {
  Controller,
  Param,
  Get,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { GetDocumentWorkflowsUseCase } from '../../useCases/workflows/get-document-workflows.useCase';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class GetDocumentWorkflowsController {
  constructor(
    private readonly getDocumentWorkflowsUseCase: GetDocumentWorkflowsUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.read')
  @ApiOperation({
    summary: 'Listar workflows de um documento',
    description:
      'Lista todos os workflows de aprovação de um documento, incluindo histórico.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
  ) {
    return this.getDocumentWorkflowsUseCase.execute({
      documentId,
      organizationId,
    });
  }
}
