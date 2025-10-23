import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { SearchDocumentsQueryDto } from '../../dto/search-documents-query.dto';
import { SearchDocumentsUseCase } from '../../useCases/documents/search-documents.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class SearchDocumentsController {
  constructor(
    private readonly searchDocumentsUseCase: SearchDocumentsUseCase,
  ) {}

  @Get('search')
  @RequireOrgPermission('documents.view')
  @ApiOperation({
    summary: 'Buscar documentos por conteúdo',
    description:
      'Busca documentos pelo nome, descrição e conteúdo extraído (OCR). A busca no conteúdo só está disponível para organizações com o produto "Busca Inteligente" ativo.',
  })
  @ApiQuery({ name: 'query', required: true, description: 'Texto de busca' })
  @ApiQuery({
    name: 'folderId',
    required: false,
    description: 'Filtrar por pasta específica',
  })
  @ApiQuery({
    name: 'departmentIds',
    required: false,
    description: 'Filtrar por departamentos',
    type: [String],
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Número da página',
    type: Number,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Limite de resultados por página',
    type: Number,
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() queryParams: SearchDocumentsQueryDto,
    @Request() req: any,
  ) {
    return this.searchDocumentsUseCase.execute({
      organizationId,
      userId: req.user.id,
      query: queryParams.query,
      folderId: queryParams.folderId,
      departmentIds: queryParams.departmentIds,
      page: queryParams.page,
      limit: queryParams.limit,
    });
  }
}
