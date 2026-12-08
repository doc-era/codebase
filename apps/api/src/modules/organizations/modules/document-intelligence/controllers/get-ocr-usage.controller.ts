import {
  Controller,
  Get,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { CalculateOcrUsageUseCase } from '../useCases/calculate-ocr-usage.useCase';

@ApiTags('Organizations - OCR')
@Controller('organizations/:orgId/ocr')
export class GetOcrUsageController {
  constructor(
    private readonly calculateOcrUsageUseCase: CalculateOcrUsageUseCase,
  ) {}

  @Get('usage')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obter uso de OCR da organização',
    description:
      'Calcula e retorna o total de páginas processadas por OCR da organização',
  })
  @ApiResponse({
    status: 200,
    description: 'Dados de OCR retornados com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Organização não encontrada',
  })
  async getOcrUsage(@Param('orgId') organizationId: string) {
    return this.calculateOcrUsageUseCase.execute({ organizationId });
  }
}

