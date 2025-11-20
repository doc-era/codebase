import {
  Controller,
  Delete,
  Param,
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
import { UnlinkDocumentFromCustomerUseCase } from '../useCases/unlink-document-from-customer.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class UnlinkDocumentFromCustomerController {
  constructor(
    private readonly unlinkDocumentFromCustomerUseCase: UnlinkDocumentFromCustomerUseCase,
  ) {}

  @Delete(':customerId/documents/:documentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireOrgPermission('customers.link_documents')
  @ApiOperation({ summary: 'Desvincular documento de cliente' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('documentId') documentId: string,
    @Request() req: any,
  ) {
    return this.unlinkDocumentFromCustomerUseCase.execute({
      organizationId,
      customerId,
      documentId,
      unlinkedByUserId: req.user.id,
    });
  }
}

