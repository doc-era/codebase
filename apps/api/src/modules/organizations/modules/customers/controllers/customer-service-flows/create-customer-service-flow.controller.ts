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
import { CreateCustomerServiceFlowDto } from '../../dto/customer-service-flows/create-customer-service-flow.dto';
import { CreateCustomerServiceFlowUseCase } from '../../useCases/customer-service-flows/create-customer-service-flow.useCase';

@ApiTags('Organizations - Customers - Customer Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/:customerId/service-flows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateCustomerServiceFlowController {
  constructor(
    private readonly createCustomerServiceFlowUseCase: CreateCustomerServiceFlowUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Contratar um serviço para um cliente' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Body() body: CreateCustomerServiceFlowDto,
    @Request() req: any,
  ) {
    return this.createCustomerServiceFlowUseCase.execute({
      organizationId,
      customerId,
      serviceFlowId: body.serviceFlowId,
      name: body.name,
      userId: req.user.id,
    });
  }
}

