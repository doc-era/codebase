import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { GetServiceFlowUseCase } from '../../useCases/service-flows/get-service-flow.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class GetServiceFlowController {
  constructor(private readonly getServiceFlowUseCase: GetServiceFlowUseCase) {}

  @Get(':serviceFlowId')
  @RequireOrgPermission('service-flows.read')
  @ApiOperation({ summary: 'Obter um fluxo de serviço por ID' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Request() req: any,
  ) {
    return this.getServiceFlowUseCase.execute({
      organizationId,
      serviceFlowId,
      userId: req.user.id,
    });
  }
}
