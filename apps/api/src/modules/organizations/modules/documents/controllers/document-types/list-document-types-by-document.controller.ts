import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ListDocumentTypesByDocumentUseCase } from '../../useCases/document-types/list-document-types-by-document.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListDocumentTypesByDocumentController {
  constructor(
    private readonly listDocumentTypesByDocumentUseCase: ListDocumentTypesByDocumentUseCase,
  ) {}

  @Get(':documentId/types')
  @RequireOrgPermission('document-types.read')
  @ApiOperation({
    summary: 'Listar tipos de documento atribuídos a um documento',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
  ) {
    return this.listDocumentTypesByDocumentUseCase.execute({
      organizationId,
      documentId,
    });
  }
}
