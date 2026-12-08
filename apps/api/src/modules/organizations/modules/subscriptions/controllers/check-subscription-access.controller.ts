import {
  Controller,
  Get,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { CheckSubscriptionAccessUseCase } from '../useCases/check-subscription-access.useCase';

@ApiTags('Organizations - Subscription Access')
@Controller('organizations/:orgId/subscription')
export class CheckSubscriptionAccessController {
  constructor(
    private readonly checkSubscriptionAccessUseCase: CheckSubscriptionAccessUseCase,
  ) {}

  @Get('access')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Verificar acesso da assinatura',
    description:
      'Verifica se a assinatura da organização está válida para acesso ao sistema',
  })
  @ApiResponse({
    status: 200,
    description: 'Status de acesso retornado com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Assinatura não encontrada',
  })
  async checkAccess(@Param('orgId') organizationId: string) {
    return this.checkSubscriptionAccessUseCase.execute({ organizationId });
  }
}
