import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';
import { ListPurgedDocumentsUseCase } from '../useCases/list-purged-documents.useCase';
import { ListPurgedDocumentsQueryDto } from '../dtos/list-purged-documents-query.dto';

// `:organizationId`, not `:orgId`: this is a back-office route (admin JWT),
// not an organization-member route behind OrganizationPermissionsGuard.
@ApiTags('Admin Management')
@Controller('admin/organizations/:organizationId/purged-documents')
export class ListPurgedDocumentsController {
  constructor(private readonly useCase: ListPurgedDocumentsUseCase) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('organizations.view')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar documentos apagados de vez (mantidos)',
    description:
      'Documentos e versões que a organização apagou da lixeira, mas que foram mantidos por terem sido enviados para assinatura',
  })
  @ApiResponse({ status: 200, description: 'Lista retornada com sucesso' })
  @ApiResponse({ status: 403, description: 'Permissão insuficiente' })
  @ApiResponse({ status: 404, description: 'Organização não encontrada' })
  async list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ListPurgedDocumentsQueryDto,
  ) {
    return this.useCase.execute({
      organizationId,
      page: query.page,
      limit: query.limit,
    });
  }
}
