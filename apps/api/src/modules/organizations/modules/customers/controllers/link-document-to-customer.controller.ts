import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { LinkDocumentToCustomerUseCase } from '../useCases/link-document-to-customer.useCase';

export class LinkDocumentDto {
  @ApiProperty({
    description: 'ID do documento',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString({ message: 'validation.customers.documentIdString' })
  @IsUUID('4', { message: 'validation.customers.documentIdUuid' })
  documentId!: string;

  @ApiPropertyOptional({
    description: 'Compartilhar o documento também no portal do cliente',
  })
  @IsOptional()
  @IsBoolean({ message: 'validation.customers.visibleInPortalBoolean' })
  visibleInPortal?: boolean;
}

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class LinkDocumentToCustomerController {
  constructor(
    private readonly linkDocumentToCustomerUseCase: LinkDocumentToCustomerUseCase,
  ) {}

  @Post(':customerId/documents')
  @RequireOrgPermission('customers.link_documents')
  @ApiOperation({ summary: 'Vincular documento a cliente' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Body() body: LinkDocumentDto,
    @Request() req: any,
  ) {
    return this.linkDocumentToCustomerUseCase.execute({
      organizationId,
      customerId,
      documentId: body.documentId,
      linkedByUserId: req.user.id,
      visibleInPortal: body.visibleInPortal,
    });
  }
}
