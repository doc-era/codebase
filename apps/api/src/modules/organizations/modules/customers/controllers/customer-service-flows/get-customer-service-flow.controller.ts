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
import { GetCustomerServiceFlowUseCase } from '../../useCases/customer-service-flows/get-customer-service-flow.useCase';

@ApiTags('Organizations - Customers - Customer Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/:customerId/service-flows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class GetCustomerServiceFlowController {
  constructor(
    private readonly getCustomerServiceFlowUseCase: GetCustomerServiceFlowUseCase,
  ) {}

  @Get(':customerServiceFlowId')
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Obter detalhes de uma contratação de serviço com timeline' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('customerServiceFlowId') customerServiceFlowId: string,
    @Request() req: any,
  ) {
    return this.getCustomerServiceFlowUseCase.execute({
      organizationId,
      customerId,
      customerServiceFlowId,
      userId: req.user.id,
    });
  }
}

