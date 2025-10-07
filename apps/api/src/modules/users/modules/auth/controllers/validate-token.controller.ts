import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ValidateTokenUseCase } from '../useCases/validate-token.useCase';
import { ValidateTokenDto } from '../dtos/validate-token.dto';

@ApiTags('Authentication')
@Controller('auth/validate-token')
export class ValidateTokenController {
  constructor(private readonly validateTokenUseCase: ValidateTokenUseCase) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validar token JWT' })
  @ApiResponse({
    status: 200,
    description: 'Token é válido',
    schema: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            email: { type: 'string' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            isActive: { type: 'boolean' },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Requisição inválida - erro de validação',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  async validateToken(@Body() body: ValidateTokenDto) {
    return this.validateTokenUseCase.execute(body);
  }
}
