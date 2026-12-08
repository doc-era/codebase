import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { GetSignatureBatchUseCase } from '../useCases/get-signature-batch.useCase';
import { GetUser } from '../../../../users/modules/auth/decorators/get-user.decorator';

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
    @GetUser('id') userId: string,
  ) {
    return this.getSignatureBatchUseCase.execute({
      batchId,
      organizationId,
      userId,
    });
  }
}
