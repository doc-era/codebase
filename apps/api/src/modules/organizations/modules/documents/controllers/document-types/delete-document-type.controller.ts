import { Controller, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { DeleteDocumentTypeUseCase } from '../../useCases/document-types/delete-document-type.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Document Types')
@ApiBearerAuth()
@Controller('organizations/:orgId/document-types')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class DeleteDocumentTypeController {
  constructor(
    private readonly deleteDocumentTypeUseCase: DeleteDocumentTypeUseCase,
  ) {}

  @Delete(':id')
  @RequireOrgPermission('document-types.delete')
  @ApiOperation({ summary: 'Excluir um tipo de documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') id: string,
  ) {
    return this.deleteDocumentTypeUseCase.execute({
      id,
      organizationId,
    });
  }
}
