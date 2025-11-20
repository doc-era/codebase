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
import { ListCustomerFieldsUseCase } from '../useCases/list-customer-fields.useCase';

@ApiTags('Organizations - Customers - Fields')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/fields')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ListCustomerFieldsController {
  constructor(
    private readonly listCustomerFieldsUseCase: ListCustomerFieldsUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('customers.manage_fields')
  @ApiOperation({ summary: 'Listar campos dinâmicos' })
  async handle(
    @Param('orgId') organizationId: string,
    @Request() req: any,
  ) {
    return this.listCustomerFieldsUseCase.execute({
      organizationId,
      userId: req.user.id,
    });
  }
}

