import { Controller, Post, Body, Param, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { SignDocumentDto } from '../dto/sign-document.dto';
import { AuthenticateAndSignUseCase } from '../useCases/authenticate-and-sign.useCase';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { getClientIp } from '../../../../../shared/utils/get-client-ip';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

@ApiTags('Organizations - Document Signer')
@Controller('organizations/:orgId/signature-requests')
@UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
export class SignDocumentController {
  constructor(
    private readonly authenticateAndSignUseCase: AuthenticateAndSignUseCase,
  ) {}

  @AllowWhenReadOnly('signature requests already sent can still be signed')
  @Post(':requestId/signers/:signerId/sign')
  @RequireOrgPermission('document_signer.sign')
  @ApiOperation({ summary: 'Assinar documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('requestId') signatureRequestId: string,
    @Param('signerId') signerId: string,
    @Body() body: SignDocumentDto,
    @Req() request: Request,
  ) {
    return this.authenticateAndSignUseCase.execute({
      signatureRequestId,
      signerId,
      email: body.email,
      password: body.password,
      authenticationMethod: body.authenticationMethod,
      certificateId: body.certificateId,
      ipAddress: getClientIp(request),
      userAgent: request.headers['user-agent'],
    });
  }
}
