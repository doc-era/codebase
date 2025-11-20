import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { ListCustomersQueryDto } from '../dto/list-customers-query.dto';
import { ListCustomersUseCase } from '../useCases/list-customers.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ListCustomersController {
  constructor(
    private readonly listCustomersUseCase: ListCustomersUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Listar clientes' })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: ListCustomersQueryDto,
    @Request() req: any,
  ) {
    return this.listCustomersUseCase.execute({
      organizationId,
      userId: req.user.id,
      page: query.page,
      limit: query.limit,
      search: query.search,
      isActive: query.isActive,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
  }
}

