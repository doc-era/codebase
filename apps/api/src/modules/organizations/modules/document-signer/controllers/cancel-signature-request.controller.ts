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
import { CancelSignatureRequestDto } from '../dto/cancel-signature-request.dto';
import { CancelSignatureRequestUseCase } from '../useCases/cancel-signature-request.useCase';

@ApiTags('Organizations - Document Signer')
@ApiBearerAuth()
@Controller('organizations/:orgId/signature-requests')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CancelSignatureRequestController {
  constructor(
    private readonly cancelSignatureRequestUseCase: CancelSignatureRequestUseCase,
  ) {}

  @Post(':requestId/cancel')
  @RequireOrgPermission('document_signer.cancel')
  @ApiOperation({ summary: 'Cancelar solicitação de assinatura' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('requestId') signatureRequestId: string,
    @Body() body: CancelSignatureRequestDto,
    @Request() req: any,
  ) {
    return this.cancelSignatureRequestUseCase.execute({
      signatureRequestId,
      organizationId,
      cancelledByUserId: req.user.id,
      reason: body.reason,
    });
  }
}

