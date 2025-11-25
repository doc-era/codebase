import { Controller, Delete, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { DeleteServiceFlowStepDependencyUseCase } from '../../useCases/service-flows/delete-service-flow-step-dependency.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/dependencies',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class DeleteServiceFlowStepDependencyController {
  constructor(
    private readonly deleteServiceFlowStepDependencyUseCase: DeleteServiceFlowStepDependencyUseCase,
  ) {}

  @Delete(':dependencyId')
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Remover dependência entre passos' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Param('stepId') stepId: string,
    @Param('dependencyId') dependencyId: string,
    @Request() req: any,
  ) {
    return this.deleteServiceFlowStepDependencyUseCase.execute({
      organizationId,
      serviceFlowId,
      stepId,
      dependencyId,
      deletedByUserId: req.user.id,
    });
  }
}
