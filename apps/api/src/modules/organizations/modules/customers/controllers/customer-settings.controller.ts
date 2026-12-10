import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../guards/customer-product.guard';
import { GetCustomerSettingsUseCase } from '../useCases/settings/get-customer-settings.useCase';
import { UpdateCustomerSettingsUseCase } from '../useCases/settings/update-customer-settings.useCase';
import { RequestCustomerFoldersBackfillUseCase } from '../useCases/settings/request-customer-folders-backfill.useCase';
import { RequestApplyFolderTemplatesUseCase } from '../useCases/settings/request-apply-folder-templates.useCase';
import { UpdateCustomerSettingsDto } from '../dto/update-customer-settings.dto';

// Not under customers/ so it can never collide with customers/:customerId.
@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customer-settings')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CustomerSettingsController {
  constructor(
    private readonly getCustomerSettingsUseCase: GetCustomerSettingsUseCase,
    private readonly updateCustomerSettingsUseCase: UpdateCustomerSettingsUseCase,
    private readonly requestApplyFolderTemplatesUseCase: RequestApplyFolderTemplatesUseCase,
    private readonly requestCustomerFoldersBackfillUseCase: RequestCustomerFoldersBackfillUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('customers.read')
  @ApiOperation({ summary: 'Obter configurações de clientes' })
  async get(@Param('orgId') organizationId: string) {
    return this.getCustomerSettingsUseCase.execute({ organizationId });
  }

  @Put()
  @RequireOrgPermission('settings.edit')
  @ApiOperation({ summary: 'Atualizar configurações de clientes' })
  async update(
    @Param('orgId') organizationId: string,
    @Body() body: UpdateCustomerSettingsDto,
    @Request() req: any,
  ) {
    return this.updateCustomerSettingsUseCase.execute({
      organizationId,
      userId: req.user.id,
      clientFoldersEnabled: body.clientFoldersEnabled,
      clientFoldersParentFolderId: body.clientFoldersParentFolderId,
      portalEnabled: body.portalEnabled,
      clientFolderTemplate: body.clientFolderTemplate,
    });
  }

  @Post('rebuild-folders')
  @HttpCode(202)
  @RequireOrgPermission('settings.edit')
  @ApiOperation({ summary: 'Recriar pastas de clientes e serviços' })
  async rebuild(@Param('orgId') organizationId: string, @Request() req: any) {
    await this.requestCustomerFoldersBackfillUseCase.execute({
      organizationId,
      userId: req.user.id,
    });
  }

  @Post('apply-folder-templates')
  @HttpCode(202)
  @RequireOrgPermission('settings.edit')
  @ApiOperation({
    summary: 'Aplicar as pastas padrão às pastas de clientes e serviços',
  })
  async applyFolderTemplates(
    @Param('orgId') organizationId: string,
    @Request() req: any,
  ) {
    await this.requestApplyFolderTemplatesUseCase.execute({
      organizationId,
      userId: req.user.id,
    });
  }
}
