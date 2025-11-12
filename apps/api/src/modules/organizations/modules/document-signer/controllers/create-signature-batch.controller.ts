import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CreateSignatureBatchDto } from '../dto/create-signature-batch.dto';
import { CreateSignatureBatchUseCase } from '../useCases/create-signature-batch.useCase';

@ApiTags('Organizations - Document Signer')
@ApiBearerAuth()
@Controller('organizations/:orgId/signature-batches')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateSignatureBatchController {
  constructor(
    private readonly createSignatureBatchUseCase: CreateSignatureBatchUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('document_signer.create_request')
  @ApiOperation({
    summary: 'Criar lote de solicitações de assinatura',
    description:
      'Cria múltiplas solicitações de assinatura para vários documentos com os mesmos assinantes. ' +
      'Todas as solicitações são criadas em uma transação - ou todas são criadas com sucesso ou nenhuma é criada.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateSignatureBatchDto,
    @Request() req: any,
  ) {
    return this.createSignatureBatchUseCase.execute({
      organizationId,
      documents: body.documents,
      signers: body.signers,
      flowType: body.flowType,
      message: body.message,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      requestedByUserId: req.user.id,
    });
  }
}
