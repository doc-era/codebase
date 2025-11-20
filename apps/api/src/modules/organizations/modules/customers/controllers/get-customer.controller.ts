import {
  Controller,
  Get,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { GetCustomerUseCase } from '../useCases/get-customer.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class GetCustomerController {
  constructor(
    private readonly getCustomerUseCase: GetCustomerUseCase,
  ) {}

  @Get(':customerId')
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Obter um cliente por ID' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Request() req: any,
  ) {
    return this.getCustomerUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
    });
  }
}

