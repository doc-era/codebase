import { Body, Controller, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { AssignDocumentTypesDto } from '../../dto/document-types/assign-document-types.dto';
import { AssignDocumentTypesUseCase } from '../../useCases/document-types/assign-document-types.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import { OrganizationMember } from '../../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class AssignDocumentTypesController {
  constructor(
    private readonly assignDocumentTypesUseCase: AssignDocumentTypesUseCase,
  ) {}

  @Put(':documentId/types')
  @RequireOrgPermission('document-types.update')
  @ApiOperation({ summary: 'Atribuir tipos de documento a um documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Body() body: AssignDocumentTypesDto,
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.assignDocumentTypesUseCase.execute({
      organizationId,
      documentId,
      documentTypeIds: body.documentTypeIds,
      assignedByMemberId: member.id,
    });
  }
}
