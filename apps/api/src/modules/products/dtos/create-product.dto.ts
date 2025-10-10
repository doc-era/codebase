import { IsString, IsNotEmpty, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateProductDto {
  @ApiProperty({
    description: 'URL do produto no Shopee',
    example:
      'https://shopee.com.br/Massageador-El%C3%A9trico-Alta-Frequ%C3%AAncia-Profissional-Muscular-Massagem-i.874603044.23511983921',
    minLength: 1,
  })
  @IsString({ message: 'URL do produto deve ser uma string' })
  @IsNotEmpty({ message: 'URL do produto é obrigatória' })
  @IsUrl({}, { message: 'URL do produto deve ser uma URL válida' })
  shopeeUrl!: string;
}
