import {
  Body,
  Controller,
  Param,
  Put,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { UpdateCustomerDto } from '../dto/update-customer.dto';
import { UpdateCustomerUseCase } from '../useCases/update-customer.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class UpdateCustomerController {
  constructor(private readonly updateCustomerUseCase: UpdateCustomerUseCase) {}

  @Put(':customerId')
  @RequireOrgPermission('customers.update')
  @ApiOperation({ summary: 'Atualizar um cliente' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Body() body: UpdateCustomerDto,
    @Request() req: any,
  ) {
    return this.updateCustomerUseCase.execute({
      organizationId,
      customerId,
      name: body.name,
      email: body.email,
      phone: body.phone,
      document: body.document,
      isActive: body.isActive,
      metadata: body.metadata,
      language: body.language,
      updatedByUserId: req.user.id,
    });
  }
}
