import { IsUUID, IsOptional, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class AddProductDto {
  @ApiProperty({
    description: 'ID do produto',
    example: 'a9784b2f-90ec-48a6-a98e-768a83ba1720',
  })
  @IsUUID()
  productId!: string;

  @ApiProperty({
    description: 'Quantidade do produto',
    example: 1,
    required: false,
    default: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity?: number;
}
