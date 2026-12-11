import { IsString, IsNotEmpty, IsJWT } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ValidateTokenDto {
  @ApiProperty({
    description: 'Token JWT para validação',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString({ message: 'validation.portal.auth.tokenString' })
  @IsNotEmpty({ message: 'validation.portal.auth.tokenRequired' })
  @IsJWT({ message: 'validation.auth.tokenJwt' })
  token!: string;
}
