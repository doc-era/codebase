import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsString,
  IsInt,
  Min,
  ValidateNested,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';

class FieldOrderDto {
  @ApiProperty({
    description: 'ID do campo',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString({ message: 'FieldId deve ser uma string' })
  fieldId!: string;

  @ApiProperty({
    description: 'Nova ordem de exibição',
    example: 0,
    minimum: 0,
  })
  @IsInt({ message: 'DisplayOrder deve ser um número inteiro' })
  @Min(0, { message: 'DisplayOrder deve ser pelo menos 0' })
  displayOrder!: number;
}

export class ReorderCustomerFieldsDto {
  @ApiProperty({
    description: 'Array de campos com suas novas ordens',
    type: [FieldOrderDto],
  })
  @IsArray({ message: 'FieldOrders deve ser um array' })
  @ArrayMinSize(1, { message: 'FieldOrders deve ter pelo menos um item' })
  @ValidateNested({ each: true })
  @Type(() => FieldOrderDto)
  fieldOrders!: FieldOrderDto[];
}

