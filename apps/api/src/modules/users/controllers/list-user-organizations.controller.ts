import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { ListUserOrganizationsUseCase } from '../useCases/list-user-organizations.useCase';

@ApiTags('Users')
@Controller('users/me')
export class ListUserOrganizationsController {
  constructor(
    private readonly listUserOrganizationsUseCase: ListUserOrganizationsUseCase,
  ) {}

  @Get('organizations')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar organizações do usuário',
    description:
      'Retorna todas as organizações que o usuário autenticado tem acesso',
  })
  @ApiResponse({
    status: 200,
    description: 'Organizações retornadas com sucesso',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          legalName: { type: 'string', nullable: true },
          document: { type: 'string', nullable: true },
          joinedAt: { type: 'string', format: 'date-time' },
          permissionSets: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                permissions: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  async listOrganizations(@Request() req: any) {
    return this.listUserOrganizationsUseCase.execute({
      userId: req.user.id,
    });
  }
}

