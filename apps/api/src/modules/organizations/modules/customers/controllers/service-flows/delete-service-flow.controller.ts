import { Controller, Delete, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { DeleteServiceFlowUseCase } from '../../useCases/service-flows/delete-service-flow.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class DeleteServiceFlowController {
  constructor(
    private readonly deleteServiceFlowUseCase: DeleteServiceFlowUseCase,
  ) {}

  @Delete(':serviceFlowId')
  @RequireOrgPermission('service-flows.delete')
  @ApiOperation({ summary: 'Deletar um fluxo de serviço' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Request() req: any,
  ) {
    return this.deleteServiceFlowUseCase.execute({
      organizationId,
      serviceFlowId,
      deletedByUserId: req.user.id,
    });
  }
}
