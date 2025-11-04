import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { GetSignatureRequestUseCase } from '../useCases/get-signature-request.useCase';

@ApiTags('Organizations - Document Signer')
@ApiBearerAuth()
@Controller('organizations/:orgId/signature-requests')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetSignatureRequestController {
  constructor(
    private readonly getSignatureRequestUseCase: GetSignatureRequestUseCase,
  ) {}

  @Get(':requestId')
  @RequireOrgPermission('document_signer.view')
  @ApiOperation({ summary: 'Obter detalhes de uma solicitação de assinatura' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('requestId') signatureRequestId: string,
  ) {
    return this.getSignatureRequestUseCase.execute({
      signatureRequestId,
      organizationId,
    });
  }
}

