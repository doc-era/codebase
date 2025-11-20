import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { GetCustomerDocumentStatsUseCase } from '../useCases/get-customer-document-stats.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class GetCustomerDocumentStatsController {
  constructor(
    private readonly getCustomerDocumentStatsUseCase: GetCustomerDocumentStatsUseCase,
  ) {}

  @Get('stats/documents')
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Obter estatísticas de documentos por cliente' })
  async handle(@Param('orgId') organizationId: string, @Request() req: any) {
    return this.getCustomerDocumentStatsUseCase.execute({
      organizationId,
      userId: req.user.id,
    });
  }
}
