import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateShopeeCredentialDto {
  @ApiProperty({
    description: 'Shopee App ID',
    example: 'your_shopee_app_id',
    minLength: 1,
    maxLength: 255,
  })
  @IsString({ message: 'App ID deve ser uma string' })
  @IsNotEmpty({ message: 'App ID é obrigatório' })
  @MinLength(1, { message: 'App ID deve ter pelo menos 1 caractere' })
  @MaxLength(255, { message: 'App ID não pode exceder 255 caracteres' })
  appId!: string;

  @ApiProperty({
    description: 'Shopee App Secret',
    example: 'your_shopee_app_secret',
    minLength: 1,
    maxLength: 255,
  })
  @IsString({ message: 'App Secret deve ser uma string' })
  @IsNotEmpty({ message: 'App Secret é obrigatório' })
  @MinLength(1, { message: 'App Secret deve ter pelo menos 1 caractere' })
  @MaxLength(255, { message: 'App Secret não pode exceder 255 caracteres' })
  appSecret!: string;
}
