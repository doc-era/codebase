import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CertificateResponseDto } from '../dto/certificate-response.dto';
import { ListCertificatesUseCase } from '../useCases/list-certificates.useCase';

@ApiTags('Certificados Digitais')
@ApiBearerAuth()
@Controller('users/me/certificates')
@UseGuards(JwtAuthGuard)
export class ListCertificatesController {
  constructor(
    private readonly listCertificatesUseCase: ListCertificatesUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Listar certificados digitais',
    description:
      'Lista todos os certificados digitais do usuário autenticado. Dados sensíveis (certificado e senha) não são retornados.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de certificados',
    type: [CertificateResponseDto],
  })
  @ApiResponse({
    status: 401,
    description: 'Não autenticado',
  })
  async handle(@Request() req: any): Promise<CertificateResponseDto[]> {
    return this.listCertificatesUseCase.execute({
      userId: req.user.id,
    });
  }
}
