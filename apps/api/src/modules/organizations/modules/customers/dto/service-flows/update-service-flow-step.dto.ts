import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateServiceFlowStepDto {
  @ApiPropertyOptional({
    description: 'Nome do passo',
    example: 'Coleta de Documentos',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'Descrição do passo',
    example: 'Coletar documentos necessários do cliente',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Se o passo está ativo',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

