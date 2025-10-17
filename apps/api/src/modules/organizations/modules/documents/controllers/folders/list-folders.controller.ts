import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ListFoldersUseCase } from '../../useCases/folders/list-folders.useCase';

@ApiTags('Organizations - Documents - Folders')
@ApiBearerAuth()
@Controller('organizations/:orgId/folders')
@UseGuards(JwtAuthGuard)
export class ListFoldersController {
  constructor(private readonly listFoldersUseCase: ListFoldersUseCase) {}

  @Get()
  @ApiOperation({
    summary: 'Listar pastas e documentos',
    description:
      'Lista pastas e documentos do nível atual com controle de acesso',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query('parentFolderId') parentFolderId: string,
    @Request() req: any,
  ) {
    return this.listFoldersUseCase.execute({
      organizationId,
      parentFolderId: parentFolderId || undefined,
      userId: req.user.id,
    });
  }
}
