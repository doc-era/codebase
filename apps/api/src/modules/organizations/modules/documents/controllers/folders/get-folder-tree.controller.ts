import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { GetFolderTreeUseCase } from '../../useCases/folders/get-folder-tree.useCase';

@ApiTags('Organizations - Documents - Folders')
@ApiBearerAuth()
@Controller('organizations/:orgId/folders')
@UseGuards(JwtAuthGuard)
export class GetFolderTreeController {
  constructor(private readonly getFolderTreeUseCase: GetFolderTreeUseCase) {}

  @Get('tree')
  @ApiOperation({
    summary: 'Obter árvore completa de pastas e documentos',
    description:
      'Retorna a estrutura hierárquica completa de pastas e documentos com controle de acesso',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Request() req: any,
  ): Promise<any> {
    return this.getFolderTreeUseCase.execute({
      organizationId,
      userId: req.user.id,
    });
  }
}
