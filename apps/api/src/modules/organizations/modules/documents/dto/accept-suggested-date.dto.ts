import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AcceptSuggestedDateDto {
  @ApiPropertyOptional({
    description: 'Rótulo personalizado para a data (opcional)',
    example: 'Vencimento de Imposto',
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'Rótulo personalizado deve ser uma string' })
  @MaxLength(255, {
    message: 'Rótulo personalizado deve ter no máximo 255 caracteres',
  })
  customLabel?: string;
}
