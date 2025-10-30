import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { GetDocumentTypeUseCase } from '../../useCases/document-types/get-document-type.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Document Types')
@ApiBearerAuth()
@Controller('organizations/:orgId/document-types')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetDocumentTypeController {
  constructor(
    private readonly getDocumentTypeUseCase: GetDocumentTypeUseCase,
  ) {}

  @Get(':id')
  @RequireOrgPermission('document-types.read')
  @ApiOperation({ summary: 'Obter detalhes de um tipo de documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') id: string,
  ) {
    return this.getDocumentTypeUseCase.execute({
      id,
      organizationId,
    });
  }
}
