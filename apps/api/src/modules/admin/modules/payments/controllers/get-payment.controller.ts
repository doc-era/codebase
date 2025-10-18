import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';
import { GetPaymentUseCase } from '../useCases/get-payment.useCase';

@ApiTags('admin/payments')
@Controller('admin/payments')
@UseGuards(AdminPermissionsGuard)
@RequireAdminPermissions('subscriptions.manage')
export class GetPaymentController {
  constructor(private readonly getPaymentUseCase: GetPaymentUseCase) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get payment by ID' })
  @ApiResponse({ status: 200, description: 'Payment retrieved' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async handle(@Param('id') id: string) {
    return this.getPaymentUseCase.execute(id);
  }
}
