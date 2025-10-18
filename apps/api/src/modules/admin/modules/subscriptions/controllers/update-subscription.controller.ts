import { Controller, Put, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

import { UpdateSubscriptionUseCase } from '../useCases/update-subscription.useCase';
import { UpdateSubscriptionDto } from '../dto/update-subscription.dto';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('admin/subscriptions')
@Controller('admin/subscriptions')
@UseGuards(AdminPermissionsGuard)
@RequireAdminPermissions('subscriptions.manage')
export class UpdateSubscriptionController {
  constructor(
    private readonly updateSubscriptionUseCase: UpdateSubscriptionUseCase,
  ) {}

  @Put(':id')
  @ApiOperation({ summary: 'Update subscription' })
  @ApiResponse({ status: 200, description: 'Subscription updated' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  async handle(@Param('id') id: string, @Body() dto: UpdateSubscriptionDto) {
    return this.updateSubscriptionUseCase.execute(id, dto);
  }
}
