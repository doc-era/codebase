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
import { CreateSignatureRequestDto } from '../dto/create-signature-request.dto';
import { CreateSignatureRequestUseCase } from '../useCases/create-signature-request.useCase';

@ApiTags('Organizations - Document Signer')
@ApiBearerAuth()
@Controller('organizations/:orgId/signature-requests')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateSignatureRequestController {
  constructor(
    private readonly createSignatureRequestUseCase: CreateSignatureRequestUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('document_signer.create_request')
  @ApiOperation({ summary: 'Criar solicitação de assinatura de documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateSignatureRequestDto,
    @Request() req: any,
  ) {
    return this.createSignatureRequestUseCase.execute({
      organizationId,
      documentVersionId: body.documentVersionId,
      flowType: body.flowType,
      signers: body.signers,
      message: body.message,
      pdfPassword: body.pdfPassword,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      requestedByUserId: req.user.id,
    });
  }
}
