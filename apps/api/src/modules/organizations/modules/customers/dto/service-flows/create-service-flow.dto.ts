import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateServiceFlowDto {
  @ApiProperty({
    description: 'Nome do fluxo de serviço',
    example: 'Processo de Onboarding',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({
    description: 'Descrição do fluxo de serviço',
    example: 'Fluxo completo de onboarding de novos clientes',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Se o fluxo está ativo',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Pastas criadas dentro da pasta do serviço',
    example: ['Fiscal', 'Contábil'],
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'validation.customers.folderTemplateArray' })
  @IsString({
    each: true,
    message: 'validation.customers.folderTemplateEachString',
  })
  folderTemplate?: string[];
}
