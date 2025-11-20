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
import { GetCustomerFieldUseCase } from '../useCases/get-customer-field.useCase';

@ApiTags('Organizations - Customers - Fields')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/fields')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class GetCustomerFieldController {
  constructor(
    private readonly getCustomerFieldUseCase: GetCustomerFieldUseCase,
  ) {}

  @Get(':fieldId')
  @RequireOrgPermission('customers.manage_fields')
  @ApiOperation({ summary: 'Obter um campo dinâmico por ID' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('fieldId') fieldId: string,
    @Request() req: any,
  ) {
    return this.getCustomerFieldUseCase.execute({
      organizationId,
      fieldId,
      userId: req.user.id,
    });
  }
}

