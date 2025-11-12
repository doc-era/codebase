import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { GetSignatureBatchUseCase } from '../useCases/get-signature-batch.useCase';

@ApiTags('Organizations - Document Signer')
@ApiBearerAuth()
@Controller('organizations/:orgId/signature-batches')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetSignatureBatchController {
  constructor(
    private readonly getSignatureBatchUseCase: GetSignatureBatchUseCase,
  ) {}

  @Get(':batchId')
  @RequireOrgPermission('document_signer.view')
  @ApiOperation({
    summary: 'Obter detalhes de um lote de assinaturas',
    description:
      'Retorna informações detalhadas sobre um lote de assinaturas, incluindo todas as solicitações e estatísticas.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('batchId') batchId: string,
  ) {
    return this.getSignatureBatchUseCase.execute({
      batchId,
      organizationId,
    });
  }
}

