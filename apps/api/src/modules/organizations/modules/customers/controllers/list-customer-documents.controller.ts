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
import { ListCustomerDocumentsUseCase } from '../useCases/list-customer-documents.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ListCustomerDocumentsController {
  constructor(
    private readonly listCustomerDocumentsUseCase: ListCustomerDocumentsUseCase,
  ) {}

  @Get(':customerId/documents')
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Listar documentos de um cliente' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Request() req: any,
  ) {
    return this.listCustomerDocumentsUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
    });
  }
}

