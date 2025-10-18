import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

import { GetSubscriptionUseCase } from '../useCases/get-subscription.useCase';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('admin/subscriptions')
@Controller('admin/subscriptions')
@UseGuards(AdminPermissionsGuard)
@RequireAdminPermissions('subscriptions.manage')
export class GetSubscriptionController {
  constructor(
    private readonly getSubscriptionUseCase: GetSubscriptionUseCase,
  ) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get subscription by ID' })
  @ApiResponse({ status: 200, description: 'Subscription retrieved' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  async handle(@Param('id') id: string) {
    return this.getSubscriptionUseCase.execute(id);
  }
}
