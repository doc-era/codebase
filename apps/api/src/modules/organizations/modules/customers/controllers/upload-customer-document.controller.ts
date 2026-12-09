import {
  Body,
  Controller,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import {
  getMemberPermissionNames,
  OrganizationPermissionsGuard,
} from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CurrentMember } from '../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { UploadCustomerDocumentDto } from '../dto/upload-customer-document.dto';
import { UploadCustomerDocumentUseCase } from '../useCases/upload-customer-document.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class UploadCustomerDocumentController {
  constructor(
    private readonly uploadCustomerDocumentUseCase: UploadCustomerDocumentUseCase,
  ) {}

  @Post(':customerId/documents/upload')
  // Linking to the client also needs customers.link_documents, checked in
  // the use case: service-step uploads work without it (no client link).
  @RequireOrgPermission('documents.create', 'customers.read')
  @ApiOperation({
    summary: 'Enviar documento para o cliente (pasta do cliente ou do serviço)',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Body() body: UploadCustomerDocumentDto,
    @Request() req: any,
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.uploadCustomerDocumentUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
      memberId: member.id,
      name: body.name,
      description: body.description,
      storageFileId: body.storageFileId,
      customerServiceFlowId: body.customerServiceFlowId,
      folderId: body.folderId,
      canLinkToCustomer: getMemberPermissionNames(member).has(
        'customers.link_documents',
      ),
    });
  }
}
