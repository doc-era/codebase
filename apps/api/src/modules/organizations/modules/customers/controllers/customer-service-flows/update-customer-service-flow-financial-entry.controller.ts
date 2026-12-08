import {
  Body,
  Controller,
  Param,
  Patch,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { UpdateCustomerServiceFlowFinancialEntryDto } from '../../dto/customer-service-flows/update-customer-service-flow-financial-entry.dto';
import { UpdateCustomerServiceFlowFinancialEntryUseCase } from '../../useCases/customer-service-flows/update-customer-service-flow-financial-entry.useCase';

@ApiTags(
  'Organizations - Customers - Customer Service Flows - Financial Entries',
)
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/financial-entries',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class UpdateCustomerServiceFlowFinancialEntryController {
  constructor(
    private readonly updateFinancialEntryUseCase: UpdateCustomerServiceFlowFinancialEntryUseCase,
  ) {}

  @Patch(':entryId')
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Atualizar lançamento financeiro' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('customerServiceFlowId') customerServiceFlowId: string,
    @Param('entryId') entryId: string,
    @Body() body: UpdateCustomerServiceFlowFinancialEntryDto,
    @Request() req: any,
  ) {
    return this.updateFinancialEntryUseCase.execute({
      organizationId,
      customerId,
      customerServiceFlowId,
      entryId,
      userId: req.user.id,
      type: body.type,
      amount: body.amount,
      currency: body.currency,
      entryDate: body.entryDate,
      description: body.description,
      reference: body.reference,
    });
  }
}
