import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RemoveProductDto {
  @ApiProperty({
    description: 'ID do produto',
    example: 'a9784b2f-90ec-48a6-a98e-768a83ba1720',
  })
  @IsUUID()
  productId!: string;
}
