import {
  Controller,
  Post,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';
import { CancelSubscriptionUseCase } from '../useCases/cancel-subscription.useCase';

@ApiTags('admin/subscriptions')
@Controller('admin/subscriptions')
@UseGuards(AdminPermissionsGuard)
@RequireAdminPermissions('subscriptions.manage')
export class CancelSubscriptionController {
  constructor(
    private readonly cancelSubscriptionUseCase: CancelSubscriptionUseCase,
  ) {}

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel subscription' })
  @ApiResponse({ status: 200, description: 'Subscription canceled' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  async handle(@Param('id') id: string) {
    return this.cancelSubscriptionUseCase.execute(id);
  }
}
