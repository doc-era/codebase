import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateServiceFlowStepDocumentDto {
  @ApiPropertyOptional({
    description: 'Nome/descrição do documento',
    example: 'RG do Cliente',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'Se o documento é obrigatório (impede continuação do fluxo)',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;
}

