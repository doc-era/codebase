import {
  Controller,
  Delete,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { DeleteCustomerUseCase } from '../useCases/delete-customer.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class DeleteCustomerController {
  constructor(private readonly deleteCustomerUseCase: DeleteCustomerUseCase) {}

  @Delete(':customerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireOrgPermission('customers.delete')
  @ApiOperation({ summary: 'Deletar um cliente' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Request() req: any,
  ) {
    return this.deleteCustomerUseCase.execute({
      organizationId,
      customerId,
      deletedByUserId: req.user.id,
    });
  }
}
