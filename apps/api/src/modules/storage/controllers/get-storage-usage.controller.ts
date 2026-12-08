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
import { OrganizationPermissionsGuard } from '../../organizations/guards/organization-permissions.guard';
import { CalculateStorageUseCase } from '../useCases/calculate-storage.useCase';

@ApiTags('Organizations - Storage')
@Controller('organizations/:orgId/storage')
export class GetStorageUsageController {
  constructor(
    private readonly calculateStorageUseCase: CalculateStorageUseCase,
  ) {}

  @Get('usage')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obter uso de armazenamento da organização',
    description:
      'Calcula e retorna o uso total de armazenamento da organização em bytes e GB',
  })
  @ApiResponse({
    status: 200,
    description: 'Dados de armazenamento retornados com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Organização não encontrada',
  })
  async getStorageUsage(@Param('orgId') organizationId: string) {
    return this.calculateStorageUseCase.execute({ organizationId });
  }
}
