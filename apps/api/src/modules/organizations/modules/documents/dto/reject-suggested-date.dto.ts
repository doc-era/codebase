import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectSuggestedDateDto {
  @ApiPropertyOptional({
    description: 'Motivo da rejeição (opcional)',
    example: 'Data incorreta',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Motivo deve ser uma string' })
  @MaxLength(500, { message: 'Motivo deve ter no máximo 500 caracteres' })
  reason?: string;
}
