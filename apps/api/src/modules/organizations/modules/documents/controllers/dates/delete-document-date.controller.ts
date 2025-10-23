import { Controller, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { DeleteDocumentDateUseCase } from '../../useCases/dates/delete-document-date.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class DeleteDocumentDateController {
  constructor(
    private readonly deleteDocumentDateUseCase: DeleteDocumentDateUseCase,
  ) {}

  @Delete(':dateId')
  @RequireOrgPermission('dates.delete')
  @ApiOperation({ summary: 'Deletar uma data do documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Param('dateId') dateId: string,
  ) {
    return this.deleteDocumentDateUseCase.execute({
      organizationId,
      documentId,
      dateId,
    });
  }
}
