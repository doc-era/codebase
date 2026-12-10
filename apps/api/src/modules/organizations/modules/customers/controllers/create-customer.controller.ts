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
import { CreateCustomerDto } from '../dto/create-customer.dto';
import { CreateCustomerUseCase } from '../useCases/create-customer.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateCustomerController {
  constructor(private readonly createCustomerUseCase: CreateCustomerUseCase) {}

  @Post()
  @RequireOrgPermission('customers.create')
  @ApiOperation({ summary: 'Criar um novo cliente' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateCustomerDto,
    @Request() req: any,
  ) {
    return this.createCustomerUseCase.execute({
      organizationId,
      name: body.name,
      email: body.email,
      phone: body.phone,
      document: body.document,
      isActive: body.isActive,
      metadata: body.metadata,
      language: body.language,
      createdByUserId: req.user.id,
    });
  }
}
