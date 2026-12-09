import {
  Controller,
  Patch,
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
import { IsArray, IsOptional, IsString } from 'class-validator';
import { UpdateStripeSubscriptionUseCase } from '../useCases/updateStripeSubscription.useCase';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

export class UpdateSubscriptionProductsDto {
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  productIdsToAdd?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  productIdsToRemove?: string[];
}

@ApiTags('Organizations - Subscription')
@Controller('organizations/:orgId/subscription')
export class UpdateSubscriptionProductsController {
  constructor(
    private readonly updateStripeSubscriptionUseCase: UpdateStripeSubscriptionUseCase,
  ) {}

  @AllowWhenReadOnly('billing: choosing the products to subscribe to')
  @Patch('products')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @RequireOrgPermission('billing.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Atualizar produtos da assinatura',
    description:
      'Adiciona ou remove produtos da assinatura ativa no Stripe. Prorating será aplicado automaticamente.',
  })
  @ApiResponse({
    status: 200,
    description: 'Produtos da assinatura atualizados com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos ou assinatura não está ativa no Stripe',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Assinatura ou produto não encontrado',
  })
  async updateProducts(
    @Param('orgId') organizationId: string,
    @Body() body: UpdateSubscriptionProductsDto,
  ) {
    return this.updateStripeSubscriptionUseCase.execute({
      organizationId,
      productIdsToAdd: body.productIdsToAdd,
      productIdsToRemove: body.productIdsToRemove,
    });
  }
}
