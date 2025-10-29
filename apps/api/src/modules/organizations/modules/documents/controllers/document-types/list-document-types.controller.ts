import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ListDocumentTypesQueryDto } from '../../dto/document-types/list-document-types-query.dto';
import { ListDocumentTypesUseCase } from '../../useCases/document-types/list-document-types.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Document Types')
@ApiBearerAuth()
@Controller('organizations/:orgId/document-types')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListDocumentTypesController {
  constructor(
    private readonly listDocumentTypesUseCase: ListDocumentTypesUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('document-types.read')
  @ApiOperation({ summary: 'Listar tipos de documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: ListDocumentTypesQueryDto,
  ) {
    return this.listDocumentTypesUseCase.execute({
      organizationId,
      search: query.search,
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }
}
