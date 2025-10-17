import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ConfirmEmailUseCase } from '../useCases/confirm-email.useCase';
import { ConfirmEmailDto } from '../dtos/confirm-email.dto';

@ApiTags('users/auth')
@Controller('users/auth')
export class ConfirmEmailController {
  constructor(private readonly confirmEmailUseCase: ConfirmEmailUseCase) {}

  @Post('confirm-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmar email do usuário' })
  @ApiResponse({
    status: 200,
    description: 'Email confirmado com sucesso',
  })
  @ApiResponse({
    status: 404,
    description: 'Token de verificação inválido',
  })
  @ApiResponse({
    status: 400,
    description: 'Email já foi verificado ou token expirado',
  })
  async confirmEmail(@Body() dto: ConfirmEmailDto) {
    return this.confirmEmailUseCase.execute({
      token: dto.token,
    });
  }
}
