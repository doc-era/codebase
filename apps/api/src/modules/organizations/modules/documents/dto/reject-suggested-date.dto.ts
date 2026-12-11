import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectSuggestedDateDto {
  @ApiPropertyOptional({
    description: 'Motivo da rejeição (opcional)',
    example: 'Data incorreta',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'validation.dates.reasonString' })
  @MaxLength(500, { message: 'validation.dates.reasonMax' })
  reason?: string;
}
