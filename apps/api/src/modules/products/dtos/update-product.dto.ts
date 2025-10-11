import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class UpdateProductDto {
  @ApiProperty({
    description: 'New product name',
    example: 'Massageador Elétrico Premium',
  })
  @IsString()
  @IsNotEmpty()
  productName: string;
}
