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
  @IsString({ message: 'validation.documents.nameString' })
  @MinLength(2, { message: 'validation.organizations.nameMin' })
  @MaxLength(255, { message: 'validation.documents.nameMax' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Chave única do campo (usada no metadata)',
    example: 'birth_date',
    pattern: '^[a-z][a-z0-9_]*$',
  })
  @IsOptional()
  @IsString({ message: 'validation.customers.keyString' })
  @Matches(/^[a-z][a-z0-9_]*$/, {
    message: 'validation.customers.keyFormat',
  })
  key?: string;

  @ApiPropertyOptional({
    description: 'Tipo do campo',
    enum: CustomerFieldType,
    example: CustomerFieldType.DATE,
  })
  @IsOptional()
  @IsEnum(CustomerFieldType, { message: 'validation.customers.typeInvalid' })
  type?: CustomerFieldType;

  @ApiPropertyOptional({
    description: 'Se o campo é obrigatório',
    example: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'validation.customers.isRequiredBoolean' })
  isRequired?: boolean;

  @ApiPropertyOptional({
    description: 'Valor padrão do campo',
    example: '1990-01-01',
  })
  @IsOptional()
  @IsString({ message: 'validation.customers.defaultValueString' })
  defaultValue?: string;

  @ApiPropertyOptional({
    description: 'Opções para campos do tipo select',
    example: ['Opção 1', 'Opção 2'],
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'validation.customers.optionsArray' })
  @ArrayMinSize(1, { message: 'validation.customers.optionsMin' })
  @IsString({ each: true, message: 'validation.customers.optionEachString' })
  options?: string[];

  @ApiPropertyOptional({
    description: 'Regras de validação customizadas',
    example: { minLength: 3, maxLength: 50 },
  })
  @IsOptional()
  @IsObject({ message: 'validation.customers.validationRulesObject' })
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
  @IsBoolean({ message: 'validation.workflows.isActiveBoolean' })
  isActive?: boolean;
}
