import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { ListSignatureBatchesUseCase } from '../useCases/list-signature-batches.useCase';

@ApiTags('Organizations - Document Signer')
@ApiBearerAuth()
@Controller('organizations/:orgId/signature-batches')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListSignatureBatchesController {
  constructor(
    private readonly listSignatureBatchesUseCase: ListSignatureBatchesUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('document_signer.view')
  @ApiOperation({
    summary: 'Listar lotes de assinaturas',
    description:
      'Retorna uma lista paginada de todos os lotes de assinaturas da organização.',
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
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filtrar por status do lote',
    enum: ['pending', 'in_progress', 'completed', 'cancelled'],
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status')
    status?: 'pending' | 'in_progress' | 'completed' | 'cancelled',
  ) {
    return this.listSignatureBatchesUseCase.execute({
      organizationId,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      status,
    });
  }
}
