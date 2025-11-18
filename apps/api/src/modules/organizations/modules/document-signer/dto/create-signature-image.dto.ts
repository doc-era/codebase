import { IsEnum, IsOptional, IsString, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SignatureImageType } from '../../../../../database/models/signature-image.model';

export class CreateSignatureImageDto {
  @ApiProperty({
    enum: SignatureImageType,
    description: 'Tipo de assinatura',
    example: SignatureImageType.TEXT,
  })
  @IsEnum(SignatureImageType)
  type!: SignatureImageType;

  @ApiPropertyOptional({
    description: 'Dados para assinatura de texto',
    example: { name: 'João Silva', font: 'Arial' },
  })
  @IsOptional()
  @ValidateIf((o) => o.type === SignatureImageType.TEXT)
  textData?: {
    name: string;
    font: string;
  };

  @ApiPropertyOptional({
    description: 'Dados de desenho (base64 PNG)',
    example: 'data:image/png;base64,iVBORw0KGgoAAAANS...',
  })
  @IsOptional()
  @ValidateIf((o) => o.type === SignatureImageType.DRAW)
  @IsString()
  drawData?: string;
}

