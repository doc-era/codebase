import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { ListMemberSignatureImagesUseCase } from '../useCases/signature-images/list-member-signature-images.useCase';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { OwnMemberGuard } from '../../../guards/own-member.guard';

@ApiTags('Signature Images')
@ApiBearerAuth()
@Controller('organizations')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, OwnMemberGuard)
export class ListMemberSignatureImagesController {
  constructor(
    private readonly listMemberSignatureImagesUseCase: ListMemberSignatureImagesUseCase,
  ) {}

  @Get(':orgId/members/:memberId/signature-images')
  @ApiOperation({
    summary: 'Listar todas as imagens de assinatura de um membro',
    description: 'Retorna todas as assinaturas criadas pelo membro',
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
  async handle(
    @Param('orgId') organizationId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.listMemberSignatureImagesUseCase.execute({
      organizationId,
      memberId,
    });
  }
}
