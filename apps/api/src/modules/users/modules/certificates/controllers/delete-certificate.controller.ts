import {
  Controller,
  Delete,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { DeleteCertificateUseCase } from '../useCases/delete-certificate.useCase';

@ApiTags('Certificados Digitais')
@ApiBearerAuth()
@Controller('users/me/certificates')
@UseGuards(JwtAuthGuard)
export class DeleteCertificateController {
  constructor(
    private readonly deleteCertificateUseCase: DeleteCertificateUseCase,
  ) {}

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Deletar certificado digital',
    description: 'Remove um certificado digital do usuário.',
  })
  @ApiResponse({
    status: 204,
    description: 'Certificado deletado com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autenticado',
  })
  @ApiResponse({
    status: 403,
    description: 'Certificado não pertence ao usuário',
  })
  @ApiResponse({
    status: 404,
    description: 'Certificado não encontrado',
  })
  async handle(
    @Request() req: any,
    @Param('id') certificateId: string,
  ): Promise<void> {
    await this.deleteCertificateUseCase.execute({
      userId: req.user.id,
      certificateId,
    });
  }
}
