import {
  Body,
  Controller,
  Param,
  Put,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { ReorderCustomerFieldsDto } from '../dto/reorder-customer-fields.dto';
import { ReorderCustomerFieldsUseCase } from '../useCases/reorder-customer-fields.useCase';

@ApiTags('Organizations - Customers - Fields')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/fields')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ReorderCustomerFieldsController {
  constructor(
    private readonly reorderCustomerFieldsUseCase: ReorderCustomerFieldsUseCase,
  ) {}

  @Put('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireOrgPermission('customers.manage_fields')
  @ApiOperation({ summary: 'Reordenar campos dinâmicos' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: ReorderCustomerFieldsDto,
    @Request() req: any,
  ) {
    return this.reorderCustomerFieldsUseCase.execute({
      organizationId,
      fieldOrders: body.fieldOrders,
      updatedByUserId: req.user.id,
    });
  }
}

