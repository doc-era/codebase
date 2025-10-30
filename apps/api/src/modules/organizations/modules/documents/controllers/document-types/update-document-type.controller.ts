import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { UpdateDocumentTypeDto } from '../../dto/document-types/update-document-type.dto';
import { UpdateDocumentTypeUseCase } from '../../useCases/document-types/update-document-type.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Document Types')
@ApiBearerAuth()
@Controller('organizations/:orgId/document-types')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class UpdateDocumentTypeController {
  constructor(
    private readonly updateDocumentTypeUseCase: UpdateDocumentTypeUseCase,
  ) {}

  @Patch(':id')
  @RequireOrgPermission('document-types.update')
  @ApiOperation({ summary: 'Atualizar um tipo de documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') id: string,
    @Body() body: UpdateDocumentTypeDto,
  ) {
    return this.updateDocumentTypeUseCase.execute({
      id,
      organizationId,
      name: body.name,
    });
  }
}
