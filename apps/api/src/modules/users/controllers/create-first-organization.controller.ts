import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../modules/auth/guards/jwt-auth.guard';
import { requestLocale } from '../../../shared/i18n/request-locale';
import { CreateFirstOrganizationUseCase } from '../useCases/create-first-organization.useCase';
import { CreateFirstOrganizationDto } from '../dto/create-first-organization.dto';

@ApiTags('Users')
@Controller('users/me')
export class CreateFirstOrganizationController {
  constructor(
    private readonly createFirstOrganizationUseCase: CreateFirstOrganizationUseCase,
  ) {}

  @Post('organizations')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Criar organização (usuário sem organização)',
    description:
      'Cria uma organização com o usuário como Owner e período de teste. Só para quem não participa de nenhuma organização.',
  })
  @ApiResponse({ status: 201, description: 'Organização criada' })
  @ApiResponse({
    status: 409,
    description: 'O usuário já participa de uma organização',
  })
  async create(
    @Body() body: CreateFirstOrganizationDto,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.createFirstOrganizationUseCase.execute({
      userId: req.user.id,
      name: body.name,
      language: requestLocale(req),
    });
  }
}
