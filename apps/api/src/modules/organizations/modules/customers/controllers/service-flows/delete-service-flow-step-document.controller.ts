import { Controller, Delete, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { DeleteServiceFlowStepDocumentUseCase } from '../../useCases/service-flows/delete-service-flow-step-document.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/documents',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class DeleteServiceFlowStepDocumentController {
  constructor(
    private readonly deleteServiceFlowStepDocumentUseCase: DeleteServiceFlowStepDocumentUseCase,
  ) {}

  @Delete(':documentId')
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Remover documento de um passo' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Param('stepId') stepId: string,
    @Param('documentId') documentId: string,
    @Request() req: any,
  ) {
    return this.deleteServiceFlowStepDocumentUseCase.execute({
      organizationId,
      serviceFlowId,
      stepId,
      documentId,
      deletedByUserId: req.user.id,
    });
  }
}
