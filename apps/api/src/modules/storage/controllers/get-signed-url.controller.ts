import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { GetSignedUrlUseCase } from '../useCases/getSignedUrl.useCase';

@ApiTags('Storage')
@ApiBearerAuth()
@Controller('storage')
@UseGuards(JwtAuthGuard)
export class GetSignedUrlController {
  constructor(private readonly getSignedUrlUseCase: GetSignedUrlUseCase) {}

  @Get('signed-url/:storageFileId')
  @ApiOperation({
    summary: 'Obter URL assinada para download de arquivo',
    description:
      'Gera uma URL assinada temporária (15 minutos) para download seguro de arquivo',
  })
  async handle(@Param('storageFileId') storageFileId: string) {
    return this.getSignedUrlUseCase.execute({ storageFileId });
  }
}
