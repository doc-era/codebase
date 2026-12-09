import {
  Controller,
  Delete,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { RemoveProductFromSubscriptionUseCase } from '../useCases/remove-product-from-subscription.useCase';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

@ApiTags('organizations/subscriptions')
@Controller('organizations/:orgId/subscription/products')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class RemoveProductController {
  constructor(
    private readonly removeProductFromSubscriptionUseCase: RemoveProductFromSubscriptionUseCase,
  ) {}

  @AllowWhenReadOnly('billing: choosing the products to subscribe to')
  @Delete(':productId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove product from subscription' })
  @ApiResponse({
    status: 200,
    description: 'Product removed from subscription',
  })
  @ApiResponse({
    status: 404,
    description: 'Subscription or product not found',
  })
  @RequireOrgPermission('billing.manage')
  async handle(
    @Param('orgId') orgId: string,
    @Param('productId') productId: string,
  ) {
    return this.removeProductFromSubscriptionUseCase.execute(orgId, productId);
  }
}
