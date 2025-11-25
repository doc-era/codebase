import {
  Controller,
  Get,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { ListServiceFlowStepDocumentsUseCase } from '../../useCases/service-flows/list-service-flow-step-documents.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/documents',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ListServiceFlowStepDocumentsController {
  constructor(
    private readonly listServiceFlowStepDocumentsUseCase: ListServiceFlowStepDocumentsUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('service-flows.read')
  @ApiOperation({ summary: 'Listar documentos de um passo' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Param('stepId') stepId: string,
    @Request() req: any,
  ) {
    return this.listServiceFlowStepDocumentsUseCase.execute({
      organizationId,
      serviceFlowId,
      stepId,
      userId: req.user.id,
    });
  }
}

