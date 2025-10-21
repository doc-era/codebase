import {
  Controller,
  Delete,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { DeleteDocumentUseCase } from '../../useCases/documents/delete-document.useCase';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard)
export class DeleteDocumentController {
  constructor(private readonly deleteDocumentUseCase: DeleteDocumentUseCase) {}

  @Delete(':documentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir um documento e todas suas versões',
    description:
      'Exclui um documento, todas as suas versões e arquivos associados. Apenas Owners e Admins podem deletar documentos.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Request() req: any,
  ) {
    await this.deleteDocumentUseCase.execute({
      documentId,
      organizationId,
      userId: req.user.id,
    });
  }
}
