import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { CreateDocumentTypeDto } from '../../dto/document-types/create-document-type.dto';
import { CreateDocumentTypeUseCase } from '../../useCases/document-types/create-document-type.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Document Types')
@ApiBearerAuth()
@Controller('organizations/:orgId/document-types')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateDocumentTypeController {
  constructor(
    private readonly createDocumentTypeUseCase: CreateDocumentTypeUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('document-types.create')
  @ApiOperation({ summary: 'Criar um novo tipo de documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateDocumentTypeDto,
  ) {
    return this.createDocumentTypeUseCase.execute({
      organizationId,
      name: body.name,
    });
  }
}
