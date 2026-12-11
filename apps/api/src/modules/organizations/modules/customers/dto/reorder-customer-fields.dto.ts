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
  @IsString({ message: 'validation.customers.fieldIdString' })
  fieldId!: string;

  @ApiProperty({
    description: 'Nova ordem de exibição',
    example: 0,
    minimum: 0,
  })
  @IsInt({ message: 'validation.customers.displayOrderInt' })
  @Min(0, { message: 'validation.customers.displayOrderMin' })
  displayOrder!: number;
}

export class ReorderCustomerFieldsDto {
  @ApiProperty({
    description: 'Array de campos com suas novas ordens',
    type: [FieldOrderDto],
  })
  @IsArray({ message: 'validation.customers.fieldOrdersArray' })
  @ArrayMinSize(1, { message: 'validation.customers.fieldOrdersMin' })
  @ValidateNested({ each: true })
  @Type(() => FieldOrderDto)
  fieldOrders!: FieldOrderDto[];
}
