import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { GetMemberSignatureImageUseCase } from '../useCases/signature-images/get-member-signature-image.useCase';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { OwnMemberGuard } from '../../../guards/own-member.guard';

@ApiTags('Signature Images')
@ApiBearerAuth()
@Controller('organizations')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, OwnMemberGuard)
export class GetMemberSignatureImageController {
  constructor(
    private readonly getMemberSignatureImageUseCase: GetMemberSignatureImageUseCase,
  ) {}

  @Get(':orgId/members/:memberId/signature-images/active')
  @ApiOperation({
    summary: 'Buscar assinatura ativa de um membro',
    description: 'Retorna a assinatura atualmente ativa para o membro',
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
    return this.getMemberSignatureImageUseCase.execute({
      organizationId,
      memberId,
    });
  }
}
