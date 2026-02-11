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
import { ListCustomerServiceFlowFinancialEntriesUseCase } from '../../useCases/customer-service-flows/list-customer-service-flow-financial-entries.useCase';

@ApiTags('Organizations - Customers - Customer Service Flows - Financial Entries')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/financial-entries',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ListCustomerServiceFlowFinancialEntriesController {
  constructor(
    private readonly listFinancialEntriesUseCase: ListCustomerServiceFlowFinancialEntriesUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Listar lançamentos financeiros da contratação' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('customerServiceFlowId') customerServiceFlowId: string,
    @Request() req: any,
  ) {
    return this.listFinancialEntriesUseCase.execute({
      organizationId,
      customerId,
      customerServiceFlowId,
      userId: req.user.id,
    });
  }
}
