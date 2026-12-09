import { Body, Controller, Param, Put, UseGuards } from '@nestjs/common';
import { UpdateOrganizationSlugUseCase } from '../useCases/update-organization-slug.useCase';
import { UpdateOrganizationSlugDto } from '../dto/update-organization-slug.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class UpdateOrganizationSlugController {
  constructor(
    private readonly updateOrganizationSlugUseCase: UpdateOrganizationSlugUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('settings.edit')
  @Put(':orgId/slug')
  async handle(
    @Param('orgId') orgId: string,
    @Body() dto: UpdateOrganizationSlugDto,
  ) {
    return this.updateOrganizationSlugUseCase.execute({
      organizationId: orgId,
      slug: dto.slug,
    });
  }
}
