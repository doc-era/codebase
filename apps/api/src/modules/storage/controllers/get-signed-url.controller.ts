import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { GetSignedUrlUseCase } from '../useCases/getSignedUrl.useCase';
import { FileAccessService } from '../services/file-access.service';

@ApiTags('Storage')
@ApiBearerAuth()
@Controller('storage')
@UseGuards(JwtAuthGuard)
export class GetSignedUrlController {
  constructor(
    private readonly getSignedUrlUseCase: GetSignedUrlUseCase,
    private readonly fileAccess: FileAccessService,
  ) {}

  @Get('signed-url/:storageFileId')
  @ApiOperation({
    summary: 'Obter URL assinada para abrir ou baixar um arquivo',
    description:
      'Gera uma URL temporária (15 minutos) para um arquivo que o usuário pode ver. ' +
      'Cada chamada é registrada na auditoria como visualização ou download (purpose).',
  })
  @ApiQuery({ name: 'purpose', required: false, enum: ['view', 'download'] })
  async handle(
    @Param('storageFileId') storageFileId: string,
    @Query('purpose') _purpose: string | undefined,
    @Request() req: any,
  ) {
    // Same answer for "does not exist" and "not yours", so ids reveal nothing.
    const owner = await this.fileAccess.ownerIfAllowed(
      storageFileId,
      req.user.id,
    );
    if (!owner) throw new NotFoundException('Arquivo não encontrado');

    const { url, expiresIn } = await this.getSignedUrlUseCase.execute({
      storageFileId,
    });
    // `file` tells the audit interceptor what was opened (see audit-routes.ts).
    return { url, expiresIn, file: owner };
  }
}
