import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { ListSignedVersionsUseCase } from '../useCases/list-signed-versions.useCase';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';

@Controller('organizations/:orgId/documents/:documentId/signed-versions')
@UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
export class ListSignedVersionsController {
  constructor(
    private readonly listSignedVersionsUseCase: ListSignedVersionsUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('documents.view')
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
  ) {
    return this.listSignedVersionsUseCase.execute(organizationId, documentId);
  }
}
