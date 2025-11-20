import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { CreateCustomerFieldDto } from '../dto/create-customer-field.dto';
import { CreateCustomerFieldUseCase } from '../useCases/create-customer-field.useCase';

@ApiTags('Organizations - Customers - Fields')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/fields')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateCustomerFieldController {
  constructor(
    private readonly createCustomerFieldUseCase: CreateCustomerFieldUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('customers.manage_fields')
  @ApiOperation({ summary: 'Criar um novo campo dinâmico' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateCustomerFieldDto,
    @Request() req: any,
  ) {
    return this.createCustomerFieldUseCase.execute({
      organizationId,
      name: body.name,
      key: body.key,
      type: body.type,
      isRequired: body.isRequired,
      defaultValue: body.defaultValue,
      options: body.options,
      validationRules: body.validationRules,
      displayOrder: body.displayOrder,
      isActive: body.isActive,
      createdByUserId: req.user.id,
    });
  }
}
