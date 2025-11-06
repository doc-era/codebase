import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { ListVersionSignaturesUseCase } from '../../useCases/signatures/list-version-signatures.useCase';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:documentId/versions/:versionId')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListVersionSignaturesController {
  constructor(
    private readonly listVersionSignaturesUseCase: ListVersionSignaturesUseCase,
  ) {}

  @Get('signatures')
  @RequireOrgPermission('documents.view')
  @ApiOperation({
    summary: 'Listar assinaturas existentes em uma versão do documento',
    description:
      'Retorna todas as assinaturas digitais encontradas no PDF da versão especificada',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Param('versionId') documentVersionId: string,
  ) {
    return this.listVersionSignaturesUseCase.execute({
      documentVersionId,
      documentId,
      organizationId,
    });
  }
}
