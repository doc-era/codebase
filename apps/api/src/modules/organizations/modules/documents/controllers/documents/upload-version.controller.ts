import {
  Controller,
  Post,
  Param,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { UploadVersionUseCase } from '../../useCases/documents/upload-version.useCase';
import { UploadVersionDto } from '../../dto/upload-version.dto';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:documentId/versions')
@UseGuards(JwtAuthGuard)
export class UploadVersionController {
  constructor(private readonly uploadVersionUseCase: UploadVersionUseCase) {}

  @Post()
  @ApiOperation({
    summary: 'Fazer upload de nova versão do documento',
    description:
      'Cria uma nova versão do documento com um arquivo já enviado ao storage',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Body() body: UploadVersionDto,
    @Request() req: any,
  ) {
    return this.uploadVersionUseCase.execute({
      documentId,
      organizationId,
      storageFileId: body.storageFileId,
      uploadedByUserId: req.user.id,
      uploadNotes: body.uploadNotes,
    });
  }
}
