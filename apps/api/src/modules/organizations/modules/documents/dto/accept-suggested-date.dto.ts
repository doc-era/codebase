import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AcceptSuggestedDateDto {
  @ApiPropertyOptional({
    description: 'Rótulo personalizado para a data (opcional)',
    example: 'Vencimento de Imposto',
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'validation.dates.customLabelString' })
  @MaxLength(255, {
    message: 'validation.dates.customLabelMax',
  })
  customLabel?: string;
}
