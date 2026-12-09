import {
  Controller,
  Delete,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { DeleteSignatureImageUseCase } from '../useCases/signature-images/delete-signature-image.useCase';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { OwnMemberGuard } from '../../../guards/own-member.guard';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

@ApiTags('Signature Images')
@ApiBearerAuth()
@Controller('organizations')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, OwnMemberGuard)
export class DeleteSignatureImageController {
  constructor(
    private readonly deleteSignatureImageUseCase: DeleteSignatureImageUseCase,
  ) {}

  @AllowWhenReadOnly('member: own signature images')
  @Delete(':orgId/members/:memberId/signature-images/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Deletar uma assinatura de um membro',
    description: 'Remove a associação entre membro e assinatura',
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
    await this.deleteSignatureImageUseCase.execute({
      organizationId,
      memberId,
      signatureImageId,
    });
  }
}
