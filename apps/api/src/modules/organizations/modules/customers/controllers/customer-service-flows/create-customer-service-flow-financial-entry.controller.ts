import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { CreateCustomerServiceFlowFinancialEntryDto } from '../../dto/customer-service-flows/create-customer-service-flow-financial-entry.dto';
import { CreateCustomerServiceFlowFinancialEntryUseCase } from '../../useCases/customer-service-flows/create-customer-service-flow-financial-entry.useCase';

@ApiTags(
  'Organizations - Customers - Customer Service Flows - Financial Entries',
)
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/financial-entries',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateCustomerServiceFlowFinancialEntryController {
  constructor(
    private readonly createFinancialEntryUseCase: CreateCustomerServiceFlowFinancialEntryUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Criar lançamento financeiro na contratação' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('customerServiceFlowId') customerServiceFlowId: string,
    @Body() body: CreateCustomerServiceFlowFinancialEntryDto,
    @Request() req: any,
  ) {
    return this.createFinancialEntryUseCase.execute({
      organizationId,
      customerId,
      customerServiceFlowId,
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
