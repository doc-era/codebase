import {
  Body,
  Controller,
  Param,
  Patch,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { UpdateCustomerFieldDto } from '../dto/update-customer-field.dto';
import { UpdateCustomerFieldUseCase } from '../useCases/update-customer-field.useCase';

@ApiTags('Organizations - Customers - Fields')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/fields')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class UpdateCustomerFieldController {
  constructor(
    private readonly updateCustomerFieldUseCase: UpdateCustomerFieldUseCase,
  ) {}

  @Patch(':fieldId')
  @RequireOrgPermission('customers.manage_fields')
  @ApiOperation({ summary: 'Atualizar um campo dinâmico' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('fieldId') fieldId: string,
    @Body() body: UpdateCustomerFieldDto,
    @Request() req: any,
  ) {
    return this.updateCustomerFieldUseCase.execute({
      organizationId,
      fieldId,
      name: body.name,
      key: body.key,
      type: body.type,
      isRequired: body.isRequired,
      defaultValue: body.defaultValue,
      options: body.options,
      validationRules: body.validationRules,
      displayOrder: body.displayOrder,
      isActive: body.isActive,
      updatedByUserId: req.user.id,
    });
  }
}

