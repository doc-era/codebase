import { Controller, Delete, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { DeleteServiceFlowStepUseCase } from '../../useCases/service-flows/delete-service-flow-step.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows/:serviceFlowId/steps')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class DeleteServiceFlowStepController {
  constructor(
    private readonly deleteServiceFlowStepUseCase: DeleteServiceFlowStepUseCase,
  ) {}

  @Delete(':stepId')
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Deletar um passo do fluxo de serviço' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Param('stepId') stepId: string,
    @Request() req: any,
  ) {
    return this.deleteServiceFlowStepUseCase.execute({
      organizationId,
      serviceFlowId,
      stepId,
      deletedByUserId: req.user.id,
    });
  }
}
