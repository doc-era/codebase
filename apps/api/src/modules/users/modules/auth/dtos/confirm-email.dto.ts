import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ConfirmEmailDto {
  @ApiProperty({
    description: 'Token de verificação de email',
    example: 'a1b2c3d4e5f6...',
  })
  @IsString({ message: 'validation.portal.auth.tokenString' })
  @IsNotEmpty({ message: 'validation.portal.auth.tokenRequired' })
  token!: string;
}
