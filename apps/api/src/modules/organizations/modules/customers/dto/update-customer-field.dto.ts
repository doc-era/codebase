import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  IsObject,
  IsEnum,
  MinLength,
  MaxLength,
  ArrayMinSize,
  Matches,
} from 'class-validator';
import { CustomerFieldType } from '../../../../../database/models/customer-field.model';

export class UpdateCustomerFieldDto {
  @ApiPropertyOptional({
    description: 'Nome do campo',
    example: 'Data de Nascimento',
    minLength: 2,
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'Nome deve ser uma string' })
  @MinLength(2, { message: 'Nome deve ter pelo menos 2 caracteres' })
  @MaxLength(255, { message: 'Nome deve ter no máximo 255 caracteres' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Chave única do campo (usada no metadata)',
    example: 'birth_date',
    pattern: '^[a-z][a-z0-9_]*$',
  })
  @IsOptional()
  @IsString({ message: 'Key deve ser uma string' })
  @Matches(/^[a-z][a-z0-9_]*$/, {
    message:
      'Key deve começar com letra minúscula e conter apenas letras minúsculas, números e underscores',
  })
  key?: string;

  @ApiPropertyOptional({
    description: 'Tipo do campo',
    enum: CustomerFieldType,
    example: CustomerFieldType.DATE,
  })
  @IsOptional()
  @IsEnum(CustomerFieldType, { message: 'Tipo inválido' })
  type?: CustomerFieldType;

  @ApiPropertyOptional({
    description: 'Se o campo é obrigatório',
    example: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isRequired deve ser um booleano' })
  isRequired?: boolean;

  @ApiPropertyOptional({
    description: 'Valor padrão do campo',
    example: '1990-01-01',
  })
  @IsOptional()
  @IsString({ message: 'DefaultValue deve ser uma string' })
  defaultValue?: string;

  @ApiPropertyOptional({
    description: 'Opções para campos do tipo select',
    example: ['Opção 1', 'Opção 2'],
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'Options deve ser um array' })
  @ArrayMinSize(1, { message: 'Options deve ter pelo menos uma opção' })
  @IsString({ each: true, message: 'Cada opção deve ser uma string' })
  options?: string[];

  @ApiPropertyOptional({
    description: 'Regras de validação customizadas',
    example: { minLength: 3, maxLength: 50 },
  })
  @IsOptional()
  @IsObject({ message: 'ValidationRules deve ser um objeto' })
  validationRules?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Ordem de exibição do campo',
    example: 0,
  })
  @IsOptional()
  displayOrder?: number;

  @ApiPropertyOptional({
    description: 'Se o campo está ativo',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  isActive?: boolean;
}

