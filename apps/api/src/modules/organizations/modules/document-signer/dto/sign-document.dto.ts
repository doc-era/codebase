import { IsNotEmpty, IsString, IsEmail } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SignDocumentDto {
  @ApiProperty({
    description: 'Email of the signer',
    example: 'john@example.com',
  })
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'Password for authentication',
    example: 'SecurePassword123',
  })
  @IsNotEmpty()
  @IsString()
  password!: string;
}

