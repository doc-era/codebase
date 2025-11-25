import {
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
import { AdvanceCustomerServiceFlowStepUseCase } from '../../useCases/customer-service-flows/advance-customer-service-flow-step.useCase';

@ApiTags('Organizations - Customers - Customer Service Flows')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/advance',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class AdvanceCustomerServiceFlowStepController {
  constructor(
    private readonly advanceCustomerServiceFlowStepUseCase: AdvanceCustomerServiceFlowStepUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('customers.read')
  @ApiOperation({
    summary: 'Finalizar step atual e avançar para o próximo step',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('customerServiceFlowId') customerServiceFlowId: string,
    @Request() req: any,
  ) {
    return this.advanceCustomerServiceFlowStepUseCase.execute({
      organizationId,
      customerId,
      customerServiceFlowId,
      userId: req.user.id,
    });
  }
}

