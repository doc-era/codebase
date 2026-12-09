import {
  Controller,
  Post,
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
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CancelStripeSubscriptionUseCase } from '../useCases/cancelStripeSubscription.useCase';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

@ApiTags('Organizations - Subscription')
@Controller('organizations/:orgId/subscription')
export class CancelSubscriptionController {
  constructor(
    private readonly cancelStripeSubscriptionUseCase: CancelStripeSubscriptionUseCase,
  ) {}

  @AllowWhenReadOnly('billing: managing the subscription')
  @Post('cancel')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @RequireOrgPermission('billing.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancelar assinatura no Stripe',
    description:
      'Cancela a assinatura no Stripe com cancel_at_period_end=true. O cliente mantém acesso até o fim do período atual.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Assinatura cancelada com sucesso. Acesso continua até o fim do período.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos ou assinatura não usa Stripe',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Assinatura não encontrada',
  })
  async cancel(@Param('orgId') organizationId: string) {
    return this.cancelStripeSubscriptionUseCase.execute({ organizationId });
  }
}
