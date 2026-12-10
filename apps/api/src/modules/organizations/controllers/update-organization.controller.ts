import { Controller, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { UpdateOrganizationUseCase } from '../useCases/update-organization.useCase';
import { UpdateOrganizationDto } from '../dto/update-organization.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';
import { AllowWhenReadOnly } from '../decorators/allow-when-read-only.decorator';

@Controller('organizations')
export class UpdateOrganizationController {
  constructor(
    private readonly updateOrganizationUseCase: UpdateOrganizationUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('settings.edit')
  @AllowWhenReadOnly('activation requires the organization document (CPF/CNPJ)')
  @Patch(':orgId')
  async handle(
    @Param('orgId') orgId: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.updateOrganizationUseCase.execute({
      organizationId: orgId,
      name: dto.name,
      legalName: dto.legalName,
      document: dto.document,
      defaultLanguage: dto.defaultLanguage,
      timezone: dto.timezone,
    });
  }
}
