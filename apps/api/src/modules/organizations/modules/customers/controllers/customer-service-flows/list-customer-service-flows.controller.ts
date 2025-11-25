import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { ListCustomerServiceFlowsQueryDto } from '../../dto/customer-service-flows/list-customer-service-flows-query.dto';
import { ListCustomerServiceFlowsUseCase } from '../../useCases/customer-service-flows/list-customer-service-flows.useCase';

@ApiTags('Organizations - Customers - Customer Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/:customerId/service-flows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ListCustomerServiceFlowsController {
  constructor(
    private readonly listCustomerServiceFlowsUseCase: ListCustomerServiceFlowsUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Listar serviços contratados por um cliente' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Query() query: ListCustomerServiceFlowsQueryDto,
    @Request() req: any,
  ) {
    return this.listCustomerServiceFlowsUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
      page: query.page,
      limit: query.limit,
    });
  }
}

