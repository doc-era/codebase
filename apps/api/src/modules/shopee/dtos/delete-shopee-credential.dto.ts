import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeleteShopeeCredentialDto {
  @ApiProperty({
    description: 'ID das credenciais do Shopee',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID(4, { message: 'ID deve ser um UUID válido' })
  id!: string;
}
