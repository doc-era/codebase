import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { UpdateDocumentDateDto } from '../../dto/update-document-date.dto';
import { UpdateDocumentDateUseCase } from '../../useCases/dates/update-document-date.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class UpdateDocumentDateController {
  constructor(
    private readonly updateDocumentDateUseCase: UpdateDocumentDateUseCase,
  ) {}

  @Patch(':dateId')
  @RequireOrgPermission('dates.edit')
  @ApiOperation({ summary: 'Atualizar uma data do documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Param('dateId') dateId: string,
    @Body() body: UpdateDocumentDateDto,
  ) {
    return this.updateDocumentDateUseCase.execute({
      organizationId,
      documentId,
      dateId,
      label: body.label,
      date: body.date,
    });
  }
}
