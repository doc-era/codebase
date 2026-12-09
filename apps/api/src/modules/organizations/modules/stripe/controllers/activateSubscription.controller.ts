import {
  Controller,
  Post,
  Param,
  Body,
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
import { IsString, IsNotEmpty } from 'class-validator';
import { CreateStripeSubscriptionUseCase } from '../useCases/createStripeSubscription.useCase';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

export class ActivateSubscriptionDto {
  @IsString()
  @IsNotEmpty()
  paymentMethodId!: string;
}

@ApiTags('Organizations - Subscription')
@Controller('organizations/:orgId/subscription')
export class ActivateSubscriptionController {
  constructor(
    private readonly createStripeSubscriptionUseCase: CreateStripeSubscriptionUseCase,
  ) {}

  @AllowWhenReadOnly(
    'billing: activating the subscription is how a read-only organization gets out of it',
  )
  @Post('activate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @RequireOrgPermission('billing.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Ativar assinatura no Stripe',
    description:
      'Ativa a assinatura no Stripe coletando método de pagamento e criando subscription com período de trial restante',
  })
  @ApiResponse({
    status: 200,
    description: 'Assinatura ativada com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos ou assinatura já ativa',
  })
  @ApiResponse({
    status: 409,
    description: 'Outra ativação da mesma organização está em andamento',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Assinatura não encontrada',
  })
  async activate(
    @Param('orgId') organizationId: string,
    @Body() body: ActivateSubscriptionDto,
  ) {
    return this.createStripeSubscriptionUseCase.execute({
      organizationId,
      paymentMethodId: body.paymentMethodId,
    });
  }
}
