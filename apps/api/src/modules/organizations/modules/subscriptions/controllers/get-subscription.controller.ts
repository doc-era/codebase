import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { GetOrganizationSubscriptionUseCase } from '../useCases/get-organization-subscription.useCase';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';

@ApiTags('organizations/subscriptions')
@Controller('organizations/:orgId/subscription')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetSubscriptionController {
  constructor(
    private readonly getOrganizationSubscriptionUseCase: GetOrganizationSubscriptionUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get organization subscription' })
  @ApiResponse({ status: 200, description: 'Subscription retrieved' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  @RequireOrgPermission('billing.view')
  async handle(@Param('orgId') orgId: string) {
    return this.getOrganizationSubscriptionUseCase.execute(orgId);
  }
}
