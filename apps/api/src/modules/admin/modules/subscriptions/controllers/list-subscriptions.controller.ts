import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

import { ListSubscriptionsUseCase } from '../useCases/list-subscriptions.useCase';
import { ListSubscriptionsQueryDto } from '../dto/list-subscriptions-query.dto';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('admin/subscriptions')
@Controller('admin/subscriptions')
@UseGuards(AdminPermissionsGuard)
@RequireAdminPermissions('subscriptions.manage')
export class ListSubscriptionsController {
  constructor(
    private readonly listSubscriptionsUseCase: ListSubscriptionsUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all subscriptions' })
  @ApiResponse({ status: 200, description: 'Subscriptions retrieved' })
  async handle(@Query() query: ListSubscriptionsQueryDto) {
    return this.listSubscriptionsUseCase.execute(query);
  }
}
