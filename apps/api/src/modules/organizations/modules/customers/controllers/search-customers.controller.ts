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
import { SearchCustomersDto } from '../dto/search-customers.dto';
import { SearchCustomersUseCase } from '../useCases/search-customers.useCase';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class SearchCustomersController {
  constructor(
    private readonly searchCustomersUseCase: SearchCustomersUseCase,
  ) {}

  @Get('search')
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Buscar clientes' })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: SearchCustomersDto,
    @Request() req: any,
  ) {
    return this.searchCustomersUseCase.execute({
      organizationId,
      userId: req.user.id,
      query: query.query,
      limit: query.limit,
    });
  }
}

