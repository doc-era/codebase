import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { ListDocumentCustomersUseCase } from '../useCases/list-document-customers.useCase';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListDocumentCustomersController {
  constructor(
    private readonly listDocumentCustomersUseCase: ListDocumentCustomersUseCase,
  ) {}

  @Get(':documentId/customers')
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Listar clientes vinculados a um documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Request() req: any,
  ) {
    return this.listDocumentCustomersUseCase.execute({
      organizationId,
      documentId,
      userId: req.user.id,
    });
  }
}
