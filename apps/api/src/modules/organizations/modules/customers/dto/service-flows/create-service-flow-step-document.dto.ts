import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateServiceFlowStepDocumentDto {
  @ApiProperty({
    description: 'Nome/descrição do documento exigido',
    example: 'RG do Cliente',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({
    description: 'Se o documento é obrigatório (impede continuação do fluxo)',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;
}

