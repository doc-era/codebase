import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AcceptSuggestedDateDto {
  @ApiPropertyOptional({
    description: 'Rótulo personalizado para a data (opcional)',
    example: 'Vencimento de Imposto',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  customLabel?: string;
}
