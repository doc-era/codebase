import {
  Controller,
  Delete,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { DeleteCustomerServiceFlowFinancialEntryUseCase } from '../../useCases/customer-service-flows/delete-customer-service-flow-financial-entry.useCase';

@ApiTags(
  'Organizations - Customers - Customer Service Flows - Financial Entries',
)
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/financial-entries',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class DeleteCustomerServiceFlowFinancialEntryController {
  constructor(
    private readonly deleteFinancialEntryUseCase: DeleteCustomerServiceFlowFinancialEntryUseCase,
  ) {}

  @Delete(':entryId')
  @RequireOrgPermission('customers.read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Excluir lançamento financeiro' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('customerServiceFlowId') customerServiceFlowId: string,
    @Param('entryId') entryId: string,
    @Request() req: any,
  ) {
    await this.deleteFinancialEntryUseCase.execute({
      organizationId,
      customerId,
      customerServiceFlowId,
      entryId,
      userId: req.user.id,
    });
  }
}
