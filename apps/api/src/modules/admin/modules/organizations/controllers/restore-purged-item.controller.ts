import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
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
import { RestorePurgedItemUseCase } from '../useCases/restore-purged-item.useCase';

// `:organizationId`, not `:orgId`: back-office route (see ListPurgedDocumentsController).
@ApiTags('Admin Management')
@Controller('admin/organizations/:organizationId')
@UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
@RequireAdminPermissions('organizations.restore_documents')
@ApiBearerAuth()
export class RestorePurgedItemController {
  constructor(private readonly useCase: RestorePurgedItemUseCase) {}

  @Post('purged-documents/:documentId/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Devolver um documento apagado para a lixeira da organização',
  })
  @ApiResponse({ status: 200, description: 'Documento de volta na lixeira' })
  @ApiResponse({ status: 403, description: 'Permissão insuficiente' })
  @ApiResponse({ status: 404, description: 'Documento apagado não encontrado' })
  async restoreDocument(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Request() req: any,
  ) {
    return this.useCase.execute({
      organizationId,
      itemType: 'document',
      itemId: documentId,
      admin: { id: req.user.id, email: req.user.email },
    });
  }

  @Post('purged-versions/:versionId/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Devolver uma versão apagada para a lixeira da organização',
  })
  @ApiResponse({ status: 200, description: 'Versão de volta na lixeira' })
  @ApiResponse({ status: 403, description: 'Permissão insuficiente' })
  @ApiResponse({ status: 404, description: 'Versão apagada não encontrada' })
  @ApiResponse({
    status: 409,
    description: 'O documento da versão também foi apagado',
  })
  async restoreVersion(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Request() req: any,
  ) {
    return this.useCase.execute({
      organizationId,
      itemType: 'version',
      itemId: versionId,
      admin: { id: req.user.id, email: req.user.email },
    });
  }
}
