import {
  Controller,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { AddProductToSubscriptionUseCase } from '../useCases/add-product-to-subscription.useCase';
import { AddProductDto } from '../dto/add-product.dto';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

@ApiTags('organizations/subscriptions')
@Controller('organizations/:orgId/subscription/products')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class AddProductController {
  constructor(
    private readonly addProductToSubscriptionUseCase: AddProductToSubscriptionUseCase,
  ) {}

  @AllowWhenReadOnly('billing: choosing the products to subscribe to')
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add product to subscription' })
  @ApiResponse({ status: 200, description: 'Product added to subscription' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({
    status: 404,
    description: 'Subscription or product not found',
  })
  @RequireOrgPermission('billing.manage')
  async handle(@Param('orgId') orgId: string, @Body() dto: AddProductDto) {
    return this.addProductToSubscriptionUseCase.execute({
      organizationId: orgId,
      dto,
    });
  }
}
