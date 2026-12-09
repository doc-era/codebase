import { Controller, Patch, Param, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { SetActiveSignatureImageUseCase } from '../useCases/signature-images/set-active-signature-image.useCase';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { OwnMemberGuard } from '../../../guards/own-member.guard';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

@ApiTags('Signature Images')
@ApiBearerAuth()
@Controller('organizations')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, OwnMemberGuard)
export class SetActiveSignatureImageController {
  constructor(
    private readonly setActiveSignatureImageUseCase: SetActiveSignatureImageUseCase,
  ) {}

  @AllowWhenReadOnly(
    'member: own signature images (needed to sign requests already sent)',
  )
  @Patch(':orgId/members/:memberId/signature-images/:id/set-active')
  @ApiOperation({
    summary: 'Ativar uma assinatura para um membro',
    description: 'Define uma assinatura como ativa e desativa as demais',
  })
  @ApiParam({
    name: 'orgId',
    description: 'ID da organização',
    type: 'string',
  })
  @ApiParam({
    name: 'memberId',
    description: 'ID do membro',
    type: 'string',
  })
  @ApiParam({
    name: 'id',
    description: 'ID da imagem de assinatura',
    type: 'string',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('memberId') memberId: string,
    @Param('id') signatureImageId: string,
  ) {
    return this.setActiveSignatureImageUseCase.execute({
      organizationId,
      memberId,
      signatureImageId,
    });
  }
}
