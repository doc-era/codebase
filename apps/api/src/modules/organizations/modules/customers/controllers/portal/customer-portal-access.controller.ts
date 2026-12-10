import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { InviteCustomerToPortalDto } from '../../dto/invite-customer-to-portal.dto';
import { GetCustomerPortalAccessUseCase } from '../../useCases/portal/get-customer-portal-access.useCase';
import { InviteCustomerToPortalUseCase } from '../../useCases/portal/invite-customer-to-portal.useCase';
import { ResendPortalInviteUseCase } from '../../useCases/portal/resend-portal-invite.useCase';
import { RevokeCustomerPortalAccessUseCase } from '../../useCases/portal/revoke-customer-portal-access.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/:customerId/portal-access')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CustomerPortalAccessController {
  constructor(
    private readonly getCustomerPortalAccessUseCase: GetCustomerPortalAccessUseCase,
    private readonly inviteCustomerToPortalUseCase: InviteCustomerToPortalUseCase,
    private readonly resendPortalInviteUseCase: ResendPortalInviteUseCase,
    private readonly revokeCustomerPortalAccessUseCase: RevokeCustomerPortalAccessUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Ver o acesso do cliente ao portal' })
  async get(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
  ) {
    return this.getCustomerPortalAccessUseCase.execute({
      organizationId,
      customerId,
    });
  }

  @Post()
  @RequireOrgPermission('customers.portal_manage')
  @ApiOperation({ summary: 'Convidar o cliente para o portal' })
  async invite(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Body() body: InviteCustomerToPortalDto,
    @Request() req: any,
  ) {
    return this.inviteCustomerToPortalUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
      email: body.email,
      representativeName: body.representativeName,
      representativeCpf: body.representativeCpf,
    });
  }

  @Post('resend')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('customers.portal_manage')
  @ApiOperation({ summary: 'Reenviar o convite do portal' })
  async resend(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Request() req: any,
  ) {
    return this.resendPortalInviteUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
    });
  }

  @Delete()
  @RequireOrgPermission('customers.portal_manage')
  @ApiOperation({ summary: 'Revogar o acesso do cliente ao portal' })
  async revoke(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Request() req: any,
  ) {
    return this.revokeCustomerPortalAccessUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
    });
  }
}
