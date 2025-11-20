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
import { GetCustomerStatsUseCase } from '../useCases/get-customer-stats.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class GetCustomerStatsController {
  constructor(
    private readonly getCustomerStatsUseCase: GetCustomerStatsUseCase,
  ) {}

  @Get('stats')
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Obter estatísticas de clientes' })
  async handle(
    @Param('orgId') organizationId: string,
    @Request() req: any,
  ) {
    return this.getCustomerStatsUseCase.execute({
      organizationId,
      userId: req.user.id,
    });
  }
}

