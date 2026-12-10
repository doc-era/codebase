import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { ShareCustomerDocumentDto } from '../../dto/share-customer-document.dto';
import { ShareCustomerDocumentUseCase } from '../../useCases/portal/share-customer-document.useCase';
import { UnshareCustomerDocumentUseCase } from '../../useCases/portal/unshare-customer-document.useCase';
import { UpdateSharedDocumentVersionUseCase } from '../../useCases/portal/update-shared-document-version.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/:customerId/documents/:documentId/portal',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CustomerDocumentSharingController {
  constructor(
    private readonly shareCustomerDocumentUseCase: ShareCustomerDocumentUseCase,
    private readonly unshareCustomerDocumentUseCase: UnshareCustomerDocumentUseCase,
    private readonly updateSharedDocumentVersionUseCase: UpdateSharedDocumentVersionUseCase,
  ) {}

  @Put()
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Compartilhar o documento no portal do cliente' })
  async share(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('documentId') documentId: string,
    @Body() body: ShareCustomerDocumentDto,
    @Request() req: any,
  ) {
    return this.shareCustomerDocumentUseCase.execute({
      organizationId,
      customerId,
      documentId,
      userId: req.user.id,
      notify: body?.notify,
    });
  }

  @Delete()
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Remover o documento do portal do cliente' })
  async unshare(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('documentId') documentId: string,
    @Request() req: any,
  ) {
    return this.unshareCustomerDocumentUseCase.execute({
      organizationId,
      customerId,
      documentId,
      userId: req.user.id,
    });
  }

  @Post('update-version')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({
    summary: 'Atualizar a versão exibida no portal para a mais recente',
  })
  async updateVersion(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('documentId') documentId: string,
    @Request() req: any,
  ) {
    return this.updateSharedDocumentVersionUseCase.execute({
      organizationId,
      customerId,
      documentId,
      userId: req.user.id,
    });
  }
}
