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
import { DeleteCustomerFieldUseCase } from '../useCases/delete-customer-field.useCase';

@ApiTags('Organizations - Customers - Fields')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/fields')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class DeleteCustomerFieldController {
  constructor(
    private readonly deleteCustomerFieldUseCase: DeleteCustomerFieldUseCase,
  ) {}

  @Delete(':fieldId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireOrgPermission('customers.manage_fields')
  @ApiOperation({ summary: 'Deletar um campo dinâmico' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('fieldId') fieldId: string,
    @Request() req: any,
  ) {
    return this.deleteCustomerFieldUseCase.execute({
      organizationId,
      fieldId,
      deletedByUserId: req.user.id,
    });
  }
}
