import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { UploadCertificateDto } from '../dto/upload-certificate.dto';
import { CertificateResponseDto } from '../dto/certificate-response.dto';
import { UploadCertificateUseCase } from '../useCases/upload-certificate.useCase';

@ApiTags('Certificados Digitais')
@ApiBearerAuth()
@Controller('users/me/certificates')
@UseGuards(JwtAuthGuard)
export class UploadCertificateController {
  constructor(
    private readonly uploadCertificateUseCase: UploadCertificateUseCase,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Upload de certificado digital',
    description:
      'Faz upload de um certificado digital P12/PFX do usuário. O certificado e sua senha são criptografados antes de serem armazenados.',
  })
  @ApiResponse({
    status: 201,
    description: 'Certificado enviado com sucesso',
    type: CertificateResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Certificado inválido ou senha incorreta',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autenticado',
  })
  async handle(
    @Request() req: any,
    @Body() body: UploadCertificateDto,
  ): Promise<CertificateResponseDto> {
    return this.uploadCertificateUseCase.execute({
      userId: req.user.id,
      dto: body,
    });
  }
}
