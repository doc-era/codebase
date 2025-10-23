import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ListDocumentVersionsUseCase } from '../../useCases/documents/list-document-versions.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListDocumentVersionsController {
  constructor(
    private readonly listDocumentVersionsUseCase: ListDocumentVersionsUseCase,
  ) {}

  @Get(':documentId/versions')
  @RequireOrgPermission('documents.view')
  @ApiOperation({ summary: 'Listar todas as versões de um documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
  ) {
    return this.listDocumentVersionsUseCase.execute({
      documentId,
      organizationId,
    });
  }
}
