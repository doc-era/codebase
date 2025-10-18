import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';
import { ListPaymentsUseCase } from '../useCases/list-payments.useCase';
import { ListPaymentsQueryDto } from '../dto/list-payments-query.dto';

@ApiTags('admin/payments')
@Controller('admin/payments')
@UseGuards(AdminPermissionsGuard)
@RequireAdminPermissions('subscriptions.manage')
export class ListPaymentsController {
  constructor(private readonly listPaymentsUseCase: ListPaymentsUseCase) {}

  @Get()
  @ApiOperation({ summary: 'List all payments' })
  @ApiResponse({ status: 200, description: 'Payments retrieved' })
  async handle(@Query() query: ListPaymentsQueryDto) {
    return this.listPaymentsUseCase.execute(query);
  }
}
